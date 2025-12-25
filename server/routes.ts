import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertNotificationSchema, insertXpEventSchema, insertUserSettingsSchema, insertTutorialSchema, insertXpRuleSchema } from "@shared/schema";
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

  // Get user badges
  app.get("/api/users/:userId/badges", async (req, res) => {
    const badges = await storage.getUserBadges(req.params.userId);
    res.json(badges);
  });

  // Award badge to user
  app.post("/api/users/:userId/badges", async (req, res) => {
    const { badgeId } = req.body;
    if (!badgeId) {
      return res.status(400).json({ error: "badgeId is required" });
    }
    const userBadge = await storage.awardBadge(req.params.userId, badgeId);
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

  // Create XP event
  app.post("/api/xp-events", async (req, res) => {
    try {
      const data = insertXpEventSchema.parse(req.body);
      const event = await storage.createXpEvent(data);
      
      // Update user XP
      const user = await storage.getUser(data.userId);
      if (user) {
        await storage.updateUser(data.userId, {
          currentXp: (user.currentXp || 0) + data.amount,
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
        activeMembers: teamMembers.filter(m => m.currentXp && m.currentXp > 0).length,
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
