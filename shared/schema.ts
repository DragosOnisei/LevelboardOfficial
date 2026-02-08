import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Corporate Hierarchy Tiers
export const ROLE_TIERS = ["governance", "executive", "management", "staff"] as const;
export type RoleTier = typeof ROLE_TIERS[number];

// Legacy role types for backward compatibility
export type UserRole = "employee" | "manager" | "hr" | "accountant" | "owner";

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
    { key: "assistant_manager", label: "Assistant Manager", minPoints: 10000 },
    { key: "junior_manager", label: "Junior Manager", minPoints: 15000 },
    { key: "manager", label: "Manager", minPoints: 20000 },
    { key: "senior_manager", label: "Senior Manager", minPoints: 30000 },
    { key: "lead_manager", label: "Lead Manager", minPoints: 40000 },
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
    case "hr": return "management";
    case "accountant": return "management";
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
  companyId: varchar("company_id"), // Multi-tenant: links user to their company
  teamId: varchar("team_id"),
  departmentId: varchar("department_id"),
  currentRank: text("current_rank").notNull().default("Team Member"),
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
  // PTO and employment tracking
  ptoDaysTotal: integer("pto_days_total").notNull().default(21),
  ptoDaysUsed: integer("pto_days_used").notNull().default(0),
  employmentStartDate: timestamp("employment_start_date"),
  // Work status (home, vacation, sick, remote)
  workStatus: text("work_status").notNull().default("home"),
  workStatusSource: text("work_status_source").notNull().default("manual"),
  // Location for government holiday tracking
  country: text("country"),
  city: text("city"),
  // Timezone derived from country/city
  timezone: text("timezone"),
  // Coins (system-managed gamification currency)
  coins: integer("coins").notNull().default(0),
  // Working hours (9-hour total: 8-hour shift + 1-hour break)
  workingHoursStart: text("working_hours_start"),
  workingHoursEnd: text("working_hours_end"),
});

// Notifications table
export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  type: text("type").notNull(), // level_up, rank_up, badge_unlock, xp_gain, approval_request, system
  title: text("title").notNull(),
  message: text("message").notNull(),
  data: jsonb("data"), // Additional data like XP amount, badge info, etc.
  link: text("link"), // Optional link to navigate to when notification is clicked
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Push subscriptions for web push notifications
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow(),
  expirationTime: timestamp("expiration_time"),
});

// Badge rarity types (in order of importance: normal < rare < legendary, special is manager-created)
export const BADGE_RARITIES = ["normal", "rare", "legendary", "special"] as const;
export type BadgeRarity = typeof BADGE_RARITIES[number];

// Badges table
export const badges = pgTable("badges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id"), // Multi-tenant: links badge to company (null for system badges)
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
  companyId: varchar("company_id").notNull(), // Multi-tenant: links tutorial to company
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
  companyId: varchar("company_id").notNull(), // Multi-tenant: links team to their company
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
  companyId: varchar("company_id"), // Multi-tenant: links reward request to company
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
  companyId: varchar("company_id").notNull(), // Multi-tenant: links XP rule to company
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
  companyId: varchar("company_id"), // Multi-tenant: links point approval to company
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
  companyId: varchar("company_id").notNull(), // Multi-tenant: links house to their company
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
  companyId: varchar("company_id").notNull(), // Multi-tenant: links assignment to company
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

// Custom Skills (manager-created skills for each tier in skill trees)
export const customSkills = pgTable("custom_skills", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(), // Multi-tenant: links skill to company
  departmentId: text("department_id").notNull(), // e.g., "post-production", "marketing"
  pathId: text("path_id").notNull(), // e.g., "editing", "color"
  tier: integer("tier").notNull(), // 1, 2, or 3
  name: text("name").notNull(),
  description: text("description").notNull(),
  xpReward: integer("xp_reward").notNull().default(50),
  xpRequired: integer("xp_required").notNull().default(0),
  orderIndex: integer("order_index").notNull().default(0),
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Skill Tutorials (links skills in skill trees to tutorials with video and quiz)
export const skillTutorials = pgTable("skill_tutorials", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(), // Multi-tenant: links skill tutorial to company
  skillId: text("skill_id").notNull(), // Format: nodeId e.g. "e1", "dm1" (unique per company now)
  tutorialUrl: text("tutorial_url"), // Legacy external URL (optional)
  tutorialTitle: text("tutorial_title"),
  videoUrl: text("video_url"), // YouTube/Vimeo embed URL
  passingScore: integer("passing_score").notNull().default(100), // percentage required to pass (default 100% = all correct)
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
  status: text("status").notNull().default("approved"), // quiz_passed, approved, failed (default approved for backward compat)
  approvedAt: timestamp("approved_at"),
  approvedBy: varchar("approved_by"),
  downloadStartedAt: timestamp("download_started_at"), // When user downloaded project files
  quizDurationSeconds: integer("quiz_duration_seconds"), // How long user took to complete quiz
});

// Tutorial Project Assets - ZIP files uploaded by managers for practical tests
export const tutorialProjectAssets = pgTable("tutorial_project_assets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(),
  skillId: text("skill_id").notNull(), // References skillTutorials.skillId
  objectKey: text("object_key").notNull(), // Object storage key for the ZIP file
  fileName: text("file_name").notNull(), // Original filename
  fileSize: integer("file_size").notNull(), // Size in bytes
  uploadedBy: varchar("uploaded_by").notNull(),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
});

