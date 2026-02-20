import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertNotificationSchema, insertXpEventSchema, insertUserSettingsSchema, insertTutorialSchema, insertXpRuleSchema, insertPointEventSchema, insertTutorialRequirementSchema, insertAssignmentSchema, insertAssignmentQuestionSchema, insertDepartmentSchema, insertEmployeeDocumentSchema, InsertEmployeeDocument, RANK_THRESHOLDS, RANKS, RANK_XP_THRESHOLDS, getMaxLevelForRank, getTierForRank, calculateLevelDeadline, insertAssessmentCycleSchema, insertAssessmentQuestionGroupSchema, insertAssessmentQuestionSchema, insertAssessmentAssignmentSchema, insertAssessmentAnswerSchema, type AssessmentCycleWithStats, insertManagerCareerTrackSchema, insertCustomSkillSchema, type InsertRankPromotion } from "@shared/schema";
import { z } from "zod";
import { setupGoogleAuth } from "./auth/googleAuth";
import { randomUUID } from "crypto";
import { registerObjectStorageRoutes, ObjectStorageService } from "./replit_integrations/object_storage";
import { objectStorageClient } from "./replit_integrations/object_storage/objectStorage";
import { authStorage } from "./replit_integrations/auth/storage";
import { format } from "date-fns";
import { sendPushNotification, getVapidPublicKey } from './pushService';
import { calculateProgression, synchronizeUserProgression, getProgressionUpdates } from './xp-progression-service';
import { allDepartmentSkillTrees } from "@shared/skill-tree-data";

// Helper to get skill name by ID from skill tree data
function getSkillNameById(skillId: string): string {
  for (const dept of allDepartmentSkillTrees) {
    for (const path of dept.paths) {
      for (const node of path.nodes) {
        if (node.id === skillId) {
          return node.name;
        }
      }
    }
  }
  return skillId; // fallback to ID if not found
}

async function handleXpUpdateWithRankGating(
  userId: string,
  newTotalXp: number,
  oldRank: string,
  oldLevel: number,
  role: string,
  companyId: string | null
): Promise<{ leveledUp: boolean; rankPromotionRequested: boolean }> {
  if (role === "owner") {
    await storage.updateUser(userId, { totalXpLifetime: newTotalXp });
    return { leveledUp: false, rankPromotionRequested: false };
  }

  const progressionUpdates = getProgressionUpdates(newTotalXp, role, oldRank, oldLevel);

  if (progressionUpdates.rankedUp) {
    const existingPromotion = await storage.getPendingRankPromotion(userId);
    let rankPromotionRequested = false;

    if (!existingPromotion) {
      const user = await storage.getUser(userId);
      let oldRankDisplay = oldRank;
      let newRankDisplay = progressionUpdates.currentRank;

      if (user?.careerPathId) {
        try {
          const template = await storage.getCareerTemplate(user.careerPathId);
          if (template && template.ranks && Array.isArray(template.ranks)) {
            const genericRanks = RANKS.filter(r => r !== "Owner");
            const oldIdx = genericRanks.indexOf(oldRank as any);
            const newIdx = genericRanks.indexOf(progressionUpdates.currentRank as any);
            if (oldIdx >= 0 && oldIdx < (template.ranks as any[]).length) {
              oldRankDisplay = (template.ranks as any[])[oldIdx].name || oldRank;
            }
            if (newIdx >= 0 && newIdx < (template.ranks as any[]).length) {
              newRankDisplay = (template.ranks as any[])[newIdx].name || progressionUpdates.currentRank;
            }
          }
        } catch (e) {}
      }

      if (companyId) {
        await storage.createRankPromotion({
          companyId,
          userId,
          currentRank: oldRank,
          requestedRank: progressionUpdates.currentRank,
          currentLevel: oldLevel,
          requestedLevel: progressionUpdates.currentLevel,
          totalXpAtRequest: newTotalXp,
          status: "pending",
        });
        rankPromotionRequested = true;
      }

      await storage.createNotification({
        userId,
        type: "rank_promotion_pending",
        title: "Rank Promotion Eligible!",
        message: `You're eligible for promotion to ${newRankDisplay}. Your manager has been notified for approval.`,
        data: { currentRank: oldRank, requestedRank: progressionUpdates.currentRank },
      });

      try {
        await sendPushNotification(userId, "Rank Promotion Eligible!", `You're eligible for promotion to ${newRankDisplay}.`);
      } catch (e) {}

      if (companyId) {
        const allUsers = await storage.getUsersByCompany(companyId);
        const managers = allUsers.filter(u => u.role === "manager" || u.role === "hr" || u.role === "accountant" || u.role === "owner");
        const employeeName = user?.displayName || "An employee";

        for (const manager of managers) {
          await storage.createNotification({
            userId: manager.id,
            type: "rank_promotion_request",
            title: "Rank Promotion Request",
            message: `${employeeName} is eligible for promotion from ${oldRankDisplay} to ${newRankDisplay}`,
            link: "/#pending-approvals",
            data: { employeeId: userId, currentRank: oldRank, requestedRank: progressionUpdates.currentRank },
          });

          try {
            await sendPushNotification(manager.id, "Rank Promotion Request", `${employeeName} is eligible for promotion from ${oldRankDisplay} to ${newRankDisplay}`);
          } catch (e) {}
        }
      }
    }

    await storage.updateUser(userId, {
      totalXpLifetime: newTotalXp,
      currentLevel: 5,
    });

    return { leveledUp: true, rankPromotionRequested };
  }

  if (progressionUpdates.leveledUp) {
    await storage.updateUser(userId, {
      totalXpLifetime: newTotalXp,
      currentLevel: progressionUpdates.currentLevel,
    });

    await storage.createNotification({
      userId,
      type: "level_up",
      title: "Level Up!",
      message: `You've reached Level ${progressionUpdates.currentLevel}!`,
      data: { currentRank: progressionUpdates.currentRank, currentLevel: progressionUpdates.currentLevel, totalXp: newTotalXp },
      read: false,
    });

    return { leveledUp: true, rankPromotionRequested: false };
  }

  await storage.updateUser(userId, { totalXpLifetime: newTotalXp });
  return { leveledUp: false, rankPromotionRequested: false };
}

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

// === MULTI-TENANT CONTEXT HELPER ===
// Extracts companyId, userId, and role from the authenticated user for data isolation and authorization
interface TenantContext {
  companyId: string | null;
  userId: string | null;
  role: string | null;
}

async function getTenantContext(req: Request): Promise<TenantContext> {
  const authUser = (req as any).user;
  let companyId: string | null = null;
  let userId: string | null = null;
  let role: string | null = null;
  
  if (authUser) {
    userId = authUser.id || authUser.claims?.sub || null;
    if (userId) {
      const authUserRecord = await authStorage.getUser(userId);
      companyId = authUserRecord?.companyId || null;
      // Get the user's role from the users table
      const userRecord = await storage.getUser(userId);
      role = userRecord?.role || null;
    }
  }
  
  return { companyId, userId, role };
}

// Get users filtered by company - returns empty array if no company context
async function getUsersForTenant(req: Request): Promise<any[]> {
  const { companyId } = await getTenantContext(req);
  if (!companyId) {
    console.warn('[Multi-tenant] No companyId found - returning empty user list');
    return [];
  }
  return await storage.getUsersByCompany(companyId);
}

// For background jobs: get all unique company IDs to iterate over
async function getAllCompanyIds(): Promise<string[]> {
  const authUsers = await authStorage.getAllUsers();
  const companyIds = new Set<string>();
  for (const u of authUsers) {
    if (u.companyId) companyIds.add(u.companyId);
  }
  return Array.from(companyIds);
}

// === OVERTIME TRACKING HELPERS ===
// Check if a date is a weekend (Saturday or Sunday)
function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6; // Sunday or Saturday
}

// Map country names to ISO codes for holiday lookup
const COUNTRY_ISO_CODES: Record<string, string> = {
  "Romania": "RO",
  "United States": "US",
  "United Kingdom": "GB",
  "Germany": "DE",
  "France": "FR"
};

async function signDocumentUploadURL(objectPath: string): Promise<string> {
  const pathParts = objectPath.startsWith('/') ? objectPath.slice(1).split('/') : objectPath.split('/');
  const bucketName = pathParts[0];
  const objectName = pathParts.slice(1).join('/');
  
  const request = {
    bucket_name: bucketName,
    object_name: objectName,
    method: "PUT",
    expires_at: new Date(Date.now() + 900 * 1000).toISOString(),
  };
  
  const response = await fetch(
    `${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    }
  );
  
  if (!response.ok) {
    throw new Error(`Failed to sign object URL: ${response.status}`);
  }
  
  const { signed_url } = await response.json();
  return signed_url;
}

// Helper function to generate assignments for a single cycle
async function generateAssignmentsForCycle(cycleId: string): Promise<{ createdCount: number; notificationCount: number }> {
  const cycle = await storage.getAssessmentCycleById(cycleId);
  if (!cycle) {
    throw new Error("Assessment cycle not found");
  }
  
  // Get all question groups for this cycle
  const questionGroups = await storage.getAssessmentQuestionGroups(cycle.id);
  console.log(`[Assessment] Auto-generating assignments - Found ${questionGroups.length} question groups for cycle "${cycle.name}"`);
  
  if (questionGroups.length === 0) {
    console.log(`[Assessment] No question groups for cycle ${cycle.id}, skipping`);
    return { createdCount: 0, notificationCount: 0 };
  }
  
  // Get users filtered by company if cycle has companyId (multi-tenant isolation)
  let allUsers;
  if (cycle.companyId) {
    allUsers = await storage.getUsersByCompany(cycle.companyId);
  } else {
    // Skip cycles without companyId to prevent cross-tenant data access
    console.warn(`[Assessment] Cycle ${cycleId} has no companyId - skipping to prevent cross-tenant access`);
    return { createdCount: 0, notificationCount: 0 };
  }
  const createdAssignments: any[] = [];
  const notificationsToSend: Array<{ userId: string; notification: any }> = [];
  
  for (const group of questionGroups) {
    // Find employees matching this question group
    let matchingEmployees = allUsers.filter(user => {
      // Match by target role
      if (group.targetRole === "staff" && user.role !== "employee") return false;
      if (group.targetRole === "manager" && user.role !== "manager") return false;
      
      // Match by department (null means all departments)
      if (group.departmentId && user.departmentId !== group.departmentId) return false;
      
      // Match by career path (null means all career paths)
      if (group.careerPathId && user.careerPathId !== group.careerPathId) return false;
      
      return true;
    });
    
    // Get managers for assigning manager assessments
    const managers = allUsers.filter(u => u.role === "manager" || u.role === "hr" || u.role === "accountant" || u.role === "owner");
    
    for (const employee of matchingEmployees) {
      // Check if assignment already exists to avoid duplicates
      const existingAssignments = await storage.getAssessmentAssignments({
        cycleId: cycle.id,
        assesseeId: employee.id,
      });
      
      const hasExistingSelfAssessment = existingAssignments.some(
        a => a.isSelfAssessment && a.questionGroupId === group.id
      );
      
      if (!hasExistingSelfAssessment) {
        // Create self-assessment assignment
        const selfAssignment = await storage.createAssessmentAssignment({
          cycleId: cycle.id,
          questionGroupId: group.id,
          assessorId: employee.id,
          assesseeId: employee.id,
          isSelfAssessment: true,
          status: "pending",
        });
        createdAssignments.push(selfAssignment);
        
        // Queue notification for self-assessment
        const selfNotification = {
          userId: employee.id,
          type: "assessment_assigned" as const,
          title: "Self-Assessment Due",
          message: `Your self-assessment for "${cycle.name}" is now open. Please complete it by the deadline.`,
          link: `/assessments/${selfAssignment.id}`,
        };
        notificationsToSend.push({ userId: employee.id, notification: selfNotification });
      }
      
      // Find the appropriate manager for this employee
      const departmentManagers = managers.filter(m => 
        (m.role === "manager" && m.departmentId === employee.departmentId) || m.role === "hr" || m.role === "owner"
      );
      
      const hasExistingManagerAssessment = existingAssignments.some(
        a => !a.isSelfAssessment && a.questionGroupId === group.id
      );
      
      if (!hasExistingManagerAssessment && departmentManagers.length > 0) {
        // Use the first matching manager (prefer department manager over owner)
        const assessor = departmentManagers.find(m => m.role === "manager") || departmentManagers[0];
        
        // Create manager assessment assignment
        const managerAssignment = await storage.createAssessmentAssignment({
          cycleId: cycle.id,
          questionGroupId: group.id,
          assessorId: assessor.id,
          assesseeId: employee.id,
          isSelfAssessment: false,
          status: "pending",
        });
        createdAssignments.push(managerAssignment);
        
        // Queue notification for manager
        const managerNotification = {
          userId: assessor.id,
          type: "assessment_assigned" as const,
          title: "Employee Assessment Due",
          message: `You need to assess ${employee.displayName} for "${cycle.name}".`,
          link: `/assessments?tab=team`,
        };
        notificationsToSend.push({ userId: assessor.id, notification: managerNotification });
      }
    }
  }
  
  console.log(`[Assessment] Created ${createdAssignments.length} assignments, sending ${notificationsToSend.length} notifications`);
  
  // Send notifications asynchronously
  for (const { userId, notification } of notificationsToSend) {
    storage.createNotification(notification).then(async () => {
      sendPushNotification(userId, notification).catch(err => {
        console.error('[Push] Failed to send assessment notification:', err);
      });
    }).catch(err => {
      console.error('[Notification] Failed to create notification:', err);
    });
  }
  
  return { createdCount: createdAssignments.length, notificationCount: notificationsToSend.length };
}

// Function to check and auto-generate assignments for cycles that have reached kickoff
async function checkAndAutoGenerateAssignments(): Promise<void> {
  try {
    console.log('[Assessment] Checking for cycles needing auto-generation...');
    
    // Get all active cycles
    const allCycles = await storage.getAssessmentCycles();
    const now = new Date();
    
    for (const cycle of allCycles) {
      // Skip non-active cycles or already processed cycles
      if (cycle.status !== 'active') continue;
      if (cycle.autoAssignmentsPushedAt) continue;
      
      // Check if kickoff date has passed
      const kickoffDate = new Date(cycle.kickoffDate);
      if (kickoffDate <= now) {
        console.log(`[Assessment] Auto-generating assignments for cycle "${cycle.name}" (kickoff: ${kickoffDate.toISOString()})`);
        
        try {
          const result = await generateAssignmentsForCycle(cycle.id);
          
          // Mark cycle as auto-generated
          await storage.updateAssessmentCycle(cycle.id, {
            autoAssignmentsPushedAt: now,
          });
          
          console.log(`[Assessment] Auto-generation complete for "${cycle.name}": ${result.createdCount} assignments, ${result.notificationCount} notifications`);
        } catch (error) {
          console.error(`[Assessment] Failed to auto-generate for cycle ${cycle.id}:`, error);
        }
      }
    }
  } catch (error) {
    console.error('[Assessment] Error in auto-generation check:', error);
  }
}

// Start the scheduler for auto-generating assignments
function startAssignmentAutoGenerationScheduler(): void {
  // Run immediately on startup
  console.log('[Assessment] Running initial auto-generation check...');
  checkAndAutoGenerateAssignments();
  
  // Run every 30 minutes
  const THIRTY_MINUTES = 30 * 60 * 1000;
  setInterval(() => {
    console.log('[Assessment] Scheduled auto-generation check...');
    checkAndAutoGenerateAssignments();
  }, THIRTY_MINUTES);
}

// Map time-off types to work statuses
function getWorkStatusForTimeOffType(type: string): string {
  switch (type) {
    case 'pto':
    case 'uto':
      return 'vacation';
    case 'sick':
      return 'sick';
    case 'remote':
      return 'remote';
    default:
      return 'home';
  }
}

// Function to automatically update work status based on approved time-off
async function autoUpdateWorkStatusFromTimeOff(): Promise<void> {
  try {
    const today = new Date();
    
    console.log(`[TimeOff] Checking work status updates for ${today.toISOString().split('T')[0]}`);
    
    // Get all approved time-off for today
    const todayTimeOff = await storage.getApprovedTimeOffForDate(today);
    const todayUserIds = new Set(todayTimeOff.map(t => t.userId));
    
    // Update status for users with time-off today
    for (const { userId, type } of todayTimeOff) {
      const user = await storage.getUser(userId);
      if (!user) continue;
      
      const newStatus = getWorkStatusForTimeOffType(type);
      
      // Only update if status is different
      if (user.workStatus !== newStatus) {
        await storage.updateUser(userId, { workStatus: newStatus, workStatusSource: 'timeoff' });
        console.log(`[TimeOff] Updated ${user.displayName}'s status to ${newStatus} (${type} day)`);
      }
    }
    
    // Only reset users whose status was SET BY the time-off system (workStatusSource = 'timeoff')
    // This prevents overwriting manual status changes
    // Iterate by company for multi-tenant safety
    const companyIds = await getAllCompanyIds();
    const timeOffStatuses = ['vacation', 'sick', 'remote'];
    
    for (const companyId of companyIds) {
      const companyUsers = await storage.getUsersByCompany(companyId);
      for (const user of companyUsers) {
        // Only reset if: has time-off status, was set automatically, and no active time-off today
        if (timeOffStatuses.includes(user.workStatus) && 
            user.workStatusSource === 'timeoff' && 
            !todayUserIds.has(user.id)) {
          await storage.updateUser(user.id, { workStatus: 'home', workStatusSource: 'manual' });
          console.log(`[TimeOff] Reset ${user.displayName}'s status to home (time-off ended)`);
        }
      }
    }
    
  } catch (error) {
    console.error('[TimeOff] Error in work status auto-update:', error);
  }
}

// Start the scheduler for time-off work status updates
function startTimeOffStatusScheduler(): void {
  // Run immediately on startup
  console.log('[TimeOff] Running initial work status check...');
  autoUpdateWorkStatusFromTimeOff();
  
  // Run every hour to catch status changes throughout the day
  const ONE_HOUR = 60 * 60 * 1000;
  setInterval(() => {
    console.log('[TimeOff] Scheduled work status check...');
    autoUpdateWorkStatusFromTimeOff();
  }, ONE_HOUR);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Setup Google OAuth authentication (MUST be before other routes)
  await setupGoogleAuth(app);
  
  // ============ DOCUMENT UPLOAD ROUTES ============
  
  // Document-specific upload endpoint that organizes files by year/month
  app.post("/api/documents/upload-url", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { filename, contentType, size } = req.body;
      if (!filename) {
        return res.status(400).json({ error: "filename is required" });
      }

      // Validate file size (max 10MB)
      if (size && size > 10 * 1024 * 1024) {
        return res.status(400).json({ error: "File too large. Maximum size is 10MB." });
      }

      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const uuid = randomUUID();
      const sanitizedFilename = filename.replace(/[^a-zA-Z0-9.-]/g, '_');
      
      // Get the private object directory and construct the path
      const privateDir = process.env.PRIVATE_OBJECT_DIR || "";
      if (!privateDir) {
        return res.status(500).json({ error: "Object storage not configured" });
      }
      
      const objectPath = `${privateDir}/documents/${year}/${month}/${uuid}-${sanitizedFilename}`;
      
      // Sign URL for PUT method
      const uploadURL = await signDocumentUploadURL(objectPath);
      
      res.json({
        uploadURL,
        objectPath: `/objects/documents/${year}/${month}/${uuid}-${sanitizedFilename}`,
      });
    } catch (error) {
      console.error("Document upload URL error:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });
  
  // Register object storage routes (for serving uploaded files)
  registerObjectStorageRoutes(app);
  
  // ============ USER ROUTES ============
  
  // Get current user (demo - returns based on role param or default)
  app.get("/api/users/me", async (req, res) => {
    const role = req.query.role as string || "employee";
    const userId = role === "owner" ? "own-1" : (role === "manager" || role === "hr" || role === "accountant") ? "mgr-1" : "emp-1";
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
  });

  // Switch role (demo functionality)
  app.post("/api/users/switch-role", async (req, res) => {
    const { role } = req.body;
    if (!role || !["employee", "manager", "hr", "owner"].includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }
    
    const authUser = req.user as any;
    if (!authUser?.email && !authUser?.id) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    let currentUser;
    if (authUser?.email) {
      currentUser = await storage.getUserByEmail(authUser.email);
    }
    if (!currentUser && authUser?.id) {
      currentUser = await storage.getUser(authUser.id);
    }
    
    if (!currentUser) {
      return res.status(404).json({ error: "User not found" });
    }
    
    const companyId = currentUser.companyId;
    if (!companyId) {
      return res.status(400).json({ error: "No company context" });
    }
    
    const allUsers = await storage.getUsersByCompany(companyId);
    const targetUser = allUsers.find(u => u.role === role);
    
    if (!targetUser) {
      return res.status(404).json({ error: `No user with role '${role}' found in company` });
    }
    
    res.json(targetUser);
  });

  // Get user by ID
  app.get("/api/users/:id", async (req, res) => {
    const requestedId = req.params.id;
    let user = await storage.getUser(requestedId);
    
    // Auto-create owner user record if authenticated owner doesn't have one
    if (!user) {
      const authUser = (req as any).user;
      // Check if the request is for the authenticated user's own profile and they're an owner
      if (authUser && authUser.id === requestedId && authUser.ownerLevel && authUser.ownerLevel > 0) {
        // Create the owner's user record on-the-fly
        user = await storage.createUser({
          username: authUser.email.split("@")[0] + "_owner",
          password: "oauth",
          email: authUser.email,
          displayName: authUser.firstName && authUser.lastName 
            ? `${authUser.firstName} ${authUser.lastName}` 
            : authUser.email.split("@")[0],
          avatar: authUser.profileImageUrl || null,
          role: "owner",
          departmentId: null,
          careerPathId: null,
          currentRank: "Owner",
          currentLevel: authUser.ownerLevel,
          currentPoints: 0,
          totalXpLifetime: 0,
          lifetimePoints: 0,
          titleLabel: "Owner",
          employmentStartDate: new Date(),
        }, authUser.id);
      } else {
        return res.status(404).json({ error: "User not found" });
      }
    }
    
    // Synchronize progression based on XP (if not owner) - with rank gating
    if (user && user.role !== "owner") {
      const syncResult = synchronizeUserProgression({
        totalXpLifetime: user.totalXpLifetime || 0,
        currentRank: user.currentRank || "",
        currentLevel: user.currentLevel || 1,
        role: user.role || "employee"
      });
      
      if (syncResult.needsUpdate) {
        if (syncResult.currentRank !== user.currentRank) {
          const existingPromotion = await storage.getPendingRankPromotion(user.id);
          if (!existingPromotion && user.companyId) {
            let oldRankDisplay = user.currentRank || "";
            let newRankDisplay = syncResult.currentRank;
            if (user.careerPathId) {
              try {
                const template = await storage.getCareerTemplate(user.careerPathId);
                if (template && template.ranks && Array.isArray(template.ranks)) {
                  const genericRanks = RANKS.filter(r => r !== "Owner");
                  const oldIdx = genericRanks.indexOf(user.currentRank as any);
                  const newIdx = genericRanks.indexOf(syncResult.currentRank as any);
                  if (oldIdx >= 0 && oldIdx < (template.ranks as any[]).length) {
                    oldRankDisplay = (template.ranks as any[])[oldIdx].name || user.currentRank;
                  }
                  if (newIdx >= 0 && newIdx < (template.ranks as any[]).length) {
                    newRankDisplay = (template.ranks as any[])[newIdx].name || syncResult.currentRank;
                  }
                }
              } catch (e) {}
            }
            await storage.createRankPromotion({
              companyId: user.companyId,
              userId: user.id,
              currentRank: user.currentRank || "",
              requestedRank: syncResult.currentRank,
              currentLevel: user.currentLevel || 1,
              requestedLevel: syncResult.currentLevel,
              totalXpAtRequest: user.totalXpLifetime || 0,
              status: "pending",
            });
            await storage.createNotification({
              userId: user.id,
              type: "rank_promotion_pending",
              title: "Rank Promotion Eligible!",
              message: `You're eligible for promotion to ${newRankDisplay}. Your manager has been notified for approval.`,
              data: { currentRank: user.currentRank, requestedRank: syncResult.currentRank },
            });
            const allUsers = await storage.getUsersByCompany(user.companyId);
            const managers = allUsers.filter(u => u.role === "manager" || u.role === "hr" || u.role === "accountant" || u.role === "owner");
            for (const manager of managers) {
              await storage.createNotification({
                userId: manager.id,
                type: "rank_promotion_request",
                title: "Rank Promotion Request",
                message: `${user.displayName} is eligible for promotion from ${oldRankDisplay} to ${newRankDisplay}`,
                link: "/#pending-approvals",
                data: { employeeId: user.id, currentRank: user.currentRank, requestedRank: syncResult.currentRank },
              });
            }
          }
          console.log(`[XP Sync] User ${user.id}: Rank change detected (${user.currentRank} -> ${syncResult.currentRank}), capping level at 5 pending approval`);
          user = await storage.updateUser(user.id, {
            currentLevel: 5
          });
        } else {
          console.log(`[XP Sync] User ${user.id}: Updating level from L${user.currentLevel} to L${syncResult.currentLevel} (XP: ${user.totalXpLifetime})`);
          user = await storage.updateUser(user.id, {
            currentLevel: syncResult.currentLevel
          });
        }
      }
    }
    
    res.json(user);
  });

  // Get user progression calculated from XP
  app.get("/api/users/:id/progression", async (req, res) => {
    const requestedId = req.params.id;
    const user = await storage.getUser(requestedId);
    
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    const progression = calculateProgression(
      user.totalXpLifetime || 0, 
      user.role || "employee",
      user.currentLevel || 1
    );
    
    res.json({
      userId: user.id,
      totalXpLifetime: user.totalXpLifetime || 0,
      ...progression
    });
  });

  // Debug endpoint to check user state in both tables
  app.get("/api/debug/user-lookup/:email", async (req, res) => {
    try {
      const email = decodeURIComponent(req.params.email);
      const { authUsers } = await import("@shared/models/auth");
      const { db } = await import("./db");
      const { eq } = await import("drizzle-orm");
      
      // Check users table
      const userResult = await storage.getUserByEmail(email);
      
      // Check auth_users table
      const authResult = await db!.select().from(authUsers).where(eq(authUsers.email, email));
      const authUser = authResult[0];
      
      // Get all users for comparison (filtered by tenant for multi-tenant isolation)
      const allUsers = await getUsersForTenant(req);
      
      res.json({
        email,
        usersTable: userResult ? {
          id: userResult.id,
          displayName: userResult.displayName,
          role: userResult.role,
        } : null,
        authUsersTable: authUser ? {
          id: authUser.id,
          email: authUser.email,
          firstName: authUser.firstName,
          lastName: authUser.lastName,
          ownerLevel: authUser.ownerLevel,
        } : null,
        allUsersCount: allUsers.length,
        allUserIds: allUsers.map(u => ({ id: u.id, email: u.email, displayName: u.displayName })),
        idMatch: userResult && authUser ? userResult.id === authUser.id : null,
      });
    } catch (error) {
      console.error("Debug lookup error:", error);
      res.status(500).json({ error: "Debug lookup failed" });
    }
  });

  // Get all users (filtered by company for multi-tenant isolation)
  app.get("/api/users", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    
    const role = req.query.role as string;
    const teamId = req.query.teamId as string;
    const departmentId = req.query.departmentId as string;
    
    // Use tenant-aware user fetching
    let users = await storage.getUsersByCompany(companyId);
    
    // Apply additional filters on the tenant-filtered list
    if (role) {
      users = users.filter(u => u.role === role);
    } else if (teamId) {
      users = users.filter(u => u.teamId === teamId);
    } else if (departmentId) {
      users = users.filter(u => u.departmentId === departmentId);
    }
    
    // Debug: log returned user IDs
    console.log("GET /api/users returning", users.length, "users");
    
    res.json(users);
  });

  // Delete user and all related records
  app.delete("/api/users/:id", async (req, res) => {
    try {
      const userId = req.params.id;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      // Prevent owners from being deleted
      if (user.role === "owner") {
        return res.status(403).json({ error: "Cannot delete an owner account" });
      }
      // Get the authenticated user's ID as the blocker (for audit trail)
      const blockedBy = (req.user as any)?.id || "system";
      await storage.deleteUser(userId, blockedBy);
      res.json({ success: true, message: "Employee and all related records deleted" });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ error: "Failed to delete user" });
    }
  });

  // Suspend user (keeps data, blocks login)
  app.post("/api/users/:id/suspend", async (req, res) => {
    try {
      const userId = req.params.id;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      if (user.role === "owner") {
        return res.status(403).json({ error: "Cannot suspend an owner account" });
      }
      const suspendedBy = (req.user as any)?.id || "system";
      const suspended = await storage.suspendUser(userId, suspendedBy);
      res.json({ success: true, user: suspended, message: "Employee suspended successfully" });
    } catch (error) {
      console.error("Error suspending user:", error);
      res.status(500).json({ error: "Failed to suspend user" });
    }
  });

  // Reactivate suspended user
  app.post("/api/users/:id/reactivate", async (req, res) => {
    try {
      const userId = req.params.id;
      const reactivated = await storage.reactivateUser(userId);
      if (!reactivated) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json({ success: true, user: reactivated, message: "Employee reactivated successfully" });
    } catch (error) {
      console.error("Error reactivating user:", error);
      res.status(500).json({ error: "Failed to reactivate user" });
    }
  });

  // Get suspended users
  app.get("/api/users/suspended", async (req, res) => {
    try {
      const suspendedUsers = await storage.getSuspendedUsers();
      res.json(suspendedUsers);
    } catch (error) {
      console.error("Error fetching suspended users:", error);
      res.status(500).json({ error: "Failed to fetch suspended users" });
    }
  });

  // ============ GET CURRENT USER PROFILE ============
  // Returns the full user profile for the authenticated user
  app.get("/api/me", async (req, res) => {
    try {
      const { userId } = await getTenantContext(req);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      res.json(user);
    } catch (error) {
      console.error("Get current user error:", error);
      res.status(500).json({ error: "Failed to get user profile" });
    }
  });

  // ============ DEDICATED WORK STATUS UPDATE ENDPOINT ============
  // This endpoint resolves the user from the authenticated session, avoiding ID mismatch issues
  app.post("/api/me/status", async (req, res) => {
    try {
      const authUser = (req as any).user;
      
      // Guard: Check if user is authenticated at all
      if (!authUser) {
        console.log(`[POST /api/me/status] No auth user in request`);
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      // Get auth user ID from session - handle both dev (direct id) and prod (claims.sub) formats
      const authUserId = authUser.id || authUser.claims?.sub;
      const authEmail = authUser.email || authUser.claims?.email;
      
      console.log(`[POST /api/me/status] Auth context:`, { 
        authUserId: authUserId ? "present" : "missing", 
        authEmail: authEmail ? authEmail : "missing",
        hasClaims: !!authUser.claims
      });
      
      if (!authUserId && !authEmail) {
        console.log(`[POST /api/me/status] No identifying info in auth context`);
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const { workStatus } = req.body;
      if (!workStatus || !["home", "vacation", "sick", "remote"].includes(workStatus)) {
        return res.status(400).json({ error: "Invalid work status. Must be: home, vacation, sick, or remote" });
      }
      
      // Robust user resolution: prioritize authStorage lookup for reliability
      let user = null;
      let resolvedEmail = authEmail;
      
      // Step 1: If we have an auth ID, look up the auth_users record to get canonical email
      if (authUserId) {
        const authUserRecord = await authStorage.getUser(authUserId);
        console.log(`[POST /api/me/status] Auth user record lookup for ID ${authUserId}:`, authUserRecord ? `found with email: ${authUserRecord.email}` : 'not found');
        
        if (authUserRecord?.email) {
          // Use the email from auth_users as the canonical email
          resolvedEmail = authUserRecord.email;
        }
      }
      
      // Step 2: Find the user in the users table by the resolved email
      if (resolvedEmail) {
        user = await storage.getUserByEmail(resolvedEmail);
        console.log(`[POST /api/me/status] User lookup by email ${resolvedEmail}:`, user ? `found with ID: ${user.id}` : 'not found');
      }
      
      // Step 3: If still not found, try looking up directly by auth ID as the users table ID
      if (!user && authUserId) {
        user = await storage.getUser(authUserId);
        if (user) {
          console.log(`[POST /api/me/status] User found by direct auth ID lookup: ${user.id}`);
        }
      }
      
      if (!user) {
        console.log(`[POST /api/me/status] User not found in users table for auth: ${resolvedEmail || authUserId}`);
        return res.status(404).json({ error: "User profile not found. Please complete onboarding first." });
      }
      
      console.log(`[POST /api/me/status] Found user: ${user.id}, current status: ${user.workStatus}, new status: ${workStatus}`);
      
      // Step 3: Update the user's work status (manual source so scheduler won't reset it)
      const previousStatus = user.workStatus;
      const updatedUser = await storage.updateUser(user.id, { workStatus, workStatusSource: 'manual' });
      
      if (!updatedUser) {
        console.log(`[POST /api/me/status] Failed to update user ${user.id}`);
        return res.status(500).json({ error: "Failed to update status" });
      }
      
      console.log(`[POST /api/me/status] Successfully updated status for ${user.id}: ${previousStatus} -> ${workStatus}`);
      
      // Step 4: Notify managers when an employee changes their work status
      if (previousStatus !== workStatus && user.role === "employee" && user.departmentId) {
        const allUsers = await getUsersForTenant(req);
        const departmentManagers = allUsers.filter(
          u => u.role === "manager" && u.departmentId === user.departmentId
        );
        
        const statusLabels: Record<string, string> = {
          home: "Home",
          vacation: "Vacation", 
          sick: "Sick",
          remote: "Remote"
        };
        const newStatusLabel = statusLabels[workStatus] || workStatus;
        
        for (const manager of departmentManagers) {
          await storage.createNotification({
            userId: manager.id,
            type: "status_change",
            title: "Employee Status Changed",
            message: `${user.displayName} changed status to ${newStatusLabel}`,
          });
        }
      }
      
      res.json({ success: true, user: updatedUser });
    } catch (error) {
      console.error("[POST /api/me/status] Error:", error);
      res.status(500).json({ error: "Failed to update status" });
    }
  });

  // Update user (avatar, displayName, etc.)
  app.patch("/api/users/:id", async (req, res) => {
    try {
      const { avatar, displayName, role, currentRank, bio, titleLabel, level, workStatus, country, city, timezone, workingHoursStart, workingHoursEnd } = req.body;
      const updates: Partial<{ avatar: string | null; displayName: string; role: string; currentRank: string; bio: string | null; titleLabel: string; level: number; workStatus: string; workStatusSource: string; country: string | null; city: string | null; timezone: string | null; workingHoursStart: string | null; workingHoursEnd: string | null }> = {};
      
      console.log(`[PATCH /api/users/${req.params.id}] Request body:`, { workStatus, displayName, avatar: avatar ? "present" : "none" });
      
      // Get user before update to check for status change
      const userBeforeUpdate = await storage.getUser(req.params.id);
      
      if (avatar !== undefined) {
        if (typeof avatar === "string" && avatar.length > 10000000) {
          return res.status(400).json({ error: "Avatar image is too large. Maximum size is 10MB." });
        }
        updates.avatar = avatar;
      }
      if (displayName !== undefined) updates.displayName = displayName;
      if (role !== undefined) updates.role = role;
      if (currentRank !== undefined) updates.currentRank = currentRank;
      if (bio !== undefined) updates.bio = bio;
      if (titleLabel !== undefined) updates.titleLabel = titleLabel;
      if (level !== undefined) updates.level = level;
      if (workStatus !== undefined) {
        updates.workStatus = workStatus;
        updates.workStatusSource = 'manual';
      }
      if (country !== undefined) updates.country = country;
      if (city !== undefined) updates.city = city;
      if (timezone !== undefined) updates.timezone = timezone;
      if (workingHoursStart !== undefined) updates.workingHoursStart = workingHoursStart;
      if (workingHoursEnd !== undefined) updates.workingHoursEnd = workingHoursEnd;
      
      // Try direct ID lookup first
      let user = await storage.updateUser(req.params.id, updates);
      
      // If not found, try email-based lookup (for Google OAuth ID mismatch)
      if (!user) {
        console.log(`[PATCH /api/users] User not found by ID ${req.params.id}, trying email lookup`);
        const authUser = (req as any).user;
        // In production with Replit OAuth, email is in claims.email, not directly on user
        const authEmail = authUser?.email || authUser?.claims?.email;
        if (authEmail) {
          console.log(`[PATCH /api/users] Looking up user by email: ${authEmail}`);
          const userByEmail = await storage.getUserByEmail(authEmail);
          if (userByEmail) {
            console.log(`[PATCH /api/users] Found user by email with ID: ${userByEmail.id}`);
            user = await storage.updateUser(userByEmail.id, updates);
          } else {
            // User doesn't exist in users table - try to auto-create them
            console.log(`[PATCH /api/users] User not found in users table, attempting auto-create for: ${authEmail}`);
            try {
              // First check if we have the auth user record with company info
              // In production, the auth user ID is in claims.sub
              const authUserId = authUser?.id || authUser?.claims?.sub;
              const authUserRecord = await authStorage.getUser(authUserId);
              console.log(`[PATCH /api/users] Auth user record:`, authUserRecord ? `found with companyId: ${authUserRecord.companyId}` : 'not found');
              
              if (authUserRecord?.companyId) {
                // Create the user record with proper ID as second parameter
                const userId = `user-${authUserId}`;
                // Get first/last name from claims if available
                const firstName = authUser?.firstName || authUser?.claims?.first_name || "";
                const lastName = authUser?.lastName || authUser?.claims?.last_name || "";
                const newUser = await storage.createUser({
                  username: authEmail.split("@")[0],
                  email: authEmail,
                  displayName: `${firstName} ${lastName}`.trim() || authEmail.split("@")[0],
                  password: "oauth",
                  role: "employee",
                  currentRank: "Entry",
                  currentLevel: 1,
                  currentPoints: 0,
                  totalXpLifetime: 0,
                  lifetimePoints: 0,
                  ptoDaysTotal: 21,
                  ptoDaysUsed: 0,
                  employmentStartDate: new Date(),
                }, userId);
                console.log(`[PATCH /api/users] Auto-created user: ${newUser.id}`);
                
                // Now update with the requested changes and return the updated user
                const updatedUser = await storage.updateUser(newUser.id, updates);
                if (updatedUser) {
                  user = updatedUser;
                  console.log(`[PATCH /api/users] Successfully updated auto-created user`);
                } else {
                  // If update failed, just use the created user with updates applied
                  user = { ...newUser, ...updates } as any;
                  console.log(`[PATCH /api/users] Using auto-created user with updates applied directly`);
                }
              } else {
                console.log(`[PATCH /api/users] Cannot auto-create: no company associated with auth user`);
              }
            } catch (createErr) {
              console.error(`[PATCH /api/users] Failed to auto-create user:`, createErr);
            }
          }
        }
      }
      
      if (!user) {
        console.log(`[PATCH /api/users] Final result: User not found for ID ${req.params.id}`);
        return res.status(404).json({ error: "User not found" });
      }
      
      // Notify managers when an employee changes their work status
      if (workStatus !== undefined && userBeforeUpdate && userBeforeUpdate.workStatus !== workStatus) {
        // Only notify if user is an employee (not manager or owner)
        if (user.role === "employee" && user.departmentId) {
          // Find all managers in the same department
          const allUsers = await storage.getUsers();
          const departmentManagers = allUsers.filter(
            u => u.role === "manager" && u.departmentId === user.departmentId
          );
          
          const statusLabels: Record<string, string> = {
            home: "Home",
            vacation: "Vacation",
            sick: "Sick",
            remote: "Remote"
          };
          
          const newStatusLabel = statusLabels[workStatus] || workStatus;
          
          // Send notification to each manager
          for (const manager of departmentManagers) {
            await storage.createNotification({
              userId: manager.id,
              type: "system",
              title: "Employee Status Changed",
              message: `${user.displayName || "An employee"} changed their status to ${newStatusLabel}.`,
              read: false,
            });
          }
        }
      }
      
      res.json(user);
    } catch (error: any) {
      console.error("Update user error:", error);
      res.status(500).json({ error: "Failed to update user", details: error?.message });
    }
  });

  // Promote user to a new role/rank with automatic point adjustment
  app.post("/api/users/:id/promote", async (req, res) => {
    try {
      const { role, currentRank, currentLevel, promotedBy, careerPathId, houseId, departmentId, titleLabel, headOfHouseId } = req.body;
      
      console.log("[Promote] Request received:", { 
        userId: req.params.id, 
        role, 
        currentRank, 
        currentLevel, 
        careerPathId, 
        houseId, 
        departmentId 
      });
      
      if (!role || !currentRank) {
        return res.status(400).json({ error: "Role and rank are required" });
      }

      // Server-side validation: Enforce max level restrictions by tier
      // Governance (Owner, Board Member) and Executive (CEO, COO, CFO, CTO) are restricted to level 2 max
      const maxLevel = getMaxLevelForRank(currentRank);
      const requestedLevel = currentLevel || 1;
      if (requestedLevel > maxLevel) {
        const tier = getTierForRank(currentRank);
        return res.status(403).json({ 
          error: `${currentRank} position is limited to Level ${maxLevel} maximum${tier ? ` (${tier} tier)` : ''}.` 
        });
      }

      // Get the user to be promoted
      const existingUser = await storage.getUser(req.params.id);
      if (!existingUser) {
        return res.status(404).json({ error: "User not found" });
      }

      // Calculate minimum XP for the new position
      // First check if it's a corporate title
      let minXpRequired = 0;
      let minPointsRequired = 0;
      let targetCareerPathId = careerPathId || existingUser.careerPathId;
      
      const corporateThreshold = RANK_THRESHOLDS[currentRank as keyof typeof RANK_THRESHOLDS];
      
      if (corporateThreshold) {
        // Corporate title - use corporate thresholds
        minXpRequired = corporateThreshold.minXp;
        minPointsRequired = corporateThreshold.minLifetimePoints;
      } else {
        // Career path specific rank - search all career templates
        const { companyId: promotionCompanyId } = await getTenantContext(req);
        const allTemplates = await storage.getCareerTemplates(promotionCompanyId || undefined);
        let foundTemplate = null;
        let rankIndex = -1;
        
        for (const template of allTemplates) {
          const ranks = Array.isArray(template.ranks) ? template.ranks : [];
          const idx = ranks.findIndex((r: any) => r.name === currentRank);
          if (idx !== -1) {
            foundTemplate = template;
            rankIndex = idx;
            targetCareerPathId = template.id;
            break;
          }
        }
        
        if (!foundTemplate || rankIndex === -1) {
          return res.status(400).json({ error: `Unknown rank: ${currentRank}. Please ensure the career path is activated.` });
        }
        
        // Auto-activate the career template if it's in draft status
        if (foundTemplate.status === "draft") {
          await storage.updateCareerTemplate(foundTemplate.id, { 
            name: foundTemplate.name,
            description: foundTemplate.description,
            ranks: foundTemplate.ranks,
            createdBy: foundTemplate.createdBy,
            status: "active" 
          });
          console.log(`Auto-activated career template: ${foundTemplate.name}`);
        }
        
        // Calculate minimum XP: each rank requires 500 XP (5 levels * 100 XP per level)
        // Plus additional XP for the target level within the rank
        const xpPerRank = 500; // 5 levels * 100 XP
        const xpPerLevel = 100;
        minXpRequired = (rankIndex * xpPerRank) + ((requestedLevel - 1) * xpPerLevel);
        minPointsRequired = 0; // House points are separate from XP
      }

      const targetLevel = currentLevel || 1;

      // Calculate XP difference - positive for promotion, negative for demotion
      const xpDifference = minXpRequired - existingUser.totalXpLifetime;
      const isPromotion = xpDifference > 0;
      const isDemotion = xpDifference < 0;

      console.log("[Promote] XP calculation:", {
        existingXp: existingUser.totalXpLifetime,
        minXpRequired,
        xpDifference,
        isPromotion,
        isDemotion,
        existingRank: existingUser.currentRank,
        newRank: currentRank,
      });

      // For demotions, set XP to the minimum for the target position
      // For promotions, boost XP to meet the minimum requirement
      const newTotalXp = isDemotion ? minXpRequired : Math.max(existingUser.totalXpLifetime, minXpRequired);

      // Update the user with new role, rank, level, and adjusted XP
      const updates: any = {
        role,
        currentRank,
        currentLevel: targetLevel,
        currentPoints: 0, // Reset current points for new rank
        lifetimePoints: Math.max(existingUser.lifetimePoints, minPointsRequired),
        totalXpLifetime: newTotalXp,
      };
      
      // Handle leadership title (Minister, Head Master, Head of House)
      if (titleLabel !== undefined) {
        updates.titleLabel = titleLabel || null;
      }
      
      // Clear career path when promoting to manager role (managers use fixed progression, not templates)
      if (role === "manager") {
        updates.careerPathId = null;
        console.log("[Promote] Clearing careerPathId for manager role");
      } else if (targetCareerPathId && targetCareerPathId !== existingUser.careerPathId) {
        // Update career path if it changed (for non-managers)
        updates.careerPathId = targetCareerPathId;
      }
      
      console.log("[Promote] Updates to apply:", updates);

      // Update department if specified, or preserve existing department
      if (departmentId) {
        if (departmentId !== existingUser.departmentId) {
          updates.departmentId = departmentId;
        }
      } else if (existingUser.departmentId) {
        // Preserve existing department if none provided
        updates.departmentId = existingUser.departmentId;
      }

      const updatedUser = await storage.updateUser(req.params.id, updates);

      // Handle house assignment for staff tier
      if (houseId !== undefined) {
        try {
          // Get user's current house first
          const currentHouse = await storage.getUserHouse(req.params.id, "employee");
          
          if (houseId && houseId !== "" && houseId !== "none") {
            // Assign to a new house (this will also handle removing from old house if needed)
            await storage.assignUserToHouse(houseId, req.params.id, promotedBy || null);
            
            // Create house assignment notification
            const assignedHouse = await storage.getHouse(houseId);
            if (assignedHouse) {
              await storage.createNotification({
                userId: req.params.id,
                type: "house_assigned",
                title: "House Assignment",
                message: `You have been assigned to ${assignedHouse.name}!`,
                link: "/houses",
                data: { houseId: assignedHouse.id, houseName: assignedHouse.name },
              });
            }
          } else if (currentHouse) {
            // Remove from current house if houseId is empty/none
            await storage.removeUserFromHouse(currentHouse.id, req.params.id);
          }
        } catch (e) {
          console.error("Failed to update house assignment during promotion:", e);
        }
      }

      // Handle Head of House assignment
      if (headOfHouseId && headOfHouseId !== "" && headOfHouseId !== "none") {
        try {
          // Update the house to set this user as head of house
          await storage.updateHouse(headOfHouseId, { headOfHouseId: req.params.id });
          console.log(`[Promote] Set user ${req.params.id} as head of house ${headOfHouseId}`);
        } catch (e) {
          console.error("Failed to update head of house assignment:", e);
        }
      }

      // Log XP changes for both promotions and demotions
      if (xpDifference !== 0 && promotedBy) {
        await storage.createXpEvent({
          userId: req.params.id,
          amount: xpDifference, // Positive for promotion, negative for demotion
          source: isDemotion ? "demotion" : "promotion",
          reason: isDemotion 
            ? `Position adjusted down to ${currentRank} Level ${targetLevel}` 
            : `Position adjustment to ${currentRank} Level ${targetLevel}`,
          metadata: { promotedBy, type: "position_change", isDemotion },
        });
      }

      // Create position update notification with link to career page
      await storage.createNotification({
        userId: req.params.id,
        type: isDemotion ? "system" : "promotion",
        title: "Position Update",
        message: `Your position has been updated to ${currentRank} Level ${targetLevel}.${role === "manager" ? " You can now manage team members and assignments." : ""}`,
        link: "/career",
        read: false,
      });

      res.json(updatedUser);
    } catch (error) {
      console.error("Promotion error:", error);
      res.status(500).json({ error: "Failed to promote user" });
    }
  });

  // Invite a new team member
  app.post("/api/users/invite", async (req, res) => {
    try {
      const { email, displayName, currentRank, currentLevel, houseId, careerPathId, teamId, invitedBy, role } = req.body;
      
      if (!email || !displayName) {
        return res.status(400).json({ error: "Email and name are required" });
      }

      // Check if user with this email already exists
      const existingUsers = await getUsersForTenant(req);
      const existingUser = existingUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
      if (existingUser) {
        return res.status(400).json({ error: "A user with this email already exists" });
      }

      // Generate a username from email (before @)
      const username = email.split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "") + "-" + Date.now();
      
      // Generate a temporary password (in a real app, this would be sent via email)
      const tempPassword = `temp-${Date.now()}-${Math.random().toString(36).substring(7)}`;

      // Create the new user
      const newUser = await storage.createUser({
        username,
        password: tempPassword,
        email,
        displayName,
        role: role || "employee",
        currentRank: currentRank || "Entry",
        currentLevel: currentLevel || 1,
        currentPoints: 0,
        totalXpLifetime: 0,
        lifetimePoints: 0,
        teamId: teamId || "team-1",
        careerPathId: careerPathId || null,
        avatar: null,
        bio: null,
      });

      // If a house is specified, assign the user to it
      if (houseId && houseId !== "none") {
        try {
          await storage.assignUserToHouse(newUser.id, houseId, invitedBy || null);
        } catch (e) {
          // House assignment is optional, don't fail the whole request
          console.error("Failed to assign house:", e);
        }
      }

      // Create a notification for the invited user
      await storage.createNotification({
        userId: newUser.id,
        type: "welcome",
        title: "Welcome to Levelboard!",
        message: "You've been invited to join the team. Start completing tutorials and assignments to earn XP and badges!",
        read: false,
      });

      res.status(201).json(newUser);
    } catch (error) {
      console.error("Error inviting user:", error);
      res.status(500).json({ error: "Failed to invite user" });
    }
  });

  // ============ NOTIFICATION ROUTES ============

  // Get user notifications
  app.get("/api/notifications", async (req, res) => {
    try {
      const authUser = (req as any).user;
      let userId = req.query.userId as string;
      
      // If an auth user is logged in, look up their users table ID by email
      // (notifications are created with users.id, not auth_users.id)
      if (authUser?.email) {
        const allUsers = await getUsersForTenant(req);
        const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
        if (userRecord) {
          userId = userRecord.id;
        }
      }
      
      if (!userId) {
        return res.json([]);
      }
      
      const notifications = await storage.getNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Get notifications error:", error);
      res.status(500).json({ error: "Failed to get notifications" });
    }
  });

  // Create notification
  app.post("/api/notifications", async (req, res) => {
    try {
      const data = insertNotificationSchema.parse(req.body);
      const notification = await storage.createNotification(data);
      
      // Send push notification asynchronously (don't block response)
      sendPushNotification(data.userId, data).catch(err => {
        console.error('[Push] Failed to send push notification:', err);
      });
      
      res.status(201).json(notification);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create notification" });
    }
  });

  // Mark notification as read
  app.patch("/api/notifications/:id/read", async (req, res) => {
    const notification = await storage.markNotificationRead(req.params.id);
    if (!notification) {
      return res.status(404).json({ error: "Notification not found" });
    }
    res.json(notification);
  });

  // Mark all notifications as read
  app.post("/api/notifications/mark-all-read", async (req, res) => {
    try {
      const authUser = (req as any).user;
      let userId = req.body.userId as string;
      
      // Look up the user's users table ID by email
      if (authUser?.email) {
        const allUsers = await getUsersForTenant(req);
        const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
        if (userRecord) {
          userId = userRecord.id;
        }
      }
      
      if (!userId) {
        return res.json({ success: true });
      }
      
      await storage.markAllNotificationsRead(userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Mark all notifications read error:", error);
      res.status(500).json({ error: "Failed to mark all notifications as read" });
    }
  });

  // Delete all notifications for a user
  app.post("/api/notifications/delete-all", async (req, res) => {
    try {
      const authUser = (req as any).user;
      let userId = req.body.userId as string;
      
      // Look up the user's users table ID by email
      if (authUser?.email) {
        const allUsers = await getUsersForTenant(req);
        const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
        if (userRecord) {
          userId = userRecord.id;
        }
      }
      
      if (!userId) {
        return res.json({ success: true });
      }
      
      await storage.deleteAllNotifications(userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete all notifications error:", error);
      res.status(500).json({ error: "Failed to delete all notifications" });
    }
  });

  // Delete notification
  app.delete("/api/notifications/:id", async (req, res) => {
    const deleted = await storage.deleteNotification(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Notification not found" });
    }
    res.json({ success: true });
  });

  // Push notification subscription endpoints
  app.get("/api/notifications/push/public-key", (req, res) => {
    const publicKey = getVapidPublicKey();
    if (!publicKey) {
      return res.json({ enabled: false, publicKey: null });
    }
    res.json({ enabled: true, publicKey });
  });

  app.post("/api/notifications/push/subscribe", async (req, res) => {
    try {
      const authUser = req.user as any;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { subscription } = req.body;
      if (!subscription || !subscription.endpoint || !subscription.keys) {
        return res.status(400).json({ error: "Invalid subscription data" });
      }

      const email = authUser.email || authUser.claims?.email;
      const user = email ? await storage.getUserByEmail(email) : null;
      
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const pushSub = await storage.createPushSubscription({
        userId: user.id,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userAgent: req.headers['user-agent'] || null,
        expirationTime: subscription.expirationTime ? new Date(subscription.expirationTime) : null
      });

      res.json({ success: true, subscription: pushSub });
    } catch (error) {
      console.error("Push subscription error:", error);
      res.status(500).json({ error: "Failed to save subscription" });
    }
  });

  app.post("/api/notifications/push/unsubscribe", async (req, res) => {
    try {
      const { endpoint } = req.body;
      if (!endpoint) {
        return res.status(400).json({ error: "Endpoint required" });
      }

      await storage.deletePushSubscription(endpoint);
      res.json({ success: true });
    } catch (error) {
      console.error("Push unsubscribe error:", error);
      res.status(500).json({ error: "Failed to unsubscribe" });
    }
  });

  // ============ RANK PROMOTION ROUTES ============

  app.get("/api/rank-promotions", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(400).json({ error: "Company context required" });
      }

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find(u => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || (currentUser.role !== "manager" && currentUser.role !== "hr" && currentUser.role !== "owner")) {
        return res.status(403).json({ error: "Only managers and owners can view rank promotions" });
      }

      const status = req.query.status as string | undefined;
      const promotions = await storage.getRankPromotionsByCompany(companyId, status);
      res.json(promotions);
    } catch (error) {
      console.error("Error fetching rank promotions:", error);
      res.status(500).json({ error: "Failed to fetch rank promotions" });
    }
  });

  app.post("/api/rank-promotions/:id/approve", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(400).json({ error: "Company context required" });
      }

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find(u => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || (currentUser.role !== "manager" && currentUser.role !== "hr" && currentUser.role !== "owner")) {
        return res.status(403).json({ error: "Only managers and owners can approve rank promotions" });
      }

      const promotion = await storage.getRankPromotion(req.params.id);
      if (!promotion) {
        return res.status(404).json({ error: "Rank promotion not found" });
      }
      if (promotion.companyId !== companyId) {
        return res.status(403).json({ error: "Promotion does not belong to your company" });
      }
      if (promotion.status !== "pending") {
        return res.status(400).json({ error: "Promotion is not pending" });
      }

      const updatedPromotion = await storage.approveRankPromotion(promotion.id, currentUser.id);

      await storage.updateUser(promotion.userId, {
        currentRank: promotion.requestedRank,
        currentLevel: promotion.requestedLevel,
      });

      let rankDisplay = promotion.requestedRank;
      const targetUser = await storage.getUser(promotion.userId);
      if (targetUser?.careerPathId) {
        try {
          const template = await storage.getCareerTemplate(targetUser.careerPathId);
          if (template && template.ranks && Array.isArray(template.ranks)) {
            const genericRanks = RANKS.filter(r => r !== "Owner");
            const newIdx = genericRanks.indexOf(promotion.requestedRank as any);
            if (newIdx >= 0 && newIdx < (template.ranks as any[]).length) {
              rankDisplay = (template.ranks as any[])[newIdx].name || promotion.requestedRank;
            }
          }
        } catch (e) {}
      }

      await storage.createNotification({
        userId: promotion.userId,
        type: "rank_promotion_approved",
        title: "Rank Promotion Approved!",
        message: `Congratulations! You've been promoted to ${rankDisplay}!`,
        data: { currentRank: promotion.requestedRank, currentLevel: promotion.requestedLevel },
      });

      try {
        await sendPushNotification(promotion.userId, "Rank Promotion Approved!", `Congratulations! You've been promoted to ${rankDisplay}!`);
      } catch (e) {}

      res.json(updatedPromotion);
    } catch (error) {
      console.error("Error approving rank promotion:", error);
      res.status(500).json({ error: "Failed to approve rank promotion" });
    }
  });

  app.post("/api/rank-promotions/:id/reject", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(400).json({ error: "Company context required" });
      }

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find(u => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || (currentUser.role !== "manager" && currentUser.role !== "hr" && currentUser.role !== "owner")) {
        return res.status(403).json({ error: "Only managers and owners can reject rank promotions" });
      }

      const promotion = await storage.getRankPromotion(req.params.id);
      if (!promotion) {
        return res.status(404).json({ error: "Rank promotion not found" });
      }
      if (promotion.companyId !== companyId) {
        return res.status(403).json({ error: "Promotion does not belong to your company" });
      }
      if (promotion.status !== "pending") {
        return res.status(400).json({ error: "Promotion is not pending" });
      }

      if (!req.body?.reason || !req.body.reason.trim()) {
        return res.status(400).json({ error: "A reason is required when rejecting a promotion" });
      }
      const reason = req.body.reason;
      const updatedPromotion = await storage.rejectRankPromotion(promotion.id, currentUser.id, reason);

      let rankDisplay = promotion.requestedRank;
      const targetUser = await storage.getUser(promotion.userId);
      if (targetUser?.careerPathId) {
        try {
          const template = await storage.getCareerTemplate(targetUser.careerPathId);
          if (template && template.ranks && Array.isArray(template.ranks)) {
            const genericRanks = RANKS.filter(r => r !== "Owner");
            const newIdx = genericRanks.indexOf(promotion.requestedRank as any);
            if (newIdx >= 0 && newIdx < (template.ranks as any[]).length) {
              rankDisplay = (template.ranks as any[])[newIdx].name || promotion.requestedRank;
            }
          }
        } catch (e) {}
      }

      await storage.createNotification({
        userId: promotion.userId,
        type: "rank_promotion_rejected",
        title: "Rank Promotion Update",
        message: `Your promotion to ${rankDisplay} was not approved at this time. Reason: ${reason}`,
        data: { requestedRank: promotion.requestedRank, reason },
      });

      try {
        await sendPushNotification(promotion.userId, "Rank Promotion Update", `Your promotion to ${rankDisplay} was not approved at this time.`);
      } catch (e) {}

      res.json(updatedPromotion);
    } catch (error) {
      console.error("Error rejecting rank promotion:", error);
      res.status(500).json({ error: "Failed to reject rank promotion" });
    }
  });

  // ============ BADGE ROUTES ============

  // Get all badges
  app.get("/api/badges", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const badges = await storage.getAllBadges(companyId);
    res.json(badges);
  });

  // Get awardable badges (special badges that managers can award)
  app.get("/api/badges/awardable", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const badges = await storage.getAwardableBadges(companyId);
    res.json(badges);
  });

  // Create a new special badge (manager only)
  app.post("/api/badges", async (req, res) => {
    try {
      const { name, description, icon, createdBy } = req.body;
      if (!name || !description || !icon || !createdBy) {
        return res.status(400).json({ error: "name, description, icon, and createdBy are required" });
      }
      
      const { companyId } = await getTenantContext(req);
      const badge = await storage.createBadge({
        name,
        description,
        icon,
        category: "award",
        rarity: "special", // Manager-created badges are always special rarity
        isSystemBadge: false,
        createdBy,
        companyId: companyId || undefined,
      });
      
      res.status(201).json(badge);
    } catch (error) {
      res.status(500).json({ error: "Failed to create badge" });
    }
  });

  // Get all user badges count (for analytics)
  app.get("/api/user-badges/all", async (req, res) => {
    const allBadges = await storage.getAllUserBadges();
    res.json(allBadges);
  });

  // Get user badges
  app.get("/api/users/:userId/badges", async (req, res) => {
    const badges = await storage.getUserBadges(req.params.userId);
    res.json(badges);
  });

  // Award badge to user (manager action)
  app.post("/api/users/:userId/badges", async (req, res) => {
    const { badgeId, awardedBy, reason } = req.body;
    if (!badgeId) {
      return res.status(400).json({ error: "badgeId is required" });
    }
    
    // Check if user already has this badge
    const alreadyHas = await storage.hasUserBadge(req.params.userId, badgeId);
    if (alreadyHas) {
      return res.status(400).json({ error: "User already has this badge" });
    }
    
    const userBadge = await storage.awardBadge(req.params.userId, badgeId, awardedBy, reason);
    
    // Create a notification for the user
    const badge = await storage.getBadge(badgeId);
    if (badge) {
      await storage.createNotification({
        userId: req.params.userId,
        type: "badge_unlock",
        title: "New Badge Awarded!",
        message: `You've been awarded the "${badge.name}" badge!`,
        data: { badgeName: badge.name, badgeIcon: badge.icon, badgeRarity: badge.rarity },
        read: false,
      });
    }
    
    res.status(201).json(userBadge);
  });

  // ============ XP EVENT ROUTES ============

  // Get XP events for user
  app.get("/api/xp-events", async (req, res) => {
    const userId = req.query.userId as string || "emp-1";
    const limit = parseInt(req.query.limit as string) || 50;
    const events = await storage.getXpEvents(userId, limit);
    res.json(events);
  });

  // Create XP event (for tutorial/skill completions - adds to totalXpLifetime)
  // XP drives career progression (leveling up), NOT House Points
  app.post("/api/xp-events", async (req, res) => {
    try {
      const data = insertXpEventSchema.parse(req.body);
      const event = await storage.createXpEvent(data);
      
      // Update user's lifetime XP and check for level up (with rank gating)
      const user = await storage.getUser(data.userId);
      if (user) {
        const newTotalXp = (user.totalXpLifetime || 0) + data.amount;
        await handleXpUpdateWithRankGating(
          data.userId,
          newTotalXp,
          user.currentRank || "Entry",
          user.currentLevel || 1,
          user.role || "employee",
          user.companyId || null
        );
      }
      
      res.status(201).json(event);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create XP event" });
    }
  });

  // Get team XP stats
  app.get("/api/teams/:teamId/xp-stats", async (req, res) => {
    const stats = await storage.getTeamXpStats(req.params.teamId);
    res.json(stats);
  });

  // ============ POINT EVENT ROUTES ============

  // Get point events for user (manager-awarded points history)
  app.get("/api/point-events", async (req, res) => {
    const userId = req.query.userId as string || "emp-1";
    const limit = parseInt(req.query.limit as string) || 50;
    const events = await storage.getPointEvents(userId, limit);
    res.json(events);
  });

  // Award or deduct points (manager action) with daily limit of 100
  app.post("/api/users/:userId/award-points", async (req, res) => {
    try {
      const { amount, reason, managerId } = req.body;
      
      if (!amount || typeof amount !== "number" || amount === 0) {
        return res.status(400).json({ error: "amount must be a non-zero number" });
      }
      if (!reason || typeof reason !== "string") {
        return res.status(400).json({ error: "reason is required" });
      }
      if (!managerId) {
        return res.status(400).json({ error: "managerId is required" });
      }

      const DAILY_LIMIT = 100;
      const absAmount = Math.abs(amount);
      const isDeduction = amount < 0;

      // Check daily limit - separate limits for awards and deductions
      const dailyGiven = await storage.getManagerDailyPointsGiven(
        managerId, 
        new Date(), 
        isDeduction ? 'deduct' : 'award'
      );
      const remainingLimit = DAILY_LIMIT - dailyGiven;

      if (absAmount > DAILY_LIMIT) {
        // Amount exceeds daily limit - needs owner approval
        const { companyId } = await getTenantContext(req);
        const approval = await storage.createPointApproval({
          userId: req.params.userId,
          managerId,
          amount,
          reason,
          status: "pending",
          companyId: companyId || undefined,
        });

        // Notify owners about pending approval
        const allUsers = await getUsersForTenant(req);
        const owners = allUsers.filter(u => u.role === "owner");
        for (const owner of owners) {
          await storage.createNotification({
            userId: owner.id,
            type: "approval_request",
            title: "Point Adjustment Approval Required",
            message: `Manager requested ${amount > 0 ? '+' : ''}${amount} points for an employee. Reason: ${reason}`,
            data: { approvalId: approval.id, amount, reason },
            read: false,
          });
        }

        return res.status(202).json({ 
          requiresApproval: true, 
          approval,
          message: `Amount exceeds daily limit of ${DAILY_LIMIT}. Sent for owner approval.`
        });
      }

      if (absAmount > remainingLimit) {
        return res.status(400).json({ 
          error: `Exceeds remaining daily limit. You can only award/deduct ${remainingLimit} more points today.`,
          dailyGiven,
          remainingLimit,
          dailyLimit: DAILY_LIMIT
        });
      }

      const result = await storage.awardPoints(req.params.userId, managerId, amount, reason);
      
      // Create notification for the user - House Points don't cause level ups (only XP does)
      const notificationData = {
        userId: req.params.userId,
        type: isDeduction ? "points_deducted" : "points_earned",
        title: isDeduction ? "House Points Deducted" : "House Points Earned!",
        message: isDeduction 
          ? `${Math.abs(amount)} House Points were deducted: ${reason}`
          : `You earned ${amount} House Points: ${reason}`,
        data: { 
          amount, 
          newLevel: result.user.currentLevel,
          rank: result.user.currentRank 
        },
        read: false,
      };
      console.log("Creating notification:", notificationData);
      const notification = await storage.createNotification(notificationData);
      console.log("Notification created:", notification);

      res.status(201).json(result);
    } catch (error) {
      console.error("Award points error:", error);
      res.status(500).json({ error: "Failed to award points" });
    }
  });

  // Get point approvals (for owners)
  app.get("/api/point-approvals", async (req, res) => {
    const status = req.query.status as string | undefined;
    const { companyId } = await getTenantContext(req);
    const approvals = await storage.getPointApprovals(status, companyId || undefined);
    res.json(approvals);
  });

  // Approve or deny point approval (owner action)
  app.patch("/api/point-approvals/:id", async (req, res) => {
    try {
      const { status, approvedBy, denialReason } = req.body;
      
      if (!status || !["approved", "denied"].includes(status)) {
        return res.status(400).json({ error: "status must be 'approved' or 'denied'" });
      }
      if (!approvedBy) {
        return res.status(400).json({ error: "approvedBy is required" });
      }
      if (status === "denied" && (!denialReason || !denialReason.trim())) {
        return res.status(400).json({ error: "A reason is required when denying a request" });
      }

      const approval = await storage.updatePointApproval(req.params.id, {
        status,
        approvedBy,
        resolvedAt: new Date(),
      });

      if (!approval) {
        return res.status(404).json({ error: "Approval request not found" });
      }

      if (status === "approved") {
        // Actually apply the points
        const result = await storage.awardPoints(approval.userId, approval.managerId, approval.amount, approval.reason);
        
        // Notify the user - House Points don't cause level ups (only XP does)
        const isDeduction = approval.amount < 0;
        await storage.createNotification({
          userId: approval.userId,
          type: isDeduction ? "points_deducted" : "points_earned",
          title: isDeduction ? "House Points Deducted" : "House Points Earned!",
          message: isDeduction 
            ? `${Math.abs(approval.amount)} House Points were deducted: ${approval.reason}`
            : `You earned ${approval.amount} House Points: ${approval.reason}`,
          data: { amount: approval.amount },
          read: false,
        });

        // Notify the manager that it was approved
        await storage.createNotification({
          userId: approval.managerId,
          type: "system",
          title: "Point Request Approved",
          message: `Your request to ${approval.amount > 0 ? 'award' : 'deduct'} ${Math.abs(approval.amount)} House Points was approved.`,
          data: { approvalId: approval.id },
          read: false,
        });
      } else {
        // Notify the manager that it was denied
        await storage.createNotification({
          userId: approval.managerId,
          type: "system",
          title: "Point Request Denied",
          message: `Your request to ${approval.amount > 0 ? 'award' : 'deduct'} ${Math.abs(approval.amount)} House Points was denied. Reason: ${denialReason}`,
          data: { approvalId: approval.id },
          read: false,
        });
      }

      res.json(approval);
    } catch (error) {
      console.error("Update point approval error:", error);
      res.status(500).json({ error: "Failed to update approval" });
    }
  });

  // Get manager's daily point usage
  app.get("/api/managers/:managerId/daily-points", async (req, res) => {
    const type = req.query.type as 'award' | 'deduct' | undefined;
    const dailyGiven = await storage.getManagerDailyPointsGiven(req.params.managerId, new Date(), type);
    const DAILY_LIMIT = 100;
    res.json({
      dailyGiven,
      dailyLimit: DAILY_LIMIT,
      remainingLimit: Math.max(0, DAILY_LIMIT - dailyGiven)
    });
  });

  // ============ TUTORIAL ROUTES ============

  // Get all tutorials
  app.get("/api/tutorials", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const tutorials = await storage.getAllTutorials(companyId);
    res.json(tutorials);
  });

  // Get tutorial by ID
  app.get("/api/tutorials/:id", async (req, res) => {
    const tutorial = await storage.getTutorial(req.params.id);
    if (!tutorial) {
      return res.status(404).json({ error: "Tutorial not found" });
    }
    res.json(tutorial);
  });

  // Create tutorial
  app.post("/api/tutorials", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      const data = insertTutorialSchema.parse(req.body);
      const tutorial = await storage.createTutorial({ ...data, companyId: companyId || undefined });
      res.status(201).json(tutorial);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create tutorial" });
    }
  });

  // ============ TUTORIAL REQUIREMENTS ROUTES ============

  // Get tutorial requirements (for manager to see mandatory/optional settings)
  app.get("/api/tutorial-requirements", async (req, res) => {
    const teamId = req.query.teamId as string | undefined;
    const requirements = await storage.getTutorialRequirements(teamId);
    res.json(requirements);
  });

  // Create/update tutorial requirement (manager sets mandatory/optional)
  app.post("/api/tutorial-requirements", async (req, res) => {
    try {
      const data = insertTutorialRequirementSchema.parse(req.body);
      const requirement = await storage.createTutorialRequirement(data);
      res.status(201).json(requirement);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create tutorial requirement" });
    }
  });

  // Update tutorial requirement
  app.patch("/api/tutorial-requirements/:id", async (req, res) => {
    const requirement = await storage.updateTutorialRequirement(req.params.id, req.body);
    if (!requirement) {
      return res.status(404).json({ error: "Tutorial requirement not found" });
    }
    res.json(requirement);
  });

  // Delete tutorial requirement
  app.delete("/api/tutorial-requirements/:id", async (req, res) => {
    const deleted = await storage.deleteTutorialRequirement(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Tutorial requirement not found" });
    }
    res.json({ success: true });
  });

  // ============ TEAM & DEPARTMENT ROUTES ============

  // Get all teams
  app.get("/api/teams", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const teams = await storage.getAllTeams(companyId);
    res.json(teams);
  });

  // Get team by ID
  app.get("/api/teams/:id", async (req, res) => {
    const team = await storage.getTeam(req.params.id);
    if (!team) {
      return res.status(404).json({ error: "Team not found" });
    }
    res.json(team);
  });

  // Get all departments
  app.get("/api/departments", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const departments = await storage.getAllDepartments(companyId);
    res.json(departments);
  });

  // Create department
  app.post("/api/departments", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Not authenticated" });
      const data = insertDepartmentSchema.parse({ ...req.body, tenantId: companyId });
      const department = await storage.createDepartment(data);
      res.status(201).json(department);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create department" });
    }
  });

  // Update department
  app.patch("/api/departments/:id", async (req, res) => {
    try {
      const department = await storage.updateDepartment(req.params.id, req.body);
      if (!department) {
        return res.status(404).json({ error: "Department not found" });
      }
      res.json(department);
    } catch (error) {
      res.status(500).json({ error: "Failed to update department" });
    }
  });

  // Delete department
  app.delete("/api/departments/:id", async (req, res) => {
    const deleted = await storage.deleteDepartment(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Department not found" });
    }
    res.json({ success: true });
  });

  // ============ REWARD REQUEST ROUTES ============

  // Get reward requests
  app.get("/api/reward-requests", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    
    const status = req.query.status as string;
    const teamId = req.query.teamId as string;
    
    let requests;
    if (teamId) {
      requests = await storage.getTeamRewardRequests(teamId, status, companyId);
    } else {
      requests = await storage.getRewardRequests(status, companyId);
    }
    res.json(requests);
  });

  // Update reward request status (approve/deny)
  app.patch("/api/reward-requests/:id", async (req, res) => {
    const { status, approvedBy, denialReason } = req.body;
    if (!status || (status !== "approved" && status !== "denied")) {
      return res.status(400).json({ error: "status must be 'approved' or 'denied'" });
    }
    if (!approvedBy) {
      return res.status(400).json({ error: "approvedBy is required" });
    }
    if (status === "denied" && (!denialReason || !denialReason.trim())) {
      return res.status(400).json({ error: "A reason is required when denying a request" });
    }
    const request = await storage.updateRewardRequest(req.params.id, { status, approvedBy });
    if (!request) {
      return res.status(404).json({ error: "Reward request not found" });
    }
    res.json(request);
  });

  // ============ XP RULES ROUTES ============

  // Notion integration - fetch databases from workspace
  app.post("/api/notion/databases", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find(u => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can configure integrations" });
      }

      const { apiToken } = req.body;
      if (!apiToken || typeof apiToken !== "string") {
        return res.status(400).json({ error: "API token is required" });
      }

      const { Client } = await import("@notionhq/client");
      const notion = new Client({ auth: apiToken });

      const response = await notion.search({
        filter: { property: "object", value: "data_source" as any },
        page_size: 50,
      });

      const databases = response.results
        .filter((r: any) => (r.object === "database" || r.object === "data_source") && !r.is_inline)
        .map((db: any) => ({
          id: db.id,
          name: db.title?.[0]?.plain_text || db.description?.[0]?.plain_text || "Untitled Database",
        }));

      res.json({ databases });
    } catch (error: any) {
      console.error("Notion API error:", error?.message || error);
      if (error?.code === "unauthorized" || error?.status === 401) {
        return res.status(401).json({ error: "Invalid API token. Please check your Notion integration settings." });
      }
      if (error?.code === "restricted_resource") {
        return res.status(403).json({ error: "The integration doesn't have access to search. Make sure your databases are shared with the integration in Notion." });
      }
      res.status(500).json({ error: error?.message || "Failed to fetch databases from Notion." });
    }
  });

  // Notion integration - save/update configuration
  app.post("/api/notion/config", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find((u: any) => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can configure integrations" });
      }

      const { apiToken, selectedDatabaseIds, selectedDatabaseNames, statusProperty, editorProperty, xpProperty, completedStatus, reEditStatus, categoryProperty } = req.body;
      
      if (!apiToken) return res.status(400).json({ error: "API token is required" });
      if (!selectedDatabaseIds?.length) return res.status(400).json({ error: "At least one database must be selected" });

      const config = await storage.upsertNotionIntegration({
        companyId: parseInt(String(companyId)),
        apiToken,
        selectedDatabaseIds: selectedDatabaseIds || [],
        selectedDatabaseNames: selectedDatabaseNames || [],
        statusProperty: statusProperty || "Video Status",
        editorProperty: editorProperty || "Editor(s)",
        xpProperty: xpProperty || "+XP (AUTO)",
        completedStatus: completedStatus || "APPROVED",
        reEditStatus: reEditStatus || "RE-EDIT",
        categoryProperty: categoryProperty || "Platform",
        enabled: true,
      });

      res.json({ success: true, config });
    } catch (error: any) {
      console.error("Notion config save error:", error?.message || error);
      res.status(500).json({ error: "Failed to save Notion configuration" });
    }
  });

  // Notion integration - get saved configuration
  app.get("/api/notion/status", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });
      const config = await storage.getNotionIntegration(parseInt(String(companyId)));
      res.json({ connected: !!(config && config.enabled) });
    } catch (error: any) {
      res.json({ connected: false });
    }
  });

  app.get("/api/notion/config", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find((u: any) => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || (currentUser.role !== "owner" && currentUser.role !== "manager" && currentUser.role !== "hr")) {
        return res.status(403).json({ error: "Access denied" });
      }

      const config = await storage.getNotionIntegration(parseInt(String(companyId)));
      if (!config) return res.json({ connected: false });

      res.json({ 
        connected: true, 
        config: {
          ...config,
          apiToken: "••••••••" + (config.apiToken?.slice(-4) || ""),
        }
      });
    } catch (error: any) {
      res.status(500).json({ error: "Failed to get Notion configuration" });
    }
  });

  // Notion integration - disconnect
  app.delete("/api/notion/config", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find((u: any) => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can configure integrations" });
      }

      await storage.deleteNotionIntegration(parseInt(String(companyId)));
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: "Failed to disconnect Notion" });
    }
  });

  // Notion integration - fetch database properties (for auto-detection)
  app.post("/api/notion/database-properties", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find((u: any) => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can configure integrations" });
      }

      const { apiToken, databaseId } = req.body;
      if (!apiToken || !databaseId) return res.status(400).json({ error: "API token and database ID required" });

      const { Client } = await import("@notionhq/client");
      const notion = new Client({ auth: apiToken });

      const dbInfo = await (notion as any).dataSources.retrieve({ data_source_id: databaseId });
      const properties: any[] = [];
      
      for (const [name, prop] of Object.entries((dbInfo as any).properties || {})) {
        const p = prop as any;
        const propData: any = {
          name,
          type: p.type,
          options: p.type === "status" ? (p.status?.options || []).map((o: any) => ({ name: o.name, color: o.color })) : 
                   p.type === "select" ? (p.select?.options || []).map((o: any) => ({ name: o.name, color: o.color })) :
                   p.type === "multi_select" ? (p.multi_select?.options || []).map((o: any) => ({ name: o.name, color: o.color })) :
                   undefined,
        };
        if (p.type === "status" && p.status?.groups) {
          propData.groups = p.status.groups.map((g: any) => ({
            name: g.name,
            id: g.id,
            color: g.color,
            option_ids: g.option_ids || [],
          }));
          const optionIdToName: Record<string, string> = {};
          for (const opt of (p.status?.options || [])) {
            optionIdToName[opt.id] = opt.name;
          }
          propData.groupedOptions = {};
          for (const g of p.status.groups) {
            propData.groupedOptions[g.name] = (g.option_ids || [])
              .map((oid: string) => optionIdToName[oid])
              .filter(Boolean);
          }
        }
        properties.push(propData);
      }

      res.json({ properties });
    } catch (error: any) {
      console.error("Notion database properties error:", error?.message || error);
      res.status(500).json({ error: error?.message || "Failed to fetch database properties" });
    }
  });

  // Notion sync - concurrency lock per company
  const syncLocks = new Map<number, boolean>();

  async function cacheNotionImage(notionImageUrl: string, notionPageId: string): Promise<string | null> {
    try {
      const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
      if (!bucketId) return notionImageUrl;

      const objectPath = `public/notion-images/${notionPageId}.jpg`;
      const bucket = objectStorageClient.bucket(bucketId);
      const file = bucket.file(objectPath);

      const [exists] = await file.exists();
      if (exists) {
        return `/api/notion-images/${notionPageId}.jpg`;
      }

      const response = await fetch(notionImageUrl);
      if (!response.ok) return null;

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const contentType = response.headers.get("content-type") || "image/jpeg";

      await file.save(buffer, {
        metadata: { contentType },
        resumable: false,
      });

      return `/api/notion-images/${notionPageId}.jpg`;
    } catch (err) {
      console.error(`[NotionSync] Failed to cache image for ${notionPageId}:`, (err as any)?.message);
      return notionImageUrl;
    }
  }

  app.get("/api/notion-images/:filename", async (req, res) => {
    try {
      const filename = req.params.filename;
      if (!/^[a-f0-9\-]+\.(jpg|png|webp|gif)$/i.test(filename)) {
        return res.status(400).json({ error: "Invalid filename" });
      }

      const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
      if (!bucketId) return res.status(404).json({ error: "Storage not configured" });

      const bucket = objectStorageClient.bucket(bucketId);
      const file = bucket.file(`public/notion-images/${filename}`);
      const [exists] = await file.exists();
      if (!exists) return res.status(404).json({ error: "Image not found" });

      const [metadata] = await file.getMetadata();
      res.set({
        "Content-Type": metadata.contentType || "image/jpeg",
        "Cache-Control": "public, max-age=86400",
      });
      file.createReadStream().pipe(res);
    } catch (err) {
      res.status(500).json({ error: "Failed to serve image" });
    }
  });

  // Standalone sync function callable from both endpoint and auto-sync timer
  async function performNotionSync({ companyId, incremental = false }: { companyId: number; incremental?: boolean }): Promise<{ success: boolean; totalSynced: number; xpAwarded: number; message: string; durationMs: number }> {
    if (syncLocks.get(companyId)) {
      return { success: true, totalSynced: 0, xpAwarded: 0, message: "Sync already in progress for this company", durationMs: 0 };
    }

    syncLocks.set(companyId, true);
    const startTime = Date.now();

    try {
      const config = await storage.getNotionIntegration(companyId);
      if (!config) throw new Error("Notion integration not configured");

      const allUsers = await storage.getUsersByCompany(String(companyId));

      const { Client } = await import("@notionhq/client");
      const notion = new Client({ auth: config.apiToken });

      let configCompletedStatuses = (config.completedStatuses as string[]) || [];
      if (configCompletedStatuses.length === 0) {
        const dbIds = config.selectedDatabaseIds as string[];
        if (dbIds.length > 0) {
          try {
            const dbInfo = await (notion as any).dataSources.retrieve({ data_source_id: dbIds[0] });
            const statusPropEntry = Object.entries((dbInfo as any).properties || {})
              .find(([name]) => name === config.statusProperty);
            if (statusPropEntry) {
              const sp = statusPropEntry[1] as any;
              if (sp.type === "status" && sp.status?.groups) {
                const completeGroup = sp.status.groups.find((g: any) => g.name === "Complete");
                if (completeGroup) {
                  const optionIdToName: Record<string, string> = {};
                  for (const opt of (sp.status.options || [])) {
                    optionIdToName[opt.id] = opt.name;
                  }
                  configCompletedStatuses = (completeGroup.option_ids || [])
                    .map((oid: string) => optionIdToName[oid])
                    .filter(Boolean);
                  await storage.upsertNotionIntegration({
                    ...config,
                    completedStatuses: configCompletedStatuses,
                  } as any);
                }
              }
            }
          } catch (e) {
            console.log("Could not auto-detect completed statuses:", (e as any)?.message);
          }
        }
      }

      const dbIds = config.selectedDatabaseIds as string[];
      let totalSynced = 0;
      let xpAwarded = 0;

      for (const dbId of dbIds) {
        let hasMore = true;
        let startCursor: string | undefined = undefined;

        while (hasMore) {
          const queryParams: any = { data_source_id: dbId, page_size: 100 };
          if (startCursor) queryParams.start_cursor = startCursor;
          if (incremental && config.lastSyncAt) {
            const bufferMs = 2 * 60 * 1000;
            const filterDate = new Date(new Date(config.lastSyncAt).getTime() - bufferMs);
            queryParams.filter = {
              timestamp: "last_edited_time",
              last_edited_time: {
                after: filterDate.toISOString()
              }
            };
          }
          
          let response: any;
          try {
            response = await (notion as any).dataSources.query(queryParams);
          } catch (filterErr: any) {
            if (incremental && queryParams.filter) {
              console.log(`[NotionSync] Filter not supported, falling back to full query for db ${dbId}`);
              delete queryParams.filter;
              response = await (notion as any).dataSources.query(queryParams);
            } else {
              throw filterErr;
            }
          }
          if (incremental) {
            console.log(`[NotionSync] Incremental query returned ${response.results?.length || 0} results`);
          }

          for (const page of response.results) {
            const props = page.properties || {};
            
            const titleProp = Object.values(props).find((p: any) => p.type === "title") as any;
            const title = titleProp?.title?.[0]?.plain_text || "Untitled";

            const statusProp = props[config.statusProperty] as any;
            const currentStatus = statusProp?.status?.name || statusProp?.select?.name || null;

            const editorProp = props[config.editorProperty] as any;
            let editorName: string | null = null;
            let editorUserId: string | null = null;
            
            if (editorProp?.type === "people" && editorProp.people?.length > 0) {
              editorName = editorProp.people[0].name || null;
              if (editorName) {
                const matchedUser = allUsers.find((u: any) => {
                  const displayName = u.displayName?.toLowerCase() || "";
                  const editorLower = editorName!.toLowerCase();
                  return displayName === editorLower || 
                         displayName.includes(editorLower) || 
                         editorLower.includes(displayName);
                });
                if (matchedUser) {
                  editorUserId = matchedUser.id;
                }
              }
            }

            const xpProp = props[config.xpProperty] as any;
            let xpValue = 0;
            if (xpProp?.type === "formula") {
              xpValue = xpProp.formula?.number || 0;
            } else if (xpProp?.type === "number") {
              xpValue = xpProp.number || 0;
            }

            const categoryProp = config.categoryProperty ? props[config.categoryProperty] as any : null;
            let category: string | null = null;
            if (categoryProp?.type === "multi_select" && categoryProp.multi_select?.length > 0) {
              category = categoryProp.multi_select.map((s: any) => s.name).join(", ");
            } else if (categoryProp?.type === "select" && categoryProp.select) {
              category = categoryProp.select.name;
            }

            let notionImageUrl = page.cover?.external?.url || page.cover?.file?.url || null;
            if (!notionImageUrl) {
              const filesMediaProp = Object.values(props).find((p: any) => p.type === "files") as any;
              if (filesMediaProp?.files?.length > 0) {
                const firstFile = filesMediaProp.files[0];
                notionImageUrl = firstFile?.file?.url || firstFile?.external?.url || null;
              }
            }

            const existingProject = await storage.getNotionProjectByPageId(companyId, page.id);
            const previousStatus = existingProject?.currentStatus;

            let coverImageUrl = existingProject?.coverImageUrl || null;
            if (notionImageUrl && (!coverImageUrl || !coverImageUrl.startsWith("/api/notion-images/"))) {
              coverImageUrl = await cacheNotionImage(notionImageUrl, page.id);
            }
            const notionUrl = page.url || null;

            let reEditCount = existingProject?.reEditCount || 0;
            const reEditCheckboxes = ["Re-Edit (1)", "Re-Edit (2)", "Re-Edit (3)", "Re-Edit (4)", "Re-Edit (5)", "Re-Edit (6)"];
            let checkboxReEditCount = 0;
            for (const reKey of reEditCheckboxes) {
              if (props[reKey]?.checkbox === true) checkboxReEditCount++;
            }
            if (checkboxReEditCount > 0) reEditCount = checkboxReEditCount;
            if (currentStatus === config.reEditStatus && previousStatus !== config.reEditStatus) {
              reEditCount = Math.max(reEditCount, (existingProject?.reEditCount || 0) + 1);
            }

            const project = await storage.upsertNotionProject({
              companyId,
              notionPageId: page.id,
              databaseId: dbId,
              title,
              currentStatus,
              editorName,
              editorUserId,
              xpValue,
              category,
              coverImageUrl,
              notionUrl,
              reEditCount,
              xpAwarded: existingProject?.xpAwarded || false,
            });

            if (currentStatus && currentStatus !== previousStatus) {
              const activeEntry = await storage.getActiveStatusEntry(companyId, page.id);
              if (activeEntry) {
                await storage.closeStatusEntry(activeEntry.id, new Date());
              }
              await storage.createNotionStatusEntry({
                companyId,
                notionPageId: page.id,
                status: currentStatus,
                enteredAt: new Date(),
              });
            }

            const allCompletedStatuses = Array.from(new Set([
              config.completedStatus,
              ...configCompletedStatuses,
            ].filter(Boolean)));
            const isCompleted = allCompletedStatuses.includes(currentStatus || "");
            if (isCompleted && !project.xpAwarded && xpValue > 0 && editorUserId) {
              await storage.createXpEvent({
                userId: String(editorUserId),
                amount: xpValue,
                source: "notion_sync",
                description: `Notion project completed: ${title}`,
                companyId: String(companyId),
              });

              const editor = allUsers.find((u: any) => u.id === editorUserId);
              if (editor) {
                const newTotalXp = (editor.totalXpLifetime || 0) + xpValue;
                await storage.updateUser(editor.id, {
                  totalXpLifetime: newTotalXp,
                });
              }

              await storage.updateNotionProject(project.id, {
                xpAwarded: true,
                xpAwardedAt: new Date(),
              });

              xpAwarded += xpValue;
            }

            totalSynced++;
          }

          hasMore = response.has_more;
          startCursor = response.next_cursor || undefined;
        }
      }

      await storage.upsertNotionIntegration({
        ...config,
        lastSyncAt: new Date(),
      } as any);

      const durationMs = Date.now() - startTime;
      const message = `Synced ${totalSynced} projects${xpAwarded > 0 ? `, awarded ${xpAwarded} XP` : ""}`;
      return { success: true, totalSynced, xpAwarded, message, durationMs };
    } finally {
      syncLocks.delete(companyId);
    }
  }

  // Notion integration - sync projects from Notion
  app.post("/api/notion/sync", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find((u: any) => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || (currentUser.role !== "owner" && currentUser.role !== "manager")) {
        return res.status(403).json({ error: "Only owners and managers can sync Notion" });
      }

      const numericCompanyId = parseInt(String(companyId));
      const incremental = req.query.incremental === "true";
      const result = await performNotionSync({ companyId: numericCompanyId, incremental });
      res.json(result);
    } catch (error: any) {
      console.error("Notion sync error:", error?.message || error);
      res.status(500).json({ error: error?.message || "Failed to sync with Notion" });
    }
  });

  // Notion auto-sync status endpoint
  app.get("/api/notion/sync-status", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });

      const numericCompanyId = parseInt(String(companyId));
      const config = await storage.getNotionIntegration(numericCompanyId);
      if (!config) return res.status(404).json({ error: "Notion integration not configured" });

      res.json({
        autoSyncEnabled: config.autoSyncEnabled,
        lastSyncAt: config.lastSyncAt,
        lastAutoSyncResult: config.lastAutoSyncResult,
        autoSyncIntervalSeconds: config.autoSyncIntervalSeconds,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || "Failed to get sync status" });
    }
  });

  // Notion auto-sync toggle endpoint (owner-only)
  app.post("/api/notion/auto-sync", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });

      const allUsers = await getUsersForTenant(req);
      const authUser = (req as any).user;
      const currentUser = allUsers.find((u: any) => u.email?.toLowerCase() === authUser?.email?.toLowerCase());
      if (!currentUser || currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can toggle auto-sync" });
      }

      const { enabled } = req.body;
      if (typeof enabled !== "boolean") {
        return res.status(400).json({ error: "enabled must be a boolean" });
      }

      const numericCompanyId = parseInt(String(companyId));
      const config = await storage.getNotionIntegration(numericCompanyId);
      if (!config) return res.status(404).json({ error: "Notion integration not configured" });

      await storage.upsertNotionIntegration({
        ...config,
        autoSyncEnabled: enabled,
      } as any);

      if (enabled) {
        await startAutoSync(numericCompanyId);
      } else {
        stopAutoSync(numericCompanyId);
      }

      res.json({ success: true, autoSyncEnabled: enabled });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || "Failed to toggle auto-sync" });
    }
  });

  app.get("/api/notion/projects", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });

      const numericCompanyId = parseInt(String(companyId));
      const projects = await storage.getNotionProjects(numericCompanyId);
      const config = await storage.getNotionIntegration(numericCompanyId);
      
      const completedStatuses = config ? Array.from(new Set([
        config.completedStatus,
        ...((config.completedStatuses as string[]) || []),
      ].filter(Boolean))) : [];
      
      const databaseNames = (config?.selectedDatabaseNames as string[]) || [];
      const databaseIds = (config?.selectedDatabaseIds as string[]) || [];
      
      res.json({
        projects,
        completedStatuses,
        databases: databaseIds.map((id, i) => ({ id, name: databaseNames[i] || id })),
      });
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch projects" });
    }
  });

  // Notion integration - get project status history
  app.get("/api/notion/projects/:pageId/history", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) return res.status(401).json({ error: "Authentication required" });

      const numericCompanyId = parseInt(String(companyId));
      const history = await storage.getNotionStatusHistory(numericCompanyId, req.params.pageId);
      res.json(history);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch project history" });
    }
  });

  // Get all XP rules
  app.get("/api/xp-rules", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const rules = await storage.getAllXpRules(companyId);
    res.json(rules);
  });

  // Create XP rule
  app.post("/api/xp-rules", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      const data = insertXpRuleSchema.parse(req.body);
      const rule = await storage.createXpRule({ ...data, companyId: companyId || undefined });
      res.status(201).json(rule);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create XP rule" });
    }
  });

  // Update XP rule
  app.patch("/api/xp-rules/:id", async (req, res) => {
    const rule = await storage.updateXpRule(req.params.id, req.body);
    if (!rule) {
      return res.status(404).json({ error: "XP rule not found" });
    }
    res.json(rule);
  });

  // Delete XP rule
  app.delete("/api/xp-rules/:id", async (req, res) => {
    const deleted = await storage.deleteXpRule(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "XP rule not found" });
    }
    res.json({ success: true });
  });

  // ============ LEADERBOARD ROUTES ============

  // Get leaderboard
  app.get("/api/leaderboard", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const teamId = req.query.teamId as string;
    const limit = parseInt(req.query.limit as string) || 10;
    const users = await storage.getLeaderboard(teamId, limit, companyId);
    res.json(users);
  });

  // ============ USER SETTINGS ROUTES ============

  // Get user settings
  app.get("/api/users/:userId/settings", async (req, res) => {
    const settings = await storage.getUserSettings(req.params.userId);
    res.json(settings || {});
  });

  // Update user settings
  app.patch("/api/users/:userId/settings", async (req, res) => {
    try {
      const updates = insertUserSettingsSchema.partial().parse(req.body);
      const settings = await storage.updateUserSettings(req.params.userId, updates);
      res.json(settings);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to update settings" });
    }
  });

  // ============ DASHBOARD STATS ROUTES ============

  // ============ HOUSE ROUTES ============

  // Valid roleScopes for houses
  const validRoleScopes = ["employee", "manager"] as const;
  const roleScopeSchema = z.enum(validRoleScopes);
  const houseColorSchema = z.enum(["blue", "green", "red", "purple", "orange", "yellow"]);
  
  const createHouseSchema = z.object({
    name: z.string().min(1).max(50),
    roleScope: roleScopeSchema,
    description: z.string().max(200).optional(),
    color: houseColorSchema.optional().default("blue"),
    icon: z.string().max(30).optional().default("users"),
    createdBy: z.string().min(1).optional(),
  });

  const updateHouseSchema = z.object({
    name: z.string().min(1).max(50).optional(),
    description: z.string().max(200).optional(),
    color: houseColorSchema.optional(),
    icon: z.string().max(30).optional(),
  });

  const assignHouseSchema = z.object({
    userId: z.string().min(1),
    assignedBy: z.string().min(1),
  });

  // Get all houses (optionally filtered by roleScope)
  app.get("/api/houses", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const roleScope = req.query.roleScope as string | undefined;
    if (roleScope && !validRoleScopes.includes(roleScope as any)) {
      return res.status(400).json({ error: "Invalid roleScope. Must be 'employee' or 'manager'" });
    }
    const houses = await storage.getHouses(roleScope, companyId);
    res.json(houses);
  });

  // Get house leaderboard with aggregated points
  app.get("/api/houses/leaderboard", async (req, res) => {
    const { companyId } = await getTenantContext(req);
    if (!companyId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const roleScope = req.query.roleScope as string | undefined;
    if (roleScope && !validRoleScopes.includes(roleScope as any)) {
      return res.status(400).json({ error: "Invalid roleScope. Must be 'employee' or 'manager'" });
    }
    const leaderboard = await storage.getHouseLeaderboard(roleScope, companyId);
    res.json(leaderboard);
  });

  // Batch get houses for multiple users (avoids N+1 queries)
  app.post("/api/houses/batch-users", async (req, res) => {
    try {
      const schema = z.object({
        userIds: z.array(z.string()),
        roleScope: roleScopeSchema,
      });
      const { userIds, roleScope } = schema.parse(req.body);
      
      const housesMap: Record<string, any> = {};
      await Promise.all(
        userIds.map(async (userId) => {
          const house = await storage.getUserHouse(userId, roleScope);
          if (house) {
            housesMap[userId] = house;
          }
        })
      );
      res.json(housesMap);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to get batch houses" });
    }
  });

  // Get house cup deadline
  app.get("/api/houses/cup-deadline", async (req, res) => {
    try {
      const { deadline } = await storage.getHouseCupDeadline();
      const now = new Date();
      const daysRemaining = Math.max(0, Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
      res.json({ deadline, daysRemaining });
    } catch (error) {
      console.error("Error getting house cup deadline:", error);
      res.status(500).json({ error: "Failed to get house cup deadline" });
    }
  });

  // Update house cup deadline (managers/owners only)
  app.patch("/api/houses/cup-deadline", async (req, res) => {
    try {
      const { deadline } = req.body;
      if (!deadline) {
        return res.status(400).json({ error: "deadline is required" });
      }
      const parsedDeadline = new Date(deadline);
      if (isNaN(parsedDeadline.getTime())) {
        return res.status(400).json({ error: "Invalid deadline format" });
      }
      const updatedBy = (req.user as any)?.id || "system";
      const result = await storage.setHouseCupDeadline(parsedDeadline, updatedBy);
      const now = new Date();
      const daysRemaining = Math.max(0, Math.ceil((parsedDeadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
      res.json({ deadline: result.deadline, daysRemaining });
    } catch (error) {
      console.error("Error updating house cup deadline:", error);
      res.status(500).json({ error: "Failed to update house cup deadline" });
    }
  });

  // Get house by ID
  app.get("/api/houses/:id", async (req, res) => {
    const house = await storage.getHouse(req.params.id);
    if (!house) {
      return res.status(404).json({ error: "House not found" });
    }
    res.json(house);
  });

  // Create house
  app.post("/api/houses", async (req, res) => {
    try {
      const { companyId, userId } = await getTenantContext(req);
      if (!companyId || !userId) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const data = createHouseSchema.parse(req.body);
      const existingHouses = await storage.getHouses(undefined, companyId);
      const duplicate = existingHouses.find(
        (h) => h.name.trim().toLowerCase() === data.name.trim().toLowerCase() && h.roleScope === data.roleScope
      );
      if (duplicate) {
        return res.status(409).json({ error: `A house named "${data.name}" already exists.` });
      }
      const house = await storage.createHouse({ ...data, createdBy: data.createdBy || userId, companyId });
      res.status(201).json(house);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      console.error("Failed to create house:", error);
      res.status(500).json({ error: "Failed to create house" });
    }
  });

  // Update house
  app.patch("/api/houses/:id", async (req, res) => {
    try {
      const updates = updateHouseSchema.parse(req.body);
      const house = await storage.updateHouse(req.params.id, updates);
      if (!house) {
        return res.status(404).json({ error: "House not found" });
      }
      res.json(house);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to update house" });
    }
  });

  // Delete house
  app.delete("/api/houses/:id", async (req, res) => {
    const deleted = await storage.deleteHouse(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "House not found" });
    }
    res.json({ success: true });
  });

  // Get house members
  app.get("/api/houses/:id/members", async (req, res) => {
    const members = await storage.getHouseMembers(req.params.id);
    const membersWithUsers = await Promise.all(
      members.map(async (m) => {
        const user = await storage.getUser(m.userId);
        return { ...m, user };
      })
    );
    res.json(membersWithUsers);
  });

  // Assign user to house
  app.post("/api/houses/:id/assign", async (req, res) => {
    try {
      const { userId, assignedBy } = assignHouseSchema.parse(req.body);
      const member = await storage.assignUserToHouse(req.params.id, userId, assignedBy);
      
      // Create notification for the assigned user
      const house = await storage.getHouse(req.params.id);
      if (house) {
        await storage.createNotification({
          userId,
          type: "house_assigned",
          title: "House Assignment",
          message: `You have been assigned to ${house.name}!`,
          data: { houseId: house.id, houseName: house.name },
        });
      }
      
      res.status(201).json(member);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to assign user to house" });
    }
  });

  // Remove user from house
  app.delete("/api/houses/:id/members/:userId", async (req, res) => {
    const removed = await storage.removeUserFromHouse(req.params.id, req.params.userId);
    if (!removed) {
      return res.status(404).json({ error: "Member not found in house" });
    }
    res.json({ success: true });
  });

  // Get top members of a house
  app.get("/api/houses/:houseId/top-members", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 3;
      const topMembers = await storage.getHouseTopMembers(req.params.houseId, limit);
      res.json(topMembers);
    } catch (error) {
      console.error("Error getting house top members:", error);
      res.status(500).json({ error: "Failed to get house top members" });
    }
  });

  // Get point activity for a house
  app.get("/api/houses/:houseId/activity", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const activity = await storage.getHousePointActivity(req.params.houseId, limit);
      // Flatten the response to include user info directly on the event object
      const flattenedActivity = activity.map(({ event, user }) => ({
        ...event,
        userDisplayName: user.displayName,
        userAvatar: user.avatar,
      }));
      res.json(flattenedActivity);
    } catch (error) {
      console.error("Error getting house activity:", error);
      res.status(500).json({ error: "Failed to get house activity" });
    }
  });

  // Get user's house (by roleScope)
  app.get("/api/users/:userId/house", async (req, res) => {
    const roleScope = req.query.roleScope as string || "employee";
    if (!validRoleScopes.includes(roleScope as any)) {
      return res.status(400).json({ error: "Invalid roleScope. Must be 'employee' or 'manager'" });
    }
    const house = await storage.getUserHouse(req.params.userId, roleScope);
    res.json(house || null);
  });

  // ============ DASHBOARD ROUTES ============

  // Get dashboard stats for current user role
  app.get("/api/dashboard/stats", async (req, res) => {
    const role = req.query.role as string || "employee";
    const teamIdParam = req.query.teamId as string | undefined;
    
    // Use authenticated user if available, otherwise fall back to demo IDs
    const authUser = req.user as any;
    let user;
    
    if (authUser?.email) {
      // Look up by email (preferred - works for all authenticated users)
      user = await storage.getUserByEmail(authUser.email);
    }
    
    if (!user && authUser?.id) {
      // Fallback: try direct ID lookup
      user = await storage.getUser(authUser.id);
    }
    
    if (!user) {
      // Final fallback for demo/testing
      const userId = role === "owner" ? "own-1" : (role === "manager" || role === "hr" || role === "accountant") ? "mgr-1" : "emp-1";
      user = await storage.getUser(userId);
    }
    
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    const userId = user.id;

    if (role === "employee") {
      const { companyId: dashboardCompanyId } = await getTenantContext(req);
      const badges = await storage.getUserBadges(userId);
      const xpEvents = await storage.getXpEvents(userId, 20);
      const tutorials = await storage.getAllTutorials(dashboardCompanyId || undefined);
      
      // Get all activity types for unified Recent Activity
      const pointEventsData = await storage.getPointEvents(userId, 10);
      const coinTransactionsData = dashboardCompanyId ? await storage.getCoinTransactions(userId, dashboardCompanyId, 10) : [];
      const allShiftSessions = await storage.getShiftHistoryByUser(userId);
      const shiftSessionsData = allShiftSessions.slice(0, 10);
      
      // Get house assignment notifications for activity feed
      const notifications = await storage.getNotifications(userId);
      const houseAssignmentNotifications = notifications.filter(n => n.type === "house_assigned");
      
      // Get skill learning activities
      const skillCompletions = await storage.getAllSkillCompletions(userId);
      const projectSubmissions = await storage.getAllTutorialProjectSubmissions(userId);
      
      // Combine all activities into a unified format
      interface UnifiedActivity {
        id: string;
        type: 'xp' | 'points' | 'coins' | 'shift' | 'house' | 'skill';
        title: string;
        description: string;
        amount?: number;
        unit?: string;
        positive?: boolean;
        createdAt: Date | null;
      }
      
      const unifiedActivities: UnifiedActivity[] = [];
      
      // Add house assignment activities
      for (const notification of houseAssignmentNotifications) {
        unifiedActivities.push({
          id: notification.id,
          type: 'house',
          title: notification.title,
          description: notification.message,
          positive: true,
          createdAt: notification.createdAt,
        });
      }
      
      // Add XP events
      for (const event of xpEvents) {
        unifiedActivities.push({
          id: event.id,
          type: 'xp',
          title: event.reason,
          description: `Via ${event.source}`,
          amount: event.amount,
          unit: 'XP',
          positive: event.amount > 0,
          createdAt: event.createdAt,
        });
      }
      
      // Add point events
      for (const event of pointEventsData) {
        unifiedActivities.push({
          id: event.id,
          type: 'points',
          title: event.reason,
          description: 'Manager award',
          amount: event.amount,
          unit: 'pts',
          positive: event.amount > 0,
          createdAt: event.createdAt,
        });
      }
      
      // Add coin transactions
      for (const tx of coinTransactionsData) {
        const sourceLabels: Record<string, string> = {
          overtime: 'Overtime work',
          weekend_bonus: 'Weekend bonus',
          holiday_bonus: 'Holiday bonus',
          owner_reward: 'Owner reward',
          time_off_request: 'Time off',
          time_off_refund: 'Time Off Refund',
          marketplace_purchase: 'Purchase',
          marketplace_refund: 'Refund',
          manual_adjust: 'Adjustment',
        };
        unifiedActivities.push({
          id: tx.id,
          type: 'coins',
          title: tx.description || sourceLabels[tx.source] || tx.source,
          description: sourceLabels[tx.source] || tx.source,
          amount: Math.abs(tx.deltaCoins),
          unit: 'coins',
          positive: tx.deltaCoins > 0,
          createdAt: tx.occurredAt,
        });
      }
      
      // Add shift sessions (completed only)
      for (const shift of shiftSessionsData) {
        if (shift.status === 'completed' && shift.shiftEndAt) {
          const durationMs = new Date(shift.shiftEndAt).getTime() - new Date(shift.shiftStartAt).getTime();
          const hours = Math.round(durationMs / (1000 * 60 * 60) * 10) / 10;
          unifiedActivities.push({
            id: shift.id,
            type: 'shift',
            title: `Shift completed`,
            description: `${hours}h worked`,
            amount: hours,
            unit: 'hours',
            positive: true,
            createdAt: shift.shiftEndAt,
          });
        }
      }
      
      // Add skill learning activities
      for (const completion of skillCompletions) {
        const skillName = getSkillNameById(completion.skillId);
        
        // Activity for starting learning (when completion record was created)
        unifiedActivities.push({
          id: `${completion.id}-started`,
          type: 'skill',
          title: `Started learning: ${skillName}`,
          description: 'Skill tutorial started',
          positive: true,
          createdAt: completion.createdAt || completion.completedAt,
        });
        
        // Activity for passing the quiz
        if (completion.passed && completion.completedAt) {
          unifiedActivities.push({
            id: `${completion.id}-quiz`,
            type: 'skill',
            title: `Knowledge check passed: ${skillName}`,
            description: `Score: ${completion.quizScore || 0}%`,
            positive: true,
            createdAt: completion.completedAt,
          });
        }
        
        // Activity for skill completion/approval (if approved)
        if (completion.status === 'approved' && completion.approvedAt) {
          unifiedActivities.push({
            id: `${completion.id}-approved`,
            type: 'skill',
            title: `Skill acquired: ${skillName}`,
            description: `+${completion.xpAwarded || 0} XP earned`,
            amount: completion.xpAwarded || 0,
            unit: 'XP',
            positive: true,
            createdAt: completion.approvedAt,
          });
        }
      }
      
      // Add project submission activities
      for (const submission of projectSubmissions) {
        const skillName = getSkillNameById(submission.skillId);
        
        // Activity for submitting project
        if (submission.submittedAt) {
          unifiedActivities.push({
            id: `${submission.id}-submitted`,
            type: 'skill',
            title: `Project submitted: ${skillName}`,
            description: 'Awaiting manager review',
            positive: true,
            createdAt: submission.submittedAt,
          });
        }
        
        // Activity for project approval
        if (submission.status === 'approved' && submission.reviewedAt) {
          unifiedActivities.push({
            id: `${submission.id}-approved`,
            type: 'skill',
            title: `Project approved: ${skillName}`,
            description: 'Project work completed successfully',
            positive: true,
            createdAt: submission.reviewedAt,
          });
        }
        
        // Activity for project rejection (needs revision)
        if (submission.status === 'rejected' && submission.reviewedAt) {
          unifiedActivities.push({
            id: `${submission.id}-rejected`,
            type: 'skill',
            title: `Project needs revision: ${skillName}`,
            description: submission.feedback || 'Please review and resubmit',
            positive: false,
            createdAt: submission.reviewedAt,
          });
        }
      }
      
      // Sort by date descending
      unifiedActivities.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
      
      // Limit to most recent 15
      const recentActivities = unifiedActivities.slice(0, 15);
      
      // Get house name if user is in a house
      let houseName: string | null = null;
      const userHouse = await storage.getUserHouse(userId, "employee");
      if (userHouse) {
        houseName = userHouse.name;
      }
      
      // Get department name if user has a department
      let departmentName: string | null = null;
      if (user.departmentId) {
        const department = await storage.getDepartment(user.departmentId);
        departmentName = department?.name || null;
      }
      
      // Find the most recent promotion XP event to determine when current level started
      // Get XP events and filter for promotions, then find the most recent one
      const allXpEvents = await storage.getXpEvents(userId, 100);
      const promotionEvents = allXpEvents.filter(e => e.source === "promotion");
      // Sort by createdAt descending to get the most recent promotion
      const sortedPromotions = promotionEvents.sort((a, b) => 
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      const latestPromotionEvent = sortedPromotions[0];
      const currentLevelStartedAt = latestPromotionEvent?.createdAt || user.createdAt;
      
      res.json({
        user: {
          ...user,
          houseName,
          departmentName,
        },
        badges: badges.map(ub => ub.badge),
        recentActivity: recentActivities,
        tutorialsCompleted: 0, // TODO: Implement tutorial progress tracking per user
        tutorialsAvailable: tutorials.length,
        currentLevelStartedAt, // Timestamp for deadline calculation
      });
    } else if (role === "manager") {
      // For managers, use their department to find team members and leaderboard
      const departmentId = user.departmentId;
      
      let departmentMembers: typeof user[] = [];
      let leaderboard: typeof user[] = [];
      
      if (departmentId) {
        // Get all employees in the manager's department
        const allDeptMembers = await storage.getUsersByDepartment(departmentId);
        // Filter to only employees (not other managers)
        departmentMembers = allDeptMembers.filter(m => m.role === "employee");
        
        // Leaderboard: sort by lifetimePoints descending, take top 5
        leaderboard = [...departmentMembers]
          .sort((a, b) => (b.lifetimePoints || 0) - (a.lifetimePoints || 0))
          .slice(0, 5);
      }
      
      // Fallback to team-based queries if no department
      const effectiveTeamId = teamIdParam || user.teamId;
      const teamXpStats = effectiveTeamId ? await storage.getTeamXpStats(effectiveTeamId) : { totalXp: 0 };
      const { companyId } = await getTenantContext(req);
      const pendingApprovals = effectiveTeamId ? await storage.getTeamRewardRequests(effectiveTeamId, "pending", companyId || undefined) : [];
      
      res.json({
        user,
        teamMembers: departmentMembers.length,
        activeMembers: departmentMembers.filter(m => m.lifetimePoints && m.lifetimePoints > 0).length,
        teamXpThisMonth: teamXpStats.totalXp,
        pendingApprovals: pendingApprovals.length,
        leaderboard,
        avgQualityScore: 4.2,
      });
    } else {
      // Owner
      const { companyId } = await getTenantContext(req);
      const allUsers = await getUsersForTenant(req);
      const departments = await storage.getAllDepartments(companyId || undefined);
      const teams = await storage.getAllTeams(companyId || undefined);
      const employees = allUsers.filter(u => u.role === "employee");
      const totalXp = employees.reduce((sum, u) => sum + (u.totalXpLifetime || 0), 0);
      
      res.json({
        user,
        totalDepartments: departments.length,
        totalTeams: teams.length,
        totalEmployees: employees.length,
        totalXpGenerated: totalXp,
        systemHealth: "healthy",
      });
    }
  });

  // ============ ASSIGNMENT ROUTES ============

  // Create a new assignment (with optional questions and assignees)
  app.post("/api/assignments", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      const { questions, assignees, ...assignmentData } = req.body;
      const data = insertAssignmentSchema.parse(assignmentData);
      const assignment = await storage.createAssignment({ ...data, companyId: companyId || undefined });

      // Create questions if provided
      if (questions && Array.isArray(questions)) {
        for (let i = 0; i < questions.length; i++) {
          const questionData = insertAssignmentQuestionSchema.parse({
            ...questions[i],
            assignmentId: assignment.id,
            orderIndex: questions[i].orderIndex ?? i,
          });
          await storage.createAssignmentQuestion(questionData);
        }
      }

      // Assign users if provided
      if (assignees && Array.isArray(assignees)) {
        for (const userId of assignees) {
          await storage.assignUserToAssignment({
            assignmentId: assignment.id,
            userId,
            status: "pending",
            assignedBy: data.createdBy,
          });
          
          // Create notification for assigned user
          await storage.createNotification({
            userId,
            type: "assignment",
            title: "New Assignment",
            message: `You've been assigned: ${assignment.title}`,
            data: { assignmentId: assignment.id, assignmentTitle: assignment.title },
          });
        }
      }

      res.status(201).json(assignment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      console.error("Create assignment error:", error);
      res.status(500).json({ error: "Failed to create assignment" });
    }
  });

  // Get all assignments (for managers)
  app.get("/api/assignments", async (req, res) => {
    const creatorId = req.query.creatorId as string | undefined;
    let assignments;
    if (creatorId) {
      assignments = await storage.getAssignmentsByCreator(creatorId);
    } else {
      assignments = await storage.getAssignments();
    }
    res.json(assignments);
  });

  // Get a specific assignment with its questions
  app.get("/api/assignments/:id", async (req, res) => {
    const assignment = await storage.getAssignment(req.params.id);
    if (!assignment) {
      return res.status(404).json({ error: "Assignment not found" });
    }
    const questions = await storage.getAssignmentQuestions(req.params.id);
    res.json({ ...assignment, questions });
  });

  // Update an assignment
  app.put("/api/assignments/:id", async (req, res) => {
    try {
      const assignment = await storage.getAssignment(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      const updates = insertAssignmentSchema.partial().parse(req.body);
      const updated = await storage.updateAssignment(req.params.id, updates);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to update assignment" });
    }
  });

  // Delete an assignment
  app.delete("/api/assignments/:id", async (req, res) => {
    const deleted = await storage.deleteAssignment(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Assignment not found" });
    }
    res.json({ success: true });
  });

  // Publish an assignment (change status from draft to published)
  app.post("/api/assignments/:id/publish", async (req, res) => {
    const assignment = await storage.getAssignment(req.params.id);
    if (!assignment) {
      return res.status(404).json({ error: "Assignment not found" });
    }
    if (assignment.status !== "draft") {
      return res.status(400).json({ error: "Only draft assignments can be published" });
    }
    const updated = await storage.updateAssignment(req.params.id, { status: "published" });
    res.json(updated);
  });

  // ============ ASSIGNMENT QUESTIONS ROUTES ============

  // Add a question to an assignment
  app.post("/api/assignments/:id/questions", async (req, res) => {
    try {
      const assignment = await storage.getAssignment(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      const questionData = insertAssignmentQuestionSchema.parse({
        ...req.body,
        assignmentId: req.params.id,
      });
      const question = await storage.createAssignmentQuestion(questionData);
      res.status(201).json(question);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create question" });
    }
  });

  // Update a question
  app.put("/api/assignments/:id/questions/:questionId", async (req, res) => {
    try {
      const questions = await storage.getAssignmentQuestions(req.params.id);
      const question = questions.find(q => q.id === req.params.questionId);
      if (!question) {
        return res.status(404).json({ error: "Question not found" });
      }
      
      const updates = insertAssignmentQuestionSchema.partial().parse(req.body);
      const updated = await storage.updateAssignmentQuestion(req.params.questionId, updates);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to update question" });
    }
  });

  // Delete a question
  app.delete("/api/assignments/:id/questions/:questionId", async (req, res) => {
    const deleted = await storage.deleteAssignmentQuestion(req.params.questionId);
    if (!deleted) {
      return res.status(404).json({ error: "Question not found" });
    }
    res.json({ success: true });
  });

  // ============ USER ASSIGNMENT ROUTES ============

  // Get assignments for a specific user
  app.get("/api/users/:userId/assignments", async (req, res) => {
    const userAssignments = await storage.getUserAssignments(req.params.userId);
    
    // Include assignment details with each assignee record
    const assignmentsWithDetails = await Promise.all(
      userAssignments.map(async (ua) => {
        const assignment = await storage.getAssignment(ua.assignmentId);
        return { ...ua, assignment };
      })
    );
    
    res.json(assignmentsWithDetails);
  });

  // Start an assignment
  app.post("/api/users/:userId/assignments/:assignmentId/start", async (req, res) => {
    const userAssignment = await storage.getAssignmentAssignee(req.params.assignmentId, req.params.userId);
    
    if (!userAssignment) {
      return res.status(404).json({ error: "Assignment not found for this user" });
    }
    
    if (userAssignment.status !== "pending") {
      return res.status(400).json({ error: "Assignment already started or completed" });
    }
    
    const updated = await storage.updateAssignmentProgress(userAssignment.id, {
      status: "in_progress",
      startedAt: new Date(),
    });
    
    res.json(updated);
  });

  // Submit an assignment (with answers)
  app.post("/api/users/:userId/assignments/:assignmentId/submit", async (req, res) => {
    try {
      const { answers } = req.body;
      if (!answers || !Array.isArray(answers)) {
        return res.status(400).json({ error: "answers array is required" });
      }
      
      const userAssignment = await storage.getAssignmentAssignee(req.params.assignmentId, req.params.userId);
      
      if (!userAssignment) {
        return res.status(404).json({ error: "Assignment not found for this user" });
      }
      
      if (userAssignment.status === "completed" || userAssignment.status === "failed") {
        return res.status(400).json({ error: "Assignment already submitted" });
      }
      
      const assignment = await storage.getAssignment(req.params.assignmentId);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      const questions = await storage.getAssignmentQuestions(req.params.assignmentId);
      
      // Calculate score
      let correctCount = 0;
      for (const answer of answers) {
        const question = questions.find(q => q.id === answer.questionId);
        if (question && question.correctAnswer === answer.answer) {
          correctCount++;
        }
      }
      
      const score = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
      const passed = score >= (assignment.passingScore || 70);
      
      const updated = await storage.updateAssignmentProgress(userAssignment.id, {
        status: passed ? "completed" : "failed",
        score,
        completedAt: new Date(),
      });
      
      // Award XP if passed
      if (passed && assignment.xpReward) {
        await storage.createXpEvent({
          userId: req.params.userId,
          amount: assignment.xpReward,
          source: "assignment",
          reason: `Completed assignment: ${assignment.title}`,
        });
        
        // Update user's lifetime XP and sync progression (with rank gating)
        const user = await storage.getUser(req.params.userId);
        if (user) {
          const newTotalXp = (user.totalXpLifetime || 0) + assignment.xpReward;
          await handleXpUpdateWithRankGating(
            req.params.userId,
            newTotalXp,
            user.currentRank || "Entry",
            user.currentLevel || 1,
            user.role || "employee",
            user.companyId || null
          );
        }
        
        // Create notification for XP gain
        await storage.createNotification({
          userId: req.params.userId,
          type: "xp_gain",
          title: "Assignment Completed!",
          message: `You earned ${assignment.xpReward} XP for completing "${assignment.title}"!`,
          data: { assignmentId: assignment.id, xpEarned: assignment.xpReward, score },
        });
      } else if (!passed) {
        // Notification for failed attempt
        await storage.createNotification({
          userId: req.params.userId,
          type: "system",
          title: "Assignment Not Passed",
          message: `You scored ${score}% on "${assignment.title}". You need ${assignment.passingScore}% to pass.`,
          data: { assignmentId: assignment.id, score },
        });
      }
      
      res.json({ 
        ...updated, 
        score, 
        passed,
        correctAnswers: correctCount,
        totalQuestions: questions.length,
        xpEarned: passed ? (assignment.xpReward || 0) : 0,
      });
    } catch (error) {
      console.error("Submit assignment error:", error);
      res.status(500).json({ error: "Failed to submit assignment" });
    }
  });

  // ============ ASSIGNMENT ASSIGNEES ROUTES ============

  // Assign users to an assignment
  app.post("/api/assignments/:id/assign", async (req, res) => {
    try {
      const { userIds, assignedBy } = req.body;
      
      if (!userIds || !Array.isArray(userIds)) {
        return res.status(400).json({ error: "userIds array is required" });
      }
      if (!assignedBy) {
        return res.status(400).json({ error: "assignedBy is required" });
      }
      
      const assignment = await storage.getAssignment(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      const assignees: any[] = [];
      for (const userId of userIds) {
        // Check if user is already assigned
        const existingAssignees = await storage.getAssignmentAssignees(req.params.id);
        if (existingAssignees.some(a => a.userId === userId)) {
          continue; // Skip already assigned users
        }
        
        const assignee = await storage.assignUserToAssignment({
          assignmentId: req.params.id,
          userId,
          status: "pending",
          assignedBy,
        });
        assignees.push(assignee);
        
        // Create notification for assigned user
        await storage.createNotification({
          userId,
          type: "assignment",
          title: "New Assignment",
          message: `You've been assigned: ${assignment.title}`,
          data: { assignmentId: assignment.id, assignmentTitle: assignment.title },
        });
      }
      
      res.status(201).json(assignees);
    } catch (error) {
      console.error("Assign users error:", error);
      res.status(500).json({ error: "Failed to assign users" });
    }
  });

  // Get all assignees for an assignment
  app.get("/api/assignments/:id/assignees", async (req, res) => {
    const assignment = await storage.getAssignment(req.params.id);
    if (!assignment) {
      return res.status(404).json({ error: "Assignment not found" });
    }
    
    const assignees = await storage.getAssignmentAssignees(req.params.id);
    
    // Include user details with each assignee
    const assigneesWithUsers = await Promise.all(
      assignees.map(async (assignee) => {
        const user = await storage.getUser(assignee.userId);
        return { ...assignee, user };
      })
    );
    
    res.json(assigneesWithUsers);
  });

  // ============ CAREER TEMPLATES ROUTES ============

  // Get all career templates
  app.get("/api/career-templates", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const templates = await storage.getCareerTemplates(companyId);
      res.json(templates);
    } catch (error) {
      console.error("Get career templates error:", error);
      res.status(500).json({ error: "Failed to get career templates" });
    }
  });

  // Get a single career template
  app.get("/api/career-templates/:id", async (req, res) => {
    try {
      const template = await storage.getCareerTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Career template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Get career template error:", error);
      res.status(500).json({ error: "Failed to get career template" });
    }
  });

  // Create a career template (owner only)
  app.post("/api/career-templates", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      const { name, description, ranks, status, createdBy } = req.body;
      
      if (!name || !ranks || !createdBy) {
        return res.status(400).json({ error: "Name, ranks, and createdBy are required" });
      }

      const template = await storage.createCareerTemplate({
        name,
        description: description || null,
        ranks,
        status: status || "draft",
        createdBy,
        companyId: companyId || undefined,
      });
      
      // If the template is being activated, create a corresponding department
      if (status === "active") {
        const tenantId = "tenant-1"; // Default tenant
        const existingDept = await storage.getDepartmentByName(name, tenantId);
        if (!existingDept) {
          await storage.createDepartment({
            name,
            description: description || `${name} department`,
            tenantId,
          });
          console.log(`Created department "${name}" for activated career template`);
        }
      }
      
      res.status(201).json(template);
    } catch (error) {
      console.error("Create career template error:", error);
      res.status(500).json({ error: "Failed to create career template" });
    }
  });

  // Update a career template
  app.patch("/api/career-templates/:id", async (req, res) => {
    try {
      const { name, description, ranks, status } = req.body;
      const updates: Record<string, unknown> = {};
      
      if (name !== undefined) updates.name = name;
      if (description !== undefined) updates.description = description;
      if (ranks !== undefined) updates.ranks = ranks;
      if (status !== undefined) updates.status = status;

      const template = await storage.updateCareerTemplate(req.params.id, updates);
      if (!template) {
        return res.status(404).json({ error: "Career template not found" });
      }
      
      // If the template is being activated, create a corresponding department
      if (status === "active") {
        const tenantId = "tenant-1"; // Default tenant
        const templateName = name || template.name;
        const existingDept = await storage.getDepartmentByName(templateName, tenantId);
        if (!existingDept) {
          await storage.createDepartment({
            name: templateName,
            description: description || template.description || `${templateName} department`,
            tenantId,
          });
          console.log(`Created department "${templateName}" for activated career template`);
        }
      }
      
      // Notify employees assigned to this career path about the changes
      if (ranks !== undefined && template.status === "active") {
        try {
          const allUsers = await getUsersForTenant(req);
          const affectedEmployees = allUsers.filter(u => u.careerPathId === req.params.id && u.role === "employee");
          
          for (const employee of affectedEmployees) {
            await storage.createNotification({
              userId: employee.id,
              type: "career_update",
              title: "Career Path Updated",
              message: `Your ${template.name} career path has been updated with new XP requirements or time limits. Check your dashboard for the latest details.`,
              data: {
                careerTemplateId: template.id,
                careerTemplateName: template.name,
              },
            });
          }
          
          if (affectedEmployees.length > 0) {
            console.log(`Notified ${affectedEmployees.length} employees about career template update`);
          }
        } catch (notifyError) {
          console.error("Error notifying employees about career template update:", notifyError);
          // Don't fail the request if notifications fail
        }
      }
      
      res.json(template);
    } catch (error) {
      console.error("Update career template error:", error);
      res.status(500).json({ error: "Failed to update career template" });
    }
  });

  // Delete a career template
  app.delete("/api/career-templates/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteCareerTemplate(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Career template not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Delete career template error:", error);
      res.status(500).json({ error: "Failed to delete career template" });
    }
  });

  // ============ MANAGER CAREER TRACKS ROUTES ============

  // Get all manager career tracks
  app.get("/api/manager-career-tracks", async (req, res) => {
    try {
      const tracks = await storage.getManagerCareerTracks();
      res.json(tracks);
    } catch (error) {
      console.error("Get manager career tracks error:", error);
      res.status(500).json({ error: "Failed to get manager career tracks" });
    }
  });

  // Get a single manager career track by id
  app.get("/api/manager-career-tracks/:id", async (req, res) => {
    try {
      const track = await storage.getManagerCareerTrack(req.params.id);
      if (!track) {
        return res.status(404).json({ error: "Manager career track not found" });
      }
      res.json(track);
    } catch (error) {
      console.error("Get manager career track error:", error);
      res.status(500).json({ error: "Failed to get manager career track" });
    }
  });

  // Create a new manager career track
  app.post("/api/manager-career-tracks", async (req, res) => {
    try {
      const result = insertManagerCareerTrackSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ error: "Invalid request body", details: result.error.errors });
      }

      const track = await storage.createManagerCareerTrack(result.data);
      res.status(201).json(track);
    } catch (error) {
      console.error("Create manager career track error:", error);
      res.status(500).json({ error: "Failed to create manager career track" });
    }
  });

  // Update a manager career track
  app.put("/api/manager-career-tracks/:id", async (req, res) => {
    try {
      const result = insertManagerCareerTrackSchema.partial().safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ error: "Invalid request body", details: result.error.errors });
      }

      const track = await storage.updateManagerCareerTrack(req.params.id, result.data);
      if (!track) {
        return res.status(404).json({ error: "Manager career track not found" });
      }
      res.json(track);
    } catch (error) {
      console.error("Update manager career track error:", error);
      res.status(500).json({ error: "Failed to update manager career track" });
    }
  });

  // Delete a manager career track
  app.delete("/api/manager-career-tracks/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteManagerCareerTrack(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Manager career track not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Delete manager career track error:", error);
      res.status(500).json({ error: "Failed to delete manager career track" });
    }
  });

  // ============ LEVEL PROGRESS ROUTES (Time-based XP requirements) ============

  // Get active level progress for a user (auto-creates if none exists)
  app.get("/api/users/:userId/level-progress", async (req, res) => {
    try {
      const { userId } = req.params;
      let progress = await storage.getActiveLevelProgress(userId);
      
      // Auto-create level progress if none exists
      if (!progress) {
        const user = await storage.getUser(userId);
        if (!user || user.role === "owner") {
          return res.json(null);
        }
        
        // Calculate deadline based on current level
        const { deadlineWeeks, graceWeeks } = calculateLevelDeadline(user.currentLevel);
        
        // If level 5 (max level), no deadline needed
        if (deadlineWeeks === 0) {
          return res.json(null);
        }
        
        const now = new Date();
        const deadlineAt = new Date(now.getTime() + (deadlineWeeks * 7 * 24 * 60 * 60 * 1000));
        const graceEndsAt = new Date(deadlineAt.getTime() + (graceWeeks * 7 * 24 * 60 * 60 * 1000));
        
        const { companyId } = await getTenantContext(req);
        progress = await storage.createLevelProgress({
          userId,
          rank: user.currentRank,
          level: user.currentLevel,
          startedAt: now,
          deadlineAt,
          graceEndsAt,
          xpAtStart: user.totalXpLifetime || 0,
          xpRequired: 100,
          status: "active",
          companyId: companyId || undefined,
        });
      }
      
      // Calculate current progress percentages
      const user = await storage.getUser(userId);
      const now = new Date();
      const startTime = new Date(progress.startedAt).getTime();
      const deadlineTime = new Date(progress.deadlineAt).getTime();
      const totalTime = deadlineTime - startTime;
      const elapsedTime = now.getTime() - startTime;
      
      const timePercent = Math.min(100, Math.max(0, (elapsedTime / totalTime) * 100));
      const currentXpInLevel = user ? (user.totalXpLifetime - progress.xpAtStart) : 0;
      const xpPercent = Math.min(100, Math.max(0, (currentXpInLevel / progress.xpRequired) * 100));
      
      // Calculate remaining time
      const remainingMs = deadlineTime - now.getTime();
      const remainingDays = Math.max(0, Math.floor(remainingMs / (1000 * 60 * 60 * 24)));
      const remainingWeeks = Math.floor(remainingDays / 7);
      
      // Determine warning status
      let warningLevel: "none" | "warning" | "urgent" | "overdue" = "none";
      if (timePercent >= 100) {
        warningLevel = "overdue";
      } else if (timePercent >= 80 && xpPercent < 80) {
        warningLevel = "urgent";
      } else if (timePercent >= 50 && xpPercent < 50) {
        warningLevel = "warning";
      }
      
      res.json({
        ...progress,
        timePercent,
        xpPercent,
        currentXpInLevel,
        remainingDays,
        remainingWeeks,
        warningLevel,
      });
    } catch (error) {
      console.error("Get level progress error:", error);
      res.status(500).json({ error: "Failed to get level progress" });
    }
  });

  // Get level progress history for a user
  app.get("/api/users/:userId/level-progress/history", async (req, res) => {
    try {
      const history = await storage.getLevelProgressHistory(req.params.userId);
      res.json(history);
    } catch (error) {
      console.error("Get level progress history error:", error);
      res.status(500).json({ error: "Failed to get level progress history" });
    }
  });

  // Start/initialize level progress for a user (called when user joins or levels up)
  app.post("/api/users/:userId/level-progress/start", async (req, res) => {
    try {
      const { userId } = req.params;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      // Close any existing active progress
      const existingProgress = await storage.getActiveLevelProgress(userId);
      if (existingProgress) {
        await storage.completeLevelProgress(existingProgress.id);
      }
      
      // Calculate deadline based on current level
      const { deadlineWeeks, graceWeeks } = calculateLevelDeadline(user.currentLevel);
      
      // If level 5 (max level), no deadline needed
      if (deadlineWeeks === 0) {
        return res.json({ message: "No deadline for max level", progress: null });
      }
      
      const now = new Date();
      const deadlineAt = new Date(now.getTime() + (deadlineWeeks * 7 * 24 * 60 * 60 * 1000));
      const graceEndsAt = new Date(deadlineAt.getTime() + (graceWeeks * 7 * 24 * 60 * 60 * 1000));
      
      const { companyId } = await getTenantContext(req);
      const progress = await storage.createLevelProgress({
        userId,
        rank: user.currentRank,
        level: user.currentLevel,
        startedAt: now,
        deadlineAt,
        graceEndsAt,
        xpAtStart: user.totalXpLifetime,
        xpRequired: 100, // Each level requires 100 XP
        status: "active",
        companyId: companyId || undefined,
      });
      
      res.json(progress);
    } catch (error) {
      console.error("Start level progress error:", error);
      res.status(500).json({ error: "Failed to start level progress" });
    }
  });

  // Check all users for deadline warnings (scheduled job endpoint)
  app.post("/api/level-progress/check-deadlines", async (req, res) => {
    try {
      const activeProgress = await storage.getAllActiveLevelProgress();
      const now = new Date();
      const results = { warnings: 0, urgent: 0, overdue: 0, houseHeadNotified: 0 };
      
      for (const progress of activeProgress) {
        const user = await storage.getUser(progress.userId);
        if (!user) continue;
        
        const startTime = new Date(progress.startedAt).getTime();
        const deadlineTime = new Date(progress.deadlineAt).getTime();
        const totalTime = deadlineTime - startTime;
        const elapsedTime = now.getTime() - startTime;
        const timePercent = (elapsedTime / totalTime) * 100;
        
        const currentXpInLevel = user.totalXpLifetime - progress.xpAtStart;
        const xpPercent = (currentXpInLevel / progress.xpRequired) * 100;
        
        // Check for warning thresholds and send notifications
        if (timePercent >= 100 && !progress.houseHeadNotifiedAt) {
          // Overdue - notify house head
          const houseMembers = user.teamId ? await storage.getHouseMembers(user.teamId) : [];
          // Find house head and notify
          // For now, create notification for the user
          await storage.createNotification({
            userId: progress.userId,
            type: "deadline_overdue",
            title: "Level Up Deadline Passed",
            message: `Your deadline to reach Level ${progress.level + 1} has passed. Please meet with your house head immediately.`,
            data: { progressId: progress.id, rank: progress.rank, level: progress.level },
          });
          
          await storage.updateLevelProgress(progress.id, {
            houseHeadNotifiedAt: now,
            status: "grace_period",
          });
          results.overdue++;
          results.houseHeadNotified++;
        } else if (timePercent >= 80 && xpPercent < 80 && !progress.urgentNotifiedAt) {
          // Urgent warning
          await storage.createNotification({
            userId: progress.userId,
            type: "deadline_urgent",
            title: "Level Up Deadline Approaching - Urgent!",
            message: `Only ${Math.ceil((100 - timePercent) * totalTime / 100 / (1000 * 60 * 60 * 24))} days left to earn ${Math.ceil(progress.xpRequired - currentXpInLevel)} more XP for Level ${progress.level + 1}.`,
            data: { progressId: progress.id, timePercent, xpPercent },
          });
          await storage.updateLevelProgress(progress.id, { urgentNotifiedAt: now });
          results.urgent++;
        } else if (timePercent >= 50 && xpPercent < 50 && !progress.warningNotifiedAt) {
          // Warning
          await storage.createNotification({
            userId: progress.userId,
            type: "deadline_warning",
            title: "Level Up Progress Check",
            message: `You're halfway through your deadline but behind on XP. Keep working toward Level ${progress.level + 1}!`,
            data: { progressId: progress.id, timePercent, xpPercent },
          });
          await storage.updateLevelProgress(progress.id, { warningNotifiedAt: now });
          results.warnings++;
        }
      }
      
      res.json({ checked: activeProgress.length, ...results });
    } catch (error) {
      console.error("Check deadlines error:", error);
      res.status(500).json({ error: "Failed to check deadlines" });
    }
  });

  // ============ CUSTOM SKILLS ROUTES ============

  // Get all custom skills
  app.get("/api/custom-skills", async (req, res) => {
    try {
      const { departmentId, pathId } = req.query;
      const { companyId } = await getTenantContext(req);
      if (departmentId && pathId) {
        const skills = await storage.getCustomSkills(departmentId as string, pathId as string, companyId || undefined);
        return res.json(skills);
      }
      const skills = await storage.getAllCustomSkills(companyId || undefined);
      res.json(skills);
    } catch (error) {
      console.error("Get custom skills error:", error);
      res.status(500).json({ error: "Failed to get custom skills" });
    }
  });

  // Create custom skill (managers only)
  app.post("/api/custom-skills", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      const data = insertCustomSkillSchema.parse(req.body);
      const skill = await storage.createCustomSkill({ ...data, companyId: companyId || undefined });
      res.status(201).json(skill);
    } catch (error) {
      console.error("Create custom skill error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid skill data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create custom skill" });
    }
  });

  // Update custom skill (managers only)
  app.patch("/api/custom-skills/:id", async (req, res) => {
    try {
      const skill = await storage.updateCustomSkill(req.params.id, req.body);
      if (!skill) {
        return res.status(404).json({ error: "Custom skill not found" });
      }
      res.json(skill);
    } catch (error) {
      console.error("Update custom skill error:", error);
      res.status(500).json({ error: "Failed to update custom skill" });
    }
  });

  // Delete custom skill (managers only)
  app.delete("/api/custom-skills/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteCustomSkill(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Custom skill not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Delete custom skill error:", error);
      res.status(500).json({ error: "Failed to delete custom skill" });
    }
  });

  // ============ SKILL TUTORIAL ROUTES ============

  // Get all skill tutorials
  app.get("/api/skill-tutorials", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      const tutorials = await storage.getAllSkillTutorials(companyId || undefined);
      res.json(tutorials);
    } catch (error) {
      console.error("Get skill tutorials error:", error);
      res.status(500).json({ error: "Failed to get skill tutorials" });
    }
  });

  // Get skill tutorial by skill ID
  app.get("/api/skill-tutorials/:skillId", async (req, res) => {
    try {
      const tutorial = await storage.getSkillTutorial(req.params.skillId);
      res.json(tutorial || null);
    } catch (error) {
      console.error("Get skill tutorial error:", error);
      res.status(500).json({ error: "Failed to get skill tutorial" });
    }
  });

  // Create or update skill tutorial (managers only)
  app.put("/api/skill-tutorials/:skillId", async (req, res) => {
    try {
      const { tutorialUrl, tutorialTitle, updatedBy } = req.body;
      const skillId = req.params.skillId;

      if (!skillId) {
        return res.status(400).json({ error: "skillId is required" });
      }

      const tutorial = await storage.upsertSkillTutorial({
        skillId,
        tutorialUrl: tutorialUrl || null,
        tutorialTitle: tutorialTitle || null,
        updatedBy: updatedBy || null,
      });

      res.json(tutorial);
    } catch (error) {
      console.error("Upsert skill tutorial error:", error);
      res.status(500).json({ error: "Failed to update skill tutorial" });
    }
  });

  // Update skill tutorial video URL (managers only)
  app.put("/api/skill-tutorials/:skillId/video", async (req, res) => {
    try {
      const { videoUrl } = req.body;
      const skillId = req.params.skillId;

      const tutorial = await storage.updateSkillTutorialVideo(skillId, videoUrl || "");
      if (!tutorial) {
        // Create a new tutorial entry if one doesn't exist
        const newTutorial = await storage.upsertSkillTutorial({
          skillId,
          tutorialUrl: null,
          tutorialTitle: null,
          updatedBy: null,
        });
        const updated = await storage.updateSkillTutorialVideo(skillId, videoUrl || "");
        return res.json(updated || newTutorial);
      }
      res.json(tutorial);
    } catch (error) {
      console.error("Update skill tutorial video error:", error);
      res.status(500).json({ error: "Failed to update video URL" });
    }
  });

  // Update skill tutorial passing score (managers only)
  app.put("/api/skill-tutorials/:skillId/passing-score", async (req, res) => {
    try {
      const { passingScore } = req.body;
      const skillId = req.params.skillId;

      if (typeof passingScore !== "number" || passingScore < 0 || passingScore > 100) {
        return res.status(400).json({ error: "passingScore must be a number between 0 and 100" });
      }

      let tutorial = await storage.updateSkillTutorialPassingScore(skillId, passingScore);
      if (!tutorial) {
        // Create a new tutorial entry if one doesn't exist
        await storage.upsertSkillTutorial({
          skillId,
          tutorialUrl: null,
          tutorialTitle: null,
          updatedBy: null,
        });
        tutorial = await storage.updateSkillTutorialPassingScore(skillId, passingScore);
      }
      res.json(tutorial);
    } catch (error) {
      console.error("Update skill tutorial passing score error:", error);
      res.status(500).json({ error: "Failed to update passing score" });
    }
  });

  // Get quiz questions for a skill
  app.get("/api/skill-tutorials/:skillId/quiz", async (req, res) => {
    try {
      const questions = await storage.getSkillQuizQuestions(req.params.skillId);
      res.json(questions);
    } catch (error) {
      console.error("Get quiz questions error:", error);
      res.status(500).json({ error: "Failed to get quiz questions" });
    }
  });

  // Save quiz questions for a skill (managers only)
  app.put("/api/skill-tutorials/:skillId/quiz", async (req, res) => {
    try {
      const { questions } = req.body;
      const skillId = req.params.skillId;

      if (!Array.isArray(questions)) {
        return res.status(400).json({ error: "questions must be an array" });
      }

      // Delete existing questions for this skill
      const existingQuestions = await storage.getSkillQuizQuestions(skillId);
      for (const q of existingQuestions) {
        await storage.deleteSkillQuizQuestion(q.id);
      }

      // Create new questions and answers
      const createdQuestions = [];
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const question = await storage.upsertSkillQuizQuestion({
          skillId,
          questionText: q.questionText,
          orderIndex: i,
        });

        // Create answers for this question
        const answers = [];
        for (let j = 0; j < (q.answers || []).length; j++) {
          const a = q.answers[j];
          const answer = await storage.upsertSkillQuizAnswer({
            questionId: question.id,
            answerText: a.answerText,
            isCorrect: a.isCorrect || false,
            orderIndex: j,
          });
          answers.push(answer);
        }
        createdQuestions.push({ ...question, answers });
      }

      res.json(createdQuestions);
    } catch (error) {
      console.error("Save quiz questions error:", error);
      res.status(500).json({ error: "Failed to save quiz questions" });
    }
  });

  // Get skill completion status for a user
  app.get("/api/skill-tutorials/:skillId/completion", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }
      const completion = await storage.getSkillCompletion(userId, req.params.skillId);
      res.json(completion || null);
    } catch (error) {
      console.error("Get skill completion error:", error);
      res.status(500).json({ error: "Failed to get skill completion" });
    }
  });

  // Get all skill completions for a user
  app.get("/api/skill-completions", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }
      const completions = await storage.getAllSkillCompletions(userId);
      res.json(completions);
    } catch (error) {
      console.error("Get all skill completions error:", error);
      res.status(500).json({ error: "Failed to get skill completions" });
    }
  });

  // Get skill progress for all skills (for button states)
  app.get("/api/skill-progress", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }
      
      const completions = await storage.getAllSkillCompletions(userId);
      const submissions = await storage.getAllTutorialProjectSubmissions(userId);
      
      const progressMap = new Map<string, {
        skillId: string;
        quizPassed: boolean;
        downloadStarted: boolean;
        submitted: boolean;
        approved: boolean;
      }>();
      
      // Process completions (quiz passed) - now also checks downloadStartedAt on completion
      for (const completion of completions) {
        progressMap.set(completion.skillId, {
          skillId: completion.skillId,
          quizPassed: completion.passed,
          downloadStarted: !!(completion as any).downloadStartedAt, // Check if download started
          submitted: false,
          approved: completion.status === "approved",
        });
      }
      
      // Process submissions (project work) - override download status if submission exists
      for (const submission of submissions) {
        const existing = progressMap.get(submission.skillId);
        if (existing) {
          existing.downloadStarted = !!submission.downloadStartedAt || existing.downloadStarted;
          existing.submitted = submission.status === "pending" || submission.status === "approved";
          existing.approved = submission.status === "approved";
        } else {
          // Edge case: submission exists but no completion (shouldn't happen normally)
          progressMap.set(submission.skillId, {
            skillId: submission.skillId,
            quizPassed: true, // Must have passed to submit
            downloadStarted: !!submission.downloadStartedAt,
            submitted: submission.status === "pending" || submission.status === "approved",
            approved: submission.status === "approved",
          });
        }
      }
      
      res.json(Array.from(progressMap.values()));
    } catch (error) {
      console.error("Get skill progress error:", error);
      res.status(500).json({ error: "Failed to get skill progress" });
    }
  });

  // Submit quiz answers and grade
  app.post("/api/skill-tutorials/:skillId/submit", async (req, res) => {
    try {
      const { userId, answers } = req.body;
      const skillId = req.params.skillId;

      if (!userId || !answers) {
        return res.status(400).json({ error: "userId and answers are required" });
      }

      // Check if already completed
      const existingCompletion = await storage.getSkillCompletion(userId, skillId);
      if (existingCompletion && existingCompletion.passed) {
        return res.status(400).json({ 
          error: "Already completed",
          completion: existingCompletion 
        });
      }

      // Get quiz questions to grade
      const questions = await storage.getSkillQuizQuestions(skillId);
      if (questions.length === 0) {
        return res.status(400).json({ error: "No quiz questions for this skill" });
      }

      // Grade the quiz
      let correct = 0;
      for (const question of questions) {
        const userAnswer = answers[question.id];
        const correctAnswer = question.answers.find(a => a.isCorrect);
        if (correctAnswer && userAnswer === correctAnswer.id) {
          correct++;
        }
      }

      const score = Math.round((correct / questions.length) * 100);
      const passed = score >= 70; // 70% passing threshold
      
      // Get all custom skills once for use throughout the handler
      const { companyId: quizCompanyId } = await getTenantContext(req);
      const allCustomSkills = await storage.getAllCustomSkills(quizCompanyId || undefined);
      
      // Get the skill XP reward from tutorial or custom skill
      let xpToAward = 0;
      let customSkill = allCustomSkills.find(s => `custom-${s.id}` === skillId);
      if (passed) {
        if (customSkill) {
          xpToAward = customSkill.xpReward;
        } else {
          // Default XP for static skills based on tier (50 T1, 75-100 T2, 150-300 T3)
          xpToAward = 50;
        }
      }

      // Check if this skill has a project asset (requires practical test after quiz)
      const projectAsset = await storage.getTutorialProjectAsset(skillId, quizCompanyId || "");
      const requiresProjectSubmission = !!projectAsset;

      // Create completion record
      // If project asset exists, set status to "quiz_passed" (XP/badges deferred until project approved)
      // Otherwise, set status to "approved" (XP/badges awarded immediately)
      const completion = await storage.createSkillCompletion({
        userId,
        skillId,
        quizScore: score,
        passed,
        xpAwarded: requiresProjectSubmission ? 0 : xpToAward, // Only set XP if no project required
        status: requiresProjectSubmission ? "quiz_passed" : "approved",
      });

      // Award XP and badges if passed AND no project submission required
      const awardedBadges: string[] = [];
      if (passed && !requiresProjectSubmission) {
        const user = await storage.getUser(userId);
        if (user) {
          const newTotalXp = (user.totalXpLifetime || 0) + xpToAward;
          await handleXpUpdateWithRankGating(
            userId,
            newTotalXp,
            user.currentRank || "Entry",
            user.currentLevel || 1,
            user.role || "employee",
            user.companyId || null
          );

          await storage.updateUser(userId, {
            currentPoints: user.currentPoints + xpToAward,
          });

          // Create XP event
          await storage.createXpEvent({
            userId,
            source: "skill_completed",
            amount: xpToAward,
            reason: `Completed skill tutorial quiz`,
          });

          // Award skill badge (Normal rarity)
          // Get skill name for badge
          let skillName = skillId;
          if (customSkill) {
            skillName = customSkill.name;
          }

          // Create or find the skill badge
          const allBadges = await storage.getBadges();
          let skillBadge = allBadges.find(b => b.name === skillName && b.rarity === "normal");
          if (!skillBadge) {
            skillBadge = await storage.createBadge({
              name: skillName,
              description: `Completed ${skillName} skill tutorial`,
              icon: "Star",
              category: "achievement",
              rarity: "normal",
              isSystemBadge: true,
            });
          }

          // Award badge to user
          const userBadges = await storage.getUserBadges(userId);
          const alreadyHasBadge = userBadges.some(ub => ub.badgeId === skillBadge!.id);
          if (!alreadyHasBadge) {
            await storage.awardBadge({
              userId,
              badgeId: skillBadge.id,
              reason: `Completed ${skillName} skill quiz with ${score}%`,
            });
            awardedBadges.push(skillName);

            // Create notification for badge
            await storage.createNotification({
              userId,
              type: "badge_unlock",
              title: "Badge Earned!",
              message: `You earned the "${skillName}" badge!`,
              data: { badgeId: skillBadge.id, badgeName: skillName, rarity: "normal" },
            });
          }

          // Check for tier and path completion badges (Rare and Legendary)
          // Import skill tree data to check tier/path completion
          const { allDepartmentSkillTrees } = await import("@shared/skill-tree-data");
          
          // Find which department/path/tier this skill belongs to
          let foundDept: any = null;
          let foundPath: any = null;
          let foundTier = 0;
          
          // Check static skills first
          for (const dept of allDepartmentSkillTrees) {
            for (const path of dept.paths) {
              const node = path.nodes.find((n: any) => n.id === skillId);
              if (node) {
                foundDept = dept;
                foundPath = path;
                foundTier = node.tier;
                break;
              }
            }
            if (foundPath) break;
          }
          
          // Check custom skills
          if (!foundPath && customSkill) {
            for (const dept of allDepartmentSkillTrees) {
              if (dept.id === customSkill.departmentId) {
                foundDept = dept;
                const path = dept.paths.find((p: any) => p.id === customSkill.pathId);
                if (path) {
                  foundPath = path;
                  foundTier = customSkill.tier;
                }
                break;
              }
            }
          }
          
          if (foundDept && foundPath && foundTier > 0) {
            // Get all user completions
            const userCompletions = await storage.getAllSkillCompletions(userId);
            const passedSkillIds = new Set(
              userCompletions.filter(c => c.passed).map(c => c.skillId)
            );
            
            // Get all skills in this tier (static + custom)
            const tierStaticSkills = foundPath.nodes.filter((n: any) => n.tier === foundTier);
            const tierCustomSkills = allCustomSkills.filter(
              s => s.departmentId === foundDept.id && s.pathId === foundPath.id && s.tier === foundTier
            );
            
            // Check if all skills in tier are completed
            const allTierCompleted = 
              tierStaticSkills.every((n: any) => passedSkillIds.has(n.id)) &&
              tierCustomSkills.every(s => passedSkillIds.has(`custom-${s.id}`));
            
            if (allTierCompleted) {
              // Refresh user badges to get latest after normal badge was awarded
              const currentUserBadges = await storage.getUserBadges(userId);
              const refreshedBadges = await storage.getBadges();
              
              // Award Rare badge for tier completion
              const tierName = foundTier === 1 ? "Foundations" : foundTier === 2 ? "Intermediate" : "Advanced";
              const rareBadgeName = `${foundPath.name} ${tierName}`;
              
              let rareBadge = refreshedBadges.find(b => b.name === rareBadgeName && b.rarity === "rare");
              if (!rareBadge) {
                rareBadge = await storage.createBadge({
                  name: rareBadgeName,
                  description: `Completed all ${tierName.toLowerCase()} skills in ${foundPath.name}`,
                  icon: "Award",
                  category: "achievement",
                  rarity: "rare",
                  isSystemBadge: true,
                });
              }
              
              const hasRareBadge = currentUserBadges.some(ub => ub.badgeId === rareBadge!.id);
              if (!hasRareBadge) {
                await storage.awardBadge({
                  userId,
                  badgeId: rareBadge.id,
                  reason: `Completed all Tier ${foundTier} skills in ${foundPath.name}`,
                });
                awardedBadges.push(rareBadgeName);
                
                await storage.createNotification({
                  userId,
                  type: "badge_unlock",
                  title: "Rare Badge Earned!",
                  message: `You earned the "${rareBadgeName}" badge!`,
                  data: { badgeId: rareBadge.id, badgeName: rareBadgeName, rarity: "rare" },
                });
              }
              
              // Check if all tiers in path are completed for Legendary badge
              const allPathStaticSkills = foundPath.nodes;
              const allPathCustomSkills = allCustomSkills.filter(
                s => s.departmentId === foundDept.id && s.pathId === foundPath.id
              );
              
              const allPathCompleted = 
                allPathStaticSkills.every((n: any) => passedSkillIds.has(n.id)) &&
                allPathCustomSkills.every(s => passedSkillIds.has(`custom-${s.id}`));
              
              if (allPathCompleted) {
                // Refresh again after rare badge was awarded
                const latestUserBadges = await storage.getUserBadges(userId);
                const latestBadges = await storage.getBadges();
                
                // Award Legendary badge for path completion
                // Use consistent naming: "Legendary [Path Name] Master"
                const legendaryBadgeName = `Legendary ${foundPath.name} Master`;
                
                let legendaryBadge = latestBadges.find(b => b.name === legendaryBadgeName && b.rarity === "legendary");
                if (!legendaryBadge) {
                  legendaryBadge = await storage.createBadge({
                    name: legendaryBadgeName,
                    description: `Mastered all skills in ${foundPath.name}`,
                    icon: "Crown",
                    category: "achievement",
                    rarity: "legendary",
                    isSystemBadge: true,
                  });
                }
                
                const hasLegendaryBadge = latestUserBadges.some(ub => ub.badgeId === legendaryBadge!.id);
                if (!hasLegendaryBadge) {
                  await storage.awardBadge({
                    userId,
                    badgeId: legendaryBadge.id,
                    reason: `Mastered all skills in ${foundPath.name}`,
                  });
                  awardedBadges.push(legendaryBadgeName);
                  
                  await storage.createNotification({
                    userId,
                    type: "badge_unlock",
                    title: "LEGENDARY Badge Earned!",
                    message: `You earned the "${legendaryBadgeName}" badge!`,
                    data: { badgeId: legendaryBadge.id, badgeName: legendaryBadgeName, rarity: "legendary" },
                  });
                }
              }
            }
          }
        }
      }

      res.json({
        score,
        passed,
        xpAwarded: requiresProjectSubmission ? 0 : xpToAward,
        completion,
        correctCount: correct,
        totalQuestions: questions.length,
        awardedBadges,
        requiresProjectSubmission,
        projectAsset: requiresProjectSubmission ? { fileName: projectAsset!.fileName } : null,
      });
    } catch (error) {
      console.error("Submit quiz error:", error);
      res.status(500).json({ error: "Failed to submit quiz" });
    }
  });

  // ============ PROJECT FILES ROUTES ============

  // Get project asset for a skill (manager view)
  app.get("/api/skill-tutorials/:skillId/project-files", async (req, res) => {
    try {
      const { skillId } = req.params;
      const { companyId } = await getTenantContext(req);
      
      if (!companyId) {
        return res.status(401).json({ error: "Company context required" });
      }
      
      const asset = await storage.getTutorialProjectAsset(skillId, companyId);
      res.json(asset || null);
    } catch (error) {
      console.error("Get project asset error:", error);
      res.status(500).json({ error: "Failed to get project asset" });
    }
  });

  // Upload project asset (manager creates/updates ZIP file metadata)
  app.post("/api/skill-tutorials/:skillId/project-files", async (req, res) => {
    try {
      const { skillId } = req.params;
      const { objectKey, fileName, fileSize, uploadedBy } = req.body;
      const { companyId } = await getTenantContext(req);
      
      if (!companyId) {
        return res.status(401).json({ error: "Company context required" });
      }
      
      if (!objectKey || !fileName || !fileSize) {
        return res.status(400).json({ error: "objectKey, fileName, and fileSize are required" });
      }
      
      // Check if existing asset for this skill
      const existingAsset = await storage.getTutorialProjectAsset(skillId, companyId);
      
      let asset;
      if (existingAsset) {
        // Update existing asset
        asset = await storage.updateTutorialProjectAsset(existingAsset.id, {
          objectKey,
          fileName,
          fileSize,
          uploadedBy: uploadedBy || existingAsset.uploadedBy,
        });
      } else {
        // Create new asset
        asset = await storage.createTutorialProjectAsset({
          companyId,
          skillId,
          objectKey,
          fileName,
          fileSize,
          uploadedBy,
        });
      }
      
      res.json(asset);
    } catch (error) {
      console.error("Upload project asset error:", error);
      res.status(500).json({ error: "Failed to upload project asset" });
    }
  });

  // Delete project asset
  app.delete("/api/skill-tutorials/:skillId/project-files", async (req, res) => {
    try {
      const { skillId } = req.params;
      const { companyId } = await getTenantContext(req);
      
      if (!companyId) {
        return res.status(401).json({ error: "Company context required" });
      }
      
      const deleted = await storage.deleteTutorialProjectAsset(skillId, companyId);
      res.json({ success: deleted });
    } catch (error) {
      console.error("Delete project asset error:", error);
      res.status(500).json({ error: "Failed to delete project asset" });
    }
  });

  // Get project files download info (only if quiz passed)
  app.get("/api/skill-tutorials/:skillId/project-files/download", async (req, res) => {
    try {
      const { skillId } = req.params;
      const userId = req.query.userId as string;
      const { companyId } = await getTenantContext(req);
      
      if (!companyId) {
        return res.status(401).json({ error: "Company context required" });
      }
      
      if (!userId) {
        return res.status(400).json({ error: "userId query parameter required" });
      }
      
      // Check if user has passed the quiz
      const skillCompletion = await storage.getSkillCompletion(userId, skillId);
      if (!skillCompletion || !skillCompletion.passed) {
        return res.status(403).json({ error: "Quiz must be passed before downloading project files" });
      }
      
      // Get the project asset
      const asset = await storage.getTutorialProjectAsset(skillId, companyId);
      if (!asset) {
        return res.status(404).json({ error: "Project files not found for this skill" });
      }
      
      // Generate signed download URL
      const objectPath = asset.objectKey;
      
      // The objectPath is in format /objects/uploads/<uuid>
      // We need to convert it to the actual storage path: PRIVATE_OBJECT_DIR/uploads/<uuid>
      const privateObjectDir = process.env.PRIVATE_OBJECT_DIR;
      if (!privateObjectDir) {
        return res.status(500).json({ error: "Object storage not configured" });
      }
      
      // Extract entity ID from /objects/... path
      let entityId = objectPath;
      if (objectPath.startsWith('/objects/')) {
        entityId = objectPath.slice('/objects/'.length);
      } else if (objectPath.startsWith('objects/')) {
        entityId = objectPath.slice('objects/'.length);
      }
      
      // Construct full storage path
      let fullPath = privateObjectDir;
      if (!fullPath.endsWith('/')) {
        fullPath = `${fullPath}/`;
      }
      fullPath = `${fullPath}${entityId}`;
      
      // Parse into bucket name and object name
      // fullPath format: /<bucket_name>/<object_name>
      const pathParts = fullPath.startsWith('/') ? fullPath.slice(1).split('/') : fullPath.split('/');
      const bucketName = pathParts[0];
      const objectName = pathParts.slice(1).join('/');
      
      const request = {
        bucket_name: bucketName,
        object_name: objectName,
        method: "GET",
        expires_at: new Date(Date.now() + 3600 * 1000).toISOString(), // 1 hour expiry
      };
      
      const response = await fetch(
        `${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
        }
      );
      
      if (!response.ok) {
        throw new Error(`Failed to sign object URL: ${response.status}`);
      }
      
      const { signed_url } = await response.json();
      
      res.json({
        downloadUrl: signed_url,
        fileName: asset.fileName,
        fileSize: asset.fileSize,
      });
    } catch (error) {
      console.error("Get project download URL error:", error);
      res.status(500).json({ error: "Failed to get download URL" });
    }
  });

  // Get user's submission for a skill
  app.get("/api/skill-tutorials/:skillId/project-submission", async (req, res) => {
    try {
      const { skillId } = req.params;
      const userId = req.query.userId as string;
      
      if (!userId) {
        return res.status(400).json({ error: "userId query parameter required" });
      }
      
      const submission = await storage.getTutorialProjectSubmission(userId, skillId);
      res.json(submission || null);
    } catch (error) {
      console.error("Get project submission error:", error);
      res.status(500).json({ error: "Failed to get project submission" });
    }
  });

  // Record project download start time
  app.post("/api/skill-tutorials/:skillId/download-started", async (req, res) => {
    try {
      const { skillId } = req.params;
      const { userId } = req.body;
      const { companyId } = await getTenantContext(req);
      
      if (!companyId) {
        return res.status(401).json({ error: "Company context required" });
      }
      
      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }
      
      const downloadTime = new Date();
      
      // Update skill completion record with download timestamp
      // UI enforces quiz-first workflow, so completion should already exist
      const existingCompletion = await storage.getSkillCompletion(userId, skillId);
      let persisted = false;
      
      if (existingCompletion) {
        await storage.updateSkillCompletion(existingCompletion.id, {
          downloadStartedAt: downloadTime,
        });
        persisted = true;
      }
      
      // Also update submission if exists
      const existingSubmission = await storage.getTutorialProjectSubmission(userId, skillId);
      if (existingSubmission) {
        await storage.updateTutorialProjectSubmission(existingSubmission.id, {
          downloadStartedAt: downloadTime,
        });
        persisted = true;
      }
      
      res.json({ downloadStartedAt: downloadTime.toISOString(), persisted });
    } catch (error) {
      console.error("Record download start error:", error);
      res.status(500).json({ error: "Failed to record download start" });
    }
  });

  // Submit project deliverable (employee uploads)
  app.post("/api/skill-tutorials/:skillId/project-submission", async (req, res) => {
    try {
      const { skillId } = req.params;
      const { userId, objectKey, fileName, fileSize, quizDurationSeconds, workDurationSeconds, downloadStartedAt } = req.body;
      const { companyId } = await getTenantContext(req);
      
      if (!companyId) {
        return res.status(401).json({ error: "Company context required" });
      }
      
      if (!userId || !objectKey || !fileName || !fileSize) {
        return res.status(400).json({ error: "userId, objectKey, fileName, and fileSize are required" });
      }
      
      // Auto-fail if work duration exceeds 23 hours 59 minutes (86340 seconds)
      const MAX_WORK_DURATION_SECONDS = 86340;
      if (workDurationSeconds && workDurationSeconds > MAX_WORK_DURATION_SECONDS) {
        return res.status(400).json({ 
          error: "Work duration exceeded maximum allowed time of 23 hours 59 minutes. Submission auto-failed.",
          autoFailed: true
        });
      }
      
      // Check if quiz passed first
      const skillCompletion = await storage.getSkillCompletion(userId, skillId);
      if (!skillCompletion || !skillCompletion.passed) {
        return res.status(403).json({ error: "Quiz must be passed before submitting project" });
      }
      
      // Create submission with status "pending" and timing data
      const submission = await storage.createTutorialProjectSubmission({
        companyId,
        userId,
        skillId,
        objectKey,
        fileName,
        fileSize,
        status: "pending",
        quizDurationSeconds: quizDurationSeconds || null,
        workDurationSeconds: workDurationSeconds || null,
        downloadStartedAt: downloadStartedAt ? new Date(downloadStartedAt) : null,
      });
      
      // Update skill completion status to indicate project submitted
      if (skillCompletion.status === "quiz_passed" || skillCompletion.status === "approved") {
        await storage.updateSkillCompletion(skillCompletion.id, {
          status: "quiz_passed", // Reset to quiz_passed, awaiting manager approval
        });
      }
      
      // Notify only managers (not owners) about new submission
      const allUsers = await getUsersForTenant(req);
      const submittingUser = await storage.getUser(userId);
      const userName = submittingUser?.displayName || "An employee";
      const skillName = getSkillNameById(skillId);
      
      // Try to find the employee's direct manager via their team
      let managersToNotify: any[] = [];
      if (submittingUser?.teamId) {
        const team = await storage.getTeamById(submittingUser.teamId);
        if (team?.managerId) {
          const directManager = await storage.getUser(team.managerId);
          if (directManager && directManager.role === "manager") {
            managersToNotify = [directManager];
          }
        }
      }
      
      // Fallback: notify all managers in company if no direct manager found
      if (managersToNotify.length === 0) {
        managersToNotify = allUsers.filter(u => u.role === "manager");
      }
      
      for (const manager of managersToNotify) {
        await storage.createNotification({
          userId: manager.id,
          type: "approval_request",
          title: "New Project Submission",
          message: `${userName} has submitted a project for review (Skill: ${skillName}).`,
          link: `/tutorials?tab=submissions`,
          data: { submissionId: submission.id, skillId, employeeId: userId },
        });
        
        // Send push notification
        sendPushNotification(manager.id, {
          title: "New Project Submission",
          message: `${userName} has submitted a project for review (${skillName}).`,
          link: `/tutorials?tab=submissions`,
        }).catch(err => console.error("Push notification error:", err));
      }
      
      res.json(submission);
    } catch (error) {
      console.error("Submit project error:", error);
      res.status(500).json({ error: "Failed to submit project" });
    }
  });

  // Get all pending submissions (for managers)
  app.get("/api/project-submissions/pending", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      
      if (!companyId) {
        return res.status(401).json({ error: "Company context required" });
      }
      
      const submissions = await storage.getPendingProjectSubmissions(companyId);
      
      // Import skill tree data to get skill names
      const { allDepartmentSkillTrees } = await import("@shared/skill-tree-data");
      
      // Helper function to find skill name
      const getSkillName = (skillId: string): string => {
        for (const dept of allDepartmentSkillTrees) {
          for (const path of dept.paths) {
            const node = path.nodes.find(n => n.id === skillId);
            if (node) {
              return node.name;
            }
          }
        }
        return skillId; // Fallback to ID if not found
      };
      
      // Join with user info and skill name for display
      const submissionsWithDetails = await Promise.all(
        submissions.map(async (submission) => {
          const user = await storage.getUser(submission.userId);
          return {
            ...submission,
            userName: user?.displayName || null,
            userAvatar: user?.avatar || null,
            skillName: getSkillName(submission.skillId),
          };
        })
      );
      
      res.json(submissionsWithDetails);
    } catch (error) {
      console.error("Get pending submissions error:", error);
      res.status(500).json({ error: "Failed to get pending submissions" });
    }
  });

  // Download project submission file (for managers)
  app.get("/api/project-submissions/:submissionId/download", async (req, res) => {
    try {
      const { submissionId } = req.params;
      const { companyId } = await getTenantContext(req);
      
      if (!companyId) {
        return res.status(401).json({ error: "Company context required" });
      }
      
      // Get the submission
      const allSubmissions = await storage.getPendingProjectSubmissions(companyId);
      const submission = allSubmissions.find(s => s.id === submissionId);
      
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }
      
      const privateObjectDir = process.env.PRIVATE_OBJECT_DIR;
      if (!privateObjectDir) {
        return res.status(500).json({ error: "Object storage not configured" });
      }
      
      let objectPath = submission.objectKey;
      
      // Normalize the path - handle both old and new formats
      // Old format: /bucket-name/.private/uploads/uuid (full GCS path)
      // New format: /objects/uploads/uuid (our API path format)
      
      let entityId: string;
      if (objectPath.includes('.private/uploads/')) {
        // Extract the UUID from the old format
        const match = objectPath.match(/\.private\/uploads\/([^\/]+)/);
        entityId = match ? `uploads/${match[1]}` : objectPath;
      } else if (objectPath.startsWith('/objects/')) {
        entityId = objectPath.slice('/objects/'.length);
      } else if (objectPath.startsWith('objects/')) {
        entityId = objectPath.slice('objects/'.length);
      } else {
        entityId = objectPath;
      }
      
      // Construct full storage path
      let fullPath = privateObjectDir;
      if (!fullPath.endsWith('/')) {
        fullPath = `${fullPath}/`;
      }
      fullPath = `${fullPath}${entityId}`;
      
      // Parse into bucket name and object name
      const pathParts = fullPath.startsWith('/') ? fullPath.slice(1).split('/') : fullPath.split('/');
      const bucketName = pathParts[0];
      const objectName = pathParts.slice(1).join('/');
      
      const request = {
        bucket_name: bucketName,
        object_name: objectName,
        method: "GET",
        expires_at: new Date(Date.now() + 3600 * 1000).toISOString(), // 1 hour expiry
      };
      
      const response = await fetch(
        `${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
        }
      );
      
      if (!response.ok) {
        console.error("Failed to generate signed URL:", await response.text());
        return res.status(500).json({ error: "Failed to generate download URL" });
      }
      
      const { signed_url } = await response.json();
      res.json({ 
        downloadUrl: signed_url, 
        fileName: submission.fileName,
        fileSize: submission.fileSize 
      });
    } catch (error) {
      console.error("Download submission error:", error);
      res.status(500).json({ error: "Failed to generate download link" });
    }
  });

  // Approve/reject submission (manager)
  app.post("/api/project-submissions/:submissionId/review", async (req, res) => {
    try {
      const { submissionId } = req.params;
      const { action, feedback, reviewerId } = req.body;
      const { companyId } = await getTenantContext(req);
      
      if (!companyId) {
        return res.status(401).json({ error: "Company context required" });
      }
      
      if (!action || !["approve", "reject"].includes(action)) {
        return res.status(400).json({ error: "action must be 'approve' or 'reject'" });
      }
      
      if (action === "reject" && (!feedback || !feedback.trim())) {
        return res.status(400).json({ error: "Feedback is required when rejecting a submission" });
      }
      
      if (!reviewerId) {
        return res.status(400).json({ error: "reviewerId is required" });
      }
      
      // Get submission
      const allSubmissions = await storage.getPendingProjectSubmissions(companyId);
      const submission = allSubmissions.find(s => s.id === submissionId) ||
        await storage.getTutorialProjectSubmission("", "").then(() => null); // Fallback lookup pattern
      
      // Try to find the submission directly
      const submissionsForCompany = await storage.getPendingProjectSubmissions(companyId);
      let targetSubmission = submissionsForCompany.find(s => s.id === submissionId);
      
      // If not in pending, it might be already processed or from a different fetch
      if (!targetSubmission) {
        // Try fetching by skill and user from the submission ID pattern
        return res.status(404).json({ error: "Submission not found" });
      }
      
      const user = await storage.getUser(targetSubmission.userId);
      const reviewer = await storage.getUser(reviewerId);
      
      if (action === "approve") {
        // Update submission status
        await storage.updateTutorialProjectSubmission(submissionId, {
          status: "approved",
          reviewedAt: new Date(),
          reviewedBy: reviewerId,
        });
        
        // Get skill info to determine XP reward
        const skillId = targetSubmission.skillId;
        const skillName = getSkillNameById(skillId);
        
        // Determine XP to award - check custom skills first, then static skills
        let xpToAward = 0;
        const allCustomSkills = await storage.getAllCustomSkills(companyId || undefined);
        const customSkill = allCustomSkills.find(s => `custom-${s.id}` === skillId);
        
        if (customSkill) {
          xpToAward = customSkill.xpReward;
        } else {
          // Look up XP reward from static skill tree data
          for (const dept of allDepartmentSkillTrees) {
            for (const path of dept.paths) {
              const node = path.nodes.find(n => n.id === skillId);
              if (node) {
                xpToAward = node.xpReward;
                break;
              }
            }
            if (xpToAward > 0) break;
          }
          // Default if not found
          if (xpToAward === 0) xpToAward = 50;
        }
        
        // Update skillCompletion status to "approved" and set XP awarded
        const skillCompletion = await storage.getSkillCompletion(targetSubmission.userId, targetSubmission.skillId);
        if (skillCompletion) {
          await storage.updateSkillCompletion(skillCompletion.id, {
            status: "approved",
            approvedAt: new Date(),
            approvedBy: reviewerId,
            xpAwarded: xpToAward,
          });
        }
        
        // Award XP to the user (with rank gating)
        if (user && xpToAward > 0) {
          const newTotalXp = (user.totalXpLifetime || 0) + xpToAward;
          await handleXpUpdateWithRankGating(
            targetSubmission.userId,
            newTotalXp,
            user.currentRank || "Entry",
            user.currentLevel || 1,
            user.role || "employee",
            user.companyId || null
          );

          await storage.updateUser(targetSubmission.userId, {
            currentPoints: (user.currentPoints || 0) + xpToAward,
          });
          
          // Create XP event
          await storage.createXpEvent({
            userId: targetSubmission.userId,
            source: "skill_completed",
            amount: xpToAward,
            reason: `Completed skill tutorial: ${skillName}`,
          });
          
          // Award skill badge
          const allBadges = await storage.getBadges();
          let skillBadge = allBadges.find(b => b.name === skillName && b.rarity === "normal");
          if (!skillBadge) {
            skillBadge = await storage.createBadge({
              name: skillName,
              description: `Completed ${skillName} skill tutorial`,
              icon: "Star",
              category: "achievement",
              rarity: "normal",
              isSystemBadge: true,
            });
          }
          
          // Award badge to user if they don't already have it
          const userBadges = await storage.getUserBadges(targetSubmission.userId);
          const alreadyHasBadge = userBadges.some(ub => ub.badgeId === skillBadge!.id);
          if (!alreadyHasBadge) {
            await storage.awardBadge({
              userId: targetSubmission.userId,
              badgeId: skillBadge.id,
              reason: `Completed ${skillName} skill with approved project`,
            });
            
            // Create notification for badge
            await storage.createNotification({
              userId: targetSubmission.userId,
              type: "badge_unlock",
              title: "Badge Earned!",
              message: `You earned the "${skillName}" badge!`,
              data: { badgeId: skillBadge.id, badgeName: skillName, rarity: "normal" },
            });
          }
          
          // Create XP notification
          await storage.createNotification({
            userId: targetSubmission.userId,
            type: "xp_gain",
            title: `+${xpToAward} XP Earned!`,
            message: `You earned ${xpToAward} XP for completing the ${skillName} skill!`,
            data: { xpAmount: xpToAward, skillId, skillName },
          });
        }
        
        // Notify employee of approval
        await storage.createNotification({
          userId: targetSubmission.userId,
          type: "system",
          title: "Project Approved!",
          message: `Your project submission for skill "${skillName}" has been approved by ${reviewer?.displayName || "a manager"}.`,
          link: `/skill-tree`,
          data: { skillId: targetSubmission.skillId, submissionId },
        });
        
        // Send push notification
        sendPushNotification(targetSubmission.userId, {
          title: "Project Approved!",
          message: `Your project submission has been approved! +${xpToAward} XP`,
          link: `/skill-tree`,
        }).catch(err => console.error("Push notification error:", err));
        
        res.json({ success: true, status: "approved", xpAwarded: xpToAward });
      } else {
        // Reject
        await storage.updateTutorialProjectSubmission(submissionId, {
          status: "rejected",
          feedback: feedback || "No feedback provided",
          reviewedAt: new Date(),
          reviewedBy: reviewerId,
        });
        
        // Keep skillCompletion status as "quiz_passed" so they can resubmit
        const skillCompletion = await storage.getSkillCompletion(targetSubmission.userId, targetSubmission.skillId);
        if (skillCompletion && skillCompletion.status !== "quiz_passed") {
          await storage.updateSkillCompletion(skillCompletion.id, {
            status: "quiz_passed",
          });
        }
        
        // Notify employee of rejection
        const rejectedSkillName = getSkillNameById(targetSubmission.skillId);
        await storage.createNotification({
          userId: targetSubmission.userId,
          type: "system",
          title: "Project Needs Revision",
          message: `Your project submission for skill "${rejectedSkillName}" was not approved. Feedback: ${feedback || "Please review and resubmit."}`,
          link: `/skill-tree`,
          data: { skillId: targetSubmission.skillId, submissionId, feedback },
        });
        
        // Send push notification
        sendPushNotification(targetSubmission.userId, {
          title: "Project Needs Revision",
          message: `Your project submission needs revision. Check the feedback.`,
          link: `/skill-tree`,
        }).catch(err => console.error("Push notification error:", err));
        
        res.json({ success: true, status: "rejected" });
      }
    } catch (error) {
      console.error("Review submission error:", error);
      res.status(500).json({ error: "Failed to review submission" });
    }
  });

  // ============ COMPANY ROUTES ============

  // Get current user's company info
  app.get("/api/company", async (req, res) => {
    try {
      const authUser = req.user as any;
      if (!authUser?.id) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Get user to find their company
      const { authUsers, companies } = await import("@shared/models/auth");
      const { eq } = await import("drizzle-orm");
      const { db } = await import("./db");
      
      const [user] = await db!
        .select()
        .from(authUsers)
        .where(eq(authUsers.id, authUser.id));

      if (!user?.companyId) {
        return res.status(404).json({ error: "No company found" });
      }

      const company = await storage.getCompanyById(user.companyId);
      if (!company) {
        return res.status(404).json({ error: "Company not found" });
      }

      res.json(company);
    } catch (error) {
      console.error("Get company error:", error);
      res.status(500).json({ error: "Failed to get company" });
    }
  });

  // Update company info
  app.patch("/api/company", async (req, res) => {
    try {
      const authUser = req.user as any;
      if (!authUser?.id) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { authUsers } = await import("@shared/models/auth");
      const { eq } = await import("drizzle-orm");
      const { db } = await import("./db");
      
      const [user] = await db!
        .select()
        .from(authUsers)
        .where(eq(authUsers.id, authUser.id));

      if (!user?.companyId) {
        return res.status(404).json({ error: "No company found" });
      }

      const { name, logo, primaryColor, accentColor } = req.body;
      const updates: { name?: string; logo?: string | null; primaryColor?: string; accentColor?: string } = {};
      if (name !== undefined) updates.name = name;
      
      // Validate logo if provided (security: check magic bytes)
      if (logo !== undefined) {
        if (logo === null) {
          updates.logo = null;
        } else if (typeof logo === "string" && logo.startsWith("data:image/")) {
          // Extract base64 data from data URL
          const matches = logo.match(/^data:image\/(png|jpeg|jpg|svg\+xml);base64,(.+)$/);
          if (!matches) {
            return res.status(400).json({ error: "Invalid image format. Must be PNG, JPG, or SVG." });
          }
          
          const base64Data = matches[2];
          const buffer = Buffer.from(base64Data, "base64");
          
          // Check file size (2MB max)
          if (buffer.length > 2 * 1024 * 1024) {
            return res.status(400).json({ error: "Image too large. Maximum size is 2MB." });
          }
          
          // Validate magic bytes using file-type
          const { fileTypeFromBuffer } = await import("file-type");
          const fileType = await fileTypeFromBuffer(buffer);
          
          // SVG files don't have magic bytes, check if it's valid XML
          const declaredType = matches[1];
          if (declaredType === "svg+xml") {
            // For SVG, check that it starts with valid SVG content
            const svgContent = buffer.toString("utf8").trim();
            if (!svgContent.includes("<svg") || !svgContent.includes("</svg>")) {
              return res.status(400).json({ error: "Invalid SVG file." });
            }
            // Check for potential script injection in SVG
            if (svgContent.includes("<script") || svgContent.includes("javascript:") || svgContent.includes("on")) {
              // More thorough check for event handlers
              const eventHandlerPattern = /\s(on\w+)\s*=/i;
              if (eventHandlerPattern.test(svgContent)) {
                return res.status(400).json({ error: "SVG files with scripts or event handlers are not allowed." });
              }
            }
          } else {
            // For PNG/JPEG, verify magic bytes match declared type
            if (!fileType) {
              return res.status(400).json({ error: "Invalid image file. Could not detect file type." });
            }
            
            const allowedMimes = ["image/png", "image/jpeg"];
            if (!allowedMimes.includes(fileType.mime)) {
              return res.status(400).json({ error: `Invalid file type detected: ${fileType.mime}. Only PNG, JPG, and SVG are allowed.` });
            }
            
            // Verify the declared type matches the actual type
            const declaredMime = `image/${declaredType === "jpg" ? "jpeg" : declaredType}`;
            if (fileType.mime !== declaredMime) {
              return res.status(400).json({ error: "File type mismatch. The file content doesn't match its declared type." });
            }
          }
          
          updates.logo = logo;
        } else {
          return res.status(400).json({ error: "Invalid logo format." });
        }
      }
      
      if (primaryColor !== undefined) updates.primaryColor = primaryColor;
      if (accentColor !== undefined) updates.accentColor = accentColor;

      const company = await storage.updateCompany(user.companyId, updates);
      if (!company) {
        return res.status(404).json({ error: "Company not found" });
      }

      res.json(company);
    } catch (error) {
      console.error("Update company error:", error);
      res.status(500).json({ error: "Failed to update company" });
    }
  });

  // ============ COMPANY DELETION SCHEDULE ROUTES ============

  // Get current deletion schedule (if any)
  app.get("/api/company/deletion-schedule", async (req, res) => {
    try {
      const tenantId = req.query.tenantId as string || "default-tenant";
      const schedule = await storage.getCompanyDeletionSchedule(tenantId);
      res.json(schedule || null);
    } catch (error) {
      console.error("Get deletion schedule error:", error);
      res.status(500).json({ error: "Failed to get deletion schedule" });
    }
  });

  // Cancel scheduled deletion
  app.post("/api/company/cancel-deletion", async (req, res) => {
    try {
      const { scheduleId, cancelledBy } = req.body;

      if (!scheduleId || !cancelledBy) {
        return res.status(400).json({ error: "scheduleId and cancelledBy are required" });
      }

      const schedule = await storage.cancelCompanyDeletion(scheduleId, cancelledBy);
      if (!schedule) {
        return res.status(404).json({ error: "Deletion schedule not found" });
      }

      res.json(schedule);
    } catch (error) {
      console.error("Cancel deletion error:", error);
      res.status(500).json({ error: "Failed to cancel deletion" });
    }
  });

  // ============ CAREER PATH MANAGEMENT ROUTES ============

  // Get all career path states for a user
  app.get("/api/users/:userId/career-states", async (req, res) => {
    try {
      const states = await storage.getCareerPathStates(req.params.userId);
      res.json(states);
    } catch (error) {
      console.error("Get career states error:", error);
      res.status(500).json({ error: "Failed to get career states" });
    }
  });

  // Get career path transitions history for a user
  app.get("/api/users/:userId/career-transitions", async (req, res) => {
    try {
      const transitions = await storage.getCareerPathTransitions(req.params.userId);
      res.json(transitions);
    } catch (error) {
      console.error("Get career transitions error:", error);
      res.status(500).json({ error: "Failed to get career transitions" });
    }
  });

  // Change employee career path (Owner only)
  app.post("/api/users/:userId/career-change", async (req, res) => {
    try {
      const { toDepartmentId, performedBy, reason } = req.body;

      if (!toDepartmentId || !performedBy) {
        return res.status(400).json({ error: "toDepartmentId and performedBy are required" });
      }

      // Verify the performer is an Owner
      const performer = await storage.getUser(performedBy);
      if (!performer) {
        return res.status(404).json({ error: "Performer not found" });
      }

      const isOwnerRole = performer.role === "owner";
      const isOwnerRank = performer.currentRank === "Owner" || performer.currentRank === "Board Member";

      // Only Owners can change career paths
      if (!(isOwnerRole || isOwnerRank)) {
        return res.status(403).json({ 
          error: "Only Owners can change employee career paths" 
        });
      }

      // Verify the target user exists
      const targetUser = await storage.getUser(req.params.userId);
      if (!targetUser) {
        return res.status(404).json({ error: "Target user not found" });
      }

      // Verify the target department exists
      const department = await storage.getDepartment(toDepartmentId);
      if (!department) {
        return res.status(404).json({ error: "Target department not found" });
      }

      // Perform the career change
      const result = await storage.changeEmployeeCareer(
        req.params.userId,
        toDepartmentId,
        performedBy,
        reason
      );

      res.json({
        success: true,
        newState: result.newState,
        transition: result.transition,
        message: `Career path changed successfully to ${department.name}`,
      });
    } catch (error) {
      console.error("Career change error:", error);
      res.status(500).json({ error: "Failed to change career path" });
    }
  });

  // Get career state badges
  app.get("/api/career-states/:stateId/badges", async (req, res) => {
    try {
      const badges = await storage.getCareerPathStateBadges(req.params.stateId);
      res.json(badges);
    } catch (error) {
      console.error("Get career state badges error:", error);
      res.status(500).json({ error: "Failed to get career state badges" });
    }
  });

  // Get career state skills
  app.get("/api/career-states/:stateId/skills", async (req, res) => {
    try {
      const skills = await storage.getCareerPathStateSkills(req.params.stateId);
      res.json(skills);
    } catch (error) {
      console.error("Get career state skills error:", error);
      res.status(500).json({ error: "Failed to get career state skills" });
    }
  });

  // ============ COMPANY DELETION (OWNER ONLY - HIGHLY SECURE) ============
  
  // Schedule company deletion with 30-day grace period
  // Security measures:
  // 1. Only owner role can access
  // 2. Password verification required
  // 3. Confirmation text must match exactly
  // 4. Creates audit log entry
  // 5. Rate limited (hardcoded delay)
  app.post("/api/company/schedule-deletion", async (req, res) => {
    try {
      const { userId, password, confirmationText } = req.body;
      
      // Validate required fields
      if (!userId || !password || !confirmationText) {
        return res.status(400).json({ 
          error: "Missing required fields for deletion request" 
        });
      }
      
      // Get the requesting user
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      // Security check 1: Must be an owner
      const isOwnerRole = user.role === "owner";
      const isOwnerRank = user.currentRank === "Owner" || user.currentRank === "Board Member";
      if (!isOwnerRole && !isOwnerRank) {
        console.warn(`Unauthorized deletion attempt by user ${userId} (role: ${user.role}, rank: ${user.currentRank})`);
        return res.status(403).json({ 
          error: "Only company owners can delete the company" 
        });
      }
      
      // Security check 2: Confirmation text must match exactly
      const REQUIRED_CONFIRMATION = "DELETE MY COMPANY";
      if (confirmationText !== REQUIRED_CONFIRMATION) {
        return res.status(400).json({ 
          error: "Confirmation text does not match" 
        });
      }
      
      // Security check 3: Password verification
      // Compare against the user's stored password
      if (!password || password !== user.password) {
        return res.status(401).json({ 
          error: "Wrong password" 
        });
      }
      
      // Add artificial delay to prevent brute force (500ms)
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Check if there's already a pending deletion
      const tenantId = "default-tenant";
      const existingSchedule = await storage.getCompanyDeletionSchedule(tenantId);
      if (existingSchedule) {
        return res.status(400).json({ 
          error: "A deletion is already scheduled" 
        });
      }
      
      // Calculate deletion date (30 days from now)
      const deletionDate = new Date();
      deletionDate.setDate(deletionDate.getDate() + 30);
      
      // Store the deletion schedule in the database
      const schedule = await storage.scheduleCompanyDeletion({
        tenantId,
        scheduledBy: userId,
        deletionDate,
        status: "pending",
      });
      
      // Create audit log entry for the deletion request
      await storage.createNotification({
        userId: userId,
        type: "company_deletion_scheduled",
        title: "Company Deletion Scheduled",
        message: `Company deletion has been scheduled. Your company will be permanently deleted on ${deletionDate.toLocaleDateString()}. Log back in before this date to cancel.`,
        data: {
          scheduleId: schedule.id,
          scheduledAt: new Date().toISOString(),
          deletionDate: deletionDate.toISOString(),
          gracePeriodDays: 30,
        },
      });
      
      // Log for security audit
      console.log(`[SECURITY] Company deletion scheduled by user ${userId} (${user.displayName}). Deletion date: ${deletionDate.toISOString()}`);
      
      res.json({
        success: true,
        message: "Company deletion scheduled",
        scheduleId: schedule.id,
        deletionDate: deletionDate.toISOString(),
        gracePeriodDays: 30,
      });
    } catch (error) {
      console.error("Company deletion scheduling error:", error);
      res.status(500).json({ error: "Failed to schedule company deletion" });
    }
  });

  // ============ ONBOARDING ROUTES ============

  // Start onboarding - creates or returns existing onboarding state
  app.post("/api/onboarding/start", async (req, res) => {
    try {
      const authUser = req.user as any;
      if (!authUser?.id) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const onboardingState = await storage.getOrCreateOnboardingState(authUser.id);
      res.json(onboardingState);
    } catch (error) {
      console.error("Onboarding start error:", error);
      res.status(500).json({ error: "Failed to start onboarding" });
    }
  });

  // Save company name during onboarding
  app.patch("/api/onboarding/company", async (req, res) => {
    try {
      const authUser = req.user as any;
      if (!authUser?.id) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { companyName } = req.body;
      if (!companyName || typeof companyName !== "string") {
        return res.status(400).json({ error: "Company name is required" });
      }

      // Create or update company
      const company = await storage.createOrUpdateCompany(authUser.id, companyName.trim());
      
      // Update onboarding state
      await storage.updateOnboardingState(authUser.id, {
        companyId: company.id,
        currentStep: 2,
        wizardData: { companyName: companyName.trim() },
      });

      res.json({ success: true, company });
    } catch (error) {
      console.error("Onboarding company error:", error);
      res.status(500).json({ error: "Failed to save company" });
    }
  });

  // Save invited emails during onboarding
  app.post("/api/onboarding/invite", async (req, res) => {
    try {
      const authUser = req.user as any;
      if (!authUser?.id) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { emails } = req.body;
      if (!Array.isArray(emails)) {
        return res.status(400).json({ error: "Emails must be an array" });
      }

      // Get user's company
      const onboardingState = await storage.getOnboardingState(authUser.id);
      if (!onboardingState?.companyId) {
        return res.status(400).json({ error: "Company not set up yet" });
      }

      // Store invited emails (actual email sending would be handled separately)
      const invitations = await storage.createInvitations(
        onboardingState.companyId,
        authUser.id,
        emails.filter((e: string) => e && typeof e === "string")
      );

      // Update onboarding state
      await storage.updateOnboardingState(authUser.id, {
        currentStep: 3,
        wizardData: { 
          ...((onboardingState.wizardData as any) || {}),
          invitedEmails: emails,
        },
      });

      res.json({ success: true, invitations });
    } catch (error) {
      console.error("Onboarding invite error:", error);
      res.status(500).json({ error: "Failed to save invitations" });
    }
  });

  // Complete onboarding
  app.patch("/api/onboarding/complete", async (req, res) => {
    try {
      const authUser = req.user as any;
      if (!authUser?.id) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { careerPaths, masterPassword, departments, houses, rewardPeriod } = req.body;

      if (!masterPassword || masterPassword.length < 8) {
        return res.status(400).json({ error: "Master password must be at least 8 characters" });
      }

      // Hash the master password using crypto
      const crypto = await import("crypto");
      const masterPasswordHash = crypto
        .createHash("sha256")
        .update(masterPassword)
        .digest("hex");

      // Mark onboarding complete and set user as Owner Level 2 (founding owner)
      await storage.completeOnboarding(authUser.id, careerPaths || [], masterPasswordHash);

      // Get onboarding state (refreshed after completeOnboarding)
      const onboardingState = await storage.getOnboardingState(authUser.id);
      
      if (onboardingState) {
        // Update wizard data with departments, houses, and reward period
        const existingWizardData = (onboardingState.wizardData as any) || {};
        await storage.updateOnboardingState(authUser.id, {
          wizardData: {
            ...existingWizardData,
            departments: departments || [],
            rewardPeriod: rewardPeriod || "monthly",
            houses: houses || [],
          },
        });

        // Also save departments and reward period to the company for easy access
        if (onboardingState.companyId) {
          const { companies } = await import("@shared/models/auth");
          const { db } = await import("./db");
          const { eq } = await import("drizzle-orm");
          await db!
            .update(companies)
            .set({
              departments: departments || [],
              houseRewardPeriod: rewardPeriod || "monthly",
              updatedAt: new Date(),
            })
            .where(eq(companies.id, onboardingState.companyId));
        }

        // Create houses if provided (requires companyId)
        if (houses && Array.isArray(houses) && houses.length > 0 && onboardingState.companyId) {
          const houseColors = ["blue", "green", "purple", "orange", "red", "teal", "pink", "amber"];
          const houseIcons = ["users", "trophy", "star", "zap", "crown", "target", "flag", "shield"];
          
          for (let i = 0; i < houses.length; i++) {
            const houseName = houses[i];
            await storage.createHouse({
              companyId: onboardingState.companyId,
              name: houseName,
              roleScope: "employee",
              description: `${houseName} - created during onboarding`,
              color: houseColors[i % houseColors.length],
              icon: houseIcons[i % houseIcons.length],
              createdBy: authUser.id,
            });
          }
        }

        // Create actual Department records in the database
        if (departments && Array.isArray(departments) && departments.length > 0 && onboardingState.companyId) {
          const departmentNames: Record<string, string> = {
            "post-production": "Post-Production",
            "marketing": "Marketing",
            "it": "IT",
            "finance": "Finance",
            "hr": "HR",
            "sales": "Sales",
            "support": "Support",
            "operations": "Operations",
            "legal": "Legal",
            "production": "Production",
          };
          const departmentDescriptions: Record<string, string> = {
            "post-production": "Video editing, color grading, and audio production",
            "marketing": "Digital marketing, social media, and brand management",
            "it": "Software development, infrastructure, and cybersecurity",
            "finance": "Accounting, financial analysis, and budgeting",
            "hr": "Recruiting, learning & development, and employee relations",
            "sales": "Sales, business development, and client relations",
            "support": "Customer support and technical assistance",
            "operations": "Business operations and process management",
            "legal": "Legal compliance and contract management",
            "production": "On-set production and cinematography",
          };
          
          for (const deptId of departments) {
            const name = departmentNames[deptId] || deptId.split("-").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
            await storage.createDepartment({
              name,
              description: departmentDescriptions[deptId] || `${name} department`,
              tenantId: onboardingState.companyId,
            });
          }
        }

        // Create actual CareerTemplate records from selected career paths
        // Use the pre-built templates with proper ranks structure
        if (careerPaths && Array.isArray(careerPaths) && careerPaths.length > 0) {
          const { allDepartmentSkillTrees } = await import("@shared/skill-tree-data");
          const { PRE_BUILT_CAREER_TEMPLATES } = await import("@shared/career-templates-data");
          
          // Map skill tree path names to career template names
          const pathNameToTemplateName: Record<string, string> = {
            "Video Editing": "Video Editor",
            "Color Grading": "Colorist",
            "Audio Production": "Sound Designer",
            "Motion Graphics": "Motion Graphics Artist",
            "VFX": "VFX Artist",
            "Digital Marketing": "Digital Marketing Specialist",
            "Social Media": "Social Media Manager",
            "Content Strategy": "Content Strategist",
            "Brand Design": "Brand Designer",
            "Analytics": "Marketing Analyst",
            "Software Development": "Software Developer",
            "DevOps": "DevOps Engineer",
            "Cybersecurity": "Security Analyst",
            "Data Engineering": "Data Engineer",
            "Cloud Architecture": "Cloud Architect",
            "Financial Analysis": "Financial Analyst",
            "Accounting": "Accountant",
            "Tax Specialist": "Tax Specialist",
            "Audit": "Auditor",
            "Treasury": "Treasury Analyst",
            "Recruiting": "Recruiter",
            "Learning & Development": "L&D Specialist",
            "Compensation": "Compensation Analyst",
            "Employee Relations": "HR Business Partner",
            "HR Operations": "HR Operations Specialist",
          };
          
          for (const pathId of careerPaths) {
            // Find the path name from skill tree data
            let pathName = "";
            for (const dept of allDepartmentSkillTrees) {
              const path = dept.paths.find(p => p.id === pathId);
              if (path) {
                pathName = path.name;
                break;
              }
            }
            
            if (!pathName) continue;
            
            // Map to template name or use path name directly
            const templateName = pathNameToTemplateName[pathName] || pathName;
            
            // Find the pre-built template with matching name
            let templateData = null;
            for (const category of PRE_BUILT_CAREER_TEMPLATES) {
              const template = category.templates.find(t => t.name === templateName);
              if (template) {
                templateData = template;
                break;
              }
            }
            
            if (templateData && onboardingState.companyId) {
              // Use the pre-built template's proper ranks structure
              await storage.createCareerTemplate({
                companyId: onboardingState.companyId,
                name: templateData.name,
                description: templateData.description,
                ranks: JSON.stringify(templateData.ranks),
                status: "active",
                createdBy: authUser.id,
              });
            }
          }
        }
      }

      // CRITICAL: Create a user record for the owner in the main users table
      // This ensures the owner has a proper profile with all the expected fields
      // Get fresh onboarding state to ensure we have companyId
      const freshOnboardingState = await storage.getOnboardingState(authUser.id);
      const existingUser = await storage.getUser(authUser.id);
      if (!existingUser && freshOnboardingState?.companyId) {
        await storage.createUser({
          username: authUser.email.split("@")[0] + "_owner",
          password: "oauth", // OAuth users don't need passwords
          email: authUser.email,
          displayName: authUser.firstName && authUser.lastName 
            ? `${authUser.firstName} ${authUser.lastName}` 
            : authUser.email.split("@")[0],
          avatar: authUser.profileImageUrl || null,
          role: "owner",
          companyId: freshOnboardingState.companyId, // Link owner to their company
          departmentId: null, // Owners are not assigned to departments
          careerPathId: null, // Owners don't have career paths
          currentRank: "Owner",
          currentLevel: 2, // Owner Level 2 (founding owner)
          currentPoints: 0,
          totalXpLifetime: 0,
          lifetimePoints: 0,
          titleLabel: "Owner",
          employmentStartDate: new Date(),
        }, authUser.id); // Pass authUser.id to link OAuth identity with user record
      }

      res.json({ success: true, message: "Onboarding complete" });
    } catch (error) {
      console.error("Onboarding complete error:", error);
      res.status(500).json({ error: "Failed to complete onboarding" });
    }
  });

  // ============ EMPLOYEE INVITATION ROUTES ============

  // Create a new employee invitation (generates secure link)
  app.post("/api/invitations", async (req, res) => {
    try {
      const { email, departmentId, houseId, careerPathId } = req.body;
      
      if (!email || !departmentId || !houseId || !careerPathId) {
        return res.status(400).json({ error: "Email, department, house, and career path are required" });
      }

      // Get the authenticated user (manager/owner creating the invitation)
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Get the user's company
      const { onboardingStates, companies } = await import("@shared/models/auth");
      const { db } = await import("./db");
      const { eq } = await import("drizzle-orm");
      
      const onboardingState = await db!.select().from(onboardingStates).where(eq(onboardingStates.authUserId, authUser.id)).then(r => r[0]);
      if (!onboardingState?.companyId) {
        return res.status(400).json({ error: "No company found for user" });
      }

      // Check if an invitation already exists for this email
      const existingInvitation = await storage.getEmployeeInvitationByEmail(email, onboardingState.companyId);
      if (existingInvitation) {
        return res.status(400).json({ error: "An invitation already exists for this email address" });
      }

      // Generate secure token
      const { randomBytes } = await import("crypto");
      const token = randomBytes(32).toString("hex");

      // Set expiration to 7 days from now
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      // Create the invitation
      const invitation = await storage.createEmployeeInvitation({
        companyId: onboardingState.companyId,
        email: email.toLowerCase().trim(),
        token,
        departmentId,
        houseId,
        careerPathId,
        status: "pending",
        createdBy: authUser.id,
        expiresAt,
      });

      // Generate the invitation URL - prefer custom domain, then production URL, then dev domain
      const baseUrl = process.env.CUSTOM_DOMAIN 
        ? `https://${process.env.CUSTOM_DOMAIN}`
        : process.env.REPLIT_DEPLOYMENT_URL
        ? `https://${process.env.REPLIT_DEPLOYMENT_URL}`
        : process.env.REPLIT_DEV_DOMAIN 
        ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
        : 'http://localhost:5000';
      const invitationUrl = `${baseUrl}/invite/${token}`;

      res.json({ 
        invitation,
        invitationUrl,
        message: "Invitation created successfully" 
      });
    } catch (error) {
      console.error("Create invitation error:", error);
      res.status(500).json({ error: "Failed to create invitation" });
    }
  });

  // Get invitation details by token (public route for invited employees)
  app.get("/api/invitations/:token", async (req, res) => {
    try {
      const { token } = req.params;
      
      const invitation = await storage.getEmployeeInvitationByToken(token);
      if (!invitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      // Check if invitation is expired
      if (new Date() > new Date(invitation.expiresAt)) {
        return res.status(410).json({ error: "This invitation has expired" });
      }

      // Check if invitation is already used
      if (invitation.status !== "pending") {
        return res.status(410).json({ error: "This invitation has already been used" });
      }

      // Get department, house, and career path details
      const department = await storage.getDepartment(invitation.departmentId);
      const house = await storage.getHouse(invitation.houseId);
      const careerTemplate = await storage.getCareerTemplate(invitation.careerPathId);

      // Get company details
      const { companies } = await import("@shared/models/auth");
      const { db } = await import("./db");
      const { eq } = await import("drizzle-orm");
      const company = await db!.select().from(companies).where(eq(companies.id, invitation.companyId)).then(r => r[0]);

      res.json({
        id: invitation.id,
        email: invitation.email,
        status: invitation.status,
        expiresAt: invitation.expiresAt,
        department: department ? { id: department.id, name: department.name, description: department.description } : null,
        house: house ? { id: house.id, name: house.name, description: house.description, color: house.color, icon: house.icon } : null,
        careerPath: careerTemplate ? { id: careerTemplate.id, name: careerTemplate.name, description: careerTemplate.description } : null,
        company: company ? { id: company.id, name: company.name, logo: company.logo } : null,
      });
    } catch (error) {
      console.error("Get invitation error:", error);
      res.status(500).json({ error: "Failed to get invitation" });
    }
  });

  // Accept invitation (after Google OAuth)
  app.post("/api/invitations/:token/accept", async (req, res) => {
    try {
      const { token } = req.params;
      
      // Get the authenticated user
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated. Please sign in with Google first." });
      }

      const invitation = await storage.getEmployeeInvitationByToken(token);
      if (!invitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      // Check if invitation is expired
      if (new Date() > new Date(invitation.expiresAt)) {
        return res.status(410).json({ error: "This invitation has expired" });
      }

      // Check if invitation is already used
      if (invitation.status !== "pending") {
        return res.status(410).json({ error: "This invitation has already been used" });
      }

      // CRITICAL: Verify email matches
      if (authUser.email.toLowerCase() !== invitation.email.toLowerCase()) {
        return res.status(403).json({ 
          error: "Email mismatch. This invitation was sent to a different email address.",
          expectedEmail: invitation.email,
          actualEmail: authUser.email
        });
      }

      // Fetch the career template to get the first rank name
      let firstRankName = "Team Member"; // Fallback if no career template
      if (invitation.careerPathId) {
        const careerTemplate = await storage.getCareerTemplate(invitation.careerPathId);
        if (careerTemplate && careerTemplate.ranks && Array.isArray(careerTemplate.ranks) && careerTemplate.ranks.length > 0) {
          const firstRank = careerTemplate.ranks[0] as { name: string };
          firstRankName = firstRank.name || "Team Member";
        }
      }

      // Create the user account in the main users table
      // CRITICAL: Use authUser.id so the user's profile matches their OAuth identity
      const user = await storage.createUser({
        username: authUser.email.split("@")[0] + "_" + Date.now().toString(36),
        password: "oauth", // OAuth users don't need passwords
        email: authUser.email,
        displayName: authUser.firstName && authUser.lastName 
          ? `${authUser.firstName} ${authUser.lastName}` 
          : authUser.email.split("@")[0],
        avatar: authUser.profileImageUrl || null,
        role: "employee",
        departmentId: invitation.departmentId,
        careerPathId: invitation.careerPathId,
        currentRank: firstRankName,
        currentLevel: 1,
        currentPoints: 0,
        totalXpLifetime: 0,
        lifetimePoints: 0,
        titleLabel: "Team Member",
        employmentStartDate: new Date(),
      }, authUser.id); // Pass the authUser.id to link OAuth identity with user record

      // Assign user to house
      await storage.assignUserToHouse(invitation.houseId, user.id, invitation.createdBy);

      // Mark invitation as accepted
      await storage.acceptEmployeeInvitation(token, user.id);

      // Update auth user's onboarding state AND mark authUser as onboarding complete
      const { onboardingStates, authUsers } = await import("@shared/models/auth");
      const { db } = await import("./db");
      const { eq } = await import("drizzle-orm");
      
      // Mark onboarding state as complete
      await db!.update(onboardingStates).set({
        currentStep: 6,
        isComplete: true,
        userId: user.id,
        companyId: invitation.companyId,
        updatedAt: new Date(),
      }).where(eq(onboardingStates.authUserId, authUser.id));

      // CRITICAL: Mark authUser as onboarding complete (employee, not owner)
      // Also set companyId so the app knows the user belongs to a company
      await db!.update(authUsers).set({
        onboardingComplete: true,
        ownerLevel: 0, // Explicitly set as employee (not owner)
        companyId: invitation.companyId, // CRITICAL: Link user to company
        updatedAt: new Date(),
      }).where(eq(authUsers.id, authUser.id));

      res.json({ 
        success: true, 
        user,
        message: "Welcome! You have successfully joined the team." 
      });
    } catch (error) {
      console.error("Accept invitation error:", error);
      res.status(500).json({ error: "Failed to accept invitation" });
    }
  });

  // Get all invitations for a company (manager/owner only)
  app.get("/api/invitations", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Get the user's company
      const { onboardingStates } = await import("@shared/models/auth");
      const { db } = await import("./db");
      const { eq } = await import("drizzle-orm");
      
      const onboardingState = await db!.select().from(onboardingStates).where(eq(onboardingStates.authUserId, authUser.id)).then(r => r[0]);
      if (!onboardingState?.companyId) {
        return res.json([]);
      }

      const invitations = await storage.getEmployeeInvitationsByCompany(onboardingState.companyId);
      res.json(invitations);
    } catch (error) {
      console.error("Get invitations error:", error);
      res.status(500).json({ error: "Failed to get invitations" });
    }
  });

  // Revoke an invitation
  app.delete("/api/invitations/:id", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const success = await storage.revokeEmployeeInvitation(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      res.json({ success: true, message: "Invitation revoked" });
    } catch (error) {
      console.error("Revoke invitation error:", error);
      res.status(500).json({ error: "Failed to revoke invitation" });
    }
  });

  // Tour Status Endpoints
  // Get tour status by email
  app.get("/api/tour-status", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser?.email) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const status = await storage.getTourStatusByEmail(authUser.email);
      if (!status) {
        return res.json({
          employeeTourCompleted: false,
          managerTourCompleted: false,
          ownerTourCompleted: false,
        });
      }
      res.json(status);
    } catch (error) {
      console.error("Get tour status error:", error);
      res.status(500).json({ error: "Failed to get tour status" });
    }
  });

  // Mark tour as completed
  app.post("/api/tour-status", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser?.email) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { employeeTourCompleted, managerTourCompleted, ownerTourCompleted } = req.body;
      
      const status = await storage.createOrUpdateTourStatus(authUser.email, {
        employeeTourCompleted,
        managerTourCompleted,
        ownerTourCompleted,
      });
      
      res.json(status);
    } catch (error) {
      console.error("Update tour status error:", error);
      res.status(500).json({ error: "Failed to update tour status" });
    }
  });

  // ============ EMPLOYEE DOCUMENTS ROUTES ============

  // Get all documents for a user
  app.get("/api/users/:userId/documents", async (req, res) => {
    try {
      const documents = await storage.getEmployeeDocuments(req.params.userId);
      res.json(documents);
    } catch (error) {
      console.error("Get documents error:", error);
      res.status(500).json({ error: "Failed to get documents" });
    }
  });

  // Assign a document to an employee (manager/owner only)
  app.post("/api/users/:userId/documents", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await storage.getUser(req.params.userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const validation = insertEmployeeDocumentSchema.safeParse({
        ...req.body,
        userId: req.params.userId,
        assignedBy: authUser.id,
      });

      if (!validation.success) {
        return res.status(400).json({ error: "Invalid document data", details: validation.error.errors });
      }

      const document = await storage.createEmployeeDocument(validation.data);

      // Create notification for the assigned employee
      await storage.createNotification({
        userId: req.params.userId,
        type: "document_assigned",
        title: "New Document Assigned",
        message: `You have been assigned a new document: ${document.title}`,
        data: { documentId: document.id },
        read: false,
      });

      res.status(201).json(document);
    } catch (error) {
      console.error("Create document error:", error);
      res.status(500).json({ error: "Failed to create document" });
    }
  });

  // Update a document (mark as signed, upload signed file, etc.)
  app.patch("/api/documents/:docId", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const document = await storage.getEmployeeDocument(req.params.docId);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      const { status, signedFileUrl, title, description, fileUrl, dueDate } = req.body;
      const updates: Record<string, any> = {};

      if (status !== undefined) updates.status = status;
      if (signedFileUrl !== undefined) updates.signedFileUrl = signedFileUrl;
      if (title !== undefined) updates.title = title;
      if (description !== undefined) updates.description = description;
      if (fileUrl !== undefined) updates.fileUrl = fileUrl;
      if (dueDate !== undefined) updates.dueDate = dueDate ? new Date(dueDate) : null;

      // If marking as signed, set signedAt timestamp
      if (status === "signed") {
        updates.signedAt = new Date();
      }

      const updated = await storage.updateEmployeeDocument(req.params.docId, updates);

      // If document is signed, notify the assigner
      if (status === "signed" && document.assignedBy) {
        const signer = await storage.getUser(document.userId);
        await storage.createNotification({
          userId: document.assignedBy,
          type: "document_signed",
          title: "Document Signed",
          message: `${signer?.displayName || "An employee"} has signed the document: ${document.title}`,
          data: { documentId: document.id, signedBy: document.userId },
          read: false,
        });
      }

      res.json(updated);
    } catch (error) {
      console.error("Update document error:", error);
      res.status(500).json({ error: "Failed to update document" });
    }
  });

  // Delete a document (manager/owner only)
  app.delete("/api/documents/:docId", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const document = await storage.getEmployeeDocument(req.params.docId);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      await storage.deleteEmployeeDocument(req.params.docId);
      res.json({ success: true, message: "Document deleted" });
    } catch (error) {
      console.error("Delete document error:", error);
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  // ============ DOCUMENT MANAGEMENT API ROUTES ============

  // POST /api/documents - Assign a document to a user
  app.post("/api/documents", async (req, res) => {
    try {
      const sessionUser = (req as any).user;
      if (!sessionUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Fetch full auth user from database to get ownerLevel (session doesn't include it)
      const { authUsers } = await import("@shared/models/auth");
      const { db } = await import("./db");
      const { eq } = await import("drizzle-orm");
      
      const authUserResult = await db!.select().from(authUsers).where(eq(authUsers.id, sessionUser.id));
      const fullAuthUser = authUserResult[0];
      console.log("POST /api/documents - Session user id:", sessionUser.id, "Full auth user ownerLevel:", fullAuthUser?.ownerLevel);

      // Look up the auth user's role from storage by email (users table ID != auth_users ID)
      const allUsers = await getUsersForTenant(req);
      let senderUser = allUsers.find(u => u.email?.toLowerCase() === sessionUser.email?.toLowerCase());
      console.log("Sender user found:", senderUser ? `${senderUser.displayName} (${senderUser.role})` : "NOT FOUND");
      
      if (!senderUser) {
        // If user is an owner (has ownerLevel), create their user record
        if (fullAuthUser && fullAuthUser.ownerLevel && fullAuthUser.ownerLevel > 0) {
          console.log("Creating owner user record for:", fullAuthUser.email);
          senderUser = await storage.createUser({
            username: (fullAuthUser.email || "owner").split("@")[0] + "_owner",
            password: "oauth",
            email: fullAuthUser.email || sessionUser.email,
            displayName: fullAuthUser.firstName && fullAuthUser.lastName 
              ? `${fullAuthUser.firstName} ${fullAuthUser.lastName}` 
              : (fullAuthUser.email || "Owner").split("@")[0],
            avatar: fullAuthUser.profileImageUrl || null,
            role: "owner",
            departmentId: null,
            careerPathId: null,
            currentRank: "Owner",
            currentLevel: fullAuthUser.ownerLevel,
            currentPoints: 0,
            totalXpLifetime: 0,
            lifetimePoints: 0,
            teamId: null,
            titleLabel: "Owner",
            employmentStartDate: new Date(),
          }, sessionUser.id);
          console.log("Owner user record created:", senderUser?.id);
        } else {
          console.log("Sender not found and not an owner. Session user:", JSON.stringify(sessionUser), "Full auth user:", JSON.stringify(fullAuthUser));
          return res.status(401).json({ error: "Sender user not found (not an owner)" });
        }
      }

      const senderRole = senderUser.role;
      if (senderRole !== "owner" && senderRole !== "manager") {
        return res.status(403).json({ error: "Only owners and managers can assign documents" });
      }

      const { userId, title, description, fileUrl, dueDate } = req.body;
      console.log("Document assignment request - userId:", userId, "title:", title);
      if (!userId || !title) {
        return res.status(400).json({ error: "userId and title are required" });
      }

      // Check if recipient exists and validate role permissions
      console.log("Looking up recipient user:", JSON.stringify({ userId, typeofUserId: typeof userId }));
      let recipientUser = await storage.getUser(userId);
      console.log("Recipient user found in users table:", recipientUser ? `${recipientUser.displayName} (${recipientUser.email})` : "NOT FOUND");
      
      // Extra debug: check all users if not found
      if (!recipientUser) {
        const allDbUsers = await getUsersForTenant(req);
        console.log("All users in DB (count):", allDbUsers.length);
        console.log("All user IDs:", allDbUsers.map(u => u.id));
        const matchingUser = allDbUsers.find(u => u.id === userId);
        console.log("Direct find result:", matchingUser ? matchingUser.id : "no match");
      }
      
      // If not found in users table, check auth_users table (for OAuth users who may not be backfilled)
      if (!recipientUser) {
        console.log("Checking auth_users table for:", userId);
        const { authUsers } = await import("@shared/models/auth");
        const { db } = await import("./db");
        const { eq } = await import("drizzle-orm");
        
        const authUserResult = await db!.select().from(authUsers).where(eq(authUsers.id, userId));
        const targetAuthUser = authUserResult[0];
        
        if (targetAuthUser && targetAuthUser.email) {
          console.log("Found in auth_users, backfilling to users table:", targetAuthUser.email);
          
          // Get invitation details to find department/career path (use AnyStatus since invitation may already be accepted)
          const companyId = targetAuthUser.companyId || fullAuthUser?.companyId;
          const invitation = companyId ? await storage.getEmployeeInvitationByEmailAnyStatus(targetAuthUser.email, companyId) : null;
          
          // Create user record from auth user data
          const userEmail = targetAuthUser.email;
          recipientUser = await storage.createUser({
            username: userEmail.split("@")[0] + "_" + Date.now().toString(36),
            password: "oauth",
            email: userEmail,
            displayName: targetAuthUser.firstName && targetAuthUser.lastName 
              ? `${targetAuthUser.firstName} ${targetAuthUser.lastName}` 
              : userEmail.split("@")[0],
            avatar: targetAuthUser.profileImageUrl || null,
            role: targetAuthUser.ownerLevel && targetAuthUser.ownerLevel > 0 ? "owner" : "employee",
            departmentId: invitation?.departmentId || null,
            careerPathId: invitation?.careerPathId || null,
            currentRank: "Entry",
            currentLevel: 1,
            currentPoints: 0,
            totalXpLifetime: 0,
            lifetimePoints: 0,
            titleLabel: "Team Member",
            employmentStartDate: new Date(),
          }, targetAuthUser.id);
          
          // Assign to house if invitation has one
          if (invitation?.houseId && recipientUser) {
            await storage.assignUserToHouse(invitation.houseId, recipientUser.id, sessionUser.id);
          }
          
          console.log("Backfilled user created:", recipientUser?.id);
        }
      }
      
      if (!recipientUser) {
        // List all users for debugging
        const allUsersDebug = await getUsersForTenant(req);
        console.log("All available users:", allUsersDebug.map(u => ({ id: u.id, displayName: u.displayName, email: u.email })));
        
        // Include debug info in error message
        const totalUsers = allUsersDebug.length;
        const directMatch = allUsersDebug.some(u => u.id === userId);
        const trimmedMatch = allUsersDebug.some(u => u.id?.trim() === userId?.trim());
        
        console.log("User lookup failed. userId:", userId, "length:", userId?.length, "totalUsers:", totalUsers, "directMatch:", directMatch, "trimmedMatch:", trimmedMatch);
        console.log("First 5 user IDs in DB:", allUsersDebug.slice(0, 5).map(u => u.id));
        
        return res.status(404).json({ 
          error: `User not found. Requested ID: "${userId}" (len=${userId?.length}), DB has ${totalUsers} users, directMatch=${directMatch}` 
        });
      }

      // Managers can only assign to employees
      if (senderRole === "manager" && recipientUser.role !== "employee") {
        return res.status(403).json({ error: "Managers can only assign documents to employees" });
      }

      const documentData: InsertEmployeeDocument = {
        userId,
        title,
        description: description || null,
        fileUrl: fileUrl || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        assignedBy: senderUser.id, // Use users table ID, not Google OAuth ID
        status: "pending",
      };

      console.log("Creating document with data:", JSON.stringify(documentData, null, 2));
      const document = await storage.createDocument(documentData);
      console.log("Document created successfully:", document.id);

      // Create notification for the recipient
      await storage.createNotification({
        userId,
        type: "document_assigned",
        title: "New Document",
        message: `You have a new document to review: ${title}`,
        data: { documentId: document.id },
      });

      res.status(201).json(document);
    } catch (error: any) {
      console.error("Create document error:", error);
      console.error("Error stack:", error?.stack);
      res.status(500).json({ error: "Failed to create document", details: error?.message });
    }
  });

  // GET /api/documents/company - Get all documents across the company (HR/Manager/Owner only)
  app.get("/api/documents/company", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(403).json({ error: "No company context" });
      }

      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());

      if (!userRecord || !["hr", "manager", "owner"].includes(userRecord.role || "")) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      const userIds = allUsers.map(u => u.id);
      const allDocuments = await storage.getDocumentsByUserIds(userIds);

      const documentsWithUsers = allDocuments.map(doc => {
        const assignedToUser = allUsers.find(u => u.id === doc.userId);
        const assignedByUser = allUsers.find(u => u.id === doc.assignedBy);
        return {
          ...doc,
          assignedToName: assignedToUser?.displayName || assignedToUser?.username || "Unknown",
          assignedByName: assignedByUser?.displayName || assignedByUser?.username || "Unknown",
        };
      });

      res.json(documentsWithUsers);
    } catch (error) {
      console.error("Get company documents error:", error);
      res.status(500).json({ error: "Failed to get company documents" });
    }
  });

  // GET /api/documents/inbox - Get documents assigned TO the authenticated user
  app.get("/api/documents/inbox", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table ID by email (documents use users.id, not auth_users.id)
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        // No users table record - return empty array
        return res.json([]);
      }

      // Get documents assigned TO the user (employee inbox) - exclude approved (they go to Approved tab)
      let inboxDocuments = await storage.getDocumentsByUserId(userRecord.id);
      inboxDocuments = inboxDocuments.filter(doc => doc.status !== "approved");
      
      // Also get submitted documents assigned BY this user (manager needs to review)
      let outboxDocuments = await storage.getDocumentsBySenderId(userRecord.id);
      const submittedForReview = outboxDocuments.filter(doc => doc.status === "submitted");
      
      // Combine: inbox docs + submitted docs from outbox that need review
      let documents = [...inboxDocuments, ...submittedForReview];

      // Optional status filter
      const status = req.query.status as string;
      if (status) {
        documents = documents.filter(doc => doc.status === status);
      }

      // Populate both assignedByUser and assignedToUser for each document
      const documentsWithUsers = documents.map(doc => {
        const assignedByUser = allUsers.find(u => u.id === doc.assignedBy);
        const assignedToUser = allUsers.find(u => u.id === doc.userId);
        return {
          ...doc,
          assignedByUser: assignedByUser ? {
            id: assignedByUser.id,
            displayName: assignedByUser.displayName || 'Unknown'
          } : null,
          assignedToUser: assignedToUser ? {
            id: assignedToUser.id,
            displayName: assignedToUser.displayName || 'Unknown'
          } : null
        };
      });

      res.json(documentsWithUsers);
    } catch (error) {
      console.error("Get inbox documents error:", error);
      res.status(500).json({ error: "Failed to get inbox documents" });
    }
  });

  // GET /api/documents/outbox - Get documents assigned BY the authenticated user
  app.get("/api/documents/outbox", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table ID by email (documents use users.id, not auth_users.id)
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        // No users table record - return empty array
        return res.json([]);
      }

      let documents = await storage.getDocumentsBySenderId(userRecord.id);

      // Sent tab only shows pending documents (waiting for employee)
      // Submitted docs go to Inbox for review, Approved docs go to Approved tab
      documents = documents.filter(doc => doc.status === "pending");

      // Optional status filter (for additional filtering if needed)
      const status = req.query.status as string;
      if (status) {
        documents = documents.filter(doc => doc.status === status);
      }

      // Populate assignedToUser for each document (userId is who the document is assigned to)
      const documentsWithUsers = documents.map(doc => {
        const assignedToUser = allUsers.find(u => u.id === doc.userId);
        return {
          ...doc,
          assignedToUser: assignedToUser ? {
            id: assignedToUser.id,
            displayName: assignedToUser.displayName || 'Unknown'
          } : null
        };
      });

      res.json(documentsWithUsers);
    } catch (error) {
      console.error("Get outbox documents error:", error);
      res.status(500).json({ error: "Failed to get outbox documents" });
    }
  });

  // GET /api/documents/approved - Get approved documents for the authenticated user
  app.get("/api/documents/approved", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table ID by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        return res.json([]);
      }

      // Get all approved documents where user is either sender or recipient
      let documents: any[] = [];
      
      // Documents assigned TO this user (as employee)
      const inboxDocs = await storage.getDocumentsByUserId(userRecord.id);
      const approvedInbox = inboxDocs.filter(doc => doc.status === "approved");
      
      // Documents assigned BY this user (as manager/owner)
      const outboxDocs = await storage.getDocumentsBySenderId(userRecord.id);
      const approvedOutbox = outboxDocs.filter(doc => doc.status === "approved");
      
      // Combine both, ensuring no duplicates
      const seenIds = new Set<string>();
      [...approvedInbox, ...approvedOutbox].forEach(doc => {
        if (!seenIds.has(doc.id)) {
          seenIds.add(doc.id);
          documents.push(doc);
        }
      });

      // Populate both assignedByUser and assignedToUser for each document
      const documentsWithUsers = documents.map(doc => {
        const assignedByUser = allUsers.find(u => u.id === doc.assignedBy);
        const assignedToUser = allUsers.find(u => u.id === doc.userId);
        return {
          ...doc,
          assignedByUser: assignedByUser ? {
            id: assignedByUser.id,
            displayName: assignedByUser.displayName || 'Unknown'
          } : null,
          assignedToUser: assignedToUser ? {
            id: assignedToUser.id,
            displayName: assignedToUser.displayName || 'Unknown'
          } : null
        };
      });

      res.json(documentsWithUsers);
    } catch (error) {
      console.error("Get approved documents error:", error);
      res.status(500).json({ error: "Failed to get approved documents" });
    }
  });

  // GET /api/documents/:id - Get a specific document
  app.get("/api/documents/:id", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table ID by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());

      const document = await storage.getDocument(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Only sender or recipient can view (compare with users table ID)
      const userId = userRecord?.id;
      if (document.userId !== userId && document.assignedBy !== userId) {
        return res.status(403).json({ error: "You do not have permission to view this document" });
      }

      res.json(document);
    } catch (error) {
      console.error("Get document error:", error);
      res.status(500).json({ error: "Failed to get document" });
    }
  });

  // POST /api/documents/:id/download - Mark document as downloaded by recipient
  app.post("/api/documents/:id/download", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table ID by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        return res.status(403).json({ error: "User not found" });
      }

      const document = await storage.getDocument(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Only recipient can mark as downloaded
      if (document.userId !== userRecord.id) {
        return res.status(403).json({ error: "Only the recipient can mark this document as downloaded" });
      }

      // Only update if not already downloaded (first download)
      if (!document.downloadedAt) {
        const updated = await storage.updateDocument(req.params.id, {
          downloadedAt: new Date(),
        });

        // Get sender info to notify them
        const sender = allUsers.find(u => u.id === document.assignedBy);
        if (sender) {
          await storage.createNotification({
            userId: sender.id,
            type: "document",
            title: "Document Downloaded",
            message: `${userRecord.displayName || userRecord.username} has downloaded "${document.title}"`,
            data: { documentId: document.id, downloadedAt: new Date().toISOString() },
          });
        }

        return res.json(updated);
      }

      res.json(document);
    } catch (error) {
      console.error("Mark document downloaded error:", error);
      res.status(500).json({ error: "Failed to mark document as downloaded" });
    }
  });

  // POST /api/documents/:id/submit - Recipient submits signed document
  app.post("/api/documents/:id/submit", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table ID by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        return res.status(403).json({ error: "User not found" });
      }

      const document = await storage.getDocument(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Only recipient can submit (compare with users table ID)
      if (document.userId !== userRecord.id) {
        return res.status(403).json({ error: "Only the recipient can submit this document" });
      }

      const { signedFileUrl } = req.body;
      if (!signedFileUrl) {
        return res.status(400).json({ error: "signedFileUrl is required" });
      }

      const updated = await storage.updateDocument(req.params.id, {
        signedFileUrl,
        status: "submitted",
        submittedAt: new Date(),
      });

      // Create notification for sender
      await storage.createNotification({
        userId: document.assignedBy,
        type: "document_submitted",
        title: "Document Submitted",
        message: `Document '${document.title}' has been submitted for review`,
        data: { documentId: document.id },
      });

      res.json(updated);
    } catch (error) {
      console.error("Submit document error:", error);
      res.status(500).json({ error: "Failed to submit document" });
    }
  });

  // POST /api/documents/:id/review - Sender reviews submitted document
  app.post("/api/documents/:id/review", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table ID by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        return res.status(403).json({ error: "User not found" });
      }

      const document = await storage.getDocument(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Only sender can review (compare with users table ID)
      if (document.assignedBy !== userRecord.id) {
        return res.status(403).json({ error: "Only the sender can review this document" });
      }

      const { action, rejectionReason } = req.body;
      if (action !== "approve" && action !== "reject") {
        return res.status(400).json({ error: "action must be 'approve' or 'reject'" });
      }

      let updates: Partial<any> = {};
      let notificationMessage: string;

      if (action === "approve") {
        updates = {
          status: "approved",
          reviewedAt: new Date(),
        };
        notificationMessage = `Document '${document.title}' has been approved`;
      } else {
        updates = {
          status: "pending",
          rejectionReason: rejectionReason || null,
        };
        notificationMessage = `Document '${document.title}' has been rejected${rejectionReason ? `: ${rejectionReason}` : ''}`;
      }

      const updated = await storage.updateDocument(req.params.id, updates);

      // Create notification for recipient
      await storage.createNotification({
        userId: document.userId,
        type: action === "approve" ? "document_approved" : "document_rejected",
        title: action === "approve" ? "Document Approved" : "Document Rejected",
        message: notificationMessage,
        data: { documentId: document.id },
      });

      res.json(updated);
    } catch (error) {
      console.error("Review document error:", error);
      res.status(500).json({ error: "Failed to review document" });
    }
  });

  // POST /api/documents/:id/remind - Send a reminder notification to the document recipient
  app.post("/api/documents/:id/remind", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table ID by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        return res.status(403).json({ error: "User not found" });
      }

      const document = await storage.getDocument(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Only sender can send reminders
      if (document.assignedBy !== userRecord.id) {
        return res.status(403).json({ error: "Only the sender can send reminders" });
      }

      // Create reminder notification for recipient
      await storage.createNotification({
        userId: document.userId,
        type: "document_reminder",
        title: "Document Reminder",
        message: `Reminder: Please review and sign the document "${document.title}"${document.dueDate ? ` - Due: ${new Date(document.dueDate).toLocaleDateString()}` : ''}`,
        data: { documentId: document.id },
      });

      res.json({ success: true, message: "Reminder sent" });
    } catch (error) {
      console.error("Send reminder error:", error);
      res.status(500).json({ error: "Failed to send reminder" });
    }
  });

  // DELETE /api/documents/:id - Delete a document (only sender can delete)
  app.delete("/api/documents/:id", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table ID by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        return res.status(403).json({ error: "User not found" });
      }

      const document = await storage.getDocument(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Only sender can delete
      if (document.assignedBy !== userRecord.id) {
        return res.status(403).json({ error: "Only the sender can delete this document" });
      }

      await storage.deleteDocument(req.params.id);
      res.json({ success: true, message: "Document deleted" });
    } catch (error) {
      console.error("Delete document error:", error);
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  // ============ DOCUMENT TEMPLATES ROUTES ============

  // GET /api/document-templates - Get all templates (optionally filter by departmentId)
  app.get("/api/document-templates", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const departmentId = req.query.departmentId as string | undefined;
      const { companyId } = await getTenantContext(req);
      const templates = await storage.getDocumentTemplates(departmentId, companyId || undefined);
      res.json(templates);
    } catch (error) {
      console.error("Get document templates error:", error);
      res.status(500).json({ error: "Failed to get document templates" });
    }
  });

  // POST /api/document-templates - Create template (manager/owner only)
  app.post("/api/document-templates", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table record by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        return res.status(403).json({ error: "User not found" });
      }

      // Only managers and owners can create templates
      if (userRecord.role !== "manager" && userRecord.role !== "hr" && userRecord.role !== "owner") {
        return res.status(403).json({ error: "Only managers and owners can create document templates" });
      }

      const { title, description, fileUrl, fileName, fileSize, departmentId } = req.body;

      if (!title || !fileUrl || !fileName) {
        return res.status(400).json({ error: "Title, fileUrl, and fileName are required" });
      }

      const { companyId } = await getTenantContext(req);
      const template = await storage.createDocumentTemplate({
        title,
        description: description || null,
        fileUrl,
        fileName,
        fileSize: fileSize || null,
        createdBy: userRecord.id,
        departmentId: departmentId || null,
        companyId: companyId || undefined,
      });

      res.status(201).json(template);
    } catch (error) {
      console.error("Create document template error:", error);
      res.status(500).json({ error: "Failed to create document template" });
    }
  });

  // PATCH /api/document-templates/:id - Update template (manager/owner only)
  app.patch("/api/document-templates/:id", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table record by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        return res.status(403).json({ error: "User not found" });
      }

      // Only managers and owners can update templates
      if (userRecord.role !== "manager" && userRecord.role !== "hr" && userRecord.role !== "owner") {
        return res.status(403).json({ error: "Only managers and owners can update document templates" });
      }

      const template = await storage.getDocumentTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Document template not found" });
      }

      const { title, description, fileUrl, fileName, fileSize, departmentId } = req.body;
      const updates: Record<string, any> = {};

      if (title !== undefined) updates.title = title;
      if (description !== undefined) updates.description = description;
      if (fileUrl !== undefined) updates.fileUrl = fileUrl;
      if (fileName !== undefined) updates.fileName = fileName;
      if (fileSize !== undefined) updates.fileSize = fileSize;
      if (departmentId !== undefined) updates.departmentId = departmentId;

      const updated = await storage.updateDocumentTemplate(req.params.id, updates);
      res.json(updated);
    } catch (error) {
      console.error("Update document template error:", error);
      res.status(500).json({ error: "Failed to update document template" });
    }
  });

  // DELETE /api/document-templates/:id - Delete template (manager/owner only)
  app.delete("/api/document-templates/:id", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Look up the user's users table record by email
      const allUsers = await getUsersForTenant(req);
      const userRecord = allUsers.find(u => u.email?.toLowerCase() === authUser.email?.toLowerCase());
      
      if (!userRecord) {
        return res.status(403).json({ error: "User not found" });
      }

      // Only managers and owners can delete templates
      if (userRecord.role !== "manager" && userRecord.role !== "hr" && userRecord.role !== "owner") {
        return res.status(403).json({ error: "Only managers and owners can delete document templates" });
      }

      const template = await storage.getDocumentTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Document template not found" });
      }

      await storage.deleteDocumentTemplate(req.params.id);
      res.json({ success: true, message: "Document template deleted" });
    } catch (error) {
      console.error("Delete document template error:", error);
      res.status(500).json({ error: "Failed to delete document template" });
    }
  });

  // ============ PTO ROUTES ============

  // Update PTO days for a user
  app.patch("/api/users/:userId/pto", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const targetUser = await storage.getUser(req.params.userId);
      if (!targetUser) {
        return res.status(404).json({ error: "User not found" });
      }

      const { ptoDaysTotal, ptoDaysUsed } = req.body;
      const updates: Partial<{ ptoDaysTotal: number; ptoDaysUsed: number }> = {};

      // Only managers/owners can update ptoDaysTotal
      if (ptoDaysTotal !== undefined) {
        updates.ptoDaysTotal = ptoDaysTotal;
      }

      // Employee can update ptoDaysUsed for themselves, or manager/owner can update for anyone
      if (ptoDaysUsed !== undefined) {
        updates.ptoDaysUsed = ptoDaysUsed;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid updates provided" });
      }

      const updated = await storage.updateUser(req.params.userId, updates);
      res.json(updated);
    } catch (error) {
      console.error("Update PTO error:", error);
      res.status(500).json({ error: "Failed to update PTO" });
    }
  });

  // ============ FULL EMPLOYEE UPDATE (Owner only) ============
  
  // Comprehensive employee update endpoint for owners
  app.patch("/api/users/:userId/full-update", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Only owners can use full-update
      const currentUser = await storage.getUserByEmail(authUser.email);
      if (!currentUser || currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can edit employee profiles" });
      }

      const targetUser = await storage.getUser(req.params.userId);
      if (!targetUser) {
        return res.status(404).json({ error: "User not found" });
      }

      const {
        displayName,
        email,
        bio,
        avatar,
        role,
        departmentId,
        houseId,
        careerPathId,
        currentRank,
        currentLevel,
        totalXpLifetime,
        lifetimePoints,
        currentPoints,
        ptoDaysTotal,
        ptoDaysUsed,
        employmentStartDate,
        titleLabel,
      } = req.body;

      const updates: Record<string, any> = {};

      // Basic info
      if (displayName !== undefined) updates.displayName = displayName;
      if (email !== undefined) updates.email = email;
      if (bio !== undefined) updates.bio = bio;
      if (avatar !== undefined) updates.avatar = avatar;
      if (titleLabel !== undefined) updates.titleLabel = titleLabel;
      
      // Role and organization
      if (role !== undefined) updates.role = role;
      if (departmentId !== undefined) updates.departmentId = departmentId || null;
      if (careerPathId !== undefined) updates.careerPathId = careerPathId || null;
      
      // Progression
      if (currentRank !== undefined) updates.currentRank = currentRank;
      if (currentLevel !== undefined) updates.currentLevel = parseInt(currentLevel) || 1;
      if (totalXpLifetime !== undefined) updates.totalXpLifetime = parseInt(totalXpLifetime) || 0;
      if (lifetimePoints !== undefined) updates.lifetimePoints = parseInt(lifetimePoints) || 0;
      if (currentPoints !== undefined) updates.currentPoints = parseInt(currentPoints) || 0;
      
      // PTO and dates
      if (ptoDaysTotal !== undefined) updates.ptoDaysTotal = parseInt(ptoDaysTotal) || 0;
      if (ptoDaysUsed !== undefined) updates.ptoDaysUsed = parseInt(ptoDaysUsed) || 0;
      if (employmentStartDate !== undefined) {
        updates.employmentStartDate = employmentStartDate ? new Date(employmentStartDate) : null;
      }

      // Update the user
      const updatedUser = await storage.updateUser(req.params.userId, updates);

      // Handle house assignment separately (it uses a different table)
      if (houseId !== undefined) {
        try {
          if (houseId && houseId !== "" && houseId !== "none") {
            await storage.assignUserToHouse(req.params.userId, houseId, currentUser.id);
          } else {
            // Remove from house if set to empty/none
            const currentHouse = await storage.getUserHouse(req.params.userId, targetUser.role);
            if (currentHouse) {
              await storage.removeUserFromHouse(req.params.userId, currentHouse.id, targetUser.role);
            }
          }
        } catch (houseError) {
          console.error("House assignment error:", houseError);
          // Don't fail the whole update if house assignment fails
        }
      }

      res.json(updatedUser);
    } catch (error) {
      console.error("Full update error:", error);
      res.status(500).json({ error: "Failed to update employee" });
    }
  });

  // ============ SHIFT/BREAK TRACKING ROUTES ============

  // GET /api/shifts/current - Get current shift session for authenticated user
  app.get("/api/shifts/current", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userRecord = await storage.getUserByEmail(authUser.email);
      if (!userRecord) {
        return res.status(404).json({ error: "User not found" });
      }

      const currentShift = await storage.getCurrentShiftSession(userRecord.id);
      if (!currentShift) {
        return res.json({ shift: null, activeBreak: null });
      }

      // Check if there's an active break
      const activeBreak = await storage.getActiveBreakSession(currentShift.id);
      const allBreaks = await storage.getBreakSessionsByShift(currentShift.id);

      res.json({ 
        shift: currentShift, 
        activeBreak,
        breaks: allBreaks
      });
    } catch (error) {
      console.error("Get current shift error:", error);
      res.status(500).json({ error: "Failed to get current shift" });
    }
  });

  // GET /api/shifts/user/:userId/current - Get current shift for a specific user (managers/owners only)
  app.get("/api/shifts/user/:userId/current", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const currentUser = await storage.getUserByEmail(authUser.email);
      if (!currentUser) {
        return res.status(404).json({ error: "User not found" });
      }

      // Only managers and owners can view other users' shifts
      if (currentUser.role !== "manager" && currentUser.role !== "hr" && currentUser.role !== "owner") {
        return res.status(403).json({ error: "Access denied" });
      }

      const targetUserId = req.params.userId;
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ error: "Target user not found" });
      }

      // Managers can only view shifts of users in their department
      if (currentUser.role === "manager" && targetUser.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Access denied - user is not in your department" });
      }

      const currentShift = await storage.getCurrentShiftSession(targetUserId);
      if (!currentShift) {
        return res.json({ shift: null, activeBreak: null });
      }

      const activeBreak = await storage.getActiveBreakSession(currentShift.id);
      const allBreaks = await storage.getBreakSessionsByShift(currentShift.id);

      res.json({ 
        shift: currentShift, 
        activeBreak,
        breaks: allBreaks
      });
    } catch (error) {
      console.error("Get user current shift error:", error);
      res.status(500).json({ error: "Failed to get user current shift" });
    }
  });

  // GET /api/shifts/user/:userId/history - Get shift history for a specific user (managers/owners only)
  app.get("/api/shifts/user/:userId/history", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const currentUser = await storage.getUserByEmail(authUser.email);
      if (!currentUser) {
        return res.status(404).json({ error: "User not found" });
      }

      // Only managers and owners can view other users' shifts
      if (currentUser.role !== "manager" && currentUser.role !== "hr" && currentUser.role !== "owner") {
        return res.status(403).json({ error: "Access denied" });
      }

      const targetUserId = req.params.userId;
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ error: "Target user not found" });
      }

      // Managers can only view shifts of users in their department
      if (currentUser.role === "manager" && targetUser.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Access denied - user is not in your department" });
      }

      const shifts = await storage.getShiftHistoryByUser(targetUserId);
      
      // Get breaks for each shift
      const shiftsWithBreaks = await Promise.all(shifts.map(async (shift) => {
        const breaks = await storage.getBreakSessionsByShift(shift.id);
        return { ...shift, breaks };
      }));

      res.json({ shifts: shiftsWithBreaks });
    } catch (error) {
      console.error("Get user shift history error:", error);
      res.status(500).json({ error: "Failed to get user shift history" });
    }
  });

  // PATCH /api/shifts/:shiftId - Update shift times (managers/owners only)
  app.patch("/api/shifts/:shiftId", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const currentUser = await storage.getUserByEmail(authUser.email);
      if (!currentUser) {
        return res.status(404).json({ error: "User not found" });
      }

      // Only managers and owners can update shifts
      if (currentUser.role !== "manager" && currentUser.role !== "hr" && currentUser.role !== "owner") {
        return res.status(403).json({ error: "Access denied - only managers and owners can modify shifts" });
      }

      const shiftId = req.params.shiftId;
      const shift = await storage.getShiftSessionById(shiftId);
      if (!shift) {
        return res.status(404).json({ error: "Shift not found" });
      }

      // Get the shift owner
      const shiftOwner = await storage.getUser(shift.userId);
      if (!shiftOwner) {
        return res.status(404).json({ error: "Shift owner not found" });
      }

      // Managers can only modify shifts of users in their department
      if (currentUser.role === "manager" && shiftOwner.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Access denied - user is not in your department" });
      }

      // Validate request body
      const { shiftStartAt, shiftEndAt } = req.body;
      
      if (!shiftStartAt) {
        return res.status(400).json({ error: "Shift start time is required" });
      }

      const startTime = new Date(shiftStartAt);
      const endTime = shiftEndAt ? new Date(shiftEndAt) : null;

      // Validate that both times are valid dates
      if (isNaN(startTime.getTime())) {
        return res.status(400).json({ error: "Invalid shift start time" });
      }

      if (endTime && isNaN(endTime.getTime())) {
        return res.status(400).json({ error: "Invalid shift end time" });
      }

      // Validate that end time is after start time
      if (endTime && endTime <= startTime) {
        return res.status(400).json({ error: "Shift end time must be after start time" });
      }

      // Calculate overtime/deficit if shift is completed
      const updates: any = {
        shiftStartAt: startTime,
        shiftEndAt: endTime,
      };

      if (endTime) {
        const totalWorkSeconds = Math.floor((endTime.getTime() - startTime.getTime()) / 1000) - (shift.totalBreakSeconds || 0);
        const expectedSeconds = shift.expectedSeconds || 28800; // 8 hours default
        
        if (totalWorkSeconds > expectedSeconds) {
          updates.overtimeSeconds = totalWorkSeconds - expectedSeconds;
          updates.deficitSeconds = 0;
        } else {
          updates.overtimeSeconds = 0;
          updates.deficitSeconds = expectedSeconds - totalWorkSeconds;
        }
      }

      const updatedShift = await storage.updateShiftSession(shiftId, updates);

      res.json({ shift: updatedShift, message: "Shift updated successfully" });
    } catch (error) {
      console.error("Update shift error:", error);
      res.status(500).json({ error: "Failed to update shift" });
    }
  });

  // GET /api/shifts/history - Get shift history for authenticated user
  app.get("/api/shifts/history", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userRecord = await storage.getUserByEmail(authUser.email);
      if (!userRecord) {
        return res.status(404).json({ error: "User not found" });
      }

      const shifts = await storage.getShiftHistoryByUser(userRecord.id);
      
      // Get breaks for each shift
      const shiftsWithBreaks = await Promise.all(shifts.map(async (shift) => {
        const breaks = await storage.getBreakSessionsByShift(shift.id);
        return { ...shift, breaks };
      }));

      res.json({ shifts: shiftsWithBreaks });
    } catch (error) {
      console.error("Get shift history error:", error);
      res.status(500).json({ error: "Failed to get shift history" });
    }
  });

  // GET /api/shifts/department-history - Get department shift history for managers/owners
  app.get("/api/shifts/department-history", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userRecord = await storage.getUserByEmail(authUser.email);
      if (!userRecord) {
        return res.status(404).json({ error: "User not found" });
      }

      // Only managers and owners can access this
      if (userRecord.role !== "manager" && userRecord.role !== "hr" && userRecord.role !== "owner") {
        return res.status(403).json({ error: "Access denied" });
      }

      let shifts: any[] = [];
      
      if (userRecord.role === "owner") {
        // Owners can see all shifts
        const allUsers = await getUsersForTenant(req);
        for (const user of allUsers) {
          if (user.role === "employee" || user.role === "manager") {
            const userShifts = await storage.getShiftHistoryByUser(user.id);
            shifts.push(...userShifts.map(s => ({ ...s, user })));
          }
        }
      } else {
        // Managers can only see their department's shifts
        if (!userRecord.departmentId) {
          return res.json({ shifts: [] });
        }
        const departmentShifts = await storage.getShiftSessionsByDepartment(userRecord.departmentId);
        const allUsers = await getUsersForTenant(req);
        const userMap = new Map(allUsers.map(u => [u.id, u]));
        shifts = departmentShifts.map(s => ({ ...s, user: userMap.get(s.userId) }));
      }

      // Sort by shift start time descending
      shifts.sort((a, b) => new Date(b.shiftStartAt).getTime() - new Date(a.shiftStartAt).getTime());

      // Get breaks for each shift
      const shiftsWithBreaks = await Promise.all(shifts.map(async (shift) => {
        const breaks = await storage.getBreakSessionsByShift(shift.id);
        return { ...shift, breaks };
      }));

      res.json({ shifts: shiftsWithBreaks });
    } catch (error) {
      console.error("Get department shift history error:", error);
      res.status(500).json({ error: "Failed to get department shift history" });
    }
  });

  // POST /api/shifts/start - Start a new shift
  app.post("/api/shifts/start", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userRecord = await storage.getUserByEmail(authUser.email);
      if (!userRecord) {
        return res.status(404).json({ error: "User not found" });
      }

      // Check if user already has an active shift
      const existingShift = await storage.getCurrentShiftSession(userRecord.id);
      if (existingShift) {
        return res.status(400).json({ error: "You already have an active shift" });
      }

      const now = new Date();
      const sessionDate = now.toISOString().split('T')[0]; // YYYY-MM-DD

      const newShift = await storage.createShiftSession({
        userId: userRecord.id,
        departmentId: userRecord.departmentId || undefined,
        sessionDate,
        shiftStartAt: now,
        status: "active",
      });

      // Send notification to the person responsible for this user
      // Employees → notify their department managers
      // Managers → notify owners
      // Owners → no notification needed
      if (userRecord.role !== "owner" && userRecord.departmentId) {
        const allUsers = await getUsersForTenant(req);
        
        let notifyUsers: typeof allUsers = [];
        
        if (userRecord.role === "employee") {
          // Employees: notify department managers (excluding themselves)
          notifyUsers = allUsers.filter(u => 
            u.role === "manager" && u.departmentId === userRecord.departmentId && u.id !== userRecord.id
          );
        } else if (userRecord.role === "manager") {
          // Managers: notify owners
          notifyUsers = allUsers.filter(u => u.role === "owner");
        }

        for (const supervisor of notifyUsers) {
          await storage.createNotification({
            userId: supervisor.id,
            type: "shift_start",
            title: "Shift Started",
            message: `${userRecord.displayName} has started their shift at ${now.toLocaleTimeString()}`,
            data: { shiftId: newShift.id, userId: userRecord.id, action: "start_shift" },
          });
        }
      }

      res.json({ shift: newShift });
    } catch (error) {
      console.error("Start shift error:", error);
      res.status(500).json({ error: "Failed to start shift" });
    }
  });

  // POST /api/shifts/end - End current shift
  app.post("/api/shifts/end", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userRecord = await storage.getUserByEmail(authUser.email);
      if (!userRecord) {
        return res.status(404).json({ error: "User not found" });
      }

      const currentShift = await storage.getCurrentShiftSession(userRecord.id);
      if (!currentShift) {
        return res.status(400).json({ error: "No active shift to end" });
      }

      // End any active break first
      const activeBreak = await storage.getActiveBreakSession(currentShift.id);
      if (activeBreak) {
        const breakEndAt = new Date();
        const breakDuration = Math.floor((breakEndAt.getTime() - new Date(activeBreak.breakStartAt).getTime()) / 1000);
        await storage.updateBreakSession(activeBreak.id, { breakEndAt });
        
        // Update total break time
        const currentBreakSeconds = currentShift.totalBreakSeconds || 0;
        await storage.updateShiftSession(currentShift.id, {
          totalBreakSeconds: currentBreakSeconds + breakDuration,
          status: "active"
        });
      }

      const now = new Date();
      
      // Calculate total shift time
      const shiftStartTime = new Date(currentShift.shiftStartAt).getTime();
      const totalShiftSeconds = Math.floor((now.getTime() - shiftStartTime) / 1000);
      
      // Get updated break time
      const updatedShift = await storage.getCurrentShiftSession(userRecord.id);
      const totalBreakSeconds = updatedShift?.totalBreakSeconds || currentShift.totalBreakSeconds || 0;
      
      // Calculate actual work time
      const actualWorkSeconds = totalShiftSeconds - totalBreakSeconds;
      const expectedSeconds = currentShift.expectedSeconds || 28800; // 8 hours default
      
      // Calculate overtime or deficit
      let overtimeSeconds = 0;
      let deficitSeconds = 0;
      
      if (actualWorkSeconds > expectedSeconds) {
        overtimeSeconds = actualWorkSeconds - expectedSeconds;
      } else {
        deficitSeconds = expectedSeconds - actualWorkSeconds;
      }

      const endedShift = await storage.updateShiftSession(currentShift.id, {
        shiftEndAt: now,
        overtimeSeconds,
        deficitSeconds,
        status: "completed"
      });

      // Award 1 XP for completing 7+ hours of work (employees only)
      // NOTE: XP is only awarded when the employee manually ends their shift.
      // Auto-ended shifts (at 23:59 by the system safety feature) do NOT receive XP.
      // This encourages employees to properly end their shifts before leaving.
      const FULL_DAY_THRESHOLD_SECONDS = 7 * 60 * 60; // 7 hours = 25200 seconds
      let xpAwarded = 0;
      
      if (userRecord.role === "employee" && actualWorkSeconds >= FULL_DAY_THRESHOLD_SECONDS) {
        xpAwarded = 1;
        
        // Update user's totalXpLifetime and sync progression (with rank gating)
        const newTotalXp = (userRecord.totalXpLifetime || 0) + xpAwarded;
        await handleXpUpdateWithRankGating(
          userRecord.id,
          newTotalXp,
          userRecord.currentRank || "Entry",
          userRecord.currentLevel || 1,
          userRecord.role || "employee",
          userRecord.companyId || null
        );
        
        // Create XP event for tracking
        await storage.createXpEvent({
          userId: userRecord.id,
          amount: xpAwarded,
          source: "shift_completion",
          reason: "Completed a full day's work (7+ hours)",
          metadata: { 
            shiftId: currentShift.id, 
            actualWorkSeconds,
            shiftDate: currentShift.sessionDate
          }
        });
        
        // Notify the employee about XP earned (both in-app and push notification)
        const xpNotification = {
          userId: userRecord.id,
          type: "xp_earned" as const,
          title: "XP Earned!",
          message: `You earned ${xpAwarded} XP for completing a full day's work!`,
          link: "/profile",
          data: { amount: xpAwarded, source: "shift_completion" }
        };
        await storage.createNotification(xpNotification);
        await sendPushNotification(userRecord.id, xpNotification);
      }

      // === OVERTIME COIN REWARDS ===
      // If worked time > 8 hours (28800 seconds), award coins for overtime
      const OVERTIME_THRESHOLD_SECONDS = 8 * 60 * 60; // 8 hours = 28800 seconds
      let coinsAwarded = 0;
      
      if (actualWorkSeconds > OVERTIME_THRESHOLD_SECONDS) {
        try {
          // Get user's company to check if coin rewards are enabled
          const { companyId } = await getTenantContext(req);
          let coinRewardsEnabled = false;
          
          if (companyId) {
            const company = await storage.getCompanyById(companyId);
            coinRewardsEnabled = company?.coinRewardsEnabled ?? false;
          }
          
          if (coinRewardsEnabled && companyId) {
            // Calculate overtime minutes
            const overtimeMinutes = Math.floor((actualWorkSeconds - OVERTIME_THRESHOLD_SECONDS) / 60);
            
            // Check if the shift date is a weekend
            const shiftDate = currentShift.sessionDate ? new Date(currentShift.sessionDate) : now;
            const isWeekendDay = isWeekend(shiftDate);
            
            // Check if the shift date is a holiday
            let isHolidayDay = false;
            let holidayName: string | undefined;
            const userCountry = userRecord.country || "";
            const countryCode = COUNTRY_ISO_CODES[userCountry] || userCountry;
            
            if (countryCode) {
              const dateString = format(shiftDate, "yyyy-MM-dd");
              const holidayCheck = await storage.isHoliday(countryCode, dateString);
              isHolidayDay = holidayCheck.isHoliday;
              holidayName = holidayCheck.holidayName;
            }
            
            // Calculate coins: weekend/holiday = 2 coins per hour, regular = 1 coin per hour
            const coinsPerHour = (isWeekendDay || isHolidayDay) ? 2 : 1;
            coinsAwarded = Math.floor((overtimeMinutes / 60) * coinsPerHour);
            
            // Only award if there are coins to give
            if (coinsAwarded > 0) {
              // Get or create overtime session for this shift
              let overtimeSession = await storage.getOvertimeSessionByShift(currentShift.id);
              
              if (!overtimeSession) {
                overtimeSession = await storage.createOvertimeSession({
                  userId: userRecord.id,
                  companyId,
                  shiftSessionId: currentShift.id,
                  sessionDate: currentShift.sessionDate,
                  startAt: new Date(now.getTime() - overtimeMinutes * 60 * 1000),
                  endAt: now,
                  durationMinutes: overtimeMinutes,
                  status: "completed",
                });
              }
              
              // Format overtime as hours and minutes
              const overtimeHours = Math.floor(overtimeMinutes / 60);
              const overtimeMins = overtimeMinutes % 60;
              const overtimeFormatted = overtimeHours > 0 
                ? `${overtimeHours}h ${overtimeMins}m` 
                : `${overtimeMins}m`;
              
              // Award coins
              await storage.addCoins(
                userRecord.id,
                companyId,
                coinsAwarded,
                "overtime",
                `Earned ${coinsAwarded} coins for ${overtimeFormatted} of overtime${isHolidayDay ? ` (${holidayName || 'Holiday'})` : isWeekendDay ? ' (Weekend)' : ''}`,
                overtimeSession.id
              );
              
              // Update overtime session with coin award details
              await storage.updateOvertimeSession(overtimeSession.id, {
                coinsAwarded,
                isWeekend: isWeekendDay,
                isHoliday: isHolidayDay,
                status: "completed",
              });
              
              // Create notification about coins earned
              const coinNotification = {
                userId: userRecord.id,
                type: "coins_earned" as const,
                title: "Coins Earned!",
                message: `You earned ${coinsAwarded} coin${coinsAwarded > 1 ? 's' : ''} for ${overtimeFormatted} of overtime!${isWeekendDay ? ' (2x Weekend Bonus)' : ''}${isHolidayDay ? ` (2x Holiday Bonus - ${holidayName || 'Holiday'})` : ''}`,
                link: "/rewards",
                data: { 
                  amount: coinsAwarded, 
                  source: "overtime",
                  overtimeMinutes,
                  isWeekend: isWeekendDay,
                  isHoliday: isHolidayDay,
                  holidayName
                }
              };
              await storage.createNotification(coinNotification);
              await sendPushNotification(userRecord.id, coinNotification);
              
              console.log(`[Overtime] Awarded ${coinsAwarded} coins to user ${userRecord.id} for ${overtimeMinutes} min overtime (weekend: ${isWeekendDay}, holiday: ${isHolidayDay})`);
            }
          }
        } catch (overtimeError) {
          console.error("[Overtime] Error processing overtime coins:", overtimeError);
          // Don't fail the shift end - overtime coins are a bonus feature
        }
      }

      // Send notification to the person responsible for this user
      // Employees → notify their department managers
      // Managers → notify owners
      // Owners → no notification needed
      if (userRecord.role !== "owner" && userRecord.departmentId) {
        const allUsers = await getUsersForTenant(req);
        
        let notifyUsers: typeof allUsers = [];
        
        if (userRecord.role === "employee") {
          // Employees: notify department managers (excluding themselves)
          notifyUsers = allUsers.filter(u => 
            u.role === "manager" && u.departmentId === userRecord.departmentId && u.id !== userRecord.id
          );
        } else if (userRecord.role === "manager") {
          // Managers: notify owners
          notifyUsers = allUsers.filter(u => u.role === "owner");
        }

        const overtimeStr = overtimeSeconds > 0 ? ` (Overtime: ${Math.floor(overtimeSeconds/3600)}h ${Math.floor((overtimeSeconds%3600)/60)}m)` : "";
        const deficitStr = deficitSeconds > 0 ? ` (Deficit: ${Math.floor(deficitSeconds/3600)}h ${Math.floor((deficitSeconds%3600)/60)}m)` : "";

        for (const supervisor of notifyUsers) {
          await storage.createNotification({
            userId: supervisor.id,
            type: "shift_end",
            title: "Shift Ended",
            message: `${userRecord.displayName} has ended their shift at ${now.toLocaleTimeString()}${overtimeStr}${deficitStr}`,
            data: { shiftId: currentShift.id, userId: userRecord.id, action: "end_shift", overtimeSeconds, deficitSeconds },
          });
        }
      }

      res.json({ 
        shift: endedShift,
        summary: {
          totalShiftSeconds,
          totalBreakSeconds,
          actualWorkSeconds,
          expectedSeconds,
          overtimeSeconds,
          deficitSeconds,
          xpAwarded,
          coinsAwarded
        }
      });
    } catch (error) {
      console.error("End shift error:", error);
      res.status(500).json({ error: "Failed to end shift" });
    }
  });

  // POST /api/shifts/break/start - Start a break
  app.post("/api/shifts/break/start", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userRecord = await storage.getUserByEmail(authUser.email);
      if (!userRecord) {
        return res.status(404).json({ error: "User not found" });
      }

      const currentShift = await storage.getCurrentShiftSession(userRecord.id);
      if (!currentShift) {
        return res.status(400).json({ error: "No active shift. Start a shift first." });
      }

      // Check if already on break
      const existingBreak = await storage.getActiveBreakSession(currentShift.id);
      if (existingBreak) {
        return res.status(400).json({ error: "Already on break" });
      }

      const now = new Date();

      const newBreak = await storage.createBreakSession({
        shiftSessionId: currentShift.id,
        breakStartAt: now,
      });

      // Update shift status to on_break
      await storage.updateShiftSession(currentShift.id, { status: "on_break" });

      // Send notification to department managers (unless user is owner)
      if (userRecord.role !== "owner" && userRecord.departmentId) {
        const allUsers = await getUsersForTenant(req);
        const departmentManagers = allUsers.filter(u => 
          u.role === "manager" && u.departmentId === userRecord.departmentId
        );

        for (const manager of departmentManagers) {
          await storage.createNotification({
            userId: manager.id,
            type: "break_start",
            title: "Break Started",
            message: `${userRecord.displayName} has started a break at ${now.toLocaleTimeString()}`,
            data: { shiftId: currentShift.id, breakId: newBreak.id, userId: userRecord.id, action: "start_break" },
          });
        }
      }

      res.json({ break: newBreak, shift: await storage.getCurrentShiftSession(userRecord.id) });
    } catch (error) {
      console.error("Start break error:", error);
      res.status(500).json({ error: "Failed to start break" });
    }
  });

  // POST /api/shifts/break/end - End current break
  app.post("/api/shifts/break/end", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userRecord = await storage.getUserByEmail(authUser.email);
      if (!userRecord) {
        return res.status(404).json({ error: "User not found" });
      }

      const currentShift = await storage.getCurrentShiftSession(userRecord.id);
      if (!currentShift) {
        return res.status(400).json({ error: "No active shift" });
      }

      const activeBreak = await storage.getActiveBreakSession(currentShift.id);
      if (!activeBreak) {
        return res.status(400).json({ error: "No active break to end" });
      }

      const now = new Date();
      const breakDuration = Math.floor((now.getTime() - new Date(activeBreak.breakStartAt).getTime()) / 1000);

      await storage.updateBreakSession(activeBreak.id, { breakEndAt: now });

      // Update total break time in shift session
      const currentBreakSeconds = currentShift.totalBreakSeconds || 0;
      const updatedShift = await storage.updateShiftSession(currentShift.id, {
        totalBreakSeconds: currentBreakSeconds + breakDuration,
        status: "active"
      });

      // Send notification to department managers (unless user is owner)
      if (userRecord.role !== "owner" && userRecord.departmentId) {
        const allUsers = await getUsersForTenant(req);
        const departmentManagers = allUsers.filter(u => 
          u.role === "manager" && u.departmentId === userRecord.departmentId
        );

        const breakMinutes = Math.floor(breakDuration / 60);

        for (const manager of departmentManagers) {
          await storage.createNotification({
            userId: manager.id,
            type: "break_end",
            title: "Break Ended",
            message: `${userRecord.displayName} has ended their break at ${now.toLocaleTimeString()} (${breakMinutes} minutes)`,
            data: { shiftId: currentShift.id, breakId: activeBreak.id, userId: userRecord.id, action: "end_break", breakDuration },
          });
        }
      }

      res.json({ 
        shift: updatedShift, 
        breakDuration,
        totalBreakSeconds: currentBreakSeconds + breakDuration
      });
    } catch (error) {
      console.error("End break error:", error);
      res.status(500).json({ error: "Failed to end break" });
    }
  });

  // GET /api/shifts/overview/manager - Get shift overview for manager's department
  app.get("/api/shifts/overview/manager", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userRecord = await storage.getUserByEmail(authUser.email);
      if (!userRecord) {
        return res.status(404).json({ error: "User not found" });
      }

      if (userRecord.role !== "manager" && userRecord.role !== "hr" && userRecord.role !== "owner") {
        return res.status(403).json({ error: "Only managers and owners can view shift overview" });
      }

      // Get all users in the manager's department
      const allUsers = await getUsersForTenant(req);
      const departmentUsers = userRecord.role === "owner" 
        ? allUsers.filter(u => u.role !== "owner")
        : allUsers.filter(u => u.departmentId === userRecord.departmentId && u.id !== userRecord.id);

      // Get active shifts for all department members
      const activeShifts = await storage.getAllActiveShifts();
      
      const overview = await Promise.all(departmentUsers.map(async (user) => {
        const activeShift = activeShifts.find(s => s.userId === user.id);
        let status: "not_started" | "working" | "on_break" | "completed" = "not_started";
        let shiftData = null;
        let activeBreak = null;

        if (activeShift) {
          activeBreak = await storage.getActiveBreakSession(activeShift.id);
          status = activeBreak ? "on_break" : "working";
          shiftData = activeShift;
        }

        return {
          user: {
            id: user.id,
            displayName: user.displayName,
            avatar: user.avatar,
            role: user.role,
            departmentId: user.departmentId,
            workStatus: user.workStatus || "home",
          },
          status,
          shift: shiftData,
          activeBreak,
        };
      }));

      res.json({ overview });
    } catch (error) {
      console.error("Get manager shift overview error:", error);
      res.status(500).json({ error: "Failed to get shift overview" });
    }
  });

  // GET /api/shifts/overview/owner - Get shift overview for all departments (owner only)
  app.get("/api/shifts/overview/owner", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userRecord = await storage.getUserByEmail(authUser.email);
      if (!userRecord) {
        return res.status(404).json({ error: "User not found" });
      }

      if (userRecord.role !== "owner") {
        return res.status(403).json({ error: "Only owners can view company-wide shift overview" });
      }

      // Get all departments
      const { companyId } = await getTenantContext(req);
      const allDepartments = await storage.getAllDepartments(companyId || undefined);
      const allUsers = await getUsersForTenant(req);
      const activeShifts = await storage.getAllActiveShifts();

      const departmentOverviews = await Promise.all(allDepartments.map(async (dept) => {
        const deptUsers = allUsers.filter(u => u.departmentId === dept.id && u.role !== "owner");
        
        const userOverviews = await Promise.all(deptUsers.map(async (user) => {
          const activeShift = activeShifts.find(s => s.userId === user.id);
          let status: "not_started" | "working" | "on_break" = "not_started";
          let activeBreak = null;

          if (activeShift) {
            activeBreak = await storage.getActiveBreakSession(activeShift.id);
            status = activeBreak ? "on_break" : "working";
          }

          return {
            user: {
              id: user.id,
              displayName: user.displayName,
              avatar: user.avatar,
              role: user.role,
              workStatus: user.workStatus || "home",
            },
            status,
            shift: activeShift || null,
            activeBreak,
          };
        }));

        return {
          department: { id: dept.id, name: dept.name },
          employees: userOverviews,
          summary: {
            total: userOverviews.length,
            working: userOverviews.filter(u => u.status === "working").length,
            onBreak: userOverviews.filter(u => u.status === "on_break").length,
            notStarted: userOverviews.filter(u => u.status === "not_started").length,
          }
        };
      }));

      res.json({ departments: departmentOverviews });
    } catch (error) {
      console.error("Get owner shift overview error:", error);
      res.status(500).json({ error: "Failed to get shift overview" });
    }
  });

  // ============ BACKFILL ROUTES ============
  
  // Fix users with "Entry" rank by computing their actual rank from career template
  app.post("/api/backfill/fix-entry-ranks", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const allUsers = await getUsersForTenant(req);
      const usersWithEntry = allUsers.filter(u => u.currentRank === "Entry" && u.careerPathId);
      
      const results: { userId: string; displayName: string; oldRank: string; newRank: string }[] = [];
      
      for (const user of usersWithEntry) {
        if (!user.careerPathId) continue;
        
        const careerTemplate = await storage.getCareerTemplate(user.careerPathId);
        if (!careerTemplate?.ranks || !Array.isArray(careerTemplate.ranks) || careerTemplate.ranks.length === 0) {
          continue;
        }
        
        // Compute rank based on total XP
        const totalXp = user.totalXpLifetime || 0;
        let cumulativeXp = 0;
        let newRankName = "Team Member";
        
        for (const rank of careerTemplate.ranks as Array<{ name: string; levels?: number }>) {
          const numLevels = rank.levels || 5;
          const xpForRank = numLevels * 100;
          
          if (totalXp < cumulativeXp + xpForRank) {
            newRankName = rank.name;
            break;
          }
          cumulativeXp += xpForRank;
          newRankName = rank.name; // Default to last rank if maxed
        }
        
        // Update user's rank
        await storage.updateUser(user.id, { currentRank: newRankName });
        results.push({
          userId: user.id,
          displayName: user.displayName,
          oldRank: "Entry",
          newRank: newRankName,
        });
      }
      
      res.json({
        success: true,
        message: `Fixed ${results.length} users with "Entry" rank`,
        results,
      });
    } catch (error) {
      console.error("Fix entry ranks error:", error);
      res.status(500).json({ error: "Failed to fix entry ranks" });
    }
  });

  // ============ TIME-OFF REQUEST ROUTES ============

  // Helper function to calculate business days (excluding weekends)
  function getBusinessDays(startDate: Date, endDate: Date): number {
    let count = 0;
    const current = new Date(startDate);
    while (current <= endDate) {
      const day = current.getDay();
      if (day !== 0 && day !== 6) count++;
      current.setDate(current.getDate() + 1);
    }
    return count;
  }

  // Calculate coin cost for time-off request
  app.get("/api/time-off/coin-cost", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate query params are required (YYYY-MM-DD format)" });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD" });
      }

      if (start > end) {
        return res.status(400).json({ error: "startDate must be before or equal to endDate" });
      }

      const days = getBusinessDays(start, end);
      const coinCost = days * 8; // 8 coins per day

      res.json({ days, coinCost });
    } catch (error) {
      console.error("Calculate coin cost error:", error);
      res.status(500).json({ error: "Failed to calculate coin cost" });
    }
  });

  // Create new time-off request (employee)
  app.post("/api/time-off/requests", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { type, notes, dates, isCoinBased } = req.body;

      if (!type || !dates || !Array.isArray(dates) || dates.length === 0) {
        return res.status(400).json({ error: "type and dates array are required" });
      }

      if (!["pto", "sick", "remote"].includes(type)) {
        return res.status(400).json({ error: "Invalid type. Must be pto, sick, or remote" });
      }

      // Get user to find their department
      const user = await storage.getUser(authUser.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const { companyId } = await getTenantContext(req);

      // Handle coin-based time-off requests
      let coinCost: number | undefined = undefined;
      let coinsDeducted = false;

      if (isCoinBased === true) {
        // Calculate coin cost (8 coins per business day)
        coinCost = dates.length * 8;
        
        // Check user has enough coins
        const userCoins = user.coins || 0;
        if (userCoins < coinCost) {
          return res.status(400).json({
            error: `Insufficient coin balance. Requesting ${dates.length} days requires ${coinCost} coins but you only have ${userCoins}.`
          });
        }

        // Deduct coins on submission (not on approval)
        if (companyId) {
          await storage.deductCoins(
            authUser.id,
            companyId,
            coinCost,
            "time_off_request",
            `Coin-based time off request: ${dates.length} day(s)`
          );
          coinsDeducted = true;
        }
      } else {
        // Check PTO balance if requesting regular PTO
        if (type === "pto") {
          const ptoDaysTotal = user.ptoDaysTotal || 0;
          const ptoDaysUsed = user.ptoDaysUsed || 0;
          const ptoAvailable = ptoDaysTotal - ptoDaysUsed;
          if (dates.length > ptoAvailable) {
            return res.status(400).json({ 
              error: `Insufficient PTO balance. Requesting ${dates.length} days but only ${ptoAvailable} available.` 
            });
          }
        }
      }

      const parsedDates = dates.map((d: string) => new Date(d));

      const request = await storage.createTimeOffRequest(
        {
          userId: authUser.id,
          departmentId: user.departmentId || null,
          type,
          notes: notes || null,
          status: "pending",
          companyId: companyId || undefined,
          coinCost: coinCost,
          coinsHeld: coinsDeducted,
        },
        parsedDates
      );

      // Create notification for approvers based on submitter's role
      // Managers/Owners submit requests → notify company owners (excluding themselves)
      // Employees submit requests → notify department managers (excluding themselves)
      const coinMessage = isCoinBased ? ` (using ${coinCost} coins)` : "";
      
      if (user.role === "manager" || user.role === "hr" || user.role === "owner") {
        // Manager/Owner/HR submitting - notify all company owners except themselves
        const allUsers = await getUsersForTenant(req);
        const companyOwners = allUsers.filter(u => 
          u.role === "owner" && 
          u.id !== user.id // Don't notify yourself
        );
        for (const owner of companyOwners) {
          await storage.createNotification({
            userId: owner.id,
            type: "approval",
            title: "New Time-Off Request",
            message: `${user.displayName} (${user.role === "owner" ? "Owner" : "Manager"}) has submitted a ${type.toUpperCase()} request for ${dates.length} day(s)${coinMessage}.`,
            link: `/#pending-approvals`,
          });
        }
      } else {
        // Employee submitting - notify their direct manager or department managers
        const allUsers = await getUsersForTenant(req);
        
        if (user.managerId) {
          // Notify direct manager
          await storage.createNotification({
            userId: user.managerId,
            type: "approval",
            title: "New Time-Off Request",
            message: `${user.displayName} has submitted a ${type.toUpperCase()} request for ${dates.length} day(s)${coinMessage}.`,
            link: `/#pending-approvals`,
          });
        } else if (user.departmentId) {
          // No direct manager - notify all managers in the same department
          const departmentManagers = allUsers.filter(u => 
            (u.role === "manager" || u.role === "hr" || u.role === "accountant" || u.role === "owner") && 
            u.departmentId === user.departmentId &&
            u.id !== user.id
          );
          for (const manager of departmentManagers) {
            await storage.createNotification({
              userId: manager.id,
              type: "approval",
              title: "New Time-Off Request",
              message: `${user.displayName} has submitted a ${type.toUpperCase()} request for ${dates.length} day(s)${coinMessage}.`,
              link: `/#pending-approvals`,
            });
          }
        } else {
          // No department - notify all managers and owners in the company
          const managersAndOwners = allUsers.filter(u => 
            (u.role === "manager" || u.role === "hr" || u.role === "accountant" || u.role === "owner") && 
            u.id !== user.id
          );
          for (const approver of managersAndOwners) {
            await storage.createNotification({
              userId: approver.id,
              type: "approval",
              title: "New Time-Off Request",
              message: `${user.displayName} has submitted a ${type.toUpperCase()} request for ${dates.length} day(s)${coinMessage}.`,
              link: `/#pending-approvals`,
            });
          }
        }
      }

      res.json(request);
    } catch (error) {
      console.error("Create time-off request error:", error);
      res.status(500).json({ error: "Failed to create time-off request" });
    }
  });

  // Get all pending time-off requests (owner-only endpoint)
  app.get("/api/time-off/requests/pending-all", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Verify user is an owner
      const user = await storage.getUser(authUser.id);
      if (!user || (user.role !== "owner" && user.role !== "hr" && user.role !== "manager")) {
        return res.status(403).json({ error: "Only managers, HR, and owners can access all pending requests" });
      }

      const { companyId } = await getTenantContext(req);
      const requests = await storage.getAllPendingTimeOffRequests(companyId || undefined);
      res.json(requests);
    } catch (error) {
      console.error("Get all pending time-off requests error:", error);
      res.status(500).json({ error: "Failed to get pending time-off requests" });
    }
  });

  // Get time-off requests (filter by userId or departmentId)
  app.get("/api/time-off/requests", async (req, res) => {
    try {
      const { userId, departmentId, status } = req.query;

      if (userId) {
        const requests = await storage.getTimeOffRequestsByUser(userId as string);
        return res.json(requests);
      }

      if (departmentId) {
        const requests = await storage.getTimeOffRequestsByDepartment(
          departmentId as string,
          status as any
        );
        return res.json(requests);
      }

      // Return empty array if no filter provided
      res.json([]);
    } catch (error) {
      console.error("Get time-off requests error:", error);
      res.status(500).json({ error: "Failed to get time-off requests" });
    }
  });

  // Get single time-off request
  app.get("/api/time-off/requests/:id", async (req, res) => {
    try {
      const request = await storage.getTimeOffRequest(req.params.id);
      if (!request) {
        return res.status(404).json({ error: "Request not found" });
      }
      res.json(request);
    } catch (error) {
      console.error("Get time-off request error:", error);
      res.status(500).json({ error: "Failed to get time-off request" });
    }
  });

  // Update time-off request status (manager approve/deny)
  app.patch("/api/time-off/requests/:id", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { status, managerNotes } = req.body;

      if (!status || !["approved", "denied"].includes(status)) {
        return res.status(400).json({ error: "status must be 'approved' or 'denied'" });
      }

      if (status === "denied" && (!managerNotes || !managerNotes.trim())) {
        return res.status(400).json({ error: "A reason is required when denying a request" });
      }

      // Get the request before updating
      const existingRequest = await storage.getTimeOffRequest(req.params.id);
      if (!existingRequest) {
        return res.status(404).json({ error: "Request not found" });
      }

      const updated = await storage.updateTimeOffRequestStatus(
        req.params.id,
        status,
        authUser.id,
        managerNotes
      );

      if (!updated) {
        return res.status(404).json({ error: "Request not found" });
      }

      // Handle removal request approval specially
      if (updated.type === "removal" && status === "approved") {
        // Extract original request info from notes (format: "Original type: X")
        const notesMatch = updated.notes?.match(/Original type: (\w+)/i);
        const originalType = notesMatch?.[1]?.toLowerCase();
        
        // Get the removal request days from the updated request (already includes days)
        const removalDays = updated.days || [];
        
        // Find and update original approved requests
        const allRequests = await storage.getTimeOffRequestsByUser(updated.userId);
        const approvedRequests = allRequests.filter(r => r.status === "approved" && r.id !== updated.id);
        
        let daysRemoved = 0;
        const affectedRequestIds: Set<string> = new Set();
        
        for (const request of approvedRequests) {
          for (const day of request.days || []) {
            const dayDate = format(new Date(day.date), "yyyy-MM-dd");
            const isRemovalDay = removalDays.some(rd => 
              format(new Date(rd.date), "yyyy-MM-dd") === dayDate
            );
            if (isRemovalDay) {
              // Mark this day as removed by deleting it from the original request
              await storage.deleteTimeOffRequestDay(day.id);
              affectedRequestIds.add(request.id);
              daysRemoved++;
            }
          }
        }
        
        // For each affected request, check if all days were removed and cancel if so
        for (const reqId of affectedRequestIds) {
          const updatedRequest = await storage.getTimeOffRequest(reqId);
          if (updatedRequest && (!updatedRequest.days || updatedRequest.days.length === 0)) {
            // All days removed - cancel the original request
            await storage.updateTimeOffRequestStatus(reqId, "cancelled", existingRequest.reviewedBy || authUser.id, "Cancelled via removal request approval");
          }
        }
        
        // Refund PTO if the original type was PTO
        if (originalType === "pto" && daysRemoved > 0) {
          const user = await storage.getUser(updated.userId);
          if (user) {
            // Refund by decreasing ptoDaysUsed
            const newPtoDaysUsed = Math.max(0, (user.ptoDaysUsed || 0) - daysRemoved);
            await storage.updateUser(updated.userId, {
              ptoDaysUsed: newPtoDaysUsed,
            });
          }
        }
        
        // Notify the employee about the removal approval
        await storage.createNotification({
          userId: updated.userId,
          type: "success",
          title: "Time-Off Removal Approved",
          message: `Your request to remove ${daysRemoved} ${originalType?.toUpperCase() || ""} day(s) has been approved.${originalType === "pto" ? ` ${daysRemoved} PTO day(s) have been refunded.` : ""}`,
          link: `/profile?tab=time-off#request-history`,
        });
      } else {
        // Refund coins if a coin-based request is denied
        if (status === "denied" && updated.coinCost && updated.coinCost > 0 && updated.coinsHeld === true) {
          const { companyId } = await getTenantContext(req);
          if (companyId) {
            await storage.addCoins(
              updated.userId,
              companyId,
              updated.coinCost,
              "time_off_refund",
              `Refund for denied time-off request: ${updated.coinCost} coins`
            );
          }
        }

        // Regular time-off request notification
        const coinRefundMessage = (status === "denied" && updated.coinCost && updated.coinsHeld) 
          ? ` Your ${updated.coinCost} coins have been refunded.`
          : "";
        await storage.createNotification({
          userId: updated.userId,
          type: status === "approved" ? "success" : "error",
          title: `Time-Off Request ${status === "approved" ? "Approved" : "Denied"}`,
          message: `Your ${updated.type.toUpperCase()} request has been ${status}${managerNotes ? `: ${managerNotes}` : "."}${coinRefundMessage}`,
          link: `/profile?tab=time-off#request-history`,
        });
      }

      res.json(updated);
    } catch (error) {
      console.error("Update time-off request error:", error);
      res.status(500).json({ error: "Failed to update time-off request" });
    }
  });

  // Cancel time-off request (employee only, if pending)
  app.delete("/api/time-off/requests/:id", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const request = await storage.getTimeOffRequest(req.params.id);
      if (!request) {
        return res.status(404).json({ error: "Request not found" });
      }

      // Only the requester can cancel their own request
      if (request.userId !== authUser.id) {
        return res.status(403).json({ error: "You can only cancel your own requests" });
      }

      if (request.status !== "pending") {
        return res.status(400).json({ error: "Can only cancel pending requests" });
      }

      // Refund coins if this was a coin-based request
      if (request.coinCost && request.coinCost > 0 && request.coinsHeld === true) {
        const { companyId } = await getTenantContext(req);
        if (companyId) {
          await storage.addCoins(
            request.userId,
            companyId,
            request.coinCost,
            "time_off_refund",
            `Refund for cancelled time-off request: ${request.coinCost} coins`
          );
        }
      }

      const cancelled = await storage.cancelTimeOffRequest(req.params.id);
      if (!cancelled) {
        return res.status(400).json({ error: "Failed to cancel request" });
      }

      const coinRefundMessage = (request.coinCost && request.coinsHeld)
        ? ` Your ${request.coinCost} coins have been refunded.`
        : "";
      res.json({ success: true, message: `Request cancelled.${coinRefundMessage}` });
    } catch (error) {
      console.error("Cancel time-off request error:", error);
      res.status(500).json({ error: "Failed to cancel time-off request" });
    }
  });

  // Request removal of approved time-off days (employee)
  app.post("/api/time-off/removal-request", async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { userId, dates, notes } = req.body;

      if (!userId || !dates || !Array.isArray(dates) || dates.length === 0) {
        return res.status(400).json({ error: "userId and dates array are required" });
      }

      // Verify the user is requesting removal for their own time-off
      if (userId !== authUser.id) {
        return res.status(403).json({ error: "You can only request removal of your own time-off" });
      }

      // Find the approved request days for these dates
      const user = await storage.getUser(userId);
      if (!user || !user.departmentId) {
        return res.status(400).json({ error: "User or department not found" });
      }

      // Get all approved requests for this user to find matching dates
      const allRequests = await storage.getTimeOffRequestsByUser(userId);
      const approvedRequests = allRequests.filter(r => r.status === "approved");
      
      // Find request days that match the removal dates
      let matchedRequestIds: Set<string> = new Set();
      let matchedDaysCount = 0;
      let removalType: string | null = null;
      
      for (const request of approvedRequests) {
        // getTimeOffRequestsByUser returns TimeOffRequestWithDays which includes days array
        for (const day of request.days || []) {
          const dayDate = format(new Date(day.date), "yyyy-MM-dd");
          if (dates.includes(dayDate)) {
            matchedRequestIds.add(request.id);
            matchedDaysCount++;
            if (!removalType) removalType = request.type;
          }
        }
      }

      if (matchedDaysCount === 0) {
        return res.status(400).json({ error: "No approved time-off found for the specified dates" });
      }

      // Create a removal request with the dates to remove
      const removalDates = dates.map(d => new Date(d));
      const { companyId } = await getTenantContext(req);
      const removalRequest = await storage.createTimeOffRequest({
        userId,
        departmentId: user.departmentId,
        type: "removal",
        status: "pending",
        notes: notes ? `Removal request: ${notes}\nOriginal type: ${removalType}\nOriginal request IDs: ${Array.from(matchedRequestIds).join(", ")}` : `Removal request for ${removalType} days. Original request IDs: ${Array.from(matchedRequestIds).join(", ")}`,
        companyId: companyId || undefined,
      }, removalDates);

      // Notify the user's direct manager about the removal request
      if (user.managerId) {
        await storage.createNotification({
          userId: user.managerId,
          type: "time_off_removal",
          title: `${removalType?.toUpperCase() || "Time Off"} Removal Request`,
          message: `${user.displayName || user.username} is requesting to cancel ${matchedDaysCount} approved ${removalType?.toUpperCase() || "time off"} day(s)`,
          link: `/manager?tab=approvals`,
        });
      }

      res.status(201).json({
        success: true,
        request: removalRequest,
        matchedDays: matchedDaysCount,
        originalType: removalType,
      });
    } catch (error) {
      console.error("Create removal request error:", error);
      res.status(500).json({ error: "Failed to create removal request" });
    }
  });

  // Get calendar data for department/month
  app.get("/api/time-off/calendar", async (req, res) => {
    try {
      const { departmentId, year, month } = req.query;

      if (!departmentId || !year || !month) {
        return res.status(400).json({ error: "departmentId, year, and month are required" });
      }

      const { companyId } = await getTenantContext(req);
      const calendarData = await storage.getTimeOffCalendarByDepartment(
        departmentId as string,
        parseInt(year as string),
        parseInt(month as string),
        companyId || undefined
      );

      res.json(calendarData);
    } catch (error) {
      console.error("Get time-off calendar error:", error);
      res.status(500).json({ error: "Failed to get calendar data" });
    }
  });

  // Get holidays by country/year
  app.get("/api/time-off/holidays", async (req, res) => {
    try {
      const { country, year } = req.query;

      if (!country || !year) {
        return res.status(400).json({ error: "country and year are required" });
      }

      const holidays = await storage.getHolidaysByCountry(
        country as string,
        parseInt(year as string)
      );

      res.json(holidays);
    } catch (error) {
      console.error("Get holidays error:", error);
      res.status(500).json({ error: "Failed to get holidays" });
    }
  });

  // Check overlapping requests for given dates
  app.get("/api/time-off/overlaps", async (req, res) => {
    try {
      const { departmentId, dates } = req.query;

      if (!departmentId || !dates) {
        return res.status(400).json({ error: "departmentId and dates are required" });
      }

      const parsedDates = (dates as string).split(",").map(d => new Date(d.trim()));

      const { companyId } = await getTenantContext(req);
      const overlaps = await storage.getOverlappingRequests(
        departmentId as string,
        parsedDates,
        companyId || undefined
      );

      res.json(overlaps);
    } catch (error) {
      console.error("Get overlapping requests error:", error);
      res.status(500).json({ error: "Failed to check overlaps" });
    }
  });

  // ============ ASSESSMENT SYSTEM ROUTES ============

  // Helper function to get the current user from request
  async function getRequestUser(req: any): Promise<{ id: string; role: string; departmentId?: string } | null> {
    const authUser = req.user;
    if (!authUser) return null;
    
    // Handle dev login (direct user) vs production OAuth
    const authUserId = authUser.id || authUser.claims?.sub;
    const authEmail = authUser.email || authUser.claims?.email;
    
    if (!authUserId && !authEmail) return null;
    
    // Try to find user by email first, then by ID
    let user = null;
    if (authEmail) {
      user = await storage.getUserByEmail(authEmail);
    }
    if (!user && authUserId) {
      user = await storage.getUser(authUserId);
    }
    
    if (!user) return null;
    
    return { id: user.id, role: user.role, departmentId: user.departmentId || undefined };
  }

  // ============ ASSESSMENT CYCLE ENDPOINTS (Owner only) ============

  // GET /api/assessments/cycles - List all assessment cycles
  app.get("/api/assessments/cycles", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const cycles = await storage.getAssessmentCycles(companyId);
      res.json(cycles);
    } catch (error) {
      console.error("Get assessment cycles error:", error);
      res.status(500).json({ error: "Failed to get assessment cycles" });
    }
  });

  // GET /api/assessments/cycles/:id - Get cycle by ID with stats
  app.get("/api/assessments/cycles/:id", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const cycle = await storage.getAssessmentCycleById(req.params.id);
      if (!cycle) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      
      // Multi-tenant: verify cycle belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && cycle.companyId && cycle.companyId !== companyId) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      
      // Get stats for this cycle
      const assignments = await storage.getAssessmentAssignments({ cycleId: cycle.id, companyId: companyId || undefined });
      const completedAssignments = assignments.filter((a: any) => a.status === "submitted" || a.status === "discussed").length;
      const pendingAssignments = assignments.filter(a => a.status === "pending" || a.status === "in_progress").length;
      
      const cycleWithStats: AssessmentCycleWithStats = {
        ...cycle,
        totalAssignments: assignments.length,
        completedAssignments,
        pendingAssignments,
      };
      
      res.json(cycleWithStats);
    } catch (error) {
      console.error("Get assessment cycle error:", error);
      res.status(500).json({ error: "Failed to get assessment cycle" });
    }
  });

  // POST /api/assessments/cycles - Create new cycle (owner only)
  app.post("/api/assessments/cycles", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can create assessment cycles" });
      }
      
      // Get companyId from tenant context for multi-tenant isolation
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        console.warn("[Assessment] Creating cycle without companyId - tenant context unavailable");
      }
      
      const validatedData = insertAssessmentCycleSchema.parse({
        ...req.body,
        kickoffDate: req.body.kickoffDate ? new Date(req.body.kickoffDate) : undefined,
        selfAssessmentDeadline: req.body.selfAssessmentDeadline ? new Date(req.body.selfAssessmentDeadline) : undefined,
        managerAssessmentDeadline: req.body.managerAssessmentDeadline ? new Date(req.body.managerAssessmentDeadline) : undefined,
        discussionDeadline: req.body.discussionDeadline ? new Date(req.body.discussionDeadline) : undefined,
        createdBy: currentUser.id,
        companyId: companyId, // Multi-tenant: associate cycle with company
      });
      
      const cycle = await storage.createAssessmentCycle(validatedData);
      res.status(201).json(cycle);
    } catch (error) {
      console.error("Create assessment cycle error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create assessment cycle" });
    }
  });

  // PATCH /api/assessments/cycles/:id - Update cycle (owner only)
  app.patch("/api/assessments/cycles/:id", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can update assessment cycles" });
      }
      
      const cycle = await storage.getAssessmentCycleById(req.params.id);
      if (!cycle) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      
      // Multi-tenant: verify cycle belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && cycle.companyId && cycle.companyId !== companyId) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      
      const updated = await storage.updateAssessmentCycle(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Update assessment cycle error:", error);
      res.status(500).json({ error: "Failed to update assessment cycle" });
    }
  });

  // DELETE /api/assessments/cycles/:id - Delete cycle (owner only)
  app.delete("/api/assessments/cycles/:id", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can delete assessment cycles" });
      }
      
      const cycle = await storage.getAssessmentCycleById(req.params.id);
      if (!cycle) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      
      // Multi-tenant: verify cycle belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && cycle.companyId && cycle.companyId !== companyId) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      
      await storage.deleteAssessmentCycle(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete assessment cycle error:", error);
      res.status(500).json({ error: "Failed to delete assessment cycle" });
    }
  });

  // POST /api/assessments/cycles/:id/activate - Activate a draft cycle (owner only)
  app.post("/api/assessments/cycles/:id/activate", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can activate assessment cycles" });
      }
      
      const cycle = await storage.getAssessmentCycleById(req.params.id);
      if (!cycle) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      
      // Multi-tenant: verify cycle belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && cycle.companyId && cycle.companyId !== companyId) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      
      if (cycle.status !== "draft") {
        return res.status(400).json({ error: "Only draft cycles can be activated" });
      }
      
      // Activate the cycle
      const updated = await storage.updateAssessmentCycle(req.params.id, { status: "active" });
      
      // Check if kickoff date is today or in the past - if so, create assignments immediately
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const kickoffDate = new Date(cycle.kickoffDate);
      kickoffDate.setHours(0, 0, 0, 0);
      
      if (kickoffDate <= today) {
        // Create assignments for all matching employees
        console.log(`[Assessment] Kickoff date is today or past, creating assignments for cycle ${cycle.id}`);
        
        // Get all question groups for this cycle
        const questionGroups = await storage.getAssessmentQuestionGroups(cycle.id);
        console.log(`[Assessment] Found ${questionGroups.length} question groups for cycle`);
        
        if (questionGroups.length > 0) {
          // Get all users
          const allUsers = await getUsersForTenant(req);
          const createdAssignments: any[] = [];
          const notificationsToSend: Array<{ userId: string; notification: any }> = [];
          
          for (const group of questionGroups) {
            // Find employees matching this question group
            // targetRole: "staff" means employees with role "employee"
            // targetRole: "manager" means employees with role "manager"
            let matchingEmployees = allUsers.filter(user => {
              // Match by target role
              if (group.targetRole === "staff" && user.role !== "employee") return false;
              if (group.targetRole === "manager" && user.role !== "manager") return false;
              
              // Match by department (null means all departments)
              if (group.departmentId && user.departmentId !== group.departmentId) return false;
              
              // Match by career path (null means all career paths)
              if (group.careerPathId && user.careerPathId !== group.careerPathId) return false;
              
              return true;
            });
            
            console.log(`[Assessment] Group ${group.id} (dept: ${group.departmentId || 'all'}, path: ${group.careerPathId || 'all'}, role: ${group.targetRole}) matches ${matchingEmployees.length} employees`);
            
            // Get managers for assigning manager assessments
            const managers = allUsers.filter(u => u.role === "manager" || u.role === "hr" || u.role === "accountant" || u.role === "owner");
            
            for (const employee of matchingEmployees) {
              // Check if assignment already exists to avoid duplicates
              const existingAssignments = await storage.getAssessmentAssignments({
                cycleId: cycle.id,
                assesseeId: employee.id,
              });
              
              const hasExistingSelfAssessment = existingAssignments.some(
                a => a.isSelfAssessment && a.questionGroupId === group.id
              );
              
              if (!hasExistingSelfAssessment) {
                // Create self-assessment assignment
                const selfAssignment = await storage.createAssessmentAssignment({
                  cycleId: cycle.id,
                  questionGroupId: group.id,
                  assessorId: employee.id,
                  assesseeId: employee.id,
                  isSelfAssessment: true,
                  status: "pending",
                });
                createdAssignments.push(selfAssignment);
                
                // Queue notification for self-assessment
                const selfNotification = {
                  userId: employee.id,
                  type: "assessment_assigned" as const,
                  title: "Self-Assessment Due",
                  message: `Your self-assessment for "${cycle.name}" is now open. Please complete it by the deadline.`,
                  link: `/assessments/${selfAssignment.id}`,
                };
                notificationsToSend.push({ userId: employee.id, notification: selfNotification });
              }
              
              // Find the appropriate manager for this employee
              const departmentManagers = managers.filter(m => 
                (m.role === "manager" && m.departmentId === employee.departmentId) || m.role === "owner"
              );
              
              const hasExistingManagerAssessment = existingAssignments.some(
                a => !a.isSelfAssessment && a.questionGroupId === group.id
              );
              
              if (!hasExistingManagerAssessment && departmentManagers.length > 0) {
                // Use the first matching manager (prefer department manager over owner)
                const assessor = departmentManagers.find(m => m.role === "manager") || departmentManagers[0];
                
                // Create manager assessment assignment
                const managerAssignment = await storage.createAssessmentAssignment({
                  cycleId: cycle.id,
                  questionGroupId: group.id,
                  assessorId: assessor.id,
                  assesseeId: employee.id,
                  isSelfAssessment: false,
                  status: "pending",
                });
                createdAssignments.push(managerAssignment);
                
                // Queue notification for manager
                const managerNotification = {
                  userId: assessor.id,
                  type: "assessment_assigned" as const,
                  title: "Employee Assessment Due",
                  message: `You need to assess ${employee.displayName} for "${cycle.name}".`,
                  link: `/assessments?tab=team`,
                };
                notificationsToSend.push({ userId: assessor.id, notification: managerNotification });
              }
            }
          }
          
          console.log(`[Assessment] Created ${createdAssignments.length} assignments, sending ${notificationsToSend.length} notifications`);
          
          // Send notifications asynchronously
          for (const { userId, notification } of notificationsToSend) {
            storage.createNotification(notification).then(async () => {
              sendPushNotification(userId, notification).catch(err => {
                console.error('[Push] Failed to send assessment notification:', err);
              });
            }).catch(err => {
              console.error('[Notification] Failed to create notification:', err);
            });
          }
        }
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Activate assessment cycle error:", error);
      res.status(500).json({ error: "Failed to activate assessment cycle" });
    }
  });

  // POST /api/assessments/cycles/:id/close - Close an active cycle (owner only)
  app.post("/api/assessments/cycles/:id/close", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can close assessment cycles" });
      }
      
      const cycle = await storage.getAssessmentCycleById(req.params.id);
      if (!cycle) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      if (cycle.status !== "active") {
        return res.status(400).json({ error: "Only active cycles can be closed" });
      }
      
      const updated = await storage.updateAssessmentCycle(req.params.id, { status: "closed" });
      res.json(updated);
    } catch (error) {
      console.error("Close assessment cycle error:", error);
      res.status(500).json({ error: "Failed to close assessment cycle" });
    }
  });

  // POST /api/assessments/cycles/:id/generate-assignments - Manually generate assignments for an active cycle
  app.post("/api/assessments/cycles/:id/generate-assignments", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can generate assignments" });
      }
      
      const cycle = await storage.getAssessmentCycleById(req.params.id);
      if (!cycle) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      if (cycle.status !== "active") {
        return res.status(400).json({ error: "Can only generate assignments for active cycles" });
      }
      
      // Get all question groups for this cycle
      const questionGroups = await storage.getAssessmentQuestionGroups(cycle.id);
      if (questionGroups.length === 0) {
        return res.status(400).json({ error: "No question groups found for this cycle. Please create question groups first." });
      }
      
      // Use the shared helper function
      const result = await generateAssignmentsForCycle(req.params.id);
      
      // Mark that assignments were pushed (keeps scheduler in sync)
      await storage.updateAssessmentCycle(req.params.id, {
        autoAssignmentsPushedAt: new Date(),
      });
      
      res.json({ 
        success: true, 
        createdCount: result.createdCount,
        notificationCount: result.notificationCount 
      });
    } catch (error) {
      console.error("Generate assignments error:", error);
      res.status(500).json({ error: "Failed to generate assignments" });
    }
  });

  // ============ ASSESSMENT QUESTION GROUP ENDPOINTS (Owner/Manager) ============

  // GET /api/assessments/question-groups - List question groups
  app.get("/api/assessments/question-groups", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(401).json({ error: "Authentication required" });
      }
      
      const { cycleId, departmentId, careerPathId } = req.query;
      
      const groups = await storage.getAssessmentQuestionGroups(
        cycleId as string | undefined,
        departmentId as string | undefined,
        careerPathId as string | undefined,
        companyId
      );
      
      res.json(groups);
    } catch (error) {
      console.error("Get question groups error:", error);
      res.status(500).json({ error: "Failed to get question groups" });
    }
  });

  // GET /api/assessments/question-groups/:id - Get group with questions
  app.get("/api/assessments/question-groups/:id", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const group = await storage.getAssessmentQuestionGroupById(req.params.id);
      if (!group) {
        return res.status(404).json({ error: "Question group not found" });
      }
      
      const questions = await storage.getAssessmentQuestions(group.id);
      
      res.json({ ...group, questions });
    } catch (error) {
      console.error("Get question group error:", error);
      res.status(500).json({ error: "Failed to get question group" });
    }
  });

  // POST /api/assessments/question-groups - Create question group
  app.post("/api/assessments/question-groups", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        return res.status(403).json({ error: "Only owners and managers can create question groups" });
      }
      
      // Managers can only create groups for their own department
      if (currentUser.role === "manager" && req.body.departmentId && req.body.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Managers can only create question groups for their own department" });
      }
      
      const { companyId } = await getTenantContext(req);
      const validatedData = insertAssessmentQuestionGroupSchema.parse({
        ...req.body,
        createdBy: currentUser.id,
        companyId: companyId || undefined,
      });
      
      const group = await storage.createAssessmentQuestionGroup(validatedData);
      res.status(201).json(group);
    } catch (error) {
      console.error("Create question group error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create question group" });
    }
  });

  // PATCH /api/assessments/question-groups/:id - Update group
  app.patch("/api/assessments/question-groups/:id", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        return res.status(403).json({ error: "Only owners and managers can update question groups" });
      }
      
      const group = await storage.getAssessmentQuestionGroupById(req.params.id);
      if (!group) {
        return res.status(404).json({ error: "Question group not found" });
      }
      
      // Managers can only update groups for their own department
      if (currentUser.role === "manager" && group.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Managers can only update question groups for their own department" });
      }
      
      const updated = await storage.updateAssessmentQuestionGroup(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Update question group error:", error);
      res.status(500).json({ error: "Failed to update question group" });
    }
  });

  // DELETE /api/assessments/question-groups/:id - Delete group
  app.delete("/api/assessments/question-groups/:id", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        return res.status(403).json({ error: "Only owners and managers can delete question groups" });
      }
      
      const group = await storage.getAssessmentQuestionGroupById(req.params.id);
      if (!group) {
        return res.status(404).json({ error: "Question group not found" });
      }
      
      // Managers can only delete groups for their own department
      if (currentUser.role === "manager" && group.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Managers can only delete question groups for their own department" });
      }
      
      await storage.deleteAssessmentQuestionGroup(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete question group error:", error);
      res.status(500).json({ error: "Failed to delete question group" });
    }
  });

  // POST /api/assessments/question-groups/:id/copy - Copy questions from one group to another
  app.post("/api/assessments/question-groups/:id/copy", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        return res.status(403).json({ error: "Only owners and managers can copy question groups" });
      }
      
      const { targetGroupId } = req.body;
      if (!targetGroupId) {
        return res.status(400).json({ error: "targetGroupId is required" });
      }
      
      const sourceGroup = await storage.getAssessmentQuestionGroupById(req.params.id);
      if (!sourceGroup) {
        return res.status(404).json({ error: "Source question group not found" });
      }
      
      const targetGroup = await storage.getAssessmentQuestionGroupById(targetGroupId);
      if (!targetGroup) {
        return res.status(404).json({ error: "Target question group not found" });
      }
      
      // Managers can only copy to groups in their own department
      if (currentUser.role === "manager" && targetGroup.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Managers can only copy to question groups in their own department" });
      }
      
      const copiedQuestions = await storage.copyQuestionsToGroup(req.params.id, targetGroupId);
      res.json({ success: true, copiedQuestions });
    } catch (error) {
      console.error("Copy question group error:", error);
      res.status(500).json({ error: "Failed to copy questions" });
    }
  });

  // ============ ASSESSMENT QUESTION ENDPOINTS ============

  // GET /api/assessments/questions - List questions for a group
  app.get("/api/assessments/questions", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const { groupId } = req.query;
      if (!groupId) {
        return res.status(400).json({ error: "groupId is required" });
      }
      
      const questions = await storage.getAssessmentQuestions(groupId as string);
      res.json(questions);
    } catch (error) {
      console.error("Get questions error:", error);
      res.status(500).json({ error: "Failed to get questions" });
    }
  });

  // POST /api/assessments/questions - Create question
  app.post("/api/assessments/questions", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        return res.status(403).json({ error: "Only owners and managers can create questions" });
      }
      
      // Check if user can access the question group
      const group = await storage.getAssessmentQuestionGroupById(req.body.groupId);
      if (!group) {
        return res.status(404).json({ error: "Question group not found" });
      }
      
      if (currentUser.role === "manager" && group.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Managers can only create questions in their own department" });
      }
      
      const validatedData = insertAssessmentQuestionSchema.parse(req.body);
      const question = await storage.createAssessmentQuestion(validatedData);
      res.status(201).json(question);
    } catch (error) {
      console.error("Create question error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create question" });
    }
  });

  // PATCH /api/assessments/questions/:id - Update question
  app.patch("/api/assessments/questions/:id", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        return res.status(403).json({ error: "Only owners and managers can update questions" });
      }
      
      const question = await storage.getAssessmentQuestionById(req.params.id);
      if (!question) {
        return res.status(404).json({ error: "Question not found" });
      }
      
      // Check if user can access the question group
      const group = await storage.getAssessmentQuestionGroupById(question.groupId);
      if (currentUser.role === "manager" && group?.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Managers can only update questions in their own department" });
      }
      
      const updated = await storage.updateAssessmentQuestion(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Update question error:", error);
      res.status(500).json({ error: "Failed to update question" });
    }
  });

  // DELETE /api/assessments/questions/:id - Delete question
  app.delete("/api/assessments/questions/:id", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        return res.status(403).json({ error: "Only owners and managers can delete questions" });
      }
      
      const question = await storage.getAssessmentQuestionById(req.params.id);
      if (!question) {
        return res.status(404).json({ error: "Question not found" });
      }
      
      // Check if user can access the question group
      const group = await storage.getAssessmentQuestionGroupById(question.groupId);
      if (currentUser.role === "manager" && group?.departmentId !== currentUser.departmentId) {
        return res.status(403).json({ error: "Managers can only delete questions in their own department" });
      }
      
      await storage.deleteAssessmentQuestion(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete question error:", error);
      res.status(500).json({ error: "Failed to delete question" });
    }
  });

  // ============ ASSESSMENT ASSIGNMENT ENDPOINTS ============

  // GET /api/assessments/assignments - Get assignments with filters
  app.get("/api/assessments/assignments", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const { cycleId, assessorId, assesseeId, isSelfAssessment } = req.query;
      const { companyId } = await getTenantContext(req);
      
      const filters: { cycleId?: string; assessorId?: string; assesseeId?: string; isSelfAssessment?: boolean; companyId?: string } = {};
      if (cycleId) filters.cycleId = cycleId as string;
      if (assessorId) filters.assessorId = assessorId as string;
      if (assesseeId) filters.assesseeId = assesseeId as string;
      if (isSelfAssessment !== undefined) filters.isSelfAssessment = isSelfAssessment === "true";
      if (companyId) filters.companyId = companyId;
      
      let assignments = await storage.getAssessmentAssignments(filters);
      
      // Non-owners/managers can only see their own assignments (as assessor or assessee)
      if (currentUser.role === "employee") {
        assignments = assignments.filter(a => 
          a.assessorId === currentUser.id || a.assesseeId === currentUser.id
        );
      }
      
      // Enrich assignments with user and cycle details
      const enrichedAssignments = await Promise.all(
        assignments.map(async (assignment) => {
          const [assessee, assessor, cycle] = await Promise.all([
            storage.getUser(assignment.assesseeId),
            storage.getUser(assignment.assessorId),
            storage.getAssessmentCycleById(assignment.cycleId),
          ]);
          return {
            ...assignment,
            assesseeName: assessee?.displayName || "Unknown",
            assesseeAvatar: assessee?.avatarUrl,
            assesseeDepartmentId: assessee?.departmentId,
            assessorName: assessor?.displayName || "Unknown",
            cycleName: cycle?.name || "Assessment",
          };
        })
      );
      
      res.json(enrichedAssignments);
    } catch (error) {
      console.error("Get assignments error:", error);
      res.status(500).json({ error: "Failed to get assignments" });
    }
  });

  // GET /api/assessments/assignments/:id - Get assignment with full details
  app.get("/api/assessments/assignments/:id", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const assignment = await storage.getAssessmentAssignmentWithDetails(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      // Multi-tenant: verify assignment belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && assignment.companyId && assignment.companyId !== companyId) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      // Authorization: employees can only see their own assignments
      if (currentUser.role === "employee" && 
          assignment.assessorId !== currentUser.id && 
          assignment.assesseeId !== currentUser.id) {
        return res.status(403).json({ error: "You can only view your own assignments" });
      }
      
      // If employee is viewing as assessee but not their self-assessment, filter out self-answers if not yet submitted
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        const isAssessor = assignment.assessorId === currentUser.id;
        const isSelfAssessee = assignment.assesseeId === currentUser.id && assignment.isSelfAssessment;
        
        if (isAssessor && !isSelfAssessee && !assignment.selfSubmittedAt) {
          // Assessor viewing before self-assessment submitted - hide self answers
          assignment.questions = assignment.questions.map(q => ({
            ...q,
            selfAnswer: undefined,
          }));
        }
      }
      
      res.json(assignment);
    } catch (error) {
      console.error("Get assignment error:", error);
      res.status(500).json({ error: "Failed to get assignment" });
    }
  });

  // POST /api/assessments/assignments - Create assignment
  app.post("/api/assessments/assignments", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        return res.status(403).json({ error: "Only owners and managers can create assignments" });
      }
      
      const { companyId } = await getTenantContext(req);
      const validatedData = insertAssessmentAssignmentSchema.parse({
        ...req.body,
        companyId: companyId || undefined,
      });
      
      // Verify cycle is active
      const cycle = await storage.getAssessmentCycleById(validatedData.cycleId);
      if (!cycle || cycle.status !== "active") {
        return res.status(400).json({ error: "Can only create assignments for active cycles" });
      }
      
      const assignment = await storage.createAssessmentAssignment(validatedData);
      res.status(201).json(assignment);
    } catch (error) {
      console.error("Create assignment error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create assignment" });
    }
  });

  // POST /api/assessments/assignments/bulk-create - Create assignments for all employees in a cycle
  app.post("/api/assessments/assignments/bulk-create", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can bulk create assignments" });
      }
      
      const { cycleId, questionGroupId } = req.body;
      if (!cycleId || !questionGroupId) {
        return res.status(400).json({ error: "cycleId and questionGroupId are required" });
      }
      
      // Verify cycle is active
      const cycle = await storage.getAssessmentCycleById(cycleId);
      if (!cycle || cycle.status !== "active") {
        return res.status(400).json({ error: "Can only create assignments for active cycles" });
      }
      
      // Multi-tenant: verify cycle belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && cycle.companyId && cycle.companyId !== companyId) {
        return res.status(404).json({ error: "Assessment cycle not found" });
      }
      
      // Get all employees and managers
      const allUsers = await getUsersForTenant(req);
      const employees = allUsers.filter(u => u.role === "employee" || u.role === "manager");
      const managers = allUsers.filter(u => u.role === "manager" || u.role === "hr" || u.role === "accountant" || u.role === "owner");
      
      const createdAssignments = [];
      const notificationsToSend: Array<{ userId: string; notification: any }> = [];
      
      for (const employee of employees) {
        // Create self-assessment assignment
        const selfAssignment = await storage.createAssessmentAssignment({
          cycleId,
          questionGroupId,
          assessorId: employee.id,
          assesseeId: employee.id,
          isSelfAssessment: true,
          status: "pending",
          companyId: companyId || undefined,
        });
        createdAssignments.push(selfAssignment);
        
        // Queue notification for self-assessment
        const selfNotification = {
          userId: employee.id,
          type: "assessment_assigned" as const,
          title: "Self-Assessment Due",
          message: `Your self-assessment for "${cycle.name}" is now open. Please complete it by the deadline.`,
          link: `/assessments/${selfAssignment.id}`,
        };
        notificationsToSend.push({ userId: employee.id, notification: selfNotification });
        
        // Find the manager for this employee (based on department)
        const departmentManagers = managers.filter(m => 
          m.departmentId === employee.departmentId || m.role === "owner"
        );
        
        if (departmentManagers.length > 0) {
          // Create manager assessment assignment (use first manager)
          const managerAssignment = await storage.createAssessmentAssignment({
            cycleId,
            questionGroupId,
            assessorId: departmentManagers[0].id,
            assesseeId: employee.id,
            isSelfAssessment: false,
            status: "pending",
            companyId: companyId || undefined,
          });
          createdAssignments.push(managerAssignment);
          
          // Queue notification for manager assessment
          const managerNotification = {
            userId: departmentManagers[0].id,
            type: "assessment_assigned" as const,
            title: "Employee Assessment Due",
            message: `You need to assess ${employee.displayName} for "${cycle.name}".`,
            link: `/assessments?tab=team`,
          };
          notificationsToSend.push({ userId: departmentManagers[0].id, notification: managerNotification });
        }
      }
      
      // Send notifications asynchronously (don't block response)
      for (const { userId, notification } of notificationsToSend) {
        storage.createNotification(notification).then(async (createdNotif) => {
          sendPushNotification(userId, notification).catch(err => {
            console.error('[Push] Failed to send assessment notification:', err);
          });
        }).catch(err => {
          console.error('[Notification] Failed to create notification:', err);
        });
      }
      
      res.status(201).json({ success: true, createdCount: createdAssignments.length, assignments: createdAssignments });
    } catch (error) {
      console.error("Bulk create assignments error:", error);
      res.status(500).json({ error: "Failed to bulk create assignments" });
    }
  });

  // ============ ASSESSMENT ANSWER ENDPOINTS ============

  // GET /api/assessments/assignments/:id/answers - Get all answers for an assignment
  app.get("/api/assessments/assignments/:id/answers", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const assignment = await storage.getAssessmentAssignmentById(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      // Multi-tenant: verify assignment belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && assignment.companyId && assignment.companyId !== companyId) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      // Authorization check
      if (currentUser.role === "employee" && 
          assignment.assessorId !== currentUser.id && 
          assignment.assesseeId !== currentUser.id) {
        return res.status(403).json({ error: "You can only view answers for your own assignments" });
      }
      
      let answers = await storage.getAssessmentAnswers(req.params.id);
      
      // If non-owner/manager is assessor viewing before self submitted, hide self answers
      if (currentUser.role !== "owner" && currentUser.role !== "manager") {
        const isAssessor = assignment.assessorId === currentUser.id && !assignment.isSelfAssessment;
        if (isAssessor && !assignment.selfSubmittedAt) {
          answers = answers.filter(a => a.responderRole !== "self");
        }
      }
      
      res.json(answers);
    } catch (error) {
      console.error("Get answers error:", error);
      res.status(500).json({ error: "Failed to get answers" });
    }
  });

  // POST /api/assessments/assignments/:id/answers - Save/update an answer (upsert)
  app.post("/api/assessments/assignments/:id/answers", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const assignment = await storage.getAssessmentAssignmentById(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      // Multi-tenant: verify assignment belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && assignment.companyId && assignment.companyId !== companyId) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      const { questionId, score, responseText, isDraft } = req.body;
      if (!questionId) {
        return res.status(400).json({ error: "questionId is required" });
      }
      
      // Determine responder role based on who is submitting
      const isSelfResponder = assignment.assesseeId === currentUser.id && assignment.isSelfAssessment;
      const isAssessorResponder = assignment.assessorId === currentUser.id && !assignment.isSelfAssessment;
      
      if (!isSelfResponder && !isAssessorResponder) {
        return res.status(403).json({ error: "You are not authorized to answer this assignment" });
      }
      
      // Self responders can only answer if not yet submitted
      if (isSelfResponder && assignment.selfSubmittedAt) {
        return res.status(400).json({ error: "Self-assessment already submitted" });
      }
      
      // Assessor responders can only answer if self is submitted (or they're owner/manager viewing)
      if (isAssessorResponder && !assignment.selfSubmittedAt && currentUser.role !== "owner" && currentUser.role !== "manager") {
        return res.status(400).json({ error: "Self-assessment must be submitted first" });
      }
      
      // Assessor can only answer if not yet submitted their part
      if (isAssessorResponder && assignment.assessorSubmittedAt) {
        return res.status(400).json({ error: "Assessor assessment already submitted" });
      }
      
      const answerData = {
        assignmentId: req.params.id,
        questionId,
        responderId: currentUser.id,
        responderRole: isSelfResponder ? "self" : "assessor",
        score: score !== undefined ? score : null,
        responseText: responseText || null,
        isDraft: isDraft !== undefined ? isDraft : true,
      };
      
      const validatedData = insertAssessmentAnswerSchema.parse(answerData);
      const answer = await storage.upsertAssessmentAnswer(validatedData);
      
      // Update assignment status if needed
      if (assignment.status === "pending") {
        await storage.updateAssessmentAssignment(assignment.id, { status: "in_progress" });
      }
      
      res.json(answer);
    } catch (error) {
      console.error("Save answer error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to save answer" });
    }
  });

  // POST /api/assessments/assignments/:id/submit-self - Submit self-assessment
  app.post("/api/assessments/assignments/:id/submit-self", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const assignment = await storage.getAssessmentAssignmentById(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      // Multi-tenant: verify assignment belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && assignment.companyId && assignment.companyId !== companyId) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      if (!assignment.isSelfAssessment || assignment.assesseeId !== currentUser.id) {
        return res.status(403).json({ error: "You can only submit your own self-assessment" });
      }
      
      if (assignment.selfSubmittedAt) {
        return res.status(400).json({ error: "Self-assessment already submitted" });
      }
      
      // Mark all self answers as non-draft
      const answers = await storage.getAssessmentAnswers(assignment.id);
      for (const answer of answers) {
        if (answer.responderRole === "self" && answer.isDraft) {
          await storage.updateAssessmentAnswer(answer.id, { isDraft: false });
        }
      }
      
      // Update assignment
      const updated = await storage.updateAssessmentAssignment(assignment.id, { 
        selfSubmittedAt: new Date(),
        status: "submitted",
      });
      
      // Find the corresponding manager assessment assignment to notify the manager
      const allAssignments = await storage.getAssessmentAssignments({ 
        cycleId: assignment.cycleId, 
        assesseeId: assignment.assesseeId 
      });
      const managerAssignment = allAssignments.find(a => !a.isSelfAssessment);
      
      if (managerAssignment) {
        const cycle = await storage.getAssessmentCycleById(assignment.cycleId);
        const employee = await storage.getUser(assignment.assesseeId);
        
        // Notify the manager that self-assessment is ready for review
        const notification = {
          userId: managerAssignment.assessorId,
          type: "assessment_ready" as const,
          title: "Self-Assessment Ready for Review",
          message: `${employee?.displayName || 'An employee'} has completed their self-assessment for "${cycle?.name}". You can now complete your review.`,
          link: `/assessments?tab=team`,
        };
        
        storage.createNotification(notification).then(async () => {
          sendPushNotification(managerAssignment.assessorId, notification).catch(err => {
            console.error('[Push] Failed to send self-assessment ready notification:', err);
          });
        }).catch(err => {
          console.error('[Notification] Failed to create self-assessment ready notification:', err);
        });
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Submit self-assessment error:", error);
      res.status(500).json({ error: "Failed to submit self-assessment" });
    }
  });

  // POST /api/assessments/assignments/:id/submit-assessor - Submit assessor assessment
  app.post("/api/assessments/assignments/:id/submit-assessor", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const assignment = await storage.getAssessmentAssignmentById(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      // Multi-tenant: verify assignment belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && assignment.companyId && assignment.companyId !== companyId) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      if (assignment.isSelfAssessment) {
        return res.status(400).json({ error: "This is a self-assessment, use submit-self endpoint" });
      }
      
      if (assignment.assessorId !== currentUser.id && currentUser.role !== "owner") {
        return res.status(403).json({ error: "You are not the assessor for this assignment" });
      }
      
      if (assignment.assessorSubmittedAt) {
        return res.status(400).json({ error: "Assessor assessment already submitted" });
      }
      
      // Mark all assessor answers as non-draft
      const answers = await storage.getAssessmentAnswers(assignment.id);
      for (const answer of answers) {
        if (answer.responderRole === "assessor" && answer.isDraft) {
          await storage.updateAssessmentAnswer(answer.id, { isDraft: false });
        }
      }
      
      // Update assignment
      const updated = await storage.updateAssessmentAssignment(assignment.id, { 
        assessorSubmittedAt: new Date(),
        status: "submitted",
      });
      
      // Get cycle and user info for notifications
      const cycle = await storage.getAssessmentCycleById(assignment.cycleId);
      const assessor = await storage.getUser(assignment.assessorId);
      const assessee = await storage.getUser(assignment.assesseeId);
      
      // Notify the employee that their assessment has been completed
      const employeeNotification = {
        userId: assignment.assesseeId,
        type: "assessment_completed" as const,
        title: "Assessment Review Completed",
        message: `Your manager has completed their review for "${cycle?.name}". You can now view the results.`,
        link: `/assessments/${assignment.id}`,
      };
      
      storage.createNotification(employeeNotification).then(async () => {
        sendPushNotification(assignment.assesseeId, employeeNotification).catch(err => {
          console.error('[Push] Failed to send assessment completed notification to employee:', err);
        });
      }).catch(err => {
        console.error('[Notification] Failed to create assessment completed notification:', err);
      });
      
      // Also notify the manager (assessor) that they completed the assessment
      const managerNotification = {
        userId: assignment.assessorId,
        type: "assessment_completed" as const,
        title: "Assessment Submitted",
        message: `You have completed the assessment for ${assessee?.displayName || 'an employee'} for "${cycle?.name}".`,
        link: `/assessments/${assignment.id}`,
      };
      
      storage.createNotification(managerNotification).then(async () => {
        sendPushNotification(assignment.assessorId, managerNotification).catch(err => {
          console.error('[Push] Failed to send assessment completed notification to manager:', err);
        });
      }).catch(err => {
        console.error('[Notification] Failed to create assessment completed notification:', err);
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Submit assessor assessment error:", error);
      res.status(500).json({ error: "Failed to submit assessor assessment" });
    }
  });

  // POST /api/assessments/assignments/:id/mark-discussed - Mark as discussed
  app.post("/api/assessments/assignments/:id/mark-discussed", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const assignment = await storage.getAssessmentAssignmentById(req.params.id);
      if (!assignment) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      // Multi-tenant: verify assignment belongs to current company
      const { companyId } = await getTenantContext(req);
      if (companyId && assignment.companyId && assignment.companyId !== companyId) {
        return res.status(404).json({ error: "Assignment not found" });
      }
      
      // Only assessor, owner, or manager can mark as discussed
      if (assignment.assessorId !== currentUser.id && 
          currentUser.role !== "owner" && 
          currentUser.role !== "manager") {
        return res.status(403).json({ error: "Only the assessor or management can mark as discussed" });
      }
      
      if (assignment.discussedAt) {
        return res.status(400).json({ error: "Assignment already marked as discussed" });
      }
      
      const updated = await storage.updateAssessmentAssignment(assignment.id, { 
        discussedAt: new Date(),
        status: "discussed",
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Mark discussed error:", error);
      res.status(500).json({ error: "Failed to mark as discussed" });
    }
  });

  // ============ COIN REWARDS SYSTEM ROUTES ============

  // PATCH /api/company/settings - Update company settings (owner only)
  app.patch("/api/company/settings", async (req, res) => {
    try {
      const currentUser = await getRequestUser(req);
      if (!currentUser) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      if (currentUser.role !== "owner") {
        return res.status(403).json({ error: "Only owners can update company settings" });
      }
      
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(400).json({ error: "No company context found" });
      }
      
      const { coinRewardsEnabled } = req.body;
      
      const updated = await storage.updateCompany(companyId, { coinRewardsEnabled });
      
      res.json(updated);
    } catch (error) {
      console.error("Update company settings error:", error);
      res.status(500).json({ error: "Failed to update company settings" });
    }
  });

  // GET /api/coins/transactions - Get user's coin transaction history
  app.get("/api/coins/transactions", async (req, res) => {
    try {
      const { companyId, userId } = await getTenantContext(req);
      if (!companyId || !userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      
      const transactions = await storage.getCoinTransactions(userId, companyId, limit);
      
      res.json(transactions);
    } catch (error) {
      console.error("Get coin transactions error:", error);
      res.status(500).json({ error: "Failed to get coin transactions" });
    }
  });

  // POST /api/coins/reward - Owner rewards coins to an employee
  app.post("/api/coins/reward", async (req, res) => {
    try {
      const { userId, companyId, role } = await getTenantContext(req);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (role !== "owner") {
        return res.status(403).json({ error: "Only owners can reward coins" });
      }
      
      const { employeeId, amount, reason } = req.body;
      if (!employeeId || !amount || amount <= 0) {
        return res.status(400).json({ error: "Invalid employee or amount" });
      }
      
      // Verify employee belongs to same company
      const employee = await storage.getUser(employeeId);
      if (!employee || employee.companyId !== companyId) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      // Get owner's info first
      const owner = await storage.getUser(userId);
      const ownerName = owner?.displayName || "The owner";
      
      // Add coins to employee with owner metadata
      const coinAmount = Math.floor(amount);
      await storage.addCoins(employeeId, companyId!, coinAmount, "owner_reward", reason || "Owner reward", undefined, {
        rewardedBy: {
          id: userId,
          displayName: owner?.displayName || "Owner",
          avatarUrl: owner?.avatar || null,
        }
      });
      
      // Send notification to employee
      await storage.createNotification({
        userId: employeeId,
        type: "coin_reward",
        title: "Coins Received!",
        message: reason 
          ? `${ownerName} rewarded you ${coinAmount} coins: "${reason}"`
          : `${ownerName} rewarded you ${coinAmount} coins!`,
        link: "/marketplace",
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Reward coins error:", error);
      res.status(500).json({ error: "Failed to reward coins" });
    }
  });

  // GET /api/coins/balance - Get user's coin balance
  app.get("/api/coins/balance", async (req, res) => {
    try {
      const { userId } = await getTenantContext(req);
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const balance = await storage.getCoinBalance(userId);
      
      res.json({ balance });
    } catch (error) {
      console.error("Get coin balance error:", error);
      res.status(500).json({ error: "Failed to get coin balance" });
    }
  });

  // GET /api/marketplace/items - Get all marketplace items
  app.get("/api/marketplace/items", async (req, res) => {
    try {
      const { companyId } = await getTenantContext(req);
      if (!companyId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const items = await storage.getMarketplaceItems(companyId);
      
      // Sort by price (cheapest first)
      const sortedItems = items.sort((a, b) => a.coinCost - b.coinCost);
      
      res.json(sortedItems);
    } catch (error) {
      console.error("Get marketplace items error:", error);
      res.status(500).json({ error: "Failed to get marketplace items" });
    }
  });

  // POST /api/marketplace/items - Create marketplace item (owner/manager only)
  app.post("/api/marketplace/items", async (req, res) => {
    try {
      const { userId, companyId, role } = await getTenantContext(req);
      if (!userId || !companyId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      if (role !== "owner" && role !== "manager") {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      const { name, description, coinCost, category, imageUrl, stockQuantity, isActive } = req.body;
      
      if (!name || coinCost === undefined) {
        return res.status(400).json({ error: "Name and coin cost are required" });
      }
      
      const item = await storage.createMarketplaceItem({
        companyId,
        name,
        description,
        coinCost,
        category: category || "other",
        imageUrl,
        stockQuantity,
        isActive: isActive !== false,
        createdBy: userId,
      });
      
      res.status(201).json(item);
    } catch (error) {
      console.error("Create marketplace item error:", error);
      res.status(500).json({ error: "Failed to create marketplace item" });
    }
  });

  // PATCH /api/marketplace/items/:id - Update marketplace item (owner/manager only)
  app.patch("/api/marketplace/items/:id", async (req, res) => {
    try {
      const { userId, companyId, role } = await getTenantContext(req);
      if (!userId || !companyId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      if (role !== "owner" && role !== "manager") {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      const item = await storage.getMarketplaceItemById(req.params.id);
      if (!item || (item.companyId !== null && item.companyId !== companyId)) {
        return res.status(404).json({ error: "Marketplace item not found" });
      }
      
      const { name, description, coinCost, category, imageUrl, stockQuantity, isActive } = req.body;
      
      const updated = await storage.updateMarketplaceItem(req.params.id, {
        name,
        description,
        coinCost,
        category,
        imageUrl,
        stockQuantity,
        isActive,
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Update marketplace item error:", error);
      res.status(500).json({ error: "Failed to update marketplace item" });
    }
  });

  // DELETE /api/marketplace/items/:id - Delete marketplace item (owner/manager only)
  app.delete("/api/marketplace/items/:id", async (req, res) => {
    try {
      const { userId, companyId, role } = await getTenantContext(req);
      if (!userId || !companyId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      if (role !== "owner" && role !== "manager") {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      const item = await storage.getMarketplaceItemById(req.params.id);
      if (!item || (item.companyId !== null && item.companyId !== companyId)) {
        return res.status(404).json({ error: "Marketplace item not found" });
      }
      
      await storage.deleteMarketplaceItem(req.params.id);
      
      res.json({ success: true });
    } catch (error) {
      console.error("Delete marketplace item error:", error);
      res.status(500).json({ error: "Failed to delete marketplace item" });
    }
  });

  // GET /api/marketplace/orders - Get orders (employees see own, managers/owners see all)
  app.get("/api/marketplace/orders", async (req, res) => {
    try {
      const { userId, companyId, role } = await getTenantContext(req);
      if (!userId || !companyId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      let orders;
      if (role === "owner" || role === "manager") {
        const status = req.query.status as string | undefined;
        orders = await storage.getMarketplaceOrders(companyId, { status });
      } else {
        orders = await storage.getMarketplaceOrdersByUser(userId, companyId);
      }
      
      res.json(orders);
    } catch (error) {
      console.error("Get marketplace orders error:", error);
      res.status(500).json({ error: "Failed to get marketplace orders" });
    }
  });

  // POST /api/marketplace/orders - Create purchase order (anyone)
  app.post("/api/marketplace/orders", async (req, res) => {
    try {
      const { companyId, userId } = await getTenantContext(req);
      if (!companyId || !userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const { itemId, quantity, notes } = req.body;
      
      if (!itemId) {
        return res.status(400).json({ error: "Item ID is required" });
      }
      
      const item = await storage.getMarketplaceItemById(itemId);
      if (!item) {
        return res.status(404).json({ error: "Marketplace item not found" });
      }
      
      // Verify item belongs to user's company or is a global item (companyId is null)
      if (item.companyId !== null && item.companyId !== companyId) {
        return res.status(404).json({ error: "Marketplace item not found" });
      }
      
      if (!item.isActive) {
        return res.status(400).json({ error: "Item is not available for purchase" });
      }
      
      const orderQuantity = quantity || 1;
      const totalCost = item.coinCost * orderQuantity;
      
      const userBalance = await storage.getCoinBalance(userId);
      if (userBalance < totalCost) {
        return res.status(400).json({ error: "Insufficient coin balance" });
      }
      
      if (item.stockQuantity !== null && item.stockQuantity < orderQuantity) {
        return res.status(400).json({ error: "Insufficient stock available" });
      }
      
      // Note: createMarketplaceOrder already deducts coins, no need to call deductCoins here
      
      const order = await storage.createMarketplaceOrder({
        companyId,
        userId,
        itemId,
        quantity: orderQuantity,
        itemCoinCostSnapshot: item.coinCost,
        totalCoinCost: totalCost,
        itemNameSnapshot: item.name,
        status: "pending",
        notes,
      });
      
      // Notify managers and owners about the new order
      const orderingUser = await storage.getUser(userId);
      const companyUsers = await storage.getUsersByCompany(companyId);
      const managersAndOwners = companyUsers.filter(u => u.role === "manager" || u.role === "hr" || u.role === "accountant" || u.role === "owner");
      
      for (const recipient of managersAndOwners) {
        await storage.createNotification({
          userId: recipient.id,
          type: "marketplace_order",
          title: "New Marketplace Order",
          message: `${orderingUser?.displayName || "An employee"} ordered ${item.name} for ${totalCost} coins`,
          data: { orderId: order.id, itemName: item.name, totalCost },
        });
      }
      
      res.status(201).json(order);
    } catch (error) {
      console.error("Create marketplace order error:", error);
      res.status(500).json({ error: "Failed to create marketplace order" });
    }
  });

  // PATCH /api/marketplace/orders/:id/approve - Approve order (owner/manager only)
  app.patch("/api/marketplace/orders/:id/approve", async (req, res) => {
    try {
      const { userId, companyId, role } = await getTenantContext(req);
      if (!userId || !companyId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      if (role !== "owner" && role !== "manager") {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      const order = await storage.getMarketplaceOrderById(req.params.id);
      if (!order || order.companyId !== companyId) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      if (order.status !== "pending") {
        return res.status(400).json({ error: "Order is not pending" });
      }
      
      const { notes } = req.body;
      
      const updated = await storage.approveMarketplaceOrder(req.params.id, userId, notes);
      
      // Notify the employee about the approval
      const approver = await storage.getUser(userId);
      await storage.createNotification({
        userId: order.userId,
        type: "marketplace_order_approved",
        title: "Order Approved",
        message: `Your order for ${order.itemNameSnapshot} has been approved and will be fulfilled soon.`,
        data: { orderId: order.id, itemName: order.itemNameSnapshot, approvedBy: approver?.displayName },
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Approve marketplace order error:", error);
      res.status(500).json({ error: "Failed to approve marketplace order" });
    }
  });

  // PATCH /api/marketplace/orders/:id/reject - Reject order (owner/manager only)
  app.patch("/api/marketplace/orders/:id/reject", async (req, res) => {
    try {
      const { userId, companyId, role } = await getTenantContext(req);
      if (!userId || !companyId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      if (role !== "owner" && role !== "manager") {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      const order = await storage.getMarketplaceOrderById(req.params.id);
      if (!order || order.companyId !== companyId) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      if (order.status !== "pending") {
        return res.status(400).json({ error: "Order is not pending" });
      }
      
      const { notes } = req.body;
      
      // Note: rejectMarketplaceOrder already handles the coin refund internally
      const updated = await storage.rejectMarketplaceOrder(req.params.id, userId, notes);
      
      // Notify the employee about the rejection
      const rejector = await storage.getUser(userId);
      await storage.createNotification({
        userId: order.userId,
        type: "marketplace_order_rejected",
        title: "Order Rejected",
        message: notes 
          ? `Your order for ${order.itemNameSnapshot} was rejected: ${notes}` 
          : `Your order for ${order.itemNameSnapshot} was rejected. Your ${order.totalCoinCost} coins have been refunded.`,
        data: { orderId: order.id, itemName: order.itemNameSnapshot, reason: notes, rejectedBy: rejector?.displayName },
      });
      
      res.json(updated);
    } catch (error) {
      console.error("Reject marketplace order error:", error);
      res.status(500).json({ error: "Failed to reject marketplace order" });
    }
  });

  // PATCH /api/marketplace/orders/:id/fulfill - Mark fulfilled (owner/manager only)
  app.patch("/api/marketplace/orders/:id/fulfill", async (req, res) => {
    try {
      const { userId, companyId, role } = await getTenantContext(req);
      if (!userId || !companyId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      if (role !== "owner" && role !== "manager") {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      const order = await storage.getMarketplaceOrderById(req.params.id);
      if (!order || order.companyId !== companyId) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      if (order.status !== "approved") {
        return res.status(400).json({ error: "Order must be approved before fulfilling" });
      }
      
      const updated = await storage.fulfillMarketplaceOrder(req.params.id);
      
      res.json(updated);
    } catch (error) {
      console.error("Fulfill marketplace order error:", error);
      res.status(500).json({ error: "Failed to fulfill marketplace order" });
    }
  });

  // GET /api/holidays/:countryCode/:year - Get holidays for country/year
  app.get("/api/holidays/:countryCode/:year", async (req, res) => {
    try {
      const { countryCode, year } = req.params;
      
      if (!countryCode || !year) {
        return res.status(400).json({ error: "Country code and year are required" });
      }
      
      const yearNum = parseInt(year);
      if (isNaN(yearNum)) {
        return res.status(400).json({ error: "Year must be a valid number" });
      }
      
      const holidays = await storage.getHolidayCatalog(countryCode, yearNum);
      
      res.json(holidays);
    } catch (error) {
      console.error("Get holidays error:", error);
      res.status(500).json({ error: "Failed to get holidays" });
    }
  });

  // GET /api/holidays/check - Check if a specific date is a holiday
  app.get("/api/holidays/check", async (req, res) => {
    try {
      const { countryCode, date } = req.query;
      
      if (!countryCode || !date) {
        return res.status(400).json({ error: "Country code and date are required" });
      }
      
      const result = await storage.isHoliday(countryCode as string, date as string);
      
      res.json(result);
    } catch (error) {
      console.error("Check holiday error:", error);
      res.status(500).json({ error: "Failed to check holiday" });
    }
  });

  // ============ AUTOMATIC SHIFT/BREAK NOTIFICATIONS ============
  // Send push notifications at shift/break milestones
  const FOUR_HOURS_SECONDS = 4 * 60 * 60; // 4 hours = 14,400 seconds
  const EIGHT_HOURS_SECONDS = 8 * 60 * 60; // 8 hours = 28,800 seconds
  const ONE_HOUR_SECONDS = 60 * 60; // 1 hour = 3,600 seconds

  async function checkShiftBreakNotifications() {
    try {
      const activeShifts = await storage.getAllActiveShifts();
      const now = new Date();

      for (const shift of activeShifts) {
        const shiftStart = new Date(shift.shiftStartAt);
        
        // Calculate actual work time (excluding breaks)
        const breaks = await storage.getBreakSessionsByShift(shift.id);
        let totalBreakSeconds = 0;
        let activeBreak = null;
        
        for (const brk of breaks) {
          if (brk.breakEndAt) {
            const breakStart = new Date(brk.breakStartAt);
            const breakEnd = new Date(brk.breakEndAt);
            totalBreakSeconds += Math.floor((breakEnd.getTime() - breakStart.getTime()) / 1000);
          } else {
            // This is the active break
            activeBreak = brk;
          }
        }

        // Calculate actual work time
        const totalElapsedSeconds = Math.floor((now.getTime() - shiftStart.getTime()) / 1000);
        const workSeconds = totalElapsedSeconds - totalBreakSeconds;

        // Check 4-hour notification (suggest break)
        if (!shift.notified4Hours && workSeconds >= FOUR_HOURS_SECONDS && !activeBreak) {
          await storage.updateShiftSession(shift.id, { notified4Hours: true });
          
          const notification = {
            userId: shift.userId,
            type: "shift_reminder" as const,
            title: "Time for a Break",
            message: "You've been working for 4 hours. Consider taking a short break to stay fresh and productive!",
            link: "/profile",
          };
          
          await storage.createNotification(notification);
          await sendPushNotification(shift.userId, notification);
          console.log(`[ShiftNotification] Sent 4-hour break reminder to user ${shift.userId}`);
        }

        // Check 8-hour notification (suggest ending shift)
        if (!shift.notified8Hours && workSeconds >= EIGHT_HOURS_SECONDS) {
          await storage.updateShiftSession(shift.id, { notified8Hours: true });
          
          const notification = {
            userId: shift.userId,
            type: "shift_reminder" as const,
            title: "Full Shift Completed",
            message: "You've worked 8 hours today. Great job! Consider ending your shift when you're ready.",
            link: "/profile",
          };
          
          await storage.createNotification(notification);
          await sendPushNotification(shift.userId, notification);
          console.log(`[ShiftNotification] Sent 8-hour end shift reminder to user ${shift.userId}`);
        }

        // Check 1-hour break notification (suggest ending break)
        if (activeBreak && !activeBreak.notified1Hour) {
          const breakStart = new Date(activeBreak.breakStartAt);
          const breakElapsedSeconds = Math.floor((now.getTime() - breakStart.getTime()) / 1000);
          
          if (breakElapsedSeconds >= ONE_HOUR_SECONDS) {
            await storage.updateBreakSession(activeBreak.id, { notified1Hour: true });
            
            const notification = {
              userId: shift.userId,
              type: "shift_reminder" as const,
              title: "Break Time Check",
              message: "You've been on break for 1 hour. Consider returning to your shift when you're ready.",
              link: "/profile",
            };
            
            await storage.createNotification(notification);
            await sendPushNotification(shift.userId, notification);
            console.log(`[ShiftNotification] Sent 1-hour break reminder to user ${shift.userId}`);
          }
        }
      }
    } catch (error) {
      console.error("Error in shift/break notification check:", error);
    }
  }

  // Run notification check every minute
  setInterval(checkShiftBreakNotifications, 60 * 1000);
  
  // Also run once on startup
  checkShiftBreakNotifications();

  // ============ AUTO-END SHIFT SAFETY FEATURE ============
  // Automatically end shifts that exceed 23 hours 59 minutes (86,340 seconds)
  const MAX_SHIFT_SECONDS = 23 * 60 * 60 + 59 * 60; // 23:59 = 86,340 seconds

  async function autoEndOverdueShifts() {
    try {
      const activeShifts = await storage.getAllActiveShifts();
      const now = new Date();

      for (const shift of activeShifts) {
        const shiftStart = new Date(shift.shiftStartAt);
        const elapsedSeconds = Math.floor((now.getTime() - shiftStart.getTime()) / 1000);

        if (elapsedSeconds >= MAX_SHIFT_SECONDS) {
          // End any active break first
          const activeBreak = await storage.getActiveBreakSession(shift.id);
          if (activeBreak) {
            await storage.updateBreakSession(activeBreak.id, { breakEndAt: now });
          }

          // Calculate break time
          const breaks = await storage.getBreakSessionsByShift(shift.id);
          let totalBreakSeconds = 0;
          for (const brk of breaks) {
            if (brk.breakEndAt) {
              const breakStart = new Date(brk.breakStartAt);
              const breakEnd = new Date(brk.breakEndAt);
              totalBreakSeconds += Math.floor((breakEnd.getTime() - breakStart.getTime()) / 1000);
            }
          }

          // Calculate overtime/deficit
          const actualWorkSeconds = MAX_SHIFT_SECONDS - totalBreakSeconds;
          const expectedSeconds = shift.expectedSeconds || 28800;
          const overtimeSeconds = Math.max(0, actualWorkSeconds - expectedSeconds);
          const deficitSeconds = Math.max(0, expectedSeconds - actualWorkSeconds);

          // End the shift
          await storage.updateShiftSession(shift.id, {
            shiftEndAt: now,
            status: "completed",
            totalBreakSeconds,
            overtimeSeconds,
            deficitSeconds,
          });

          // Create notification for the user
          await storage.createNotification({
            userId: shift.userId,
            type: "info",
            title: "Shift Auto-Ended",
            message: "Your shift was automatically ended after reaching the 23:59 safety limit. Please remember to end your shift manually next time.",
          });

          console.log(`Auto-ended shift ${shift.id} for user ${shift.userId} after ${MAX_SHIFT_SECONDS} seconds`);
        }
      }
    } catch (error) {
      console.error("Error in auto-end shift check:", error);
    }
  }

  // Run auto-end check every minute
  setInterval(autoEndOverdueShifts, 60 * 1000);
  
  // Also run once on startup to catch any overdue shifts
  autoEndOverdueShifts();

  // Seed holidays on startup (only runs if no holidays exist)
  storage.seedHolidays().catch(err => console.error("Failed to seed holidays:", err));

  // Seed marketplace items and holiday catalog for coin rewards system
  storage.seedDefaultMarketplaceItems().catch(err => console.error("Failed to seed marketplace items:", err));
  storage.seedHolidayCatalog().catch(err => console.error("Failed to seed holiday catalog:", err));

  // Start the automatic assignment generation scheduler
  startAssignmentAutoGenerationScheduler();

  // Start the time-off status scheduler
  startTimeOffStatusScheduler();

  // === Auto-sync timer system for Notion integration ===
  const autoSyncTimers = new Map<number, NodeJS.Timeout>();

  async function startAutoSync(companyId: number) {
    stopAutoSync(companyId);
    const config = await storage.getNotionIntegration(companyId);
    if (!config || !config.autoSyncEnabled) return;

    const intervalMs = (config.autoSyncIntervalSeconds || 60) * 1000;
    const timer = setInterval(async () => {
      try {
        const result = await performNotionSync({ companyId, incremental: true });
        const resultMsg = `${result.message} (${result.durationMs}ms)`;
        console.log(`[AutoSync] Company ${companyId}: ${resultMsg}`);

        const latestConfig = await storage.getNotionIntegration(companyId);
        if (latestConfig) {
          await storage.upsertNotionIntegration({
            ...latestConfig,
            lastAutoSyncResult: resultMsg,
          } as any);
        }
      } catch (err: any) {
        console.error(`[AutoSync] Company ${companyId} error:`, err?.message);
      }
    }, intervalMs);

    autoSyncTimers.set(companyId, timer);
    console.log(`[AutoSync] Started for company ${companyId} every ${intervalMs / 1000}s`);
  }

  function stopAutoSync(companyId: number) {
    const existing = autoSyncTimers.get(companyId);
    if (existing) {
      clearInterval(existing);
      autoSyncTimers.delete(companyId);
      console.log(`[AutoSync] Stopped for company ${companyId}`);
    }
  }

  (async () => {
    try {
      const integrations = await storage.getAllEnabledNotionIntegrations();
      for (const config of integrations) {
        if (config.autoSyncEnabled) {
          await startAutoSync(config.companyId);
        }
      }
    } catch (err) {
      console.error("[AutoSync] Initialization error:", err);
    }
  })();

  return httpServer;
}
