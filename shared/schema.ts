import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Corporate Hierarchy Tiers
export const ROLE_TIERS = ["governance", "executive", "management", "staff"] as const;
export type RoleTier = typeof ROLE_TIERS[number];

// Legacy role types for backward compatibility
export type UserRole = "employee" | "manager" | "owner";

// Corporate titles organized by tier
export const CORPORATE_TITLES = {
  governance: [
    { key: "board_member", label: "Board Member", minPoints: 100000 },
    { key: "owner", label: "Owner", minPoints: 100000 },
  ],
  executive: [
    { key: "ceo", label: "CEO", minPoints: 75000 },
    { key: "coo", label: "COO", minPoints: 70000 },
    { key: "cfo", label: "CFO", minPoints: 70000 },
    { key: "cto", label: "CTO", minPoints: 70000 },
  ],
  management: [
    { key: "team_lead", label: "Team Lead", minPoints: 10000 },
    { key: "manager", label: "Manager", minPoints: 15000 },
    { key: "senior_manager", label: "Senior Manager", minPoints: 20000 },
    { key: "director", label: "Director", minPoints: 30000 },
    { key: "senior_director", label: "Senior Director", minPoints: 35000 },
    { key: "vp", label: "VP", minPoints: 40000 },
  ],
  staff: [
    { key: "lead", label: "Lead", minPoints: 18750 },
    { key: "senior", label: "Senior", minPoints: 11250 },
    { key: "mid", label: "Mid", minPoints: 6250 },
    { key: "junior", label: "Junior", minPoints: 2500 },
    { key: "entry", label: "Entry", minPoints: 0 },
  ],
} as const;

// Flat list of all titles for validation
export const ALL_TITLES = [
  ...CORPORATE_TITLES.governance,
  ...CORPORATE_TITLES.executive,
  ...CORPORATE_TITLES.management,
  ...CORPORATE_TITLES.staff,
] as const;

// Get tier from title key
export function getTierFromTitle(titleKey: string): RoleTier | null {
  for (const tier of ROLE_TIERS) {
    if (CORPORATE_TITLES[tier].some(t => t.key === titleKey)) {
      return tier;
    }
  }
  return null;
}

// Map legacy role to tier
export function legacyRoleToTier(role: string): RoleTier {
  switch (role) {
    case "owner": return "governance";
    case "manager": return "management";
    default: return "staff";
  }
}

// Maximum level allowed per tier (governance and executive restricted to level 2)
export const MAX_LEVEL_BY_TIER: Record<RoleTier, number> = {
  governance: 2,
  executive: 2,
  management: 5,
  staff: 5,
};

// Get max level for a given rank/title label
export function getMaxLevelForRank(rankLabel: string): number {
  for (const tier of ROLE_TIERS) {
    if (CORPORATE_TITLES[tier].some(t => t.label === rankLabel)) {
      return MAX_LEVEL_BY_TIER[tier];
    }
  }
  return 5; // Default max level for unknown ranks
}

// Get tier for a given rank/title label
export function getTierForRank(rankLabel: string): RoleTier | null {
  for (const tier of ROLE_TIERS) {
    if (CORPORATE_TITLES[tier].some(t => t.label === rankLabel)) {
      return tier;
    }
  }
  return null;
}

// Build RANK_THRESHOLDS from CORPORATE_TITLES for full coverage
function buildRankThresholds() {
  const thresholds: Record<string, { minLifetimePoints: number; minXp: number; startLevel: number }> = {};
  
  for (const tier of ROLE_TIERS) {
    for (const title of CORPORATE_TITLES[tier]) {
      thresholds[title.label] = {
        minLifetimePoints: title.minPoints,
        minXp: title.minPoints,
        startLevel: 1,
      };
    }
  }
  
  return thresholds;
}

export const RANK_THRESHOLDS = buildRankThresholds();

export type RankName = string;

