import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertNotificationSchema, insertXpEventSchema, insertUserSettingsSchema, insertTutorialSchema, insertXpRuleSchema, insertPointEventSchema, insertTutorialRequirementSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // ============ USER ROUTES ============
  
  // Get current user (demo - returns based on role param or default)
  app.get("/api/users/me", async (req, res) => {
    const role = req.query.role as string || "employee";
    const userId = role === "owner" ? "own-1" : role === "manager" ? "mgr-1" : "emp-1";
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
  });

  // Get user by ID
  app.get("/api/users/:id", async (req, res) => {
    const user = await storage.getUser(req.params.id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
  });

  // Get all users
  app.get("/api/users", async (req, res) => {
    const role = req.query.role as string;
    const teamId = req.query.teamId as string;
    
    let users;
    if (role) {
      users = await storage.getUsersByRole(role as any);
    } else if (teamId) {
      users = await storage.getUsersByTeam(teamId);
    } else {
      users = await storage.getAllUsers();
    }
    res.json(users);
  });

  // Update user (avatar, displayName, etc.)
  app.patch("/api/users/:id", async (req, res) => {
    const { avatar, displayName } = req.body;
    const updates: Partial<{ avatar: string | null; displayName: string }> = {};
    
    if (avatar !== undefined) {
      if (typeof avatar === "string" && avatar.length > 500000) {
        return res.status(400).json({ error: "Avatar image is too large. Maximum size is 500KB." });
      }
      updates.avatar = avatar;
    }
    if (displayName !== undefined) updates.displayName = displayName;
    
    const user = await storage.updateUser(req.params.id, updates);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
  });

  // ============ NOTIFICATION ROUTES ============

  // Get user notifications
  app.get("/api/notifications", async (req, res) => {
    const userId = req.query.userId as string || "emp-1";
    const notifications = await storage.getNotifications(userId);
    res.json(notifications);
  });

  // Create notification
  app.post("/api/notifications", async (req, res) => {
    try {
      const data = insertNotificationSchema.parse(req.body);
      const notification = await storage.createNotification(data);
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
    const userId = req.body.userId || "emp-1";
    await storage.markAllNotificationsRead(userId);
    res.json({ success: true });
  });

  // Delete notification
  app.delete("/api/notifications/:id", async (req, res) => {
    const deleted = await storage.deleteNotification(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Notification not found" });
    }
    res.json({ success: true });
  });

  // ============ BADGE ROUTES ============

  // Get all badges
  app.get("/api/badges", async (req, res) => {
    const badges = await storage.getAllBadges();
    res.json(badges);
  });

  // Get awardable badges (special badges that managers can award)
  app.get("/api/badges/awardable", async (req, res) => {
    const badges = await storage.getAwardableBadges();
    res.json(badges);
  });

  // Create a new special badge (manager only)
  app.post("/api/badges", async (req, res) => {
    try {
      const { name, description, icon, createdBy } = req.body;
      if (!name || !description || !icon || !createdBy) {
        return res.status(400).json({ error: "name, description, icon, and createdBy are required" });
      }
      
      const badge = await storage.createBadge({
        name,
        description,
        icon,
        category: "award",
        rarity: "special", // Manager-created badges are always special rarity
        isSystemBadge: false,
        createdBy,
      });
      
      res.status(201).json(badge);
    } catch (error) {
      res.status(500).json({ error: "Failed to create badge" });
    }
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
  app.post("/api/xp-events", async (req, res) => {
    try {
      const data = insertXpEventSchema.parse(req.body);
      const event = await storage.createXpEvent(data);
      
      // Update user's lifetime XP (XP from tutorials/skills accumulates forever)
      const user = await storage.getUser(data.userId);
      if (user) {
        await storage.updateUser(data.userId, {
          totalXpLifetime: (user.totalXpLifetime || 0) + data.amount,
        });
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
        const approval = await storage.createPointApproval({
          userId: req.params.userId,
          managerId,
          amount,
          reason,
          status: "pending",
        });

        // Notify owners about pending approval
        const allUsers = await storage.getAllUsers();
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
      
      // Create notification for the user
      const notificationData = {
        userId: req.params.userId,
        type: result.leveledUp ? "level_up" : (isDeduction ? "points_deducted" : "points_earned"),
        title: result.leveledUp ? "Level Up!" : (isDeduction ? "Points Deducted" : "Points Earned!"),
        message: result.leveledUp 
          ? `Congratulations! You've reached Level ${result.user.currentLevel} in ${result.user.currentRank} rank!`
          : (isDeduction 
            ? `${Math.abs(amount)} points were deducted: ${reason}`
            : `You earned ${amount} points: ${reason}`),
        data: { 
          amount, 
          leveledUp: result.leveledUp,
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
    const approvals = await storage.getPointApprovals(status);
    res.json(approvals);
  });

  // Approve or deny point approval (owner action)
  app.patch("/api/point-approvals/:id", async (req, res) => {
    try {
      const { status, approvedBy } = req.body;
      
      if (!status || !["approved", "denied"].includes(status)) {
        return res.status(400).json({ error: "status must be 'approved' or 'denied'" });
      }
      if (!approvedBy) {
        return res.status(400).json({ error: "approvedBy is required" });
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
        
        // Notify the user
        const isDeduction = approval.amount < 0;
        await storage.createNotification({
          userId: approval.userId,
          type: result.leveledUp ? "level_up" : (isDeduction ? "system" : "xp_gain"),
          title: result.leveledUp ? "Level Up!" : (isDeduction ? "Points Deducted" : "Points Earned!"),
          message: isDeduction 
            ? `${Math.abs(approval.amount)} points were deducted: ${approval.reason}`
            : `You earned ${approval.amount} points: ${approval.reason}`,
          data: { amount: approval.amount },
          read: false,
        });

        // Notify the manager that it was approved
        await storage.createNotification({
          userId: approval.managerId,
          type: "system",
          title: "Point Request Approved",
          message: `Your request to ${approval.amount > 0 ? 'award' : 'deduct'} ${Math.abs(approval.amount)} points was approved.`,
          data: { approvalId: approval.id },
          read: false,
        });
      } else {
        // Notify the manager that it was denied
        await storage.createNotification({
          userId: approval.managerId,
          type: "system",
          title: "Point Request Denied",
          message: `Your request to ${approval.amount > 0 ? 'award' : 'deduct'} ${Math.abs(approval.amount)} points was denied.`,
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
    const tutorials = await storage.getAllTutorials();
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
      const data = insertTutorialSchema.parse(req.body);
      const tutorial = await storage.createTutorial(data);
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
    const teams = await storage.getAllTeams();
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
    const departments = await storage.getAllDepartments();
    res.json(departments);
  });

  // ============ REWARD REQUEST ROUTES ============

  // Get reward requests
  app.get("/api/reward-requests", async (req, res) => {
    const status = req.query.status as string;
    const teamId = req.query.teamId as string;
    
    let requests;
    if (teamId) {
      requests = await storage.getTeamRewardRequests(teamId, status);
    } else {
      requests = await storage.getRewardRequests(status);
    }
    res.json(requests);
  });

  // Update reward request status (approve/deny)
  app.patch("/api/reward-requests/:id", async (req, res) => {
    const { status, approvedBy } = req.body;
    if (!status || (status !== "approved" && status !== "denied")) {
      return res.status(400).json({ error: "status must be 'approved' or 'denied'" });
    }
    if (!approvedBy) {
      return res.status(400).json({ error: "approvedBy is required" });
    }
    const request = await storage.updateRewardRequest(req.params.id, { status, approvedBy });
    if (!request) {
      return res.status(404).json({ error: "Reward request not found" });
    }
    res.json(request);
  });

  // ============ XP RULES ROUTES ============

  // Get all XP rules
  app.get("/api/xp-rules", async (req, res) => {
    const rules = await storage.getAllXpRules();
    res.json(rules);
  });

  // Create XP rule
  app.post("/api/xp-rules", async (req, res) => {
    try {
      const data = insertXpRuleSchema.parse(req.body);
      const rule = await storage.createXpRule(data);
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
    const teamId = req.query.teamId as string;
    const limit = parseInt(req.query.limit as string) || 10;
    const users = await storage.getLeaderboard(teamId, limit);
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
    createdBy: z.string().min(1),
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
    const roleScope = req.query.roleScope as string | undefined;
    if (roleScope && !validRoleScopes.includes(roleScope as any)) {
      return res.status(400).json({ error: "Invalid roleScope. Must be 'employee' or 'manager'" });
    }
    const houses = await storage.getHouses(roleScope);
    res.json(houses);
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
      const data = createHouseSchema.parse(req.body);
      const house = await storage.createHouse(data);
      res.status(201).json(house);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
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
    const userId = role === "owner" ? "own-1" : role === "manager" ? "mgr-1" : "emp-1";
    
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (role === "employee") {
      const badges = await storage.getUserBadges(userId);
      const xpEvents = await storage.getXpEvents(userId, 10);
      const tutorials = await storage.getAllTutorials();
      
      res.json({
        user,
        badges: badges.map(ub => ub.badge),
        recentActivity: xpEvents,
        tutorialsCompleted: 8,
        tutorialsAvailable: tutorials.length,
      });
    } else if (role === "manager") {
      const effectiveTeamId = teamIdParam || user.teamId || "team-1";
      const teamMembers = await storage.getUsersByTeam(effectiveTeamId);
      const teamXpStats = await storage.getTeamXpStats(effectiveTeamId);
      const pendingApprovals = await storage.getTeamRewardRequests(effectiveTeamId, "pending");
      const leaderboard = await storage.getLeaderboard(effectiveTeamId, 5);
      
      res.json({
        user,
        teamMembers: teamMembers.length,
        activeMembers: teamMembers.filter(m => m.lifetimePoints && m.lifetimePoints > 0).length,
        teamXpThisMonth: teamXpStats.totalXp,
        pendingApprovals: pendingApprovals.length,
        leaderboard,
        avgQualityScore: 4.2,
      });
    } else {
      // Owner
      const allUsers = await storage.getAllUsers();
      const departments = await storage.getAllDepartments();
      const teams = await storage.getAllTeams();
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

  return httpServer;
}