// Tutorial Project Submissions - Employee deliverables for practical tests
export const tutorialProjectSubmissions = pgTable("tutorial_project_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(),
  userId: varchar("user_id").notNull(),
  skillId: text("skill_id").notNull(), // References skillTutorials.skillId
  objectKey: text("object_key").notNull(), // Object storage key for the uploaded video
  fileName: text("file_name").notNull(), // Original filename
  fileSize: integer("file_size").notNull(), // Size in bytes
  status: text("status").notNull().default("pending"), // pending, approved, rejected
  feedback: text("feedback"), // Manager feedback on rejection
  quizDurationSeconds: integer("quiz_duration_seconds"), // Time taken to complete the quiz
  downloadStartedAt: timestamp("download_started_at"), // When project files were downloaded
  workDurationSeconds: integer("work_duration_seconds"), // Time from download to submission
  submittedAt: timestamp("submitted_at").defaultNow(),
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: varchar("reviewed_by"),
});

// Career Path States - stores progress snapshots per user/department
export const careerPathStates = pgTable("career_path_states", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  departmentId: varchar("department_id").notNull(), // The department this state belongs to
  isActive: boolean("is_active").notNull().default(false), // Only one active per user
  currentRank: text("current_rank").notNull().default("Team Member"),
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
  companyId: varchar("company_id").notNull(), // Multi-tenant: links career template to company
  name: text("name").notNull(),
  description: text("description"),
  ranks: jsonb("ranks").notNull(), // Array of RankConfig: { name, levels, xpPerLevel, xpToRankUp, levelUpBonus, salaryRaisePercent, color }
  status: text("status").notNull().default("draft"), // draft, active
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Manager Rank Config (for typed JSON column)
export interface ManagerRankConfig {
  name: string;
  levels: number;
  xpPerLevel: number;
  color: string;
  description?: string;
}

// Manager Career Tracks (customizable progression paths for managers by department/type)
export const managerCareerTracks = pgTable("manager_career_tracks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(), // Multi-tenant: links manager track to company
  name: text("name").notNull(), // e.g., "Post-Production Management", "IT Management"
  description: text("description"),
  departmentId: varchar("department_id"), // Optional: link to specific department
  ranks: jsonb("ranks").$type<ManagerRankConfig[]>().notNull(),
  isDefault: boolean("is_default").default(false), // If true, this is the default manager track
  status: text("status").notNull().default("active"), // draft, active
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// House Cup Settings (configurable deadline for house cup competition)
export const houseCupSettings = pgTable("house_cup_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(), // Multi-tenant: links settings to company
  deadline: timestamp("deadline").notNull(), // When the house cup is awarded
  updatedBy: varchar("updated_by").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Employee Documents - contracts, policies, and other documents for employees to sign
export const DOCUMENT_STATUSES = ["pending", "submitted", "approved", "rejected", "expired"] as const;
export type DocumentStatus = typeof DOCUMENT_STATUSES[number];

export const employeeDocuments = pgTable("employee_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // Who the document is assigned to
  title: text("title").notNull(),
  description: text("description"),
  fileUrl: text("file_url"), // URL to the document file (assigned by management)
  signedFileUrl: text("signed_file_url"), // URL to the signed version uploaded by recipient
  status: text("status").notNull().default("pending"), // pending, submitted, approved, rejected, expired
  assignedBy: varchar("assigned_by").notNull(), // Manager or owner who assigned the document
  dueDate: timestamp("due_date"),
  downloadedAt: timestamp("downloaded_at"), // When recipient first downloaded the document
  submittedAt: timestamp("submitted_at"), // When recipient uploaded signed version
  reviewedAt: timestamp("reviewed_at"), // When sender reviewed the submitted document
  rejectionReason: text("rejection_reason"), // Feedback if rejected
  createdAt: timestamp("created_at").defaultNow(),
});

// Document Templates - company-wide template documents for employees to download
export const documentTemplates = pgTable("document_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(), // Multi-tenant: links template to company
  title: text("title").notNull(),
  description: text("description"),
  fileUrl: text("file_url").notNull(), // URL to the template file
  fileName: text("file_name").notNull(), // Original filename for download
  fileSize: integer("file_size"), // File size in bytes
  createdBy: varchar("created_by").notNull(), // Manager/owner who uploaded
  departmentId: varchar("department_id"), // Optional: specific department only
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Shift Sessions - tracking employee work shifts
export const SHIFT_STATUSES = ["active", "on_break", "completed"] as const;
export type ShiftStatus = typeof SHIFT_STATUSES[number];

export const shiftSessions = pgTable("shift_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  departmentId: varchar("department_id"), // For notification routing
  sessionDate: text("session_date").notNull(), // YYYY-MM-DD format for easy grouping
  shiftStartAt: timestamp("shift_start_at").notNull(),
  shiftEndAt: timestamp("shift_end_at"), // null if shift is still active
  totalBreakSeconds: integer("total_break_seconds").default(0),
  expectedSeconds: integer("expected_seconds").default(28800), // Default 8 hours = 28800 seconds
  overtimeSeconds: integer("overtime_seconds").default(0),
  deficitSeconds: integer("deficit_seconds").default(0),
  status: text("status").notNull().default("active"), // active, on_break, completed
  notified4Hours: boolean("notified_4_hours").default(false), // Sent break suggestion at 4h
  notified8Hours: boolean("notified_8_hours").default(false), // Sent end shift suggestion at 8h
  createdAt: timestamp("created_at").defaultNow(),
});

// Break Sessions - tracking individual breaks within a shift
export const breakSessions = pgTable("break_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shiftSessionId: varchar("shift_session_id").notNull(),
  breakStartAt: timestamp("break_start_at").notNull(),
  breakEndAt: timestamp("break_end_at"), // null if break is still active
  notified1Hour: boolean("notified_1_hour").default(false), // Sent end break suggestion at 1h
  createdAt: timestamp("created_at").defaultNow(),
});

// Rank Promotions - require manager approval for career rank changes
export const rankPromotions = pgTable("rank_promotions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(),
  userId: varchar("user_id").notNull(),
  currentRank: text("current_rank").notNull(),
  requestedRank: text("requested_rank").notNull(),
  currentLevel: integer("current_level").notNull(),
  requestedLevel: integer("requested_level").notNull(),
  totalXpAtRequest: integer("total_xp_at_request").notNull(),
  status: text("status").notNull().default("pending"), // pending, approved, rejected
  reviewedBy: varchar("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertShiftSessionSchema = createInsertSchema(shiftSessions).omit({ id: true, createdAt: true });
export const insertBreakSessionSchema = createInsertSchema(breakSessions).omit({ id: true, createdAt: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true });
export const insertPushSubscriptionSchema = createInsertSchema(pushSubscriptions).omit({ id: true, createdAt: true });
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
export const insertManagerCareerTrackSchema = createInsertSchema(managerCareerTracks).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCustomSkillSchema = createInsertSchema(customSkills).omit({ id: true, createdAt: true, updatedAt: true });
export const insertSkillTutorialSchema = createInsertSchema(skillTutorials).omit({ id: true, updatedAt: true });
export const insertSkillQuizQuestionSchema = createInsertSchema(skillQuizQuestions).omit({ id: true, createdAt: true });
export const insertSkillQuizAnswerSchema = createInsertSchema(skillQuizAnswers).omit({ id: true });
export const insertSkillCompletionSchema = createInsertSchema(skillCompletions).omit({ id: true, completedAt: true });
export const insertTutorialProjectAssetSchema = createInsertSchema(tutorialProjectAssets).omit({ id: true, uploadedAt: true });
export const insertTutorialProjectSubmissionSchema = createInsertSchema(tutorialProjectSubmissions).omit({ id: true, submittedAt: true, reviewedAt: true });
export const insertCareerPathStateSchema = createInsertSchema(careerPathStates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCareerPathStateBadgeSchema = createInsertSchema(careerPathStateBadges).omit({ id: true, earnedAt: true });
export const insertCareerPathStateSkillSchema = createInsertSchema(careerPathStateSkills).omit({ id: true, completedAt: true });
export const insertCareerPathTransitionSchema = createInsertSchema(careerPathTransitions).omit({ id: true, createdAt: true });
export const insertHouseCupSettingsSchema = createInsertSchema(houseCupSettings).omit({ id: true, updatedAt: true });
export const insertEmployeeDocumentSchema = createInsertSchema(employeeDocuments).omit({ id: true, createdAt: true });
export const insertDocumentTemplateSchema = createInsertSchema(documentTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertRankPromotionSchema = createInsertSchema(rankPromotions).omit({ id: true, createdAt: true, reviewedAt: true });

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;
export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type InsertPushSubscription = z.infer<typeof insertPushSubscriptionSchema>;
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
export type ManagerCareerTrack = typeof managerCareerTracks.$inferSelect;
export type InsertManagerCareerTrack = z.infer<typeof insertManagerCareerTrackSchema>;
export type CustomSkill = typeof customSkills.$inferSelect;
export type InsertCustomSkill = z.infer<typeof insertCustomSkillSchema>;
export type SkillTutorial = typeof skillTutorials.$inferSelect;
export type InsertSkillTutorial = z.infer<typeof insertSkillTutorialSchema>;
export type SkillQuizQuestion = typeof skillQuizQuestions.$inferSelect;
export type InsertSkillQuizQuestion = z.infer<typeof insertSkillQuizQuestionSchema>;
export type SkillQuizAnswer = typeof skillQuizAnswers.$inferSelect;
export type InsertSkillQuizAnswer = z.infer<typeof insertSkillQuizAnswerSchema>;
export type SkillCompletion = typeof skillCompletions.$inferSelect;
export type InsertSkillCompletion = z.infer<typeof insertSkillCompletionSchema>;
export type TutorialProjectAsset = typeof tutorialProjectAssets.$inferSelect;
export type InsertTutorialProjectAsset = z.infer<typeof insertTutorialProjectAssetSchema>;
export type TutorialProjectSubmission = typeof tutorialProjectSubmissions.$inferSelect;
export type InsertTutorialProjectSubmission = z.infer<typeof insertTutorialProjectSubmissionSchema>;
export type CareerPathState = typeof careerPathStates.$inferSelect;
export type InsertCareerPathState = z.infer<typeof insertCareerPathStateSchema>;
export type CareerPathStateBadge = typeof careerPathStateBadges.$inferSelect;
export type InsertCareerPathStateBadge = z.infer<typeof insertCareerPathStateBadgeSchema>;
export type CareerPathStateSkill = typeof careerPathStateSkills.$inferSelect;
export type InsertCareerPathStateSkill = z.infer<typeof insertCareerPathStateSkillSchema>;
export type CareerPathTransition = typeof careerPathTransitions.$inferSelect;
export type InsertCareerPathTransition = z.infer<typeof insertCareerPathTransitionSchema>;
export type HouseCupSettings = typeof houseCupSettings.$inferSelect;
export type InsertHouseCupSettings = z.infer<typeof insertHouseCupSettingsSchema>;
export type EmployeeDocument = typeof employeeDocuments.$inferSelect;
export type InsertEmployeeDocument = z.infer<typeof insertEmployeeDocumentSchema>;
export type DocumentTemplate = typeof documentTemplates.$inferSelect;
export type InsertDocumentTemplate = z.infer<typeof insertDocumentTemplateSchema>;
export type ShiftSession = typeof shiftSessions.$inferSelect;
export type InsertShiftSession = z.infer<typeof insertShiftSessionSchema>;
export type BreakSession = typeof breakSessions.$inferSelect;
export type InsertBreakSession = z.infer<typeof insertBreakSessionSchema>;
export type RankPromotion = typeof rankPromotions.$inferSelect;
export type InsertRankPromotion = z.infer<typeof insertRankPromotionSchema>;

// Employee Rank configuration
export const RANKS = ["Entry", "Junior", "Mid", "Senior", "Lead", "Supervisor", "Owner"] as const;
export type Rank = typeof RANKS[number];

// Manager Rank configuration (5-rank management career path)
export const MANAGER_RANKS = ["Assistant Manager", "Junior Manager", "Manager", "Senior Manager", "Lead Manager"] as const;
export type ManagerRank = typeof MANAGER_RANKS[number];


// XP Thresholds - CUMULATIVE XP across all ranks (XP never resets)
// Each level requires exactly 100 XP
// Each array contains [L1 threshold, L2 threshold, L3 threshold, L4 threshold, L5 threshold, next rank threshold]
export const RANK_XP_THRESHOLDS: Record<Rank, number[]> = {
  Entry: [0, 100, 200, 300, 400, 500],           // Entry L1-L5: 0-500 XP
  Junior: [500, 600, 700, 800, 900, 1000],       // Junior L1-L5: 500-1000 XP
  Mid: [1000, 1100, 1200, 1300, 1400, 1500],     // Mid L1-L5: 1000-1500 XP
  Senior: [1500, 1600, 1700, 1800, 1900, 2000],  // Senior L1-L5: 1500-2000 XP
  Lead: [2000, 2100, 2200, 2300, 2400, 2500],    // Lead L1-L5: 2000-2500 XP
  Supervisor: [2500, 2600, 2700, 2800, 2900, 3000], // Supervisor L1-L5: 2500-3000 XP (max rank)
  Owner: [0, 0, 0, 0, 0, 0], // Owners have max level 2, no XP progression needed
};

// Manager XP Thresholds - CUMULATIVE XP across all ranks (100 XP per level)
export const MANAGER_RANK_XP_THRESHOLDS: Record<ManagerRank, number[]> = {
  "Assistant Manager": [0, 100, 200, 300, 400, 500],
  "Junior Manager": [500, 600, 700, 800, 900, 1000],
  "Manager": [1000, 1100, 1200, 1300, 1400, 1500],
  "Senior Manager": [1500, 1600, 1700, 1800, 1900, 2000],
  "Lead Manager": [2000, 2100, 2200, 2300, 2400, 2500],
};

// Point Thresholds - points needed to level up (House Points, separate from XP)
// Each level requires 1000 points
export const RANK_POINT_THRESHOLDS: Record<Rank, number[]> = {
  Entry: [1000, 1000, 1000, 1000, 1000],
  Junior: [1000, 1000, 1000, 1000, 1000],
  Mid: [1000, 1000, 1000, 1000, 1000],
  Senior: [1000, 1000, 1000, 1000, 1000],
  Lead: [1000, 1000, 1000, 1000, 1000],
  Supervisor: [1000, 1000, 1000, 1000, 1000],
  Owner: [0, 0], // Owners have max level 2, no point progression needed
};

// Manager Point Thresholds (1000 points per level)
export const MANAGER_RANK_POINT_THRESHOLDS: Record<ManagerRank, number[]> = {
  "Assistant Manager": [1000, 1000, 1000, 1000, 1000],
  "Junior Manager": [1000, 1000, 1000, 1000, 1000],
  "Manager": [1000, 1000, 1000, 1000, 1000],
  "Senior Manager": [1000, 1000, 1000, 1000, 1000],
  "Lead Manager": [1000, 1000, 1000, 1000, 1000],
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

// Level Progress Events - tracks time-based XP requirements per level
// Deadline pattern per rank: L1→L2 (12 weeks), L2→L3 (8 weeks), L3→L4 (4 weeks), L4→L5 (4 weeks)
export const LEVEL_DEADLINE_WEEKS = {
  1: 12, // Level 1 to Level 2: 12 weeks (3 months)
  2: 8,  // Level 2 to Level 3: 8 weeks (2 months)
  3: 4,  // Level 3 to Level 4: 4 weeks (1 month)
  4: 4,  // Level 4 to Level 5: 4 weeks (1 month)
  5: 0,  // Level 5 is max, no deadline (or waiting for rank-up)
} as const;

// Grace period after deadline before escalation to house head
export const GRACE_PERIOD_WEEKS = 2;

// Warning thresholds (percentage of time elapsed vs XP earned)
export const DEADLINE_WARNING_THRESHOLDS = {
  warning: { timePercent: 50, xpPercent: 50 },   // 50% time used but less than 50% XP
  urgent: { timePercent: 80, xpPercent: 80 },    // 80% time used but less than 80% XP
  overdue: { timePercent: 100, xpPercent: 100 }, // 100% time used - deadline passed
} as const;

export const levelProgressEvents = pgTable("level_progress_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id"), // Multi-tenant: links level progress event to company
  userId: varchar("user_id").notNull(),
  rank: text("rank").notNull(),           // e.g., "Entry", "Junior", "Mid"
  level: integer("level").notNull(),       // Current level (1-5)
  startedAt: timestamp("started_at").notNull().defaultNow(),
  deadlineAt: timestamp("deadline_at").notNull(),
  graceEndsAt: timestamp("grace_ends_at").notNull(), // Deadline + grace period
  xpAtStart: integer("xp_at_start").notNull().default(0), // XP when level started
  xpRequired: integer("xp_required").notNull().default(100), // XP needed to level up
  status: text("status").notNull().default("active"), // active, completed, failed, grace_period
  warningNotifiedAt: timestamp("warning_notified_at"),      // When 50% warning was sent
  urgentNotifiedAt: timestamp("urgent_notified_at"),        // When 80% urgent warning was sent
  houseHeadNotifiedAt: timestamp("house_head_notified_at"), // When house head was alerted
  completedAt: timestamp("completed_at"),                   // When level was achieved
});

export const insertLevelProgressEventSchema = createInsertSchema(levelProgressEvents).omit({ 
  id: true, 
  warningNotifiedAt: true,
  urgentNotifiedAt: true,
  houseHeadNotifiedAt: true,
  completedAt: true,
});
export type LevelProgressEvent = typeof levelProgressEvents.$inferSelect;
export type InsertLevelProgressEvent = z.infer<typeof insertLevelProgressEventSchema>;

// Helper function to calculate deadline for a level
export function calculateLevelDeadline(level: number): { deadlineWeeks: number; graceWeeks: number } {
  const deadlineWeeks = LEVEL_DEADLINE_WEEKS[level as keyof typeof LEVEL_DEADLINE_WEEKS] || 4;
  return { deadlineWeeks, graceWeeks: GRACE_PERIOD_WEEKS };
}

// Tour status tracking - persists whether users have completed their role-specific tours
export const userTourStatus = pgTable("user_tour_status", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  employeeTourCompleted: boolean("employee_tour_completed").notNull().default(false),
  managerTourCompleted: boolean("manager_tour_completed").notNull().default(false),
  ownerTourCompleted: boolean("owner_tour_completed").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertUserTourStatusSchema = createInsertSchema(userTourStatus).omit({ 
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type UserTourStatus = typeof userTourStatus.$inferSelect;
export type InsertUserTourStatus = z.infer<typeof insertUserTourStatusSchema>;

// ============ TIME-OFF REQUEST SYSTEM ============

// Time-off request types
export const TIME_OFF_TYPES = ["pto", "sick", "remote", "uto"] as const;
export type TimeOffType = typeof TIME_OFF_TYPES[number];

// Time-off request statuses
export const TIME_OFF_STATUSES = ["pending", "approved", "denied", "cancelled"] as const;
export type TimeOffStatus = typeof TIME_OFF_STATUSES[number];

// Time-off requests table
export const timeOffRequests = pgTable("time_off_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id"), // Multi-tenant: links time-off request to company
  userId: varchar("user_id").notNull(),
  departmentId: varchar("department_id"),
  type: text("type").notNull(), // pto, sick, remote, coin_day_off
  status: text("status").notNull().default("pending"), // pending, approved, denied, cancelled
  notes: text("notes"), // Employee notes when submitting
  managerNotes: text("manager_notes"), // Manager notes when approving/denying
  reviewedBy: varchar("reviewed_by"), // Manager who reviewed
  reviewedAt: timestamp("reviewed_at"),
  // Coin-based time off fields
  coinCost: integer("coin_cost"), // Number of coins required (8 per day)
  coinsHeld: boolean("coins_held").default(false), // Whether coins have been held/deducted
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertTimeOffRequestSchema = createInsertSchema(timeOffRequests).omit({
  id: true,
  reviewedBy: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
});
export type TimeOffRequest = typeof timeOffRequests.$inferSelect;
export type InsertTimeOffRequest = z.infer<typeof insertTimeOffRequestSchema>;

// Time-off request days (each request can have multiple days)
export const timeOffRequestDays = pgTable("time_off_request_days", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  requestId: varchar("request_id").notNull(),
  date: timestamp("date").notNull(), // The specific date requested
});

export const insertTimeOffRequestDaySchema = createInsertSchema(timeOffRequestDays).omit({
  id: true,
});
export type TimeOffRequestDay = typeof timeOffRequestDays.$inferSelect;
export type InsertTimeOffRequestDay = z.infer<typeof insertTimeOffRequestDaySchema>;

// Government holidays table
export const timeOffHolidays = pgTable("time_off_holidays", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  date: timestamp("date").notNull(),
  country: text("country").notNull(), // "US", "RO"
  year: integer("year").notNull(),
});

export const insertTimeOffHolidaySchema = createInsertSchema(timeOffHolidays).omit({
  id: true,
});
export type TimeOffHoliday = typeof timeOffHolidays.$inferSelect;
export type InsertTimeOffHoliday = z.infer<typeof insertTimeOffHolidaySchema>;

// Extended type for time-off request with days included
export interface TimeOffRequestWithDays extends TimeOffRequest {
  days: TimeOffRequestDay[];
  userName?: string;
  userAvatar?: string;
  userRole?: string;
}

// ============ PERFORMANCE ASSESSMENT SYSTEM ============

// Assessment cycle types (Mid-Year covers Q1/Q2, End-of-Year covers Q3/Q4)
export const ASSESSMENT_CYCLE_TYPES = ["mid_year", "end_of_year"] as const;
export type AssessmentCycleType = typeof ASSESSMENT_CYCLE_TYPES[number];

// Assessment cycle statuses
export const ASSESSMENT_CYCLE_STATUSES = ["draft", "active", "closed"] as const;
export type AssessmentCycleStatus = typeof ASSESSMENT_CYCLE_STATUSES[number];

// Assessment assignment statuses
export const ASSESSMENT_ASSIGNMENT_STATUSES = ["pending", "in_progress", "submitted", "discussed"] as const;
export type AssessmentAssignmentStatus = typeof ASSESSMENT_ASSIGNMENT_STATUSES[number];

// Question response types
export const QUESTION_RESPONSE_TYPES = ["both_parties", "assessor_only"] as const;
export type QuestionResponseType = typeof QUESTION_RESPONSE_TYPES[number];

// Assessment cycles table - defines review periods with custom dates
export const assessmentCycles = pgTable("assessment_cycles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(), // e.g., "Mid Year Performance Review - 2025 Q1/Q2"
  year: integer("year").notNull(),
  cycleType: text("cycle_type").notNull(), // mid_year or end_of_year
  status: text("status").notNull().default("draft"), // draft, active, closed
  kickoffDate: timestamp("kickoff_date").notNull(),
  selfAssessmentDeadline: timestamp("self_assessment_deadline").notNull(),
  managerAssessmentDeadline: timestamp("manager_assessment_deadline").notNull(),
  discussionDeadline: timestamp("discussion_deadline").notNull(),
  autoAssignmentsPushedAt: timestamp("auto_assignments_pushed_at"), // When assignments were auto-generated
  companyId: varchar("company_id"), // Multi-tenant isolation
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAssessmentCycleSchema = createInsertSchema(assessmentCycles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type AssessmentCycle = typeof assessmentCycles.$inferSelect;
export type InsertAssessmentCycle = z.infer<typeof insertAssessmentCycleSchema>;

// Assessment question groups - organize questions by department/career path
export const assessmentQuestionGroups = pgTable("assessment_question_groups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id"), // Multi-tenant: links question group to company
  cycleId: varchar("cycle_id").notNull(),
  departmentId: varchar("department_id"), // null means all departments
  careerPathId: varchar("career_path_id"), // null means all career paths in department
  targetRole: text("target_role").notNull(), // "staff" or "manager" - who is being assessed
  createdBy: varchar("created_by").notNull(),
  copiedFromGroupId: varchar("copied_from_group_id"), // for tracking propagation
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAssessmentQuestionGroupSchema = createInsertSchema(assessmentQuestionGroups).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type AssessmentQuestionGroup = typeof assessmentQuestionGroups.$inferSelect;
export type InsertAssessmentQuestionGroup = z.infer<typeof insertAssessmentQuestionGroupSchema>;

// Assessment questions table
export const assessmentQuestions = pgTable("assessment_questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  groupId: varchar("group_id").notNull(),
  questionText: text("question_text").notNull(),
  responseType: text("response_type").notNull().default("both_parties"), // both_parties or assessor_only
  category: text("category"), // e.g., "Project management", "Communication", "Interpersonal"
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAssessmentQuestionSchema = createInsertSchema(assessmentQuestions).omit({
  id: true,
  createdAt: true,
});
export type AssessmentQuestion = typeof assessmentQuestions.$inferSelect;
export type InsertAssessmentQuestion = z.infer<typeof insertAssessmentQuestionSchema>;

// Assessment assignments - who assesses whom
export const assessmentAssignments = pgTable("assessment_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id"), // Multi-tenant: links assessment assignment to company
  cycleId: varchar("cycle_id").notNull(),
  questionGroupId: varchar("question_group_id").notNull(),
  assessorId: varchar("assessor_id").notNull(), // person doing the assessment (manager/owner)
  assesseeId: varchar("assessee_id").notNull(), // person being assessed
  isSelfAssessment: boolean("is_self_assessment").notNull().default(false),
  status: text("status").notNull().default("pending"), // pending, in_progress, submitted, discussed
  selfSubmittedAt: timestamp("self_submitted_at"),
  assessorSubmittedAt: timestamp("assessor_submitted_at"),
  discussedAt: timestamp("discussed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAssessmentAssignmentSchema = createInsertSchema(assessmentAssignments).omit({
  id: true,
  selfSubmittedAt: true,
  assessorSubmittedAt: true,
  discussedAt: true,
  createdAt: true,
  updatedAt: true,
});
export type AssessmentAssignment = typeof assessmentAssignments.$inferSelect;
export type InsertAssessmentAssignment = z.infer<typeof insertAssessmentAssignmentSchema>;

// Assessment answers - stores responses from both parties
export const assessmentAnswers = pgTable("assessment_answers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  assignmentId: varchar("assignment_id").notNull(),
  questionId: varchar("question_id").notNull(),
  responderId: varchar("responder_id").notNull(), // who provided this answer
  responderRole: text("responder_role").notNull(), // "self" or "assessor"
  score: integer("score"), // 1-5, null for assessor_only questions
  responseText: text("response_text"),
  isDraft: boolean("is_draft").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAssessmentAnswerSchema = createInsertSchema(assessmentAnswers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type AssessmentAnswer = typeof assessmentAnswers.$inferSelect;
export type InsertAssessmentAnswer = z.infer<typeof insertAssessmentAnswerSchema>;

// Extended types for API responses
export interface AssessmentCycleWithStats extends AssessmentCycle {
  totalAssignments: number;
  completedAssignments: number;
  pendingAssignments: number;
}

export interface AssessmentQuestionWithAnswers extends AssessmentQuestion {
  selfAnswer?: AssessmentAnswer;
  assessorAnswer?: AssessmentAnswer;
}

export interface AssessmentAssignmentWithDetails extends AssessmentAssignment {
  assesseeName: string;
  assesseeAvatar?: string;
  assesseeRole?: string;
  assesseeCareerPath?: string;
  assesseeDepartment?: string;
  assessorName: string;
  cycleName: string;
  questions: AssessmentQuestionWithAnswers[];
}

// ============================================
// COIN REWARDS SYSTEM
// ============================================

// Overtime sessions - tracking overtime after 8-hour shift cap
export const overtimeSessions = pgTable("overtime_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(), // Multi-tenant isolation
  userId: varchar("user_id").notNull(),
  shiftSessionId: varchar("shift_session_id").notNull(), // Links to the original shift
  sessionDate: text("session_date").notNull(), // YYYY-MM-DD format
  startAt: timestamp("start_at").notNull(),
  endAt: timestamp("end_at"), // null if still active
  durationMinutes: integer("duration_minutes").default(0),
  isWeekend: boolean("is_weekend").default(false),
  isHoliday: boolean("is_holiday").default(false),
  holidayName: text("holiday_name"), // Name of holiday if applicable
  coinsAwarded: integer("coins_awarded").default(0),
  status: text("status").notNull().default("active"), // active, completed
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertOvertimeSessionSchema = createInsertSchema(overtimeSessions).omit({ id: true, createdAt: true });
export type OvertimeSession = typeof overtimeSessions.$inferSelect;
export type InsertOvertimeSession = z.infer<typeof insertOvertimeSessionSchema>;

// Coin transactions - ledger for all coin changes
export const COIN_TRANSACTION_SOURCES = ["overtime", "weekend_bonus", "holiday_bonus", "time_off_redeem", "marketplace_purchase", "marketplace_refund", "manual_adjust"] as const;
export type CoinTransactionSource = typeof COIN_TRANSACTION_SOURCES[number];

export const coinTransactions = pgTable("coin_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(), // Multi-tenant isolation
  userId: varchar("user_id").notNull(),
  source: text("source").notNull(), // overtime, weekend_bonus, holiday_bonus, time_off_redeem, marketplace_purchase, etc.
  referenceId: varchar("reference_id"), // ID of related entity (overtime_session_id, order_id, etc.)
  deltaCoins: integer("delta_coins").notNull(), // Positive for earned, negative for spent
  balanceAfter: integer("balance_after").notNull(), // Running balance after this transaction
  description: text("description"), // Human-readable description
  metadata: jsonb("metadata"), // Additional data
  occurredAt: timestamp("occurred_at").defaultNow(),
});

export const insertCoinTransactionSchema = createInsertSchema(coinTransactions).omit({ id: true, occurredAt: true });
export type CoinTransaction = typeof coinTransactions.$inferSelect;
export type InsertCoinTransaction = z.infer<typeof insertCoinTransactionSchema>;

// Holiday catalog - national holidays by country
export const holidayCatalog = pgTable("holiday_catalog", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  countryCode: text("country_code").notNull(), // ISO country code (e.g., "RO", "US", "GB")
  date: text("date").notNull(), // YYYY-MM-DD format
  name: text("name").notNull(),
  isNational: boolean("is_national").default(true),
  year: integer("year").notNull(),
});

export const insertHolidayCatalogSchema = createInsertSchema(holidayCatalog).omit({ id: true });
export type HolidayCatalogEntry = typeof holidayCatalog.$inferSelect;
export type InsertHolidayCatalogEntry = z.infer<typeof insertHolidayCatalogSchema>;

// Company holiday overrides - custom holidays per company
export const companyHolidayOverrides = pgTable("company_holiday_overrides", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD format
  name: text("name").notNull(),
  isWorkday: boolean("is_workday").default(false), // true if this normally-holiday is a workday
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCompanyHolidayOverrideSchema = createInsertSchema(companyHolidayOverrides).omit({ id: true, createdAt: true });
export type CompanyHolidayOverride = typeof companyHolidayOverrides.$inferSelect;
export type InsertCompanyHolidayOverride = z.infer<typeof insertCompanyHolidayOverrideSchema>;

// Marketplace items - products for sale with coins
export const marketplaceItems = pgTable("marketplace_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id"), // null for global default items, non-null for company-specific
  name: text("name").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  coinCost: integer("coin_cost").notNull(),
  category: text("category"), // e.g., "electronics", "accessories", "office"
  isActive: boolean("is_active").default(true),
  stockQuantity: integer("stock_quantity"), // null = unlimited
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMarketplaceItemSchema = createInsertSchema(marketplaceItems).omit({ id: true, createdAt: true, updatedAt: true });
export type MarketplaceItem = typeof marketplaceItems.$inferSelect;
export type InsertMarketplaceItem = z.infer<typeof insertMarketplaceItemSchema>;

// Marketplace orders - purchase requests with approval workflow
export const MARKETPLACE_ORDER_STATUSES = ["pending", "approved", "rejected", "fulfilled", "cancelled"] as const;
export type MarketplaceOrderStatus = typeof MARKETPLACE_ORDER_STATUSES[number];

export const marketplaceOrders = pgTable("marketplace_orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull(), // Multi-tenant isolation
  userId: varchar("user_id").notNull(), // Buyer
  itemId: varchar("item_id").notNull(), // The item being purchased
  itemNameSnapshot: text("item_name_snapshot").notNull(), // Snapshot of item name at time of order
  itemCoinCostSnapshot: integer("item_coin_cost_snapshot").notNull(), // Snapshot of coin cost at time of order
  quantity: integer("quantity").notNull().default(1),
  totalCoinCost: integer("total_coin_cost").notNull(),
  status: text("status").notNull().default("pending"), // pending, approved, rejected, fulfilled, cancelled
  notes: text("notes"), // Employee notes
  reviewedBy: varchar("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  reviewerNotes: text("reviewer_notes"),
  fulfilledAt: timestamp("fulfilled_at"),
  submittedAt: timestamp("submitted_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMarketplaceOrderSchema = createInsertSchema(marketplaceOrders).omit({ 
  id: true, 
  reviewedBy: true, 
  reviewedAt: true, 
  reviewerNotes: true,
  fulfilledAt: true,
  submittedAt: true,
  createdAt: true, 
  updatedAt: true 
});
export type MarketplaceOrder = typeof marketplaceOrders.$inferSelect;
export type InsertMarketplaceOrder = z.infer<typeof insertMarketplaceOrderSchema>;

// Extended marketplace order type with item and user details
export interface MarketplaceOrderWithDetails extends MarketplaceOrder {
  userName?: string;
  userAvatar?: string;
  userEmail?: string;
  itemImageUrl?: string;
}

// ============ NOTION INTEGRATION ============

// Notion integrations - Stores the Notion connection config per company
export const notionIntegrations = pgTable("notion_integrations", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  companyId: integer("company_id").notNull(),
  apiToken: text("api_token").notNull(),
  selectedDatabaseIds: jsonb("selected_database_ids").notNull().default([]),
  selectedDatabaseNames: jsonb("selected_database_names").notNull().default([]),
  statusProperty: text("status_property").notNull().default("Status"),
  editorProperty: text("editor_property").notNull().default("EDITOR"),
  xpProperty: text("xp_property").notNull().default("XP"),
  completedStatus: text("completed_status").notNull().default("APPROVED"),
  completedStatuses: jsonb("completed_statuses").notNull().default([]),
  reEditStatus: text("re_edit_status").notNull().default("RE-EDIT"),
  categoryProperty: text("category_property").default(""),
  enabled: boolean("enabled").notNull().default(true),
  autoSyncEnabled: boolean("auto_sync_enabled").notNull().default(false),
  autoSyncIntervalSeconds: integer("auto_sync_interval_seconds").notNull().default(60),
  lastSyncAt: timestamp("last_sync_at"),
  lastAutoSyncResult: text("last_auto_sync_result"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertNotionIntegrationSchema = createInsertSchema(notionIntegrations).omit({
  id: true as never,
  createdAt: true as never,
  updatedAt: true as never,
  lastSyncAt: true as never,
  lastAutoSyncResult: true as never,
});
export type NotionIntegration = typeof notionIntegrations.$inferSelect;
export type InsertNotionIntegration = z.infer<typeof insertNotionIntegrationSchema>;

// Notion projects - Tracks each Notion card/page
export const notionProjects = pgTable("notion_projects", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  companyId: integer("company_id").notNull(),
  notionPageId: text("notion_page_id").notNull(),
  databaseId: text("database_id").notNull(),
  title: text("title").notNull().default("Untitled"),
  currentStatus: text("current_status"),
  editorName: text("editor_name"),
  editorUserId: text("editor_user_id"),
  xpValue: integer("xp_value").default(0),
  category: text("category"),
  coverImageUrl: text("cover_image_url"),
  notionUrl: text("notion_url"),
  reEditCount: integer("re_edit_count").notNull().default(0),
  xpAwarded: boolean("xp_awarded").notNull().default(false),
  xpAwardedAt: timestamp("xp_awarded_at"),
  lastSyncAt: timestamp("last_sync_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertNotionProjectSchema = createInsertSchema(notionProjects).omit({
  id: true as never,
  createdAt: true as never,
  lastSyncAt: true as never,
  xpAwardedAt: true as never,
});
export type NotionProject = typeof notionProjects.$inferSelect;
export type InsertNotionProject = z.infer<typeof insertNotionProjectSchema>;

// Notion status history - Tracks each status transition with timestamps
export const notionStatusHistory = pgTable("notion_status_history", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  companyId: integer("company_id").notNull(),
  notionPageId: text("notion_page_id").notNull(),
  status: text("status").notNull(),
  enteredAt: timestamp("entered_at").notNull().defaultNow(),
  leftAt: timestamp("left_at"),
  durationSeconds: integer("duration_seconds"),
});

export const insertNotionStatusHistorySchema = createInsertSchema(notionStatusHistory).omit({
  id: true as never,
  enteredAt: true as never,
  leftAt: true as never,
  durationSeconds: true as never,
});
export type NotionStatusHistory = typeof notionStatusHistory.$inferSelect;
export type InsertNotionStatusHistory = z.infer<typeof insertNotionStatusHistorySchema>;

// Export auth models
export * from "./models/auth";