// User table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull(),
  displayName: text("display_name").notNull(),
  bio: text("bio"),
  avatar: text("avatar"),
  role: text("role").notNull().default("employee"),
  teamId: varchar("team_id"),
  departmentId: varchar("department_id"),
  currentRank: text("current_rank").notNull().default("Entry"),
  currentLevel: integer("current_level").notNull().default(1),
  currentPoints: integer("current_points").notNull().default(0),
  totalXpLifetime: integer("total_xp_lifetime").notNull().default(0),
  lifetimePoints: integer("lifetime_points").notNull().default(0),
  titleLabel: text("title_label").default("Video Editor"),
  careerPathId: varchar("career_path_id"),
  createdAt: timestamp("created_at").defaultNow(),
  status: text("status").notNull().default("active"), // active, suspended
  suspendedAt: timestamp("suspended_at"),
  suspendedBy: varchar("suspended_by"),
});

// Notifications table
export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  type: text("type").notNull(), // level_up, rank_up, badge_unlock, xp_gain, approval_request, system
  title: text("title").notNull(),
  message: text("message").notNull(),
  data: jsonb("data"), // Additional data like XP amount, badge info, etc.
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Badge rarity types (in order of importance: normal < rare < legendary, special is manager-created)
export const BADGE_RARITIES = ["normal", "rare", "legendary", "special"] as const;
export type BadgeRarity = typeof BADGE_RARITIES[number];

// Badges table
export const badges = pgTable("badges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull(),
  category: text("category").notNull(), // achievement, specialization, award
  rarity: text("rarity").notNull().default("normal"), // normal (white), rare (blue), legendary (gold), special (green)
  isSystemBadge: boolean("is_system_badge").notNull().default(true), // true for system-awarded, false for manager-created special badges
  createdBy: varchar("created_by"), // manager ID for special badges (null for system badges)
  createdAt: timestamp("created_at").defaultNow(),
});

// User badges junction
export const userBadges = pgTable("user_badges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  badgeId: varchar("badge_id").notNull(),
  awardedBy: varchar("awarded_by"), // manager ID if manually awarded, null if system-awarded
  reason: text("reason"), // optional reason for awarding the badge
  earnedAt: timestamp("earned_at").defaultNow(),
});

// XP Events (immutable log) - for skill/tutorial XP
export const xpEvents = pgTable("xp_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  amount: integer("amount").notNull(),
  source: text("source").notNull(), // tutorial, assessment, skill_completion
  reason: text("reason").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Point Events (immutable log) - for manager-awarded points
export const pointEvents = pgTable("point_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  managerId: varchar("manager_id").notNull(),
  amount: integer("amount").notNull(),
  reason: text("reason").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Tutorials
export const tutorials = pgTable("tutorials", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description").notNull(),
  youtubeUrl: text("youtube_url"),
  xpReward: integer("xp_reward").notNull().default(50),
  category: text("category").default("general"),
  skillTreeId: varchar("skill_tree_id"),
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Tutorial Requirements (managed by managers)
export const tutorialRequirements = pgTable("tutorial_requirements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tutorialId: varchar("tutorial_id").notNull(),
  teamId: varchar("team_id"),
  isMandatory: boolean("is_mandatory").notNull().default(false),
  requiredRank: text("required_rank"),
  requiredLevel: integer("required_level"),
  assignedBy: varchar("assigned_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Tutorial completions
export const tutorialCompletions = pgTable("tutorial_completions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  tutorialId: varchar("tutorial_id").notNull(),
  quizScore: integer("quiz_score"),
  passed: boolean("passed").notNull().default(false),
  completedAt: timestamp("completed_at").defaultNow(),
});

// Teams
export const teams = pgTable("teams", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  departmentId: varchar("department_id").notNull(),
  managerId: varchar("manager_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Departments
export const departments = pgTable("departments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  tenantId: varchar("tenant_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Reward requests
export const rewardRequests = pgTable("reward_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  type: text("type").notNull(), // level_up, rank_up, badge_unlock
  status: text("status").notNull().default("pending"), // pending, approved, denied
  requestedBy: varchar("requested_by"),
  approvedBy: varchar("approved_by"),
  rewardDetails: jsonb("reward_details"),
  createdAt: timestamp("created_at").defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

// XP Rules
export const xpRules = pgTable("xp_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description").notNull(),
  xpAmount: integer("xp_amount").notNull(),
  source: text("source").notNull(),
  teamId: varchar("team_id"),
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Point Approvals (for amounts > 100 that need owner approval)
export const pointApprovals = pgTable("point_approvals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  managerId: varchar("manager_id").notNull(),
  amount: integer("amount").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("pending"), // pending, approved, denied
  approvedBy: varchar("approved_by"),
  createdAt: timestamp("created_at").defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

// Houses (Harry Potter-style groupings)
export const houses = pgTable("houses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  roleScope: text("role_scope").notNull(), // "employee" for team member houses, "manager" for manager houses
  description: text("description"),
  color: text("color").notNull().default("blue"), // blue, green, red, purple, orange, yellow
  icon: text("icon").default("users"), // lucide icon name
  headOfHouseId: varchar("head_of_house_id"), // manager who leads this house
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// House Members (assigns users to houses)
export const houseMembers = pgTable("house_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  houseId: varchar("house_id").notNull(),
  userId: varchar("user_id").notNull(),
  assignedBy: varchar("assigned_by").notNull(),
  assignedAt: timestamp("assigned_at").defaultNow(),
});

// Assignments (tasks created by managers for employees)
export const assignments = pgTable("assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  difficulty: text("difficulty").notNull().default("beginner"), // beginner, intermediate, advanced
  duration: integer("duration").notNull().default(30), // minutes
  xpReward: integer("xp_reward").notNull().default(100),
  passingScore: integer("passing_score").notNull().default(70), // percentage
  linkedTutorialId: varchar("linked_tutorial_id"), // optional link to a tutorial
  status: text("status").notNull().default("draft"), // draft, published, archived
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Assignment Questions
export const assignmentQuestions = pgTable("assignment_questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  assignmentId: varchar("assignment_id").notNull(),
  questionText: text("question_text").notNull(),
  questionType: text("question_type").notNull().default("multiple_choice"), // multiple_choice, text
  options: jsonb("options"), // array of options for multiple choice
  correctAnswer: text("correct_answer").notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Assignment Assignees (tracks who is assigned and their progress)
export const assignmentAssignees = pgTable("assignment_assignees", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  assignmentId: varchar("assignment_id").notNull(),
  userId: varchar("user_id").notNull(),
  status: text("status").notNull().default("pending"), // pending, in_progress, completed, failed
  score: integer("score"), // percentage score when completed
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  assignedBy: varchar("assigned_by").notNull(),
  assignedAt: timestamp("assigned_at").defaultNow(),
});

// Settings (per user role-specific settings)
export const userSettings = pgTable("user_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(),
  theme: text("theme").notNull().default("light"),
  emailNotifications: boolean("email_notifications").notNull().default(true),
  pushNotifications: boolean("push_notifications").notNull().default(true),
  showXpInLeaderboard: boolean("show_xp_in_leaderboard").notNull().default(true),
  dailyGoalXp: integer("daily_goal_xp").default(100),
  // Manager-specific
  teamNotifications: boolean("team_notifications").default(true),
  approvalNotifications: boolean("approval_notifications").default(true),
  // Owner-specific
  auditLogNotifications: boolean("audit_log_notifications").default(true),
  integrationAlerts: boolean("integration_alerts").default(true),
});

// Skill Tutorials (links skills in skill trees to tutorials with video and quiz)
export const skillTutorials = pgTable("skill_tutorials", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  skillId: text("skill_id").notNull().unique(), // Format: nodeId e.g. "e1", "dm1"
  tutorialUrl: text("tutorial_url"), // Legacy external URL (optional)
  tutorialTitle: text("tutorial_title"),
  videoUrl: text("video_url"), // YouTube/Vimeo embed URL
  updatedBy: varchar("updated_by"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Quiz Questions for skill tutorials
export const skillQuizQuestions = pgTable("skill_quiz_questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  skillId: text("skill_id").notNull(), // References skillTutorials.skillId
  questionText: text("question_text").notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Quiz Answer Options
export const skillQuizAnswers = pgTable("skill_quiz_answers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  questionId: varchar("question_id").notNull(),
  answerText: text("answer_text").notNull(),
  isCorrect: boolean("is_correct").notNull().default(false),
  orderIndex: integer("order_index").notNull().default(0),
});

// Track user skill completions (quiz passed)
export const skillCompletions = pgTable("skill_completions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  skillId: text("skill_id").notNull(), // References skillTutorials.skillId
  quizScore: integer("quiz_score"), // Percentage
  passed: boolean("passed").notNull().default(false),
  xpAwarded: integer("xp_awarded").default(0),
  completedAt: timestamp("completed_at").defaultNow(),
});

// Career Path States - stores progress snapshots per user/department
export const careerPathStates = pgTable("career_path_states", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  departmentId: varchar("department_id").notNull(), // The department this state belongs to
  isActive: boolean("is_active").notNull().default(false), // Only one active per user
  currentRank: text("current_rank").notNull().default("Entry"),
  currentLevel: integer("current_level").notNull().default(1),
  currentPoints: integer("current_points").notNull().default(0),
  totalXpLifetime: integer("total_xp_lifetime").notNull().default(0),
  lifetimePoints: integer("lifetime_points").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Career Path State Badges - badges earned in this career state
export const careerPathStateBadges = pgTable("career_path_state_badges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  careerStateId: varchar("career_state_id").notNull(),
  badgeId: varchar("badge_id").notNull(),
  awardedBy: varchar("awarded_by"),
  reason: text("reason"),
  earnedAt: timestamp("earned_at").defaultNow(),
});

// Career Path State Skills - skill completions in this career state
export const careerPathStateSkills = pgTable("career_path_state_skills", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  careerStateId: varchar("career_state_id").notNull(),
  skillId: text("skill_id").notNull(),
  quizScore: integer("quiz_score"),
  passed: boolean("passed").notNull().default(false),
  xpAwarded: integer("xp_awarded").default(0),
  completedAt: timestamp("completed_at").defaultNow(),
});

// Career Path Transitions - audit log of career changes
export const careerPathTransitions = pgTable("career_path_transitions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  fromDepartmentId: varchar("from_department_id"),
  toDepartmentId: varchar("to_department_id").notNull(),
  fromCareerStateId: varchar("from_career_state_id"),
  toCareerStateId: varchar("to_career_state_id").notNull(),
  performedBy: varchar("performed_by").notNull(), // Owner who made the change
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Career Templates (owner-created progression paths for teams)
export const careerTemplates = pgTable("career_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  ranks: jsonb("ranks").notNull(), // Array of RankConfig: { name, levels, xpPerLevel, xpToRankUp, levelUpBonus, salaryRaisePercent, color }
  status: text("status").notNull().default("draft"), // draft, active
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true });
export const insertBadgeSchema = createInsertSchema(badges).omit({ id: true, createdAt: true });
export const insertUserBadgeSchema = createInsertSchema(userBadges).omit({ id: true, earnedAt: true });
export const insertXpEventSchema = createInsertSchema(xpEvents).omit({ id: true, createdAt: true });
export const insertPointEventSchema = createInsertSchema(pointEvents).omit({ id: true, createdAt: true });
export const insertTutorialSchema = createInsertSchema(tutorials).omit({ id: true, createdAt: true });
export const insertTutorialRequirementSchema = createInsertSchema(tutorialRequirements).omit({ id: true, createdAt: true });
export const insertTutorialCompletionSchema = createInsertSchema(tutorialCompletions).omit({ id: true, completedAt: true });
export const insertTeamSchema = createInsertSchema(teams).omit({ id: true, createdAt: true });
export const insertDepartmentSchema = createInsertSchema(departments).omit({ id: true, createdAt: true });
export const insertRewardRequestSchema = createInsertSchema(rewardRequests).omit({ id: true, createdAt: true, resolvedAt: true });
export const insertXpRuleSchema = createInsertSchema(xpRules).omit({ id: true, createdAt: true });
export const insertUserSettingsSchema = createInsertSchema(userSettings).omit({ id: true });
export const insertPointApprovalSchema = createInsertSchema(pointApprovals).omit({ id: true, createdAt: true, resolvedAt: true });
export const insertHouseSchema = createInsertSchema(houses).omit({ id: true, createdAt: true });
export const insertHouseMemberSchema = createInsertSchema(houseMembers).omit({ id: true, assignedAt: true });
export const insertAssignmentSchema = createInsertSchema(assignments).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAssignmentQuestionSchema = createInsertSchema(assignmentQuestions).omit({ id: true, createdAt: true });
export const insertAssignmentAssigneeSchema = createInsertSchema(assignmentAssignees).omit({ id: true, assignedAt: true });
export const insertCareerTemplateSchema = createInsertSchema(careerTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertSkillTutorialSchema = createInsertSchema(skillTutorials).omit({ id: true, updatedAt: true });
export const insertSkillQuizQuestionSchema = createInsertSchema(skillQuizQuestions).omit({ id: true, createdAt: true });
export const insertSkillQuizAnswerSchema = createInsertSchema(skillQuizAnswers).omit({ id: true });
export const insertSkillCompletionSchema = createInsertSchema(skillCompletions).omit({ id: true, completedAt: true });
export const insertCareerPathStateSchema = createInsertSchema(careerPathStates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCareerPathStateBadgeSchema = createInsertSchema(careerPathStateBadges).omit({ id: true, earnedAt: true });
export const insertCareerPathStateSkillSchema = createInsertSchema(careerPathStateSkills).omit({ id: true, completedAt: true });
export const insertCareerPathTransitionSchema = createInsertSchema(careerPathTransitions).omit({ id: true, createdAt: true });

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;
export type Badge = typeof badges.$inferSelect;
export type InsertBadge = z.infer<typeof insertBadgeSchema>;
export type UserBadge = typeof userBadges.$inferSelect;
export type InsertUserBadge = z.infer<typeof insertUserBadgeSchema>;
export type XpEvent = typeof xpEvents.$inferSelect;
export type InsertXpEvent = z.infer<typeof insertXpEventSchema>;
export type PointEvent = typeof pointEvents.$inferSelect;
export type InsertPointEvent = z.infer<typeof insertPointEventSchema>;
export type Tutorial = typeof tutorials.$inferSelect;
export type InsertTutorial = z.infer<typeof insertTutorialSchema>;
export type TutorialRequirement = typeof tutorialRequirements.$inferSelect;
export type InsertTutorialRequirement = z.infer<typeof insertTutorialRequirementSchema>;
export type TutorialCompletion = typeof tutorialCompletions.$inferSelect;
export type Team = typeof teams.$inferSelect;
export type InsertTeam = z.infer<typeof insertTeamSchema>;
export type Department = typeof departments.$inferSelect;
export type InsertDepartment = z.infer<typeof insertDepartmentSchema>;
export type RewardRequest = typeof rewardRequests.$inferSelect;
export type XpRule = typeof xpRules.$inferSelect;
export type InsertXpRule = z.infer<typeof insertXpRuleSchema>;
export type UserSettings = typeof userSettings.$inferSelect;
export type InsertUserSettings = z.infer<typeof insertUserSettingsSchema>;
export type PointApproval = typeof pointApprovals.$inferSelect;
export type InsertPointApproval = z.infer<typeof insertPointApprovalSchema>;
export type House = typeof houses.$inferSelect;
export type InsertHouse = z.infer<typeof insertHouseSchema>;
export type HouseMember = typeof houseMembers.$inferSelect;
export type InsertHouseMember = z.infer<typeof insertHouseMemberSchema>;
export type Assignment = typeof assignments.$inferSelect;
export type InsertAssignment = z.infer<typeof insertAssignmentSchema>;
export type AssignmentQuestion = typeof assignmentQuestions.$inferSelect;
export type InsertAssignmentQuestion = z.infer<typeof insertAssignmentQuestionSchema>;
export type AssignmentAssignee = typeof assignmentAssignees.$inferSelect;
export type InsertAssignmentAssignee = z.infer<typeof insertAssignmentAssigneeSchema>;
export type CareerTemplate = typeof careerTemplates.$inferSelect;
export type InsertCareerTemplate = z.infer<typeof insertCareerTemplateSchema>;
export type SkillTutorial = typeof skillTutorials.$inferSelect;
export type InsertSkillTutorial = z.infer<typeof insertSkillTutorialSchema>;
export type SkillQuizQuestion = typeof skillQuizQuestions.$inferSelect;
export type InsertSkillQuizQuestion = z.infer<typeof insertSkillQuizQuestionSchema>;
export type SkillQuizAnswer = typeof skillQuizAnswers.$inferSelect;
export type InsertSkillQuizAnswer = z.infer<typeof insertSkillQuizAnswerSchema>;
export type SkillCompletion = typeof skillCompletions.$inferSelect;
export type InsertSkillCompletion = z.infer<typeof insertSkillCompletionSchema>;
export type CareerPathState = typeof careerPathStates.$inferSelect;
export type InsertCareerPathState = z.infer<typeof insertCareerPathStateSchema>;
export type CareerPathStateBadge = typeof careerPathStateBadges.$inferSelect;
export type InsertCareerPathStateBadge = z.infer<typeof insertCareerPathStateBadgeSchema>;
export type CareerPathStateSkill = typeof careerPathStateSkills.$inferSelect;
export type InsertCareerPathStateSkill = z.infer<typeof insertCareerPathStateSkillSchema>;
export type CareerPathTransition = typeof careerPathTransitions.$inferSelect;
export type InsertCareerPathTransition = z.infer<typeof insertCareerPathTransitionSchema>;

// Employee Rank configuration
export const RANKS = ["Entry", "Junior", "Mid", "Senior", "Lead", "Supervisor", "Owner"] as const;
export type Rank = typeof RANKS[number];

// Manager Rank configuration (industry-standard management track)
export const MANAGER_RANKS = ["Team Lead", "Manager", "Senior Manager", "Director", "Senior Director", "VP"] as const;
export type ManagerRank = typeof MANAGER_RANKS[number];

// XP Thresholds - CUMULATIVE XP across all ranks (XP never resets)
// Each array contains [L1 threshold, L2 threshold, L3 threshold, L4 threshold, L5 threshold, next rank threshold]
// Entry: 0 - 3,600 XP to complete all 5 levels
// Junior: 3,600 - 10,800 XP
// Mid: 10,800 - 32,000 XP
// Senior: 32,000 - 88,000 XP
// Lead: 88,000 - 220,000 XP
// Supervisor: 220,000 - 525,000 XP
export const RANK_XP_THRESHOLDS: Record<Rank, number[]> = {
  Entry: [0, 500, 1100, 1800, 2600, 3600],           // Entry L1-L5, ends at 3,600
  Junior: [3600, 4800, 6400, 8400, 10800, 14000],     // Junior L1-L5, starts at 3,600
  Mid: [14000, 17000, 21000, 26000, 32000, 40000],    // Mid L1-L5, starts at 14,000
  Senior: [40000, 49000, 60000, 73000, 88000, 108000], // Senior L1-L5, starts at 40,000
  Lead: [108000, 130000, 155000, 185000, 220000, 265000], // Lead L1-L5, starts at 108,000
  Supervisor: [265000, 315000, 375000, 445000, 525000, 525000], // Supervisor L1-L5 (max rank)
  Owner: [0, 0, 0, 0, 0, 0], // Owners have max level 2, no XP progression needed
};

// Manager XP Thresholds - CUMULATIVE XP across all ranks
export const MANAGER_RANK_XP_THRESHOLDS: Record<ManagerRank, number[]> = {
  "Team Lead": [0, 2000, 5000, 9000, 15000, 22000],
  "Manager": [22000, 32000, 45000, 62000, 82000, 110000],
  "Senior Manager": [110000, 145000, 190000, 250000, 320000, 400000],
  "Director": [400000, 500000, 620000, 770000, 950000, 1150000],
  "Senior Director": [1150000, 1400000, 1700000, 2050000, 2450000, 2900000],
  "VP": [2900000, 3400000, 4000000, 4700000, 5500000, 5500000],
};

// Point Thresholds - points needed to level up (resets to 0 at each level)
// Array index = current level (1-5), value = points needed to reach next level
export const RANK_POINT_THRESHOLDS: Record<Rank, number[]> = {
  Entry: [500, 600, 700, 800, 1000],
  Junior: [800, 1000, 1200, 1400, 1600],
  Mid: [1200, 1400, 1600, 1800, 2000],
  Senior: [1600, 1800, 2000, 2200, 2500],
  Lead: [2000, 2200, 2500, 2800, 3000],
  Supervisor: [2500, 2800, 3000, 3500, 4000],
  Owner: [0, 0], // Owners have max level 2, no point progression needed
};

// Manager Point Thresholds
export const MANAGER_RANK_POINT_THRESHOLDS: Record<ManagerRank, number[]> = {
  "Team Lead": [1000, 1200, 1400, 1600, 2000],
  "Manager": [1500, 1800, 2100, 2400, 3000],
  "Senior Manager": [2000, 2400, 2800, 3200, 4000],
  "Director": [2500, 3000, 3500, 4000, 5000],
  "Senior Director": [3000, 3600, 4200, 4800, 6000],
  "VP": [4000, 4800, 5600, 6400, 8000],
};

// Employee Invitations - secure invitation links for onboarding
export const INVITATION_STATUS = ["pending", "accepted", "expired", "revoked"] as const;
export type InvitationStatus = typeof INVITATION_STATUS[number];

export const employeeInvitations = pgTable("employee_invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(),
  email: text("email").notNull(),
  token: varchar("token").notNull().unique(),
  departmentId: varchar("department_id").notNull(),
  houseId: varchar("house_id").notNull(),
  careerPathId: varchar("career_path_id").notNull(),
  status: text("status").notNull().default("pending"),
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"),
  acceptedUserId: varchar("accepted_user_id"),
});

// Company Deletion Schedule - 30-day cooldown before permanent deletion
export const companyDeletionSchedule = pgTable("company_deletion_schedule", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull(),
  scheduledBy: varchar("scheduled_by").notNull(),
  scheduledAt: timestamp("scheduled_at").defaultNow(),
  deletionDate: timestamp("deletion_date").notNull(),
  status: text("status").notNull().default("pending"),
  cancelledAt: timestamp("cancelled_at"),
  cancelledBy: varchar("cancelled_by"),
});

export type CompanyDeletionSchedule = typeof companyDeletionSchedule.$inferSelect;
export type InsertCompanyDeletionSchedule = typeof companyDeletionSchedule.$inferInsert;

// Employee Invitation types and schemas
export const insertEmployeeInvitationSchema = createInsertSchema(employeeInvitations).omit({ id: true, createdAt: true, acceptedAt: true, acceptedUserId: true });
export type EmployeeInvitation = typeof employeeInvitations.$inferSelect;
export type InsertEmployeeInvitation = z.infer<typeof insertEmployeeInvitationSchema>;

// Blocked Emails - prevents deleted users from logging back in
export const blockedEmails = pgTable("blocked_emails", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  reason: text("reason").notNull().default("account_deleted"),
  blockedBy: varchar("blocked_by").notNull(),
  blockedAt: timestamp("blocked_at").defaultNow(),
  companyId: varchar("company_id"),
});

export type BlockedEmail = typeof blockedEmails.$inferSelect;
export type InsertBlockedEmail = typeof blockedEmails.$inferInsert;

// Export auth models
export * from "./models/auth";
