import { 
  type User, type InsertUser,
  type Notification, type InsertNotification,
  type Badge, type InsertBadge,
  type UserBadge,
  type XpEvent, type InsertXpEvent,
  type PointEvent, type InsertPointEvent,
  type Tutorial, type InsertTutorial,
  type TutorialRequirement, type InsertTutorialRequirement,
  type TutorialCompletion,
  type Team,
  type Department, type InsertDepartment,
  type RewardRequest,
  type XpRule, type InsertXpRule,
  type UserSettings, type InsertUserSettings,
  type PointApproval, type InsertPointApproval,
  type House, type InsertHouse,
  type HouseMember, type InsertHouseMember,
  type Assignment, type InsertAssignment,
  type AssignmentQuestion, type InsertAssignmentQuestion,
  type AssignmentAssignee, type InsertAssignmentAssignee,
  type CareerTemplate, type InsertCareerTemplate,
  type ManagerCareerTrack, type InsertManagerCareerTrack,
  managerCareerTracks,
  type CustomSkill, type InsertCustomSkill,
  customSkills,
  type SkillTutorial, type InsertSkillTutorial,
  type SkillQuizQuestion, type InsertSkillQuizQuestion,
  type SkillQuizAnswer, type InsertSkillQuizAnswer,
  type SkillCompletion, type InsertSkillCompletion,
  type TutorialProjectAsset, type InsertTutorialProjectAsset,
  type TutorialProjectSubmission, type InsertTutorialProjectSubmission,
  type CareerPathState, type InsertCareerPathState,
  type CareerPathStateBadge, type InsertCareerPathStateBadge,
  type CareerPathStateSkill, type InsertCareerPathStateSkill,
  type CareerPathTransition, type InsertCareerPathTransition,
  type CompanyDeletionSchedule, type InsertCompanyDeletionSchedule,
  type EmployeeInvitation, type InsertEmployeeInvitation,
  type EmployeeDocument, type InsertEmployeeDocument,
  type DocumentTemplate, type InsertDocumentTemplate,
  type ShiftSession, type InsertShiftSession,
  type BreakSession, type InsertBreakSession,
  shiftSessions,
  breakSessions,
  documentTemplates,
  type UserRole,
  RANKS, RANK_XP_THRESHOLDS, RANK_POINT_THRESHOLDS, type Rank,
  users,
  notifications,
  badges,
  userBadges,
  xpEvents,
  pointEvents,
  tutorials,
  tutorialRequirements,
  teams,
  departments,
  rewardRequests,
  xpRules,
  userSettings,
  pointApprovals,
  houses,
  houseMembers,
  assignments,
  assignmentQuestions,
  assignmentAssignees,
  careerTemplates,
  companyDeletionSchedule,
  skillTutorials,
  skillQuizQuestions,
  skillQuizAnswers,
  skillCompletions,
  tutorialProjectAssets,
  tutorialProjectSubmissions,
  careerPathStates,
  careerPathStateBadges,
  careerPathStateSkills,
  careerPathTransitions,
  employeeInvitations,
  employeeDocuments,
  blockedEmails,
  type BlockedEmail, type InsertBlockedEmail,
  houseCupSettings, type HouseCupSettings, type InsertHouseCupSettings,
  type LevelProgressEvent, type InsertLevelProgressEvent,
  levelProgressEvents,
  LEVEL_DEADLINE_WEEKS, GRACE_PERIOD_WEEKS, calculateLevelDeadline,
  userTourStatus, type UserTourStatus,
  type TimeOffRequest, type InsertTimeOffRequest,
  type TimeOffRequestDay, type InsertTimeOffRequestDay,
  type TimeOffHoliday, type InsertTimeOffHoliday,
  type TimeOffRequestWithDays, type TimeOffType, type TimeOffStatus,
  timeOffRequests, timeOffRequestDays, timeOffHolidays,
  TIME_OFF_TYPES, TIME_OFF_STATUSES,
  type PushSubscription, type InsertPushSubscription, pushSubscriptions,
  type AssessmentCycle, type InsertAssessmentCycle,
  type AssessmentQuestionGroup, type InsertAssessmentQuestionGroup,
  type AssessmentQuestion, type InsertAssessmentQuestion,
  type AssessmentAssignment, type InsertAssessmentAssignment,
  type AssessmentAnswer, type InsertAssessmentAnswer,
  type AssessmentAssignmentWithDetails, type AssessmentQuestionWithAnswers,
  assessmentCycles,
  assessmentQuestionGroups,
  assessmentQuestions,
  assessmentAssignments,
  assessmentAnswers,
  // Coin rewards system
  type OvertimeSession, type InsertOvertimeSession,
  type CoinTransaction, type InsertCoinTransaction,
  type HolidayCatalogEntry, type InsertHolidayCatalogEntry,
  type CompanyHolidayOverride, type InsertCompanyHolidayOverride,
  type MarketplaceItem, type InsertMarketplaceItem,
  type MarketplaceOrder, type InsertMarketplaceOrder,
  type MarketplaceOrderWithDetails,
  overtimeSessions,
  coinTransactions,
  holidayCatalog,
  companyHolidayOverrides,
  marketplaceItems,
  marketplaceOrders,
  type RankPromotion, type InsertRankPromotion,
  rankPromotions,
  type NotionIntegration, type InsertNotionIntegration,
  type NotionProject, type InsertNotionProject,
  type NotionStatusHistory, type InsertNotionStatusHistory,
  notionIntegrations,
  notionProjects,
  notionStatusHistory,
} from "@shared/schema";
import { authUsers } from "@shared/models/auth";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, and, desc, sql, gte, lte, or, isNull, inArray } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUsersByRole(role: UserRole): Promise<User[]>;
  getUsersByTeam(teamId: string): Promise<User[]>;
  getUsersByDepartment(departmentId: string): Promise<User[]>;
  getUsersByCompany(companyId: string): Promise<User[]>;
  getAllUsers(): Promise<User[]>;
  getSuspendedUsers(): Promise<User[]>;
  createUser(user: InsertUser, explicitId?: string): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  deleteUser(id: string, blockedBy?: string): Promise<boolean>;
  suspendUser(id: string, suspendedBy: string): Promise<User | undefined>;
  reactivateUser(id: string): Promise<User | undefined>;

  // Blocked Emails
  blockEmail(email: string, blockedBy: string, companyId?: string, reason?: string): Promise<BlockedEmail>;
  isEmailBlocked(email: string): Promise<boolean>;
  unblockEmail(email: string): Promise<boolean>;

  // Notifications
  getNotifications(userId: string): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationRead(id: string): Promise<Notification | undefined>;
  markAllNotificationsRead(userId: string): Promise<void>;
  deleteNotification(id: string): Promise<boolean>;
  deleteAllNotifications(userId: string): Promise<void>;

  // Push Subscriptions
  getPushSubscriptions(userId: string): Promise<PushSubscription[]>;
  createPushSubscription(subscription: InsertPushSubscription): Promise<PushSubscription>;
  deletePushSubscription(endpoint: string): Promise<boolean>;
  deletePushSubscriptionsByUser(userId: string): Promise<void>;

  // Badges
  getAllBadges(companyId?: string): Promise<Badge[]>;
  getAwardableBadges(companyId?: string): Promise<Badge[]>; // Badges that managers can manually award (special badges)
  getBadge(id: string): Promise<Badge | undefined>;
  createBadge(badge: InsertBadge): Promise<Badge>;
  getUserBadges(userId: string): Promise<(UserBadge & { badge: Badge })[]>;
  getAllUserBadges(): Promise<UserBadge[]>;
  awardBadge(userId: string, badgeId: string, awardedBy?: string, reason?: string): Promise<UserBadge>;
  hasUserBadge(userId: string, badgeId: string): Promise<boolean>;

  // XP Events
  getXpEvents(userId: string, limit?: number): Promise<XpEvent[]>;
  createXpEvent(event: InsertXpEvent): Promise<XpEvent>;
  getTeamXpStats(teamId: string): Promise<{ totalXp: number; avgXp: number }>;

  // Point Events
  getPointEvents(userId: string, limit?: number): Promise<PointEvent[]>;
  createPointEvent(event: InsertPointEvent): Promise<PointEvent>;
  awardPoints(userId: string, managerId: string, amount: number, reason: string): Promise<{ user: User; event: PointEvent; leveledUp: boolean }>;

  // Tutorials
  getAllTutorials(companyId?: string): Promise<Tutorial[]>;
  getTutorial(id: string): Promise<Tutorial | undefined>;
  createTutorial(tutorial: InsertTutorial): Promise<Tutorial>;

  // Tutorial Requirements
  getTutorialRequirements(teamId?: string): Promise<TutorialRequirement[]>;
  createTutorialRequirement(req: InsertTutorialRequirement): Promise<TutorialRequirement>;
  updateTutorialRequirement(id: string, updates: Partial<TutorialRequirement>): Promise<TutorialRequirement | undefined>;
  deleteTutorialRequirement(id: string): Promise<boolean>;

  // Teams & Departments
  getAllTeams(companyId?: string): Promise<Team[]>;
  getTeam(id: string): Promise<Team | undefined>;
  getAllDepartments(tenantId?: string): Promise<Department[]>;
  getDepartment(id: string): Promise<Department | undefined>;
  getDepartmentByName(name: string, tenantId: string): Promise<Department | undefined>;
  createDepartment(dept: InsertDepartment): Promise<Department>;
  updateDepartment(id: string, data: Partial<InsertDepartment>): Promise<Department | undefined>;
  deleteDepartment(id: string): Promise<boolean>;

  // Reward Requests
  getRewardRequests(status?: string, companyId?: string): Promise<RewardRequest[]>;
  getTeamRewardRequests(teamId: string, status?: string, companyId?: string): Promise<RewardRequest[]>;
  updateRewardRequest(id: string, updates: Partial<RewardRequest>): Promise<RewardRequest | undefined>;

  // XP Rules
  getAllXpRules(companyId?: string): Promise<XpRule[]>;
  getXpRule(id: string): Promise<XpRule | undefined>;
  createXpRule(rule: InsertXpRule): Promise<XpRule>;
  updateXpRule(id: string, updates: Partial<XpRule>): Promise<XpRule | undefined>;
  deleteXpRule(id: string): Promise<boolean>;

  // User Settings
  getUserSettings(userId: string): Promise<UserSettings | undefined>;
  updateUserSettings(userId: string, settings: Partial<InsertUserSettings>): Promise<UserSettings>;

  // Point Approvals
  getPointApprovals(status?: string, companyId?: string): Promise<PointApproval[]>;
  createPointApproval(approval: InsertPointApproval): Promise<PointApproval>;
  updatePointApproval(id: string, updates: Partial<PointApproval>): Promise<PointApproval | undefined>;
  getManagerDailyPointsGiven(managerId: string, date: Date, type?: 'award' | 'deduct'): Promise<number>;

  // Leaderboard
  getLeaderboard(teamId?: string, limit?: number, companyId?: string): Promise<User[]>;

  // Houses
  getHouses(roleScope?: string, companyId?: string): Promise<House[]>;
  getHouse(id: string): Promise<House | undefined>;
  createHouse(house: InsertHouse): Promise<House>;
  updateHouse(id: string, updates: Partial<House>): Promise<House | undefined>;
  deleteHouse(id: string): Promise<boolean>;
  getHouseMembers(houseId: string): Promise<HouseMember[]>;
  getUserHouse(userId: string, roleScope: string): Promise<House | undefined>;
  assignUserToHouse(houseId: string, userId: string, assignedBy: string): Promise<HouseMember>;
  removeUserFromHouse(houseId: string, userId: string): Promise<boolean>;
  getHouseLeaderboard(roleScope?: string, companyId?: string): Promise<{ house: House; totalPoints: number; memberCount: number }[]>;
  getHouseCupDeadline(): Promise<{ deadline: Date; updatedBy: string | null }>;
  setHouseCupDeadline(deadline: Date, updatedBy: string): Promise<HouseCupSettings>;
  getHouseTopMembers(houseId: string, limit?: number): Promise<{ userId: string; displayName: string; avatar: string | null; lifetimePoints: number }[]>;
  getHousePointActivity(houseId: string, limit?: number): Promise<{ event: PointEvent; user: { displayName: string; avatar: string | null } }[]>;

  // Assignments
  createAssignment(assignment: InsertAssignment): Promise<Assignment>;
  getAssignment(id: string): Promise<Assignment | undefined>;
  getAssignments(): Promise<Assignment[]>;
  getAssignmentsByCreator(creatorId: string): Promise<Assignment[]>;
  updateAssignment(id: string, updates: Partial<InsertAssignment>): Promise<Assignment | undefined>;
  deleteAssignment(id: string): Promise<boolean>;

  // Assignment Questions
  createAssignmentQuestion(question: InsertAssignmentQuestion): Promise<AssignmentQuestion>;
  getAssignmentQuestions(assignmentId: string): Promise<AssignmentQuestion[]>;
  updateAssignmentQuestion(id: string, updates: Partial<InsertAssignmentQuestion>): Promise<AssignmentQuestion | undefined>;
  deleteAssignmentQuestion(id: string): Promise<boolean>;

  // Assignment Assignees
  assignUserToAssignment(assignee: InsertAssignmentAssignee): Promise<AssignmentAssignee>;
  getAssignmentAssignees(assignmentId: string): Promise<AssignmentAssignee[]>;
  getUserAssignments(userId: string): Promise<AssignmentAssignee[]>;
  getAssignmentAssignee(assignmentId: string, userId: string): Promise<AssignmentAssignee | undefined>;
  updateAssignmentProgress(id: string, updates: { status?: string; score?: number; startedAt?: Date; completedAt?: Date }): Promise<AssignmentAssignee | undefined>;

  // Career Templates
  getCareerTemplates(companyId?: string): Promise<CareerTemplate[]>;
  getCareerTemplate(id: string): Promise<CareerTemplate | undefined>;
  createCareerTemplate(template: InsertCareerTemplate): Promise<CareerTemplate>;
  updateCareerTemplate(id: string, updates: Partial<InsertCareerTemplate>): Promise<CareerTemplate | undefined>;
  deleteCareerTemplate(id: string): Promise<boolean>;

  // Manager Career Tracks
  getManagerCareerTracks(companyId?: string): Promise<ManagerCareerTrack[]>;
  getManagerCareerTrack(id: string): Promise<ManagerCareerTrack | undefined>;
  getDefaultManagerCareerTrack(): Promise<ManagerCareerTrack | undefined>;
  createManagerCareerTrack(track: InsertManagerCareerTrack): Promise<ManagerCareerTrack>;
  updateManagerCareerTrack(id: string, updates: Partial<InsertManagerCareerTrack>): Promise<ManagerCareerTrack | undefined>;
  deleteManagerCareerTrack(id: string): Promise<boolean>;

  // Custom Skills
  getCustomSkills(departmentId: string, pathId: string): Promise<CustomSkill[]>;
  getAllCustomSkills(companyId?: string): Promise<CustomSkill[]>;
  createCustomSkill(skill: InsertCustomSkill): Promise<CustomSkill>;
  updateCustomSkill(id: string, updates: Partial<InsertCustomSkill>): Promise<CustomSkill | undefined>;
  deleteCustomSkill(id: string): Promise<boolean>;

  // Skill Tutorials
  getAllSkillTutorials(companyId?: string): Promise<SkillTutorial[]>;
  getSkillTutorial(skillId: string): Promise<SkillTutorial | undefined>;
  upsertSkillTutorial(data: InsertSkillTutorial): Promise<SkillTutorial>;
  updateSkillTutorialVideo(skillId: string, videoUrl: string): Promise<SkillTutorial | undefined>;
  updateSkillTutorialPassingScore(skillId: string, passingScore: number): Promise<SkillTutorial | undefined>;

  // Skill Quiz Questions
  getSkillQuizQuestions(skillId: string): Promise<(SkillQuizQuestion & { answers: SkillQuizAnswer[] })[]>;
  upsertSkillQuizQuestion(question: InsertSkillQuizQuestion): Promise<SkillQuizQuestion>;
  deleteSkillQuizQuestion(questionId: string): Promise<boolean>;
  getSkillQuizAnswers(questionId: string): Promise<SkillQuizAnswer[]>;
  upsertSkillQuizAnswer(answer: InsertSkillQuizAnswer): Promise<SkillQuizAnswer>;
  deleteSkillQuizAnswer(answerId: string): Promise<boolean>;

  // Skill Completions
  getSkillCompletion(userId: string, skillId: string): Promise<SkillCompletion | undefined>;
  getAllSkillCompletions(userId: string): Promise<SkillCompletion[]>;
  createSkillCompletion(completion: InsertSkillCompletion): Promise<SkillCompletion>;
  updateSkillCompletion(id: string, updates: Partial<SkillCompletion>): Promise<SkillCompletion | undefined>;

  // Tutorial Project Assets (manager-uploaded ZIP files)
  getTutorialProjectAsset(skillId: string, companyId: string): Promise<TutorialProjectAsset | undefined>;
  createTutorialProjectAsset(asset: InsertTutorialProjectAsset): Promise<TutorialProjectAsset>;
  updateTutorialProjectAsset(id: string, updates: Partial<InsertTutorialProjectAsset>): Promise<TutorialProjectAsset | undefined>;
  deleteTutorialProjectAsset(skillId: string, companyId: string): Promise<boolean>;

  // Tutorial Project Submissions (employee deliverables)
  getTutorialProjectSubmission(userId: string, skillId: string): Promise<TutorialProjectSubmission | undefined>;
  getTutorialProjectSubmissionsBySkill(skillId: string, companyId: string): Promise<TutorialProjectSubmission[]>;
  getPendingProjectSubmissions(companyId: string): Promise<TutorialProjectSubmission[]>;
  getAllTutorialProjectSubmissions(userId: string): Promise<TutorialProjectSubmission[]>;
  createTutorialProjectSubmission(submission: InsertTutorialProjectSubmission): Promise<TutorialProjectSubmission>;
  updateTutorialProjectSubmission(id: string, updates: Partial<TutorialProjectSubmission>): Promise<TutorialProjectSubmission | undefined>;

  // Career Path States
  getCareerPathStates(userId: string): Promise<CareerPathState[]>;
  getActiveCareerPathState(userId: string): Promise<CareerPathState | undefined>;
  getCareerPathState(userId: string, departmentId: string): Promise<CareerPathState | undefined>;
  createCareerPathState(state: InsertCareerPathState): Promise<CareerPathState>;
  updateCareerPathState(id: string, updates: Partial<CareerPathState>): Promise<CareerPathState | undefined>;
  setActiveCareerPathState(userId: string, stateId: string): Promise<void>;
  
  // Career Path State Badges
  getCareerPathStateBadges(careerStateId: string): Promise<CareerPathStateBadge[]>;
  addCareerPathStateBadge(data: InsertCareerPathStateBadge): Promise<CareerPathStateBadge>;
  
  // Career Path State Skills
  getCareerPathStateSkills(careerStateId: string): Promise<CareerPathStateSkill[]>;
  addCareerPathStateSkill(data: InsertCareerPathStateSkill): Promise<CareerPathStateSkill>;
  
  // Career Path Transitions
  getCareerPathTransitions(userId: string): Promise<CareerPathTransition[]>;
  createCareerPathTransition(transition: InsertCareerPathTransition): Promise<CareerPathTransition>;
  
  // Career Change (owner-only operation)
  changeEmployeeCareer(
    userId: string, 
    toDepartmentId: string, 
    performedBy: string, 
    reason?: string
  ): Promise<{ newState: CareerPathState; transition: CareerPathTransition }>;

  // Company Deletion Schedule
  getCompanyDeletionSchedule(tenantId: string): Promise<CompanyDeletionSchedule | undefined>;
  scheduleCompanyDeletion(schedule: InsertCompanyDeletionSchedule): Promise<CompanyDeletionSchedule>;
  cancelCompanyDeletion(id: string, cancelledBy: string): Promise<CompanyDeletionSchedule | undefined>;
  
  // Onboarding
  getOrCreateOnboardingState(authUserId: string): Promise<any>;
  getOnboardingState(authUserId: string): Promise<any | undefined>;
  updateOnboardingState(authUserId: string, updates: any): Promise<any>;
  createOrUpdateCompany(authUserId: string, companyName: string): Promise<any>;
  createInvitations(companyId: string, invitedBy: string, emails: string[]): Promise<any[]>;
  completeOnboarding(authUserId: string, careerPaths: string[], masterPasswordHash: string): Promise<void>;
  
  // Company
  getCompanyById(companyId: string): Promise<any | undefined>;
  updateCompany(companyId: string, updates: { name?: string; logo?: string | null; primaryColor?: string; accentColor?: string; coinRewardsEnabled?: boolean }): Promise<any | undefined>;

  // Employee Invitations
  createEmployeeInvitation(invitation: InsertEmployeeInvitation): Promise<EmployeeInvitation>;
  getEmployeeInvitationByToken(token: string): Promise<EmployeeInvitation | undefined>;
  getEmployeeInvitationsByCompany(companyId: string): Promise<EmployeeInvitation[]>;
  acceptEmployeeInvitation(token: string, userId: string): Promise<EmployeeInvitation | undefined>;
  revokeEmployeeInvitation(id: string): Promise<boolean>;
  getEmployeeInvitationByEmail(email: string, companyId: string): Promise<EmployeeInvitation | undefined>;
  getEmployeeInvitationByEmailAnyStatus(email: string, companyId: string): Promise<EmployeeInvitation | undefined>;

  // Level Progress Events (Time-based XP requirements)
  getActiveLevelProgress(userId: string): Promise<LevelProgressEvent | undefined>;
  getLevelProgressHistory(userId: string): Promise<LevelProgressEvent[]>;
  createLevelProgress(event: InsertLevelProgressEvent): Promise<LevelProgressEvent>;
  updateLevelProgress(id: string, updates: Partial<LevelProgressEvent>): Promise<LevelProgressEvent | undefined>;
  completeLevelProgress(id: string): Promise<LevelProgressEvent | undefined>;
  getAllActiveLevelProgress(companyId?: string): Promise<LevelProgressEvent[]>;
  getOverdueLevelProgress(companyId?: string): Promise<LevelProgressEvent[]>;

  // Tour Status (database-based tour tracking)
  getTourStatusByEmail(email: string): Promise<UserTourStatus | undefined>;
  createOrUpdateTourStatus(email: string, updates: { employeeTourCompleted?: boolean; managerTourCompleted?: boolean; ownerTourCompleted?: boolean }): Promise<UserTourStatus>;

  // Employee Documents
  getEmployeeDocuments(userId: string): Promise<EmployeeDocument[]>;
  getEmployeeDocument(id: string): Promise<EmployeeDocument | undefined>;
  createEmployeeDocument(doc: InsertEmployeeDocument): Promise<EmployeeDocument>;
  updateEmployeeDocument(id: string, updates: Partial<InsertEmployeeDocument>): Promise<EmployeeDocument | undefined>;
  deleteEmployeeDocument(id: string): Promise<boolean>;

  // Document Management (new methods for document assignments)
  getDocumentsByUserId(userId: string): Promise<EmployeeDocument[]>;
  getDocumentsByUserIds(userIds: string[]): Promise<EmployeeDocument[]>;
  getDocumentsBySenderId(senderId: string): Promise<EmployeeDocument[]>;
  createDocument(doc: InsertEmployeeDocument): Promise<EmployeeDocument>;
  getDocument(id: string): Promise<EmployeeDocument | undefined>;
  updateDocument(id: string, updates: Partial<EmployeeDocument>): Promise<EmployeeDocument | undefined>;
  deleteDocument(id: string): Promise<boolean>;

  // Document Templates
  getDocumentTemplates(departmentId?: string): Promise<DocumentTemplate[]>;
  getDocumentTemplate(id: string): Promise<DocumentTemplate | undefined>;
  createDocumentTemplate(template: InsertDocumentTemplate): Promise<DocumentTemplate>;
  updateDocumentTemplate(id: string, updates: Partial<InsertDocumentTemplate>): Promise<DocumentTemplate | undefined>;
  deleteDocumentTemplate(id: string): Promise<boolean>;

  // Shift/Break Tracking
  getShiftSessionById(id: string): Promise<ShiftSession | undefined>;
  getCurrentShiftSession(userId: string): Promise<ShiftSession | undefined>;
  getShiftSessionsByDate(userId: string, date: string): Promise<ShiftSession[]>;
  getShiftSessionsByDepartment(departmentId: string): Promise<ShiftSession[]>;
  getAllActiveShifts(): Promise<ShiftSession[]>;
  getShiftHistoryByUser(userId: string): Promise<ShiftSession[]>;
  createShiftSession(session: InsertShiftSession): Promise<ShiftSession>;
  updateShiftSession(id: string, updates: Partial<ShiftSession>): Promise<ShiftSession | undefined>;
  
  // Break Sessions
  getActiveBreakSession(shiftSessionId: string): Promise<BreakSession | undefined>;
  getBreakSessionsByShift(shiftSessionId: string): Promise<BreakSession[]>;
  createBreakSession(session: InsertBreakSession): Promise<BreakSession>;
  updateBreakSession(id: string, updates: Partial<BreakSession>): Promise<BreakSession | undefined>;

  // Time-Off Requests
  createTimeOffRequest(request: InsertTimeOffRequest, dates: Date[]): Promise<TimeOffRequestWithDays>;
  getTimeOffRequest(id: string): Promise<TimeOffRequestWithDays | undefined>;
  getTimeOffRequestsByUser(userId: string): Promise<TimeOffRequestWithDays[]>;
  getTimeOffRequestsByDepartment(departmentId: string, status?: TimeOffStatus): Promise<TimeOffRequestWithDays[]>;
  getPendingTimeOffRequestsByDepartment(departmentId: string): Promise<TimeOffRequestWithDays[]>;
  updateTimeOffRequestStatus(id: string, status: TimeOffStatus, reviewedBy: string, managerNotes?: string): Promise<TimeOffRequestWithDays | undefined>;
  cancelTimeOffRequest(id: string): Promise<boolean>;
  deleteTimeOffRequestDay(dayId: string): Promise<boolean>;
  getTimeOffCalendarByDepartment(departmentId: string, year: number, month: number, companyId?: string): Promise<{date: Date, userId: string, userName: string, type: TimeOffType, status: TimeOffStatus}[]>;
  getOverlappingRequests(departmentId: string, dates: Date[], companyId?: string): Promise<{date: Date, userId: string, userName: string, type: TimeOffType}[]>;
  getAllPendingTimeOffRequests(companyId?: string): Promise<TimeOffRequestWithDays[]>;
  getApprovedTimeOffForDate(date: Date, companyId?: string): Promise<{userId: string, type: TimeOffType}[]>;

  // Holidays
  getHolidaysByCountry(country: string, year: number): Promise<TimeOffHoliday[]>;
  createHoliday(holiday: InsertTimeOffHoliday): Promise<TimeOffHoliday>;
  seedHolidays(): Promise<void>;

  // Assessment Cycles
  getAssessmentCycles(companyId?: string): Promise<AssessmentCycle[]>;
  getAssessmentCycleById(id: string): Promise<AssessmentCycle | undefined>;
  createAssessmentCycle(cycle: InsertAssessmentCycle): Promise<AssessmentCycle>;
  updateAssessmentCycle(id: string, updates: Partial<InsertAssessmentCycle>): Promise<AssessmentCycle | undefined>;
  deleteAssessmentCycle(id: string): Promise<boolean>;

  // Assessment Question Groups
  getAssessmentQuestionGroups(cycleId?: string, departmentId?: string, careerPathId?: string, companyId?: string): Promise<AssessmentQuestionGroup[]>;
  getAssessmentQuestionGroupById(id: string): Promise<AssessmentQuestionGroup | undefined>;
  createAssessmentQuestionGroup(group: InsertAssessmentQuestionGroup): Promise<AssessmentQuestionGroup>;
  updateAssessmentQuestionGroup(id: string, updates: Partial<InsertAssessmentQuestionGroup>): Promise<AssessmentQuestionGroup | undefined>;
  deleteAssessmentQuestionGroup(id: string): Promise<boolean>;

  // Assessment Questions
  getAssessmentQuestions(groupId: string): Promise<AssessmentQuestion[]>;
  getAssessmentQuestionById(id: string): Promise<AssessmentQuestion | undefined>;
  createAssessmentQuestion(question: InsertAssessmentQuestion): Promise<AssessmentQuestion>;
  updateAssessmentQuestion(id: string, updates: Partial<InsertAssessmentQuestion>): Promise<AssessmentQuestion | undefined>;
  deleteAssessmentQuestion(id: string): Promise<boolean>;
  copyQuestionsToGroup(sourceGroupId: string, targetGroupId: string): Promise<AssessmentQuestion[]>;

  // Assessment Assignments
  getAssessmentAssignments(filters: { cycleId?: string; assessorId?: string; assesseeId?: string; isSelfAssessment?: boolean; companyId?: string }): Promise<AssessmentAssignment[]>;
  getAssessmentAssignmentById(id: string): Promise<AssessmentAssignment | undefined>;
  createAssessmentAssignment(assignment: InsertAssessmentAssignment): Promise<AssessmentAssignment>;
  updateAssessmentAssignment(id: string, updates: Partial<AssessmentAssignment>): Promise<AssessmentAssignment | undefined>;
  getAssessmentAssignmentWithDetails(id: string): Promise<AssessmentAssignmentWithDetails | undefined>;

  // Assessment Answers
  getAssessmentAnswers(assignmentId: string): Promise<AssessmentAnswer[]>;
  getAssessmentAnswerById(id: string): Promise<AssessmentAnswer | undefined>;
  createAssessmentAnswer(answer: InsertAssessmentAnswer): Promise<AssessmentAnswer>;
  updateAssessmentAnswer(id: string, updates: Partial<InsertAssessmentAnswer>): Promise<AssessmentAnswer | undefined>;
  upsertAssessmentAnswer(answer: InsertAssessmentAnswer): Promise<AssessmentAnswer>;

  // ============================================
  // COIN REWARDS SYSTEM
  // ============================================

  // Overtime Sessions
  getOvertimeSession(id: string): Promise<OvertimeSession | undefined>;
  getOvertimeSessionByShift(shiftSessionId: string): Promise<OvertimeSession | undefined>;
  getOvertimeSessionsByUser(userId: string, companyId: string): Promise<OvertimeSession[]>;
  getActiveOvertimeSession(userId: string): Promise<OvertimeSession | undefined>;
  createOvertimeSession(session: InsertOvertimeSession): Promise<OvertimeSession>;
  updateOvertimeSession(id: string, updates: Partial<OvertimeSession>): Promise<OvertimeSession | undefined>;

  // Coin Transactions
  getCoinTransactions(userId: string, companyId: string, limit?: number): Promise<CoinTransaction[]>;
  getCoinBalance(userId: string): Promise<number>;
  createCoinTransaction(transaction: InsertCoinTransaction): Promise<CoinTransaction>;
  addCoins(userId: string, companyId: string, amount: number, source: string, description: string, referenceId?: string, metadata?: Record<string, unknown>): Promise<{ user: User; transaction: CoinTransaction }>;
  deductCoins(userId: string, companyId: string, amount: number, source: string, description: string, referenceId?: string, metadata?: Record<string, unknown>): Promise<{ user: User; transaction: CoinTransaction }>;

  // Holiday Catalog
  getHolidayCatalog(countryCode: string, year: number): Promise<HolidayCatalogEntry[]>;
  isHoliday(countryCode: string, date: string): Promise<{ isHoliday: boolean; holidayName?: string }>;
  seedHolidayCatalog(): Promise<void>;

  // Company Holiday Overrides
  getCompanyHolidayOverrides(companyId: string, year?: number): Promise<CompanyHolidayOverride[]>;
  createCompanyHolidayOverride(override: InsertCompanyHolidayOverride): Promise<CompanyHolidayOverride>;
  deleteCompanyHolidayOverride(id: string): Promise<boolean>;

  // Marketplace Items
  getMarketplaceItems(companyId?: string): Promise<MarketplaceItem[]>;
  getMarketplaceItemById(id: string): Promise<MarketplaceItem | undefined>;
  createMarketplaceItem(item: InsertMarketplaceItem): Promise<MarketplaceItem>;
  updateMarketplaceItem(id: string, updates: Partial<MarketplaceItem>): Promise<MarketplaceItem | undefined>;
  deleteMarketplaceItem(id: string): Promise<boolean>;
  seedDefaultMarketplaceItems(): Promise<void>;

  // Marketplace Orders
  getMarketplaceOrders(companyId: string, filters?: { userId?: string; status?: string }): Promise<MarketplaceOrderWithDetails[]>;
  getMarketplaceOrderById(id: string): Promise<MarketplaceOrder | undefined>;
  getMarketplaceOrdersByUser(userId: string, companyId: string): Promise<MarketplaceOrderWithDetails[]>;
  getPendingMarketplaceOrders(companyId: string): Promise<MarketplaceOrderWithDetails[]>;
  createMarketplaceOrder(order: InsertMarketplaceOrder): Promise<MarketplaceOrder>;
  updateMarketplaceOrder(id: string, updates: Partial<MarketplaceOrder>): Promise<MarketplaceOrder | undefined>;
  approveMarketplaceOrder(id: string, reviewedBy: string, notes?: string): Promise<MarketplaceOrder | undefined>;
  rejectMarketplaceOrder(id: string, reviewedBy: string, notes?: string): Promise<MarketplaceOrder | undefined>;
  fulfillMarketplaceOrder(id: string): Promise<MarketplaceOrder | undefined>;

  // Rank Promotions
  createRankPromotion(promotion: InsertRankPromotion): Promise<RankPromotion>;
  getPendingRankPromotion(userId: string): Promise<RankPromotion | undefined>;
  getRankPromotionsByCompany(companyId: string, status?: string): Promise<RankPromotion[]>;
  getRankPromotion(id: string): Promise<RankPromotion | undefined>;
  approveRankPromotion(id: string, reviewedBy: string): Promise<RankPromotion | undefined>;
  rejectRankPromotion(id: string, reviewedBy: string, reason?: string): Promise<RankPromotion | undefined>;

  // Notion Integration
  getNotionIntegration(companyId: number): Promise<NotionIntegration | undefined>;
  getAllEnabledNotionIntegrations(): Promise<NotionIntegration[]>;
  upsertNotionIntegration(config: InsertNotionIntegration): Promise<NotionIntegration>;
  deleteNotionIntegration(companyId: number): Promise<boolean>;
  
  // Notion Projects
  getNotionProjects(companyId: number): Promise<NotionProject[]>;
  getNotionProjectByPageId(companyId: number, notionPageId: string): Promise<NotionProject | undefined>;
  upsertNotionProject(project: InsertNotionProject): Promise<NotionProject>;
  updateNotionProject(id: number, updates: Partial<NotionProject>): Promise<NotionProject | undefined>;
  
  // Notion Status History
  getNotionStatusHistory(companyId: number, notionPageId: string): Promise<NotionStatusHistory[]>;
  getActiveStatusEntry(companyId: number, notionPageId: string): Promise<NotionStatusHistory | undefined>;
  createNotionStatusEntry(entry: { companyId: number; notionPageId: string; status: string; enteredAt: Date }): Promise<NotionStatusHistory>;
  closeStatusEntry(id: number, leftAt: Date): Promise<NotionStatusHistory | undefined>;
}

export class DatabaseStorage implements IStorage {
  public ready: Promise<void>;

  constructor() {
    if (!db) {
      throw new Error("Database not available. DATABASE_URL must be set.");
    }
    // Start initialization
    this.ready = this.initialize();
  }

  private async initialize(): Promise<void> {
    try {
      // Database ready - no demo seeding in production mode
      console.log("[DatabaseStorage] Database initialized (clean mode - no demo data)");
    } catch (error) {
      console.error("[DatabaseStorage] Failed to initialize:", error);
      throw error;
    }
  }

  private async seedDatabase() {
    // Seed departments
    await db!.insert(departments).values({
      id: "dept-1",
      name: "Post-Production",
      tenantId: "tenant-1",
    }).onConflictDoNothing();

    // Seed teams
    await db!.insert(teams).values([
      { id: "team-1", name: "Video Editors", departmentId: "dept-1", managerId: "mgr-1" },
      { id: "team-2", name: "Motion Graphics", departmentId: "dept-1", managerId: "mgr-1" },
    ]).onConflictDoNothing();

    // Seed badges
    const seedBadges = [
      { name: "Quick Learner", description: "Completed 5 tutorials in one week", icon: "zap", category: "achievement", rarity: "rare" },
      { name: "Speed Demon", description: "Delivered 10 projects ahead of deadline", icon: "clock", category: "achievement", rarity: "rare" },
      { name: "First Steps", description: "Completed your first tutorial", icon: "book", category: "achievement", rarity: "normal" },
      { name: "Color Master", description: "Unlocked all nodes in the Colorist skill tree", icon: "sparkles", category: "specialization", rarity: "legendary" },
      { name: "Team Player", description: "Helped 5 colleagues with their projects", icon: "heart", category: "achievement", rarity: "rare" },
      { name: "Perfectionist", description: "Achieved 100% on 3 quiz attempts", icon: "target", category: "achievement", rarity: "rare" },
      { name: "Early Bird", description: "Completed 5 projects before noon", icon: "star", category: "achievement", rarity: "normal" },
      { name: "Motion Specialist", description: "Completed all Motion Graphics tutorials", icon: "flame", category: "specialization", rarity: "rare" },
      { name: "Sound Wizard", description: "Mastered the Sound skill tree", icon: "award", category: "specialization", rarity: "legendary" },
      { name: "Workflow Pro", description: "Optimized team workflow 10 times", icon: "trophy", category: "achievement", rarity: "legendary" },
    ];
    
    for (const badge of seedBadges) {
      await db!.insert(badges).values({
        id: randomUUID(),
        ...badge,
        isSystemBadge: true,
        createdBy: null,
      }).onConflictDoNothing();
    }

    // Seed users
    // Seed users with cumulative XP values matching RANK_XP_THRESHOLDS
    // Entry: [0, 500, 1100, 1800, 2600, 3600], Junior: [3600, 4800, 6400, 8400, 10800, 14000]
    // Mid: [14000, 17000, 21000, 26000, 32000, 40000], Senior: [40000, 49000, 60000, 73000, 88000, 108000]
    const seedUsersList = [
      { id: "emp-1", username: "alex.chen", password: "hashed", email: "alex@company.com", displayName: "Alex Chen", role: "employee", teamId: "team-1", departmentId: "dept-1", currentRank: "Junior", currentLevel: 3, currentPoints: 650, totalXpLifetime: 7200, lifetimePoints: 3850, titleLabel: "Video Editor" },
      { id: "emp-2", username: "jordan.lee", password: "hashed", email: "jordan@company.com", displayName: "Jordan Lee", role: "employee", teamId: "team-1", departmentId: "dept-1", currentRank: "Junior", currentLevel: 2, currentPoints: 420, totalXpLifetime: 5200, lifetimePoints: 2800, titleLabel: "Video Editor" },
      { id: "emp-3", username: "sam.taylor", password: "hashed", email: "sam@company.com", displayName: "Sam Taylor", role: "employee", teamId: "team-1", departmentId: "dept-1", currentRank: "Junior", currentLevel: 2, currentPoints: 280, totalXpLifetime: 5000, lifetimePoints: 2400, titleLabel: "Video Editor" },
      { id: "emp-4", username: "morgan.kim", password: "hashed", email: "morgan@company.com", displayName: "Morgan Kim", role: "employee", teamId: "team-1", departmentId: "dept-1", currentRank: "Junior", currentLevel: 1, currentPoints: 450, totalXpLifetime: 3800, lifetimePoints: 1250, titleLabel: "Video Editor" },
      { id: "emp-5", username: "casey.brown", password: "hashed", email: "casey@company.com", displayName: "Casey Brown", role: "employee", teamId: "team-1", departmentId: "dept-1", currentRank: "Team Member", currentLevel: 5, currentPoints: 780, totalXpLifetime: 3000, lifetimePoints: 3500, titleLabel: "Video Editor" },
      { id: "mgr-1", username: "sarah.wilson", password: "hashed", email: "sarah@company.com", displayName: "Sarah Wilson", role: "manager", teamId: "team-1", departmentId: "dept-1", currentRank: "Manager", currentLevel: 3, currentPoints: 1200, totalXpLifetime: 52000, lifetimePoints: 28000, titleLabel: "Department Manager" },
      { id: "own-1", username: "james.founder", password: "Sogard1988!", email: "james@company.com", displayName: "James Founder", role: "owner", teamId: null, departmentId: null, currentRank: "Owner", currentLevel: 2, currentPoints: 2800, totalXpLifetime: 250000, lifetimePoints: 95000, titleLabel: "CEO" },
      { id: "emp-6", username: "emma.davis", password: "hashed", email: "emma@company.com", displayName: "Emma Davis", role: "employee", teamId: "team-2", departmentId: "dept-1", currentRank: "Senior", currentLevel: 2, currentPoints: 950, totalXpLifetime: 52000, lifetimePoints: 12500, titleLabel: "Motion Designer" },
      { id: "emp-7", username: "liam.martinez", password: "hashed", email: "liam@company.com", displayName: "Liam Martinez", role: "employee", teamId: "team-2", departmentId: "dept-1", currentRank: "Junior", currentLevel: 4, currentPoints: 820, totalXpLifetime: 9000, lifetimePoints: 5600, titleLabel: "Motion Designer" },
      { id: "emp-8", username: "olivia.garcia", password: "hashed", email: "olivia@company.com", displayName: "Olivia Garcia", role: "employee", teamId: "team-2", departmentId: "dept-1", currentRank: "Junior", currentLevel: 3, currentPoints: 580, totalXpLifetime: 6800, lifetimePoints: 4100, titleLabel: "Motion Designer" },
      { id: "emp-9", username: "noah.johnson", password: "hashed", email: "noah@company.com", displayName: "Noah Johnson", role: "employee", teamId: "team-2", departmentId: "dept-1", currentRank: "Team Member", currentLevel: 5, currentPoints: 690, totalXpLifetime: 2800, lifetimePoints: 3200, titleLabel: "Motion Designer" },
    ];
    
    for (const user of seedUsersList) {
      await db!.insert(users).values(user).onConflictDoNothing();
    }

    // Award badges to Alex
    const allBadges = await db!.select().from(badges).limit(5);
    for (const badge of allBadges) {
      await db!.insert(userBadges).values({
        id: randomUUID(),
        userId: "emp-1",
        badgeId: badge.id,
        awardedBy: null,
        reason: null,
      }).onConflictDoNothing();
    }

    // Seed notifications
    const seedNotifications = [
      { userId: "emp-1", type: "xp_gain", title: "XP Earned!", message: "You earned 50 XP for completing the Color Grading Basics tutorial.", data: { amount: 50 }, read: false },
      { userId: "emp-1", type: "level_up", title: "Level Up!", message: "Congratulations! You've reached Level 3 in Junior rank!", data: { newLevel: 3, rank: "Junior" }, read: false },
      { userId: "mgr-1", type: "approval_request", title: "Reward Approval Needed", message: "Alex Chen has requested a level-up reward.", data: { requestId: "req-1" }, read: false },
    ];
    
    for (const notif of seedNotifications) {
      await db!.insert(notifications).values({
        id: randomUUID(),
        ...notif,
      }).onConflictDoNothing();
    }

    console.log("[DatabaseStorage] Seeded database with demo data");
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    const result = await db!.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db!.select().from(users).where(eq(users.email, email.toLowerCase()));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db!.select().from(users).where(eq(users.username, username));
    return result[0];
  }

  async getUsersByRole(role: UserRole): Promise<User[]> {
    return await db!.select().from(users).where(eq(users.role, role));
  }

  async getUsersByTeam(teamId: string): Promise<User[]> {
    return await db!.select().from(users).where(eq(users.teamId, teamId));
  }

  async getUsersByDepartment(departmentId: string): Promise<User[]> {
    return await db!.select().from(users).where(eq(users.departmentId, departmentId));
  }

  async getUsersByCompany(companyId: string): Promise<User[]> {
    return await db!.select().from(users).where(
      and(
        eq(users.companyId, companyId),
        or(eq(users.status, "active"), isNull(users.status))
      )
    );
  }

  async getAllUsers(): Promise<User[]> {
    return await db!.select().from(users).where(
      or(eq(users.status, "active"), isNull(users.status))
    );
  }

  async getSuspendedUsers(): Promise<User[]> {
    return await db!.select().from(users).where(eq(users.status, "suspended"));
  }

  async suspendUser(id: string, suspendedBy: string): Promise<User | undefined> {
    const user = await this.getUser(id);
    if (!user) return undefined;
    
    await db!.update(users).set({
      status: "suspended",
      suspendedAt: new Date(),
      suspendedBy,
    }).where(eq(users.id, id));
    
    await this.blockEmail(user.email, suspendedBy, undefined, "suspended");
    
    return await this.getUser(id);
  }

  async reactivateUser(id: string): Promise<User | undefined> {
    const result = await db!.select().from(users).where(eq(users.id, id));
    const user = result[0];
    if (!user) return undefined;
    
    await db!.update(users).set({
      status: "active",
      suspendedAt: null,
      suspendedBy: null,
    }).where(eq(users.id, id));
    
    await this.unblockEmail(user.email);
    
    return (await db!.select().from(users).where(eq(users.id, id)))[0];
  }

  async createUser(user: InsertUser, explicitId?: string): Promise<User> {
    const id = explicitId || randomUUID();
    const newUser: User = {
      id,
      username: user.username,
      password: user.password,
      email: user.email,
      displayName: user.displayName,
      bio: user.bio || null,
      avatar: user.avatar || null,
      role: user.role || "employee",
      companyId: user.companyId || null,
      teamId: user.teamId || null,
      departmentId: user.departmentId || null,
      currentRank: user.currentRank || "Team Member",
      currentLevel: user.currentLevel || 1,
      currentPoints: user.currentPoints || 0,
      totalXpLifetime: user.totalXpLifetime || 0,
      lifetimePoints: user.lifetimePoints || 0,
      titleLabel: user.titleLabel || "Team Member",
      careerPathId: user.careerPathId || null,
      createdAt: new Date(),
      status: "active",
      suspendedAt: null,
      suspendedBy: null,
      ptoDaysTotal: user.ptoDaysTotal || 21,
      ptoDaysUsed: user.ptoDaysUsed || 0,
      employmentStartDate: user.employmentStartDate || new Date(),
      workStatus: user.workStatus || "home",
      workStatusSource: user.workStatusSource || "manual",
      country: user.country || null,
      city: user.city || null,
      timezone: user.timezone || null,
      coins: user.coins || 0,
      workingHoursStart: user.workingHoursStart || null,
      workingHoursEnd: user.workingHoursEnd || null,
    };
    await db!.insert(users).values(newUser);
    return newUser;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const existing = await this.getUser(id);
    if (!existing) return undefined;
    const { id: _, ...updateFields } = updates;
    await db!.update(users).set(updateFields).where(eq(users.id, id));
    return { ...existing, ...updates };
  }

  async deleteUser(id: string, blockedBy?: string): Promise<boolean> {
    // Get the user first to get their email and company
    const user = await this.getUser(id);
    if (!user) return false;
    
    // Delete all related records first
    await db!.delete(notifications).where(eq(notifications.userId, id));
    await db!.delete(userBadges).where(eq(userBadges.userId, id));
    await db!.delete(xpEvents).where(eq(xpEvents.userId, id));
    await db!.delete(pointEvents).where(eq(pointEvents.userId, id));
    await db!.delete(houseMembers).where(eq(houseMembers.userId, id));
    await db!.delete(userSettings).where(eq(userSettings.userId, id));
    await db!.delete(assignmentAssignees).where(eq(assignmentAssignees.userId, id));
    await db!.delete(careerPathStates).where(eq(careerPathStates.userId, id));
    await db!.delete(careerPathTransitions).where(eq(careerPathTransitions.userId, id));
    
    // Delete the user from both users and authUsers tables
    await db!.delete(users).where(eq(users.id, id));
    
    // Also delete from auth_users table (Google OAuth records)
    if (user.email) {
      await db!.delete(authUsers).where(eq(authUsers.email, user.email));
    }
    
    // Block the email to prevent re-login (use blockedBy if provided, otherwise user's own id)
    if (user.email) {
      await this.blockEmail(user.email, blockedBy || id, undefined, "account_deleted");
    }
    
    return true;
  }

  // Blocked Emails
  async blockEmail(email: string, blockedBy: string, companyId?: string, reason?: string): Promise<BlockedEmail> {
    const id = randomUUID();
    const blocked: BlockedEmail = {
      id,
      email: email.toLowerCase(),
      reason: reason || "account_deleted",
      blockedBy,
      blockedAt: new Date(),
      companyId: companyId || null,
    };
    await db!.insert(blockedEmails).values(blocked).onConflictDoNothing();
    return blocked;
  }

  async isEmailBlocked(email: string): Promise<boolean> {
    const result = await db!.select().from(blockedEmails)
      .where(eq(blockedEmails.email, email.toLowerCase()));
    return result.length > 0;
  }

  async unblockEmail(email: string): Promise<boolean> {
    await db!.delete(blockedEmails).where(eq(blockedEmails.email, email.toLowerCase()));
    return true;
  }

  // Notifications
  async getNotifications(userId: string): Promise<Notification[]> {
    return await db!.select().from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const id = randomUUID();
    const newNotification: Notification = {
      id,
      userId: notification.userId,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      data: notification.data ?? null,
      link: notification.link ?? null,
      read: notification.read ?? false,
      createdAt: new Date(),
    };
    await db!.insert(notifications).values(newNotification);
    return newNotification;
  }

  async markNotificationRead(id: string): Promise<Notification | undefined> {
    const existing = await db!.select().from(notifications).where(eq(notifications.id, id));
    if (existing.length === 0) return undefined;
    await db!.update(notifications).set({ read: true }).where(eq(notifications.id, id));
    return { ...existing[0], read: true };
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await db!.update(notifications).set({ read: true }).where(eq(notifications.userId, userId));
  }

  async deleteNotification(id: string): Promise<boolean> {
    const result = await db!.delete(notifications).where(eq(notifications.id, id));
    return true;
  }

  async deleteAllNotifications(userId: string): Promise<void> {
    await db!.delete(notifications).where(eq(notifications.userId, userId));
  }

  // Push Subscriptions
  async getPushSubscriptions(userId: string): Promise<PushSubscription[]> {
    if (!db) throw new Error("Database not initialized");
    return await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  }

  async createPushSubscription(subscription: InsertPushSubscription): Promise<PushSubscription> {
    if (!db) throw new Error("Database not initialized");
    const existing = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, subscription.endpoint));
    if (existing.length > 0) {
      const [updated] = await db.update(pushSubscriptions)
        .set({ userId: subscription.userId, p256dh: subscription.p256dh, auth: subscription.auth, userAgent: subscription.userAgent })
        .where(eq(pushSubscriptions.endpoint, subscription.endpoint))
        .returning();
      return updated;
    }
    const [created] = await db.insert(pushSubscriptions).values(subscription).returning();
    return created;
  }

  async deletePushSubscription(endpoint: string): Promise<boolean> {
    if (!db) throw new Error("Database not initialized");
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
    return true;
  }

  async deletePushSubscriptionsByUser(userId: string): Promise<void> {
    if (!db) throw new Error("Database not initialized");
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  }

  // Badges
  async getAllBadges(companyId?: string): Promise<Badge[]> {
    if (companyId) {
      // Return system badges (companyId is null) OR company-specific badges
      return await db!.select().from(badges).where(
        or(isNull(badges.companyId), eq(badges.companyId, companyId))
      );
    }
    // Security: if no companyId, only return system badges (not tenant-owned)
    return await db!.select().from(badges).where(isNull(badges.companyId));
  }

  async getAwardableBadges(companyId?: string): Promise<Badge[]> {
    if (companyId) {
      return await db!.select().from(badges).where(
        and(
          eq(badges.rarity, "special"),
          or(isNull(badges.companyId), eq(badges.companyId, companyId))
        )
      );
    }
    return await db!.select().from(badges).where(eq(badges.rarity, "special"));
  }

  async getBadge(id: string): Promise<Badge | undefined> {
    const result = await db!.select().from(badges).where(eq(badges.id, id));
    return result[0];
  }

  async createBadge(badge: InsertBadge): Promise<Badge> {
    const id = randomUUID();
    const newBadge: Badge = {
      id,
      name: badge.name,
      description: badge.description,
      icon: badge.icon,
      category: badge.category,
      rarity: badge.rarity || "normal",
      isSystemBadge: badge.isSystemBadge ?? true,
      createdBy: badge.createdBy || null,
      createdAt: new Date(),
    };
    await db!.insert(badges).values(newBadge);
    return newBadge;
  }

  async getUserBadges(userId: string): Promise<(UserBadge & { badge: Badge })[]> {
    const userBadgesList = await db!.select().from(userBadges).where(eq(userBadges.userId, userId));
    const results: (UserBadge & { badge: Badge })[] = [];
    for (const ub of userBadgesList) {
      const badge = await this.getBadge(ub.badgeId);
      if (badge) {
        results.push({ ...ub, badge });
      }
    }
    return results;
  }

  async getAllUserBadges(): Promise<UserBadge[]> {
    return await db!.select().from(userBadges);
  }

  async awardBadge(userId: string, badgeId: string, awardedBy?: string, reason?: string): Promise<UserBadge> {
    const id = randomUUID();
    const newUserBadge: UserBadge = {
      id,
      userId,
      badgeId,
      awardedBy: awardedBy || null,
      reason: reason || null,
      earnedAt: new Date(),
    };
    await db!.insert(userBadges).values(newUserBadge);
    return newUserBadge;
  }

  async hasUserBadge(userId: string, badgeId: string): Promise<boolean> {
    const result = await db!.select().from(userBadges)
      .where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badgeId)));
    return result.length > 0;
  }

  // XP Events
  async getXpEvents(userId: string, limit = 50): Promise<XpEvent[]> {
    return await db!.select().from(xpEvents)
      .where(eq(xpEvents.userId, userId))
      .orderBy(desc(xpEvents.createdAt))
      .limit(limit);
  }

  async createXpEvent(event: InsertXpEvent): Promise<XpEvent> {
    const id = randomUUID();
    const xpEvent: XpEvent = {
      id,
      userId: event.userId,
      amount: event.amount,
      source: event.source,
      reason: event.reason,
      metadata: event.metadata ?? null,
      createdAt: new Date(),
    };
    await db!.insert(xpEvents).values(xpEvent);
    return xpEvent;
  }

  async getTeamXpStats(teamId: string): Promise<{ totalXp: number; avgXp: number }> {
    const teamUsers = await this.getUsersByTeam(teamId);
    const totalXp = teamUsers.reduce((sum, u) => sum + (u.totalXpLifetime || 0), 0);
    const avgXp = teamUsers.length > 0 ? Math.round(totalXp / teamUsers.length) : 0;
    return { totalXp, avgXp };
  }

  // Point Events
  async getPointEvents(userId: string, limit = 50): Promise<PointEvent[]> {
    return await db!.select().from(pointEvents)
      .where(eq(pointEvents.userId, userId))
      .orderBy(desc(pointEvents.createdAt))
      .limit(limit);
  }

  async createPointEvent(event: InsertPointEvent): Promise<PointEvent> {
    const id = randomUUID();
    const pointEvent: PointEvent = {
      id,
      userId: event.userId,
      managerId: event.managerId,
      amount: event.amount,
      reason: event.reason,
      metadata: event.metadata ?? null,
      createdAt: new Date(),
    };
    await db!.insert(pointEvents).values(pointEvent);
    return pointEvent;
  }

  async awardPoints(userId: string, managerId: string, amount: number, reason: string): Promise<{ user: User; event: PointEvent; leveledUp: boolean }> {
    const user = await this.getUser(userId);
    if (!user) {
      throw new Error(`User ${userId} not found`);
    }

    const event = await this.createPointEvent({
      userId,
      managerId,
      amount,
      reason,
    });

    // House Points are for rewards/bonuses only - they do NOT affect career progression
    // Career progression is driven by XP from tutorials and skill completions
    const lifetimePoints = (user.lifetimePoints || 0) + amount;

    const updatedUser = await this.updateUser(userId, {
      lifetimePoints,
    });

    return {
      user: updatedUser!,
      event,
      leveledUp: false, // House Points never cause level ups - only XP does
    };
  }

  // Tutorials
  async getAllTutorials(companyId?: string): Promise<Tutorial[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return await db!.select().from(tutorials).where(eq(tutorials.companyId, companyId));
  }

  async getTutorial(id: string): Promise<Tutorial | undefined> {
    const result = await db!.select().from(tutorials).where(eq(tutorials.id, id));
    return result[0];
  }

  async createTutorial(tutorial: InsertTutorial): Promise<Tutorial> {
    const id = randomUUID();
    const newTutorial: Tutorial = {
      id,
      title: tutorial.title,
      description: tutorial.description,
      youtubeUrl: tutorial.youtubeUrl || null,
      xpReward: tutorial.xpReward || 50,
      category: tutorial.category || "general",
      skillTreeId: tutorial.skillTreeId || null,
      createdBy: tutorial.createdBy,
      createdAt: new Date(),
    };
    await db!.insert(tutorials).values(newTutorial);
    return newTutorial;
  }

  // Tutorial Requirements
  async getTutorialRequirements(teamId?: string): Promise<TutorialRequirement[]> {
    if (teamId) {
      return await db!.select().from(tutorialRequirements)
        .where(or(eq(tutorialRequirements.teamId, teamId), isNull(tutorialRequirements.teamId)));
    }
    return await db!.select().from(tutorialRequirements);
  }

  async createTutorialRequirement(req: InsertTutorialRequirement): Promise<TutorialRequirement> {
    const id = randomUUID();
    const requirement: TutorialRequirement = {
      id,
      tutorialId: req.tutorialId,
      teamId: req.teamId || null,
      isMandatory: req.isMandatory || false,
      requiredRank: req.requiredRank || null,
      requiredLevel: req.requiredLevel ?? null,
      assignedBy: req.assignedBy,
      createdAt: new Date(),
    };
    await db!.insert(tutorialRequirements).values(requirement);
    return requirement;
  }

  async updateTutorialRequirement(id: string, updates: Partial<TutorialRequirement>): Promise<TutorialRequirement | undefined> {
    const existing = await db!.select().from(tutorialRequirements).where(eq(tutorialRequirements.id, id));
    if (existing.length === 0) return undefined;
    const { id: _, ...updateFields } = updates;
    await db!.update(tutorialRequirements).set(updateFields).where(eq(tutorialRequirements.id, id));
    return { ...existing[0], ...updates };
  }

  async deleteTutorialRequirement(id: string): Promise<boolean> {
    await db!.delete(tutorialRequirements).where(eq(tutorialRequirements.id, id));
    return true;
  }

  // Teams & Departments
  async getAllTeams(companyId?: string): Promise<Team[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return await db!.select().from(teams).where(eq(teams.companyId, companyId));
  }

  async getTeam(id: string): Promise<Team | undefined> {
    const result = await db!.select().from(teams).where(eq(teams.id, id));
    return result[0];
  }

  async getAllDepartments(tenantId?: string): Promise<Department[]> {
    // Security: require tenantId for tenant data
    if (!tenantId) return [];
    return await db!.select().from(departments).where(eq(departments.tenantId, tenantId));
  }

  async getDepartment(id: string): Promise<Department | undefined> {
    const result = await db!.select().from(departments).where(eq(departments.id, id));
    return result[0];
  }

  async getDepartmentByName(name: string, tenantId: string): Promise<Department | undefined> {
    const result = await db!.select().from(departments)
      .where(and(eq(departments.name, name), eq(departments.tenantId, tenantId)));
    return result[0];
  }

  async createDepartment(dept: InsertDepartment): Promise<Department> {
    const id = randomUUID();
    const newDepartment: Department = {
      id,
      name: dept.name,
      description: dept.description || null,
      tenantId: dept.tenantId,
      createdAt: new Date(),
    };
    await db!.insert(departments).values(newDepartment);
    return newDepartment;
  }

  async updateDepartment(id: string, data: Partial<InsertDepartment>): Promise<Department | undefined> {
    const existing = await db!.select().from(departments).where(eq(departments.id, id));
    if (existing.length === 0) return undefined;
    const { ...updateFields } = data;
    await db!.update(departments).set(updateFields).where(eq(departments.id, id));
    return { ...existing[0], ...data };
  }

  async deleteDepartment(id: string): Promise<boolean> {
    await db!.delete(departments).where(eq(departments.id, id));
    return true;
  }

  // Reward Requests
  async getRewardRequests(status?: string, companyId?: string): Promise<RewardRequest[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    
    const conditions: any[] = [eq(rewardRequests.companyId, companyId)];
    if (status) conditions.push(eq(rewardRequests.status, status));
    
    return await db!.select().from(rewardRequests)
      .where(and(...conditions))
      .orderBy(desc(rewardRequests.createdAt));
  }

  async getTeamRewardRequests(teamId: string, status?: string, companyId?: string): Promise<RewardRequest[]> {
    const teamUsers = await this.getUsersByTeam(teamId);
    const userIds = teamUsers.map(u => u.id);
    
    let allRequests = await db!.select().from(rewardRequests);
    allRequests = allRequests.filter(r => userIds.includes(r.userId));
    
    if (status) {
      allRequests = allRequests.filter(r => r.status === status);
    }
    if (companyId) {
      allRequests = allRequests.filter(r => r.companyId === companyId);
    }
    return allRequests;
  }

  async updateRewardRequest(id: string, updates: Partial<RewardRequest>): Promise<RewardRequest | undefined> {
    const existing = await db!.select().from(rewardRequests).where(eq(rewardRequests.id, id));
    if (existing.length === 0) return undefined;
    
    const updateData: Partial<RewardRequest> = { ...updates };
    if (updates.status === "approved" || updates.status === "denied") {
      updateData.resolvedAt = new Date();
    }
    
    const { id: _, ...updateFields } = updateData;
    await db!.update(rewardRequests).set(updateFields).where(eq(rewardRequests.id, id));
    return { ...existing[0], ...updateData };
  }

  // XP Rules
  async getAllXpRules(companyId?: string): Promise<XpRule[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return await db!.select().from(xpRules).where(eq(xpRules.companyId, companyId));
  }

  async getXpRule(id: string): Promise<XpRule | undefined> {
    const result = await db!.select().from(xpRules).where(eq(xpRules.id, id));
    return result[0];
  }

  async createXpRule(rule: InsertXpRule): Promise<XpRule> {
    const id = randomUUID();
    const newRule: XpRule = {
      id,
      name: rule.name,
      description: rule.description,
      xpAmount: rule.xpAmount,
      source: rule.source,
      teamId: rule.teamId || null,
      createdBy: rule.createdBy,
      createdAt: new Date(),
    };
    await db!.insert(xpRules).values(newRule);
    return newRule;
  }

  async updateXpRule(id: string, updates: Partial<XpRule>): Promise<XpRule | undefined> {
    const existing = await db!.select().from(xpRules).where(eq(xpRules.id, id));
    if (existing.length === 0) return undefined;
    const { id: _, ...updateFields } = updates;
    await db!.update(xpRules).set(updateFields).where(eq(xpRules.id, id));
    return { ...existing[0], ...updates };
  }

  async deleteXpRule(id: string): Promise<boolean> {
    await db!.delete(xpRules).where(eq(xpRules.id, id));
    return true;
  }

  // User Settings
  async getUserSettings(userId: string): Promise<UserSettings | undefined> {
    const result = await db!.select().from(userSettings).where(eq(userSettings.userId, userId));
    return result[0];
  }

  async updateUserSettings(userId: string, settings: Partial<InsertUserSettings>): Promise<UserSettings> {
    const existing = await this.getUserSettings(userId);
    
    if (existing) {
      const { userId: _, ...updateFields } = settings;
      await db!.update(userSettings).set(updateFields).where(eq(userSettings.userId, userId));
      return { ...existing, ...settings } as UserSettings;
    } else {
      const id = randomUUID();
      const newSettings: UserSettings = {
        id,
        userId,
        theme: settings.theme || "light",
        emailNotifications: settings.emailNotifications ?? true,
        pushNotifications: settings.pushNotifications ?? true,
        showXpInLeaderboard: settings.showXpInLeaderboard ?? true,
        dailyGoalXp: settings.dailyGoalXp ?? 100,
        teamNotifications: settings.teamNotifications ?? true,
        approvalNotifications: settings.approvalNotifications ?? true,
        auditLogNotifications: settings.auditLogNotifications ?? true,
        integrationAlerts: settings.integrationAlerts ?? true,
      };
      await db!.insert(userSettings).values(newSettings);
      return newSettings;
    }
  }

  // Point Approvals
  async getPointApprovals(status?: string, companyId?: string): Promise<PointApproval[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    
    const conditions: any[] = [eq(pointApprovals.companyId, companyId)];
    if (status) conditions.push(eq(pointApprovals.status, status));
    
    return await db!.select().from(pointApprovals)
      .where(and(...conditions))
      .orderBy(desc(pointApprovals.createdAt));
  }

  async createPointApproval(approval: InsertPointApproval): Promise<PointApproval> {
    const id = randomUUID();
    const pointApproval: PointApproval = {
      id,
      companyId: approval.companyId || null,
      userId: approval.userId,
      managerId: approval.managerId,
      amount: approval.amount,
      reason: approval.reason,
      status: approval.status || "pending",
      approvedBy: null,
      createdAt: new Date(),
      resolvedAt: null,
    };
    await db!.insert(pointApprovals).values(pointApproval);
    return pointApproval;
  }

  async updatePointApproval(id: string, updates: Partial<PointApproval>): Promise<PointApproval | undefined> {
    const existing = await db!.select().from(pointApprovals).where(eq(pointApprovals.id, id));
    if (existing.length === 0) return undefined;
    const { id: _, ...updateFields } = updates;
    await db!.update(pointApprovals).set(updateFields).where(eq(pointApprovals.id, id));
    return { ...existing[0], ...updates };
  }

  async getManagerDailyPointsGiven(managerId: string, date: Date, type?: 'award' | 'deduct'): Promise<number> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const events = await db!.select().from(pointEvents)
      .where(and(
        eq(pointEvents.managerId, managerId),
        gte(pointEvents.createdAt, startOfDay),
        lte(pointEvents.createdAt, endOfDay)
      ));

    const filteredEvents = events.filter(e => {
      if (type === 'award') return e.amount > 0;
      if (type === 'deduct') return e.amount < 0;
      return true;
    });

    return filteredEvents.reduce((sum, e) => sum + Math.abs(e.amount), 0);
  }

  // Leaderboard
  async getLeaderboard(teamId?: string, limit = 10, companyId?: string): Promise<User[]> {
    const conditions: any[] = [eq(users.role, "employee")];
    if (teamId) conditions.push(eq(users.teamId, teamId));
    if (companyId) conditions.push(eq(users.companyId, companyId));
    
    return await db!.select().from(users)
      .where(and(...conditions))
      .orderBy(desc(users.lifetimePoints))
      .limit(limit);
  }

  // Houses
  async getHouses(roleScope?: string, companyId?: string): Promise<House[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    
    let conditions: any[] = [eq(houses.companyId, companyId)];
    if (roleScope) {
      conditions.push(eq(houses.roleScope, roleScope));
    }
    
    const result = await db!.select().from(houses).where(and(...conditions));
    return result.sort((a, b) => a.name.localeCompare(b.name));
  }

  async getHouse(id: string): Promise<House | undefined> {
    const result = await db!.select().from(houses).where(eq(houses.id, id));
    return result[0];
  }

  async createHouse(house: InsertHouse): Promise<House> {
    const id = randomUUID();
    const newHouse: House = {
      id,
      companyId: house.companyId,
      name: house.name,
      roleScope: house.roleScope,
      description: house.description || null,
      color: house.color || "blue",
      icon: house.icon || "users",
      headOfHouseId: house.headOfHouseId || null,
      createdBy: house.createdBy!,
      createdAt: new Date(),
    };
    await db!.insert(houses).values(newHouse);
    return newHouse;
  }

  async updateHouse(id: string, updates: Partial<House>): Promise<House | undefined> {
    const existing = await this.getHouse(id);
    if (!existing) return undefined;
    const { id: _, ...updateFields } = updates;
    await db!.update(houses).set(updateFields).where(eq(houses.id, id));
    return { ...existing, ...updates };
  }

  async deleteHouse(id: string): Promise<boolean> {
    await db!.delete(houseMembers).where(eq(houseMembers.houseId, id));
    await db!.delete(houses).where(eq(houses.id, id));
    return true;
  }

  async getHouseMembers(houseId: string): Promise<HouseMember[]> {
    return await db!.select().from(houseMembers).where(eq(houseMembers.houseId, houseId));
  }

  async getUserHouse(userId: string, roleScope: string): Promise<House | undefined> {
    const memberships = await db!.select().from(houseMembers).where(eq(houseMembers.userId, userId));
    for (const membership of memberships) {
      const house = await this.getHouse(membership.houseId);
      if (house && house.roleScope === roleScope) {
        return house;
      }
    }
    return undefined;
  }

  async assignUserToHouse(houseId: string, userId: string, assignedBy: string): Promise<HouseMember> {
    const house = await this.getHouse(houseId);
    if (!house) throw new Error("House not found");

    const userMemberships = await db!.select().from(houseMembers).where(eq(houseMembers.userId, userId));
    for (const membership of userMemberships) {
      const memberHouse = await this.getHouse(membership.houseId);
      if (memberHouse && memberHouse.roleScope === house.roleScope) {
        await db!.delete(houseMembers).where(eq(houseMembers.id, membership.id));
      }
    }

    const id = randomUUID();
    const member: HouseMember = {
      id,
      houseId,
      userId,
      assignedBy,
      assignedAt: new Date(),
    };
    await db!.insert(houseMembers).values(member);
    return member;
  }

  async removeUserFromHouse(houseId: string, userId: string): Promise<boolean> {
    const memberships = await db!.select().from(houseMembers)
      .where(and(eq(houseMembers.houseId, houseId), eq(houseMembers.userId, userId)));
    if (memberships.length > 0) {
      await db!.delete(houseMembers).where(eq(houseMembers.id, memberships[0].id));
      return true;
    }
    return false;
  }

  async getHouseLeaderboard(roleScope?: string, companyId?: string): Promise<{ house: House; totalPoints: number; memberCount: number }[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    
    // Get all houses filtered by roleScope and companyId
    const allHouses = await this.getHouses(roleScope, companyId);
    if (allHouses.length === 0) return [];

    // Get all members and users in batch queries to avoid N+1
    const allMembers = await db!.select().from(houseMembers);
    const allUsers = await db!.select().from(users);
    
    // Create a lookup map for users
    const userMap = new Map(allUsers.map(u => [u.id, u]));
    
    // Aggregate points for each house
    const leaderboard = allHouses.map(house => {
      const members = allMembers.filter(m => m.houseId === house.id);
      const totalPoints = members.reduce((sum, member) => {
        const user = userMap.get(member.userId);
        return sum + (user?.lifetimePoints || 0);
      }, 0);
      
      return {
        house,
        totalPoints,
        memberCount: members.length,
      };
    });
    
    return leaderboard.sort((a, b) => b.totalPoints - a.totalPoints);
  }

  async getHouseCupDeadline(): Promise<{ deadline: Date; updatedBy: string | null }> {
    const result = await db!.select().from(houseCupSettings).orderBy(desc(houseCupSettings.updatedAt)).limit(1);
    if (result.length > 0) {
      return { deadline: result[0].deadline, updatedBy: result[0].updatedBy };
    }
    const currentYear = new Date().getFullYear();
    const defaultDeadline = new Date(currentYear, 10, 30, 23, 59, 59);
    return { deadline: defaultDeadline, updatedBy: null };
  }

  async setHouseCupDeadline(deadline: Date, updatedBy: string): Promise<HouseCupSettings> {
    const existing = await db!.select().from(houseCupSettings).limit(1);
    if (existing.length > 0) {
      await db!.update(houseCupSettings).set({ deadline, updatedBy, updatedAt: new Date() }).where(eq(houseCupSettings.id, existing[0].id));
      return { ...existing[0], deadline, updatedBy, updatedAt: new Date() };
    }
    const id = randomUUID();
    const newSetting: HouseCupSettings = { id, deadline, updatedBy, updatedAt: new Date() };
    await db!.insert(houseCupSettings).values(newSetting);
    return newSetting;
  }

  async getHouseTopMembers(houseId: string, limit: number = 3): Promise<{ userId: string; displayName: string; avatar: string | null; lifetimePoints: number }[]> {
    const members = await db!.select().from(houseMembers).where(eq(houseMembers.houseId, houseId));
    if (members.length === 0) return [];
    
    const userIds = members.map(m => m.userId);
    const memberUsers = await db!.select().from(users).where(inArray(users.id, userIds)).orderBy(desc(users.lifetimePoints)).limit(limit);
    
    return memberUsers.map(u => ({
      userId: u.id,
      displayName: u.displayName,
      avatar: u.avatar,
      lifetimePoints: u.lifetimePoints,
    }));
  }

  async getHousePointActivity(houseId: string, limit: number = 10): Promise<{ event: PointEvent; user: { displayName: string; avatar: string | null } }[]> {
    const members = await db!.select().from(houseMembers).where(eq(houseMembers.houseId, houseId));
    if (members.length === 0) return [];
    
    const userIds = members.map(m => m.userId);
    const events = await db!.select().from(pointEvents).where(inArray(pointEvents.userId, userIds)).orderBy(desc(pointEvents.createdAt)).limit(limit);
    
    const userMap = new Map<string, { displayName: string; avatar: string | null }>();
    const memberUsers = await db!.select().from(users).where(inArray(users.id, userIds));
    for (const u of memberUsers) {
      userMap.set(u.id, { displayName: u.displayName, avatar: u.avatar });
    }
    
    return events.map(event => ({
      event,
      user: userMap.get(event.userId) || { displayName: "Unknown", avatar: null },
    }));
  }

  // Assignments
  async createAssignment(assignment: InsertAssignment): Promise<Assignment> {
    const id = randomUUID();
    const newAssignment: Assignment = {
      id,
      title: assignment.title,
      description: assignment.description,
      category: assignment.category,
      difficulty: assignment.difficulty || "beginner",
      duration: assignment.duration || 30,
      xpReward: assignment.xpReward || 100,
      passingScore: assignment.passingScore || 70,
      linkedTutorialId: assignment.linkedTutorialId || null,
      status: assignment.status || "draft",
      createdBy: assignment.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await db!.insert(assignments).values(newAssignment);
    return newAssignment;
  }

  async getAssignment(id: string): Promise<Assignment | undefined> {
    const result = await db!.select().from(assignments).where(eq(assignments.id, id));
    return result[0];
  }

  async getAssignments(): Promise<Assignment[]> {
    return await db!.select().from(assignments).orderBy(desc(assignments.createdAt));
  }

  async getAssignmentsByCreator(creatorId: string): Promise<Assignment[]> {
    return await db!.select().from(assignments)
      .where(eq(assignments.createdBy, creatorId))
      .orderBy(desc(assignments.createdAt));
  }

  async updateAssignment(id: string, updates: Partial<InsertAssignment>): Promise<Assignment | undefined> {
    const existing = await this.getAssignment(id);
    if (!existing) return undefined;
    const updateData = { ...updates, updatedAt: new Date() };
    await db!.update(assignments).set(updateData).where(eq(assignments.id, id));
    return { ...existing, ...updateData } as Assignment;
  }

  async deleteAssignment(id: string): Promise<boolean> {
    await db!.delete(assignmentQuestions).where(eq(assignmentQuestions.assignmentId, id));
    await db!.delete(assignmentAssignees).where(eq(assignmentAssignees.assignmentId, id));
    await db!.delete(assignments).where(eq(assignments.id, id));
    return true;
  }

  // Assignment Questions
  async createAssignmentQuestion(question: InsertAssignmentQuestion): Promise<AssignmentQuestion> {
    const id = randomUUID();
    const newQuestion: AssignmentQuestion = {
      id,
      assignmentId: question.assignmentId,
      questionText: question.questionText,
      questionType: question.questionType || "multiple_choice",
      options: question.options || null,
      correctAnswer: question.correctAnswer,
      orderIndex: question.orderIndex || 0,
      createdAt: new Date(),
    };
    await db!.insert(assignmentQuestions).values(newQuestion);
    return newQuestion;
  }

  async getAssignmentQuestions(assignmentId: string): Promise<AssignmentQuestion[]> {
    const questions = await db!.select().from(assignmentQuestions)
      .where(eq(assignmentQuestions.assignmentId, assignmentId));
    return questions.sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
  }

  async updateAssignmentQuestion(id: string, updates: Partial<InsertAssignmentQuestion>): Promise<AssignmentQuestion | undefined> {
    const existing = await db!.select().from(assignmentQuestions).where(eq(assignmentQuestions.id, id));
    if (existing.length === 0) return undefined;
    const { id: _, ...updateFields } = updates as any;
    await db!.update(assignmentQuestions).set(updateFields).where(eq(assignmentQuestions.id, id));
    return { ...existing[0], ...updates } as AssignmentQuestion;
  }

  async deleteAssignmentQuestion(id: string): Promise<boolean> {
    await db!.delete(assignmentQuestions).where(eq(assignmentQuestions.id, id));
    return true;
  }

  // Assignment Assignees
  async assignUserToAssignment(assignee: InsertAssignmentAssignee): Promise<AssignmentAssignee> {
    const id = randomUUID();
    const newAssignee: AssignmentAssignee = {
      id,
      assignmentId: assignee.assignmentId,
      userId: assignee.userId,
      status: assignee.status || "pending",
      score: assignee.score ?? null,
      startedAt: assignee.startedAt || null,
      completedAt: assignee.completedAt || null,
      assignedBy: assignee.assignedBy,
      assignedAt: new Date(),
    };
    await db!.insert(assignmentAssignees).values(newAssignee);
    return newAssignee;
  }

  async getAssignmentAssignees(assignmentId: string): Promise<AssignmentAssignee[]> {
    return await db!.select().from(assignmentAssignees)
      .where(eq(assignmentAssignees.assignmentId, assignmentId));
  }

  async getUserAssignments(userId: string): Promise<AssignmentAssignee[]> {
    return await db!.select().from(assignmentAssignees)
      .where(eq(assignmentAssignees.userId, userId))
      .orderBy(desc(assignmentAssignees.assignedAt));
  }

  async getAssignmentAssignee(assignmentId: string, userId: string): Promise<AssignmentAssignee | undefined> {
    const result = await db!.select().from(assignmentAssignees)
      .where(and(
        eq(assignmentAssignees.assignmentId, assignmentId),
        eq(assignmentAssignees.userId, userId)
      ));
    return result[0];
  }

  async updateAssignmentProgress(id: string, updates: { status?: string; score?: number; startedAt?: Date; completedAt?: Date }): Promise<AssignmentAssignee | undefined> {
    const existing = await db!.select().from(assignmentAssignees).where(eq(assignmentAssignees.id, id));
    if (existing.length === 0) return undefined;
    await db!.update(assignmentAssignees).set(updates).where(eq(assignmentAssignees.id, id));
    return { ...existing[0], ...updates } as AssignmentAssignee;
  }

  // Career Templates
  async getCareerTemplates(companyId?: string): Promise<CareerTemplate[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return await db!.select().from(careerTemplates).where(eq(careerTemplates.companyId, companyId)).orderBy(desc(careerTemplates.createdAt));
  }

  async getCareerTemplate(id: string): Promise<CareerTemplate | undefined> {
    const result = await db!.select().from(careerTemplates).where(eq(careerTemplates.id, id));
    return result[0];
  }

  async createCareerTemplate(template: InsertCareerTemplate): Promise<CareerTemplate> {
    const newTemplate: CareerTemplate = {
      id: randomUUID(),
      companyId: template.companyId,
      name: template.name,
      description: template.description ?? null,
      ranks: template.ranks,
      status: template.status ?? "draft",
      createdBy: template.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await db!.insert(careerTemplates).values(newTemplate);
    return newTemplate;
  }

  async updateCareerTemplate(id: string, updates: Partial<InsertCareerTemplate>): Promise<CareerTemplate | undefined> {
    const existing = await db!.select().from(careerTemplates).where(eq(careerTemplates.id, id));
    if (existing.length === 0) return undefined;
    const updateData = { ...updates, updatedAt: new Date() };
    await db!.update(careerTemplates).set(updateData).where(eq(careerTemplates.id, id));
    return { ...existing[0], ...updateData } as CareerTemplate;
  }

  async deleteCareerTemplate(id: string): Promise<boolean> {
    const result = await db!.delete(careerTemplates).where(eq(careerTemplates.id, id));
    return true;
  }

  // Manager Career Tracks
  async getManagerCareerTracks(companyId?: string): Promise<ManagerCareerTrack[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return await db!.select().from(managerCareerTracks).where(eq(managerCareerTracks.companyId, companyId)).orderBy(desc(managerCareerTracks.createdAt));
  }

  async getManagerCareerTrack(id: string): Promise<ManagerCareerTrack | undefined> {
    const result = await db!.select().from(managerCareerTracks).where(eq(managerCareerTracks.id, id));
    return result[0];
  }

  async getDefaultManagerCareerTrack(): Promise<ManagerCareerTrack | undefined> {
    const result = await db!.select().from(managerCareerTracks).where(eq(managerCareerTracks.isDefault, true)).limit(1);
    return result[0];
  }

  async createManagerCareerTrack(track: InsertManagerCareerTrack): Promise<ManagerCareerTrack> {
    const newTrack: ManagerCareerTrack = {
      id: randomUUID(),
      name: track.name,
      description: track.description ?? null,
      departmentId: track.departmentId ?? null,
      ranks: track.ranks,
      isDefault: track.isDefault ?? false,
      status: track.status ?? "active",
      createdBy: track.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await db!.insert(managerCareerTracks).values(newTrack);
    return newTrack;
  }

  async updateManagerCareerTrack(id: string, updates: Partial<InsertManagerCareerTrack>): Promise<ManagerCareerTrack | undefined> {
    const existing = await db!.select().from(managerCareerTracks).where(eq(managerCareerTracks.id, id));
    if (existing.length === 0) return undefined;
    const updateData = { ...updates, updatedAt: new Date() };
    await db!.update(managerCareerTracks).set(updateData).where(eq(managerCareerTracks.id, id));
    return { ...existing[0], ...updateData } as ManagerCareerTrack;
  }

  async deleteManagerCareerTrack(id: string): Promise<boolean> {
    await db!.delete(managerCareerTracks).where(eq(managerCareerTracks.id, id));
    return true;
  }

  // Custom Skills
  async getCustomSkills(departmentId: string, pathId: string): Promise<CustomSkill[]> {
    return await db!.select().from(customSkills)
      .where(and(eq(customSkills.departmentId, departmentId), eq(customSkills.pathId, pathId)))
      .orderBy(customSkills.tier, customSkills.orderIndex);
  }

  async getAllCustomSkills(companyId?: string): Promise<CustomSkill[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return await db!.select().from(customSkills).where(eq(customSkills.companyId, companyId)).orderBy(customSkills.tier, customSkills.orderIndex);
  }

  async createCustomSkill(skill: InsertCustomSkill): Promise<CustomSkill> {
    const newSkill: CustomSkill = {
      id: randomUUID(),
      departmentId: skill.departmentId,
      pathId: skill.pathId,
      tier: skill.tier,
      name: skill.name,
      description: skill.description,
      xpReward: skill.xpReward ?? 50,
      xpRequired: skill.xpRequired ?? 0,
      orderIndex: skill.orderIndex ?? 0,
      createdBy: skill.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await db!.insert(customSkills).values(newSkill);
    return newSkill;
  }

  async updateCustomSkill(id: string, updates: Partial<InsertCustomSkill>): Promise<CustomSkill | undefined> {
    const existing = await db!.select().from(customSkills).where(eq(customSkills.id, id));
    if (existing.length === 0) return undefined;
    const updateData = { ...updates, updatedAt: new Date() };
    await db!.update(customSkills).set(updateData).where(eq(customSkills.id, id));
    return { ...existing[0], ...updateData } as CustomSkill;
  }

  async deleteCustomSkill(id: string): Promise<boolean> {
    await db!.delete(customSkills).where(eq(customSkills.id, id));
    return true;
  }

  // Skill Tutorials
  async getAllSkillTutorials(companyId?: string): Promise<SkillTutorial[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    // Include tutorials with matching companyId OR empty companyId (legacy/global tutorials)
    return await db!.select().from(skillTutorials).where(
      or(eq(skillTutorials.companyId, companyId), eq(skillTutorials.companyId, ""))
    );
  }

  async getSkillTutorial(skillId: string): Promise<SkillTutorial | undefined> {
    const result = await db!.select().from(skillTutorials).where(eq(skillTutorials.skillId, skillId));
    return result[0];
  }

  async upsertSkillTutorial(data: InsertSkillTutorial): Promise<SkillTutorial> {
    const existing = await this.getSkillTutorial(data.skillId);
    if (existing) {
      await db!.update(skillTutorials)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(skillTutorials.skillId, data.skillId));
      return { ...existing, ...data, updatedAt: new Date() };
    } else {
      const newTutorial: SkillTutorial = {
        id: randomUUID(),
        companyId: data.companyId || "",
        skillId: data.skillId,
        tutorialUrl: data.tutorialUrl || null,
        tutorialTitle: data.tutorialTitle || null,
        videoUrl: data.videoUrl || null,
        passingScore: data.passingScore ?? 100,
        updatedBy: data.updatedBy || null,
        updatedAt: new Date(),
      };
      await db!.insert(skillTutorials).values(newTutorial);
      return newTutorial;
    }
  }

  async updateSkillTutorialVideo(skillId: string, videoUrl: string): Promise<SkillTutorial | undefined> {
    const [result] = await db!.update(skillTutorials)
      .set({ videoUrl, updatedAt: new Date() })
      .where(eq(skillTutorials.skillId, skillId))
      .returning();
    return result;
  }

  async updateSkillTutorialPassingScore(skillId: string, passingScore: number): Promise<SkillTutorial | undefined> {
    const [result] = await db!.update(skillTutorials)
      .set({ passingScore, updatedAt: new Date() })
      .where(eq(skillTutorials.skillId, skillId))
      .returning();
    return result;
  }

  async getSkillQuizQuestions(skillId: string): Promise<(SkillQuizQuestion & { answers: SkillQuizAnswer[] })[]> {
    const questions = await db!.select().from(skillQuizQuestions)
      .where(eq(skillQuizQuestions.skillId, skillId))
      .orderBy(skillQuizQuestions.orderIndex);
    
    const result = await Promise.all(questions.map(async (q) => {
      const answers = await db!.select().from(skillQuizAnswers)
        .where(eq(skillQuizAnswers.questionId, q.id))
        .orderBy(skillQuizAnswers.orderIndex);
      return { ...q, answers };
    }));
    return result;
  }

  async upsertSkillQuizQuestion(question: InsertSkillQuizQuestion): Promise<SkillQuizQuestion> {
    const [result] = await db!.insert(skillQuizQuestions).values({
      id: randomUUID(),
      ...question
    }).returning();
    return result;
  }

  async deleteSkillQuizQuestion(questionId: string): Promise<boolean> {
    await db!.delete(skillQuizAnswers).where(eq(skillQuizAnswers.questionId, questionId));
    await db!.delete(skillQuizQuestions).where(eq(skillQuizQuestions.id, questionId));
    return true;
  }

  async getSkillQuizAnswers(questionId: string): Promise<SkillQuizAnswer[]> {
    return db!.select().from(skillQuizAnswers)
      .where(eq(skillQuizAnswers.questionId, questionId))
      .orderBy(skillQuizAnswers.orderIndex);
  }

  async upsertSkillQuizAnswer(answer: InsertSkillQuizAnswer): Promise<SkillQuizAnswer> {
    const [result] = await db!.insert(skillQuizAnswers).values({
      id: randomUUID(),
      ...answer
    }).returning();
    return result;
  }

  async deleteSkillQuizAnswer(answerId: string): Promise<boolean> {
    await db!.delete(skillQuizAnswers).where(eq(skillQuizAnswers.id, answerId));
    return true;
  }

  async getSkillCompletion(userId: string, skillId: string): Promise<SkillCompletion | undefined> {
    const [result] = await db!.select().from(skillCompletions)
      .where(and(
        eq(skillCompletions.userId, userId),
        eq(skillCompletions.skillId, skillId)
      ))
      .orderBy(desc(skillCompletions.completedAt))
      .limit(1);
    return result;
  }

  async getAllSkillCompletions(userId: string): Promise<SkillCompletion[]> {
    return db!.select().from(skillCompletions)
      .where(eq(skillCompletions.userId, userId));
  }

  async createSkillCompletion(completion: InsertSkillCompletion): Promise<SkillCompletion> {
    const [result] = await db!.insert(skillCompletions).values({
      id: randomUUID(),
      ...completion
    }).returning();
    return result;
  }

  async updateSkillCompletion(id: string, updates: Partial<SkillCompletion>): Promise<SkillCompletion | undefined> {
    const [result] = await db!.update(skillCompletions)
      .set(updates)
      .where(eq(skillCompletions.id, id))
      .returning();
    return result;
  }

  // Tutorial Project Assets
  async getTutorialProjectAsset(skillId: string, companyId: string): Promise<TutorialProjectAsset | undefined> {
    const [result] = await db!.select().from(tutorialProjectAssets)
      .where(and(
        eq(tutorialProjectAssets.skillId, skillId),
        eq(tutorialProjectAssets.companyId, companyId)
      ));
    return result;
  }

  async createTutorialProjectAsset(asset: InsertTutorialProjectAsset): Promise<TutorialProjectAsset> {
    const [result] = await db!.insert(tutorialProjectAssets).values({
      id: randomUUID(),
      ...asset
    }).returning();
    return result;
  }

  async updateTutorialProjectAsset(id: string, updates: Partial<InsertTutorialProjectAsset>): Promise<TutorialProjectAsset | undefined> {
    const [result] = await db!.update(tutorialProjectAssets)
      .set(updates)
      .where(eq(tutorialProjectAssets.id, id))
      .returning();
    return result;
  }

  async deleteTutorialProjectAsset(skillId: string, companyId: string): Promise<boolean> {
    await db!.delete(tutorialProjectAssets)
      .where(and(
        eq(tutorialProjectAssets.skillId, skillId),
        eq(tutorialProjectAssets.companyId, companyId)
      ));
    return true;
  }

  // Tutorial Project Submissions
  async getTutorialProjectSubmission(userId: string, skillId: string): Promise<TutorialProjectSubmission | undefined> {
    const [result] = await db!.select().from(tutorialProjectSubmissions)
      .where(and(
        eq(tutorialProjectSubmissions.userId, userId),
        eq(tutorialProjectSubmissions.skillId, skillId)
      ));
    return result;
  }

  async getTutorialProjectSubmissionsBySkill(skillId: string, companyId: string): Promise<TutorialProjectSubmission[]> {
    return db!.select().from(tutorialProjectSubmissions)
      .where(and(
        eq(tutorialProjectSubmissions.skillId, skillId),
        eq(tutorialProjectSubmissions.companyId, companyId)
      ));
  }

  async getPendingProjectSubmissions(companyId: string): Promise<TutorialProjectSubmission[]> {
    return db!.select().from(tutorialProjectSubmissions)
      .where(and(
        eq(tutorialProjectSubmissions.companyId, companyId),
        eq(tutorialProjectSubmissions.status, "pending")
      ));
  }

  async createTutorialProjectSubmission(submission: InsertTutorialProjectSubmission): Promise<TutorialProjectSubmission> {
    const [result] = await db!.insert(tutorialProjectSubmissions).values({
      id: randomUUID(),
      ...submission
    }).returning();
    return result;
  }

  async updateTutorialProjectSubmission(id: string, updates: Partial<TutorialProjectSubmission>): Promise<TutorialProjectSubmission | undefined> {
    const [result] = await db!.update(tutorialProjectSubmissions)
      .set(updates)
      .where(eq(tutorialProjectSubmissions.id, id))
      .returning();
    return result;
  }

  async getAllTutorialProjectSubmissions(userId: string): Promise<TutorialProjectSubmission[]> {
    return db!.select().from(tutorialProjectSubmissions)
      .where(eq(tutorialProjectSubmissions.userId, userId));
  }

  // Company Deletion Schedule
  async getCompanyDeletionSchedule(tenantId: string): Promise<CompanyDeletionSchedule | undefined> {
    const result = await db!.select().from(companyDeletionSchedule)
      .where(and(
        eq(companyDeletionSchedule.tenantId, tenantId),
        eq(companyDeletionSchedule.status, "pending")
      ))
      .orderBy(desc(companyDeletionSchedule.scheduledAt))
      .limit(1);
    return result[0];
  }

  async scheduleCompanyDeletion(schedule: InsertCompanyDeletionSchedule): Promise<CompanyDeletionSchedule> {
    const id = randomUUID();
    const newSchedule: CompanyDeletionSchedule = {
      id,
      tenantId: schedule.tenantId,
      scheduledBy: schedule.scheduledBy,
      scheduledAt: new Date(),
      deletionDate: schedule.deletionDate,
      status: "pending",
      cancelledAt: null,
      cancelledBy: null,
    };
    await db!.insert(companyDeletionSchedule).values(newSchedule);
    return newSchedule;
  }

  async cancelCompanyDeletion(id: string, cancelledBy: string): Promise<CompanyDeletionSchedule | undefined> {
    const existing = await db!.select().from(companyDeletionSchedule).where(eq(companyDeletionSchedule.id, id));
    if (existing.length === 0) return undefined;
    const updates = {
      status: "cancelled",
      cancelledAt: new Date(),
      cancelledBy,
    };
    await db!.update(companyDeletionSchedule).set(updates).where(eq(companyDeletionSchedule.id, id));
    return { ...existing[0], ...updates } as CompanyDeletionSchedule;
  }

  // Career Path States
  async getCareerPathStates(userId: string): Promise<CareerPathState[]> {
    return await db!.select().from(careerPathStates)
      .where(eq(careerPathStates.userId, userId))
      .orderBy(desc(careerPathStates.updatedAt));
  }

  async getActiveCareerPathState(userId: string): Promise<CareerPathState | undefined> {
    const result = await db!.select().from(careerPathStates)
      .where(and(
        eq(careerPathStates.userId, userId),
        eq(careerPathStates.isActive, true)
      ))
      .limit(1);
    return result[0];
  }

  async getCareerPathState(userId: string, departmentId: string): Promise<CareerPathState | undefined> {
    const result = await db!.select().from(careerPathStates)
      .where(and(
        eq(careerPathStates.userId, userId),
        eq(careerPathStates.departmentId, departmentId)
      ))
      .limit(1);
    return result[0];
  }

  async createCareerPathState(state: InsertCareerPathState): Promise<CareerPathState> {
    const id = randomUUID();
    const now = new Date();
    const newState: CareerPathState = {
      id,
      userId: state.userId,
      departmentId: state.departmentId,
      isActive: state.isActive ?? false,
      currentRank: state.currentRank ?? "Team Member",
      currentLevel: state.currentLevel ?? 1,
      currentPoints: state.currentPoints ?? 0,
      totalXpLifetime: state.totalXpLifetime ?? 0,
      lifetimePoints: state.lifetimePoints ?? 0,
      createdAt: now,
      updatedAt: now,
    };
    await db!.insert(careerPathStates).values(newState);
    return newState;
  }

  async updateCareerPathState(id: string, updates: Partial<CareerPathState>): Promise<CareerPathState | undefined> {
    const existing = await db!.select().from(careerPathStates).where(eq(careerPathStates.id, id));
    if (existing.length === 0) return undefined;
    const updatedData = { ...updates, updatedAt: new Date() };
    await db!.update(careerPathStates).set(updatedData).where(eq(careerPathStates.id, id));
    return { ...existing[0], ...updatedData } as CareerPathState;
  }

  async setActiveCareerPathState(userId: string, stateId: string): Promise<void> {
    // Deactivate all other states for this user
    await db!.update(careerPathStates)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(careerPathStates.userId, userId));
    // Activate the target state
    await db!.update(careerPathStates)
      .set({ isActive: true, updatedAt: new Date() })
      .where(eq(careerPathStates.id, stateId));
  }

  // Career Path State Badges
  async getCareerPathStateBadges(careerStateId: string): Promise<CareerPathStateBadge[]> {
    return await db!.select().from(careerPathStateBadges)
      .where(eq(careerPathStateBadges.careerStateId, careerStateId));
  }

  async addCareerPathStateBadge(data: InsertCareerPathStateBadge): Promise<CareerPathStateBadge> {
    const id = randomUUID();
    const newBadge: CareerPathStateBadge = {
      id,
      careerStateId: data.careerStateId,
      badgeId: data.badgeId,
      awardedBy: data.awardedBy ?? null,
      reason: data.reason ?? null,
      earnedAt: new Date(),
    };
    await db!.insert(careerPathStateBadges).values(newBadge);
    return newBadge;
  }

  // Career Path State Skills
  async getCareerPathStateSkills(careerStateId: string): Promise<CareerPathStateSkill[]> {
    return await db!.select().from(careerPathStateSkills)
      .where(eq(careerPathStateSkills.careerStateId, careerStateId));
  }

  async addCareerPathStateSkill(data: InsertCareerPathStateSkill): Promise<CareerPathStateSkill> {
    const id = randomUUID();
    const newSkill: CareerPathStateSkill = {
      id,
      careerStateId: data.careerStateId,
      skillId: data.skillId,
      quizScore: data.quizScore ?? null,
      passed: data.passed ?? false,
      xpAwarded: data.xpAwarded ?? 0,
      completedAt: new Date(),
    };
    await db!.insert(careerPathStateSkills).values(newSkill);
    return newSkill;
  }

  // Career Path Transitions
  async getCareerPathTransitions(userId: string): Promise<CareerPathTransition[]> {
    return await db!.select().from(careerPathTransitions)
      .where(eq(careerPathTransitions.userId, userId))
      .orderBy(desc(careerPathTransitions.createdAt));
  }

  async createCareerPathTransition(transition: InsertCareerPathTransition): Promise<CareerPathTransition> {
    const id = randomUUID();
    const newTransition: CareerPathTransition = {
      id,
      userId: transition.userId,
      fromDepartmentId: transition.fromDepartmentId ?? null,
      toDepartmentId: transition.toDepartmentId,
      fromCareerStateId: transition.fromCareerStateId ?? null,
      toCareerStateId: transition.toCareerStateId,
      performedBy: transition.performedBy,
      reason: transition.reason ?? null,
      createdAt: new Date(),
    };
    await db!.insert(careerPathTransitions).values(newTransition);
    return newTransition;
  }

  // Career Change - the main operation for changing an employee's career path
  async changeEmployeeCareer(
    userId: string,
    toDepartmentId: string,
    performedBy: string,
    reason?: string
  ): Promise<{ newState: CareerPathState; transition: CareerPathTransition }> {
    // Get user to sync their current stats to the old career state
    const user = await this.getUser(userId);
    if (!user) throw new Error("User not found");

    // Get current active state (if any) and sync user's current progress to it
    let currentState = await this.getActiveCareerPathState(userId);
    let fromDepartmentId: string | null = null;
    let fromCareerStateId: string | null = null;

    // Issue 2: First career change - if no current state but user has a department,
    // create a career state for their current department first to preserve their progress
    if (!currentState && user.departmentId) {
      currentState = await this.createCareerPathState({
        userId,
        departmentId: user.departmentId,
        isActive: true,
        currentRank: user.currentRank,
        currentLevel: user.currentLevel,
        currentPoints: user.currentPoints,
        totalXpLifetime: user.totalXpLifetime,
        lifetimePoints: user.lifetimePoints,
      });
      
      // Save current badges to the new career state
      const userBadgesData = await this.getUserBadges(userId);
      for (const ub of userBadgesData) {
        await this.addCareerPathStateBadge({
          careerStateId: currentState.id,
          badgeId: ub.badgeId,
          awardedBy: ub.awardedBy ?? undefined,
          reason: ub.reason ?? undefined,
        });
      }
      
      // Save current skill completions to the new career state
      const allSkillCompletions = await db!.select().from(skillCompletions)
        .where(eq(skillCompletions.userId, userId));
      for (const sc of allSkillCompletions) {
        await this.addCareerPathStateSkill({
          careerStateId: currentState.id,
          skillId: sc.skillId,
          quizScore: sc.quizScore ?? undefined,
          passed: sc.passed,
          xpAwarded: sc.xpAwarded ?? undefined,
        });
      }
    }

    if (currentState) {
      fromDepartmentId = currentState.departmentId;
      fromCareerStateId = currentState.id;
      
      // Save user's current progress to the current state before switching
      await this.updateCareerPathState(currentState.id, {
        currentRank: user.currentRank,
        currentLevel: user.currentLevel,
        currentPoints: user.currentPoints,
        totalXpLifetime: user.totalXpLifetime,
        lifetimePoints: user.lifetimePoints,
        isActive: false,
      });

      // Copy current userBadges to careerPathStateBadges for preservation
      const userBadgesData = await this.getUserBadges(userId);
      for (const ub of userBadgesData) {
        // Check if this badge is already in the career state
        const existingStateBadges = await this.getCareerPathStateBadges(currentState.id);
        const alreadyHas = existingStateBadges.some(sb => sb.badgeId === ub.badgeId);
        if (!alreadyHas) {
          await this.addCareerPathStateBadge({
            careerStateId: currentState.id,
            badgeId: ub.badgeId,
            awardedBy: ub.awardedBy ?? undefined,
            reason: ub.reason ?? undefined,
          });
        }
      }
      
      // Copy current skill completions to careerPathStateSkills for preservation
      const allSkillCompletions = await db!.select().from(skillCompletions)
        .where(eq(skillCompletions.userId, userId));
      const existingStateSkills = await this.getCareerPathStateSkills(currentState.id);
      for (const sc of allSkillCompletions) {
        const alreadyHas = existingStateSkills.some(ss => ss.skillId === sc.skillId);
        if (!alreadyHas) {
          await this.addCareerPathStateSkill({
            careerStateId: currentState.id,
            skillId: sc.skillId,
            quizScore: sc.quizScore ?? undefined,
            passed: sc.passed,
            xpAwarded: sc.xpAwarded ?? undefined,
          });
        }
      }
    }

    // Check if user already has a state for the target department
    let newState = await this.getCareerPathState(userId, toDepartmentId);
    
    if (newState) {
      // Restore the existing state for this department
      await this.setActiveCareerPathState(userId, newState.id);
      
      // Restore user's stats from the saved state
      await this.updateUser(userId, {
        currentRank: newState.currentRank,
        currentLevel: newState.currentLevel,
        currentPoints: newState.currentPoints,
        totalXpLifetime: newState.totalXpLifetime,
        lifetimePoints: newState.lifetimePoints,
        departmentId: toDepartmentId,
      });

      // Restore badges from the career state
      const savedBadges = await this.getCareerPathStateBadges(newState.id);
      for (const savedBadge of savedBadges) {
        const hasBadge = await this.hasUserBadge(userId, savedBadge.badgeId);
        if (!hasBadge) {
          await this.awardBadge(userId, savedBadge.badgeId, savedBadge.awardedBy ?? undefined, savedBadge.reason ?? undefined);
        }
      }
      
      // Restore skill completions from the career state
      const savedSkills = await this.getCareerPathStateSkills(newState.id);
      for (const savedSkill of savedSkills) {
        const existingCompletion = await this.getSkillCompletion(userId, savedSkill.skillId);
        if (!existingCompletion) {
          await this.createSkillCompletion({
            userId,
            skillId: savedSkill.skillId,
            quizScore: savedSkill.quizScore ?? undefined,
            passed: savedSkill.passed,
            xpAwarded: savedSkill.xpAwarded ?? undefined,
          });
        }
      }
    } else {
      // Create a fresh state for the new department (starting from 0)
      newState = await this.createCareerPathState({
        userId,
        departmentId: toDepartmentId,
        isActive: true,
        currentRank: "Team Member",
        currentLevel: 1,
        currentPoints: 0,
        totalXpLifetime: 0,
        lifetimePoints: 0,
      });

      // Update user to reset stats for the new department
      await this.updateUser(userId, {
        currentRank: "Team Member",
        currentLevel: 1,
        currentPoints: 0,
        totalXpLifetime: 0,
        lifetimePoints: 0,
        departmentId: toDepartmentId,
      });
    }

    // Create the transition record
    const transition = await this.createCareerPathTransition({
      userId,
      fromDepartmentId,
      toDepartmentId,
      fromCareerStateId,
      toCareerStateId: newState.id,
      performedBy,
      reason,
    });

    // Send notification to user
    await this.createNotification({
      userId,
      type: "career_change",
      title: "Career Path Changed",
      message: reason 
        ? `Your career path has been changed. Reason: ${reason}`
        : "Your career path has been changed by management.",
      data: { 
        fromDepartmentId, 
        toDepartmentId, 
        transitionId: transition.id 
      },
    });

    return { newState, transition };
  }

  // ============ ONBOARDING METHODS (DatabaseStorage) ============
  
  async getOrCreateOnboardingState(authUserId: string): Promise<any> {
    const { onboardingStates } = await import("@shared/models/auth");
    
    const [existing] = await db!
      .select()
      .from(onboardingStates)
      .where(eq(onboardingStates.authUserId, authUserId));
    
    if (existing) {
      return existing;
    }

    const [newState] = await db!
      .insert(onboardingStates)
      .values({
        authUserId,
        currentStep: 1,
        wizardData: {},
      })
      .returning();
    
    return newState;
  }

  async getOnboardingState(authUserId: string): Promise<any | undefined> {
    const { onboardingStates } = await import("@shared/models/auth");
    
    const [state] = await db!
      .select()
      .from(onboardingStates)
      .where(eq(onboardingStates.authUserId, authUserId));
    
    return state;
  }

  async updateOnboardingState(authUserId: string, updates: any): Promise<any> {
    const { onboardingStates } = await import("@shared/models/auth");
    
    const [updated] = await db!
      .update(onboardingStates)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(onboardingStates.authUserId, authUserId))
      .returning();
    
    return updated;
  }

  async createOrUpdateCompany(authUserId: string, companyName: string): Promise<any> {
    const { companies, authUsers } = await import("@shared/models/auth");
    
    const [user] = await db!
      .select()
      .from(authUsers)
      .where(eq(authUsers.id, authUserId));
    
    if (user?.companyId) {
      const [updated] = await db!
        .update(companies)
        .set({ name: companyName, updatedAt: new Date() })
        .where(eq(companies.id, user.companyId))
        .returning();
      return updated;
    }

    const slug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const [company] = await db!
      .insert(companies)
      .values({
        name: companyName,
        slug: `${slug}-${Date.now()}`,
      })
      .returning();

    await db!
      .update(authUsers)
      .set({ companyId: company.id })
      .where(eq(authUsers.id, authUserId));

    return company;
  }

  async createInvitations(companyId: string, invitedBy: string, emails: string[]): Promise<any[]> {
    const { invitedUsers } = await import("@shared/models/auth");
    
    if (emails.length === 0) return [];

    const invitations = await db!
      .insert(invitedUsers)
      .values(
        emails.map((email) => ({
          email,
          companyId,
          invitedBy,
          status: "pending",
        }))
      )
      .returning();

    return invitations;
  }

  async completeOnboarding(authUserId: string, careerPaths: string[], masterPasswordHash: string): Promise<void> {
    const { authUsers, onboardingStates } = await import("@shared/models/auth");
    
    await db!
      .update(authUsers)
      .set({
        ownerLevel: 2,
        masterPasswordHash,
        onboardingComplete: true,
        updatedAt: new Date(),
      })
      .where(eq(authUsers.id, authUserId));

    await db!
      .update(onboardingStates)
      .set({
        completedAt: new Date(),
        currentStep: 6,
        wizardData: sql`COALESCE(wizard_data, '{}'::jsonb) || jsonb_build_object('selectedCareerPaths', ${JSON.stringify(careerPaths)}::jsonb)`,
        updatedAt: new Date(),
      })
      .where(eq(onboardingStates.authUserId, authUserId));
  }

  async getCompanyById(companyId: string): Promise<any | undefined> {
    const { companies } = await import("@shared/models/auth");
    const [company] = await db!
      .select()
      .from(companies)
      .where(eq(companies.id, companyId));
    return company;
  }

  async updateCompany(companyId: string, updates: { name?: string; logo?: string | null; primaryColor?: string; accentColor?: string; coinRewardsEnabled?: boolean }): Promise<any | undefined> {
    const { companies } = await import("@shared/models/auth");
    const [updated] = await db!
      .update(companies)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(companies.id, companyId))
      .returning();
    return updated;
  }

  // Employee Invitations
  async createEmployeeInvitation(invitation: InsertEmployeeInvitation): Promise<EmployeeInvitation> {
    const id = randomUUID();
    const newInvitation = {
      ...invitation,
      id,
      status: invitation.status || "pending",
      expiresAt: invitation.expiresAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      acceptedAt: null,
      acceptedUserId: null,
      createdAt: new Date(),
    };
    const [result] = await db!.insert(employeeInvitations).values(newInvitation).returning();
    return result;
  }

  async getEmployeeInvitationByToken(token: string): Promise<EmployeeInvitation | undefined> {
    const [result] = await db!.select().from(employeeInvitations).where(eq(employeeInvitations.token, token));
    return result;
  }

  async getEmployeeInvitationsByCompany(companyId: string): Promise<EmployeeInvitation[]> {
    return await db!.select().from(employeeInvitations).where(eq(employeeInvitations.companyId, companyId));
  }

  async acceptEmployeeInvitation(token: string, userId: string): Promise<EmployeeInvitation | undefined> {
    const existing = await this.getEmployeeInvitationByToken(token);
    if (!existing) return undefined;

    const [updated] = await db!.update(employeeInvitations)
      .set({
        status: "accepted",
        acceptedAt: new Date(),
        acceptedUserId: userId,
      })
      .where(eq(employeeInvitations.token, token))
      .returning();

    return updated;
  }

  async revokeEmployeeInvitation(id: string): Promise<boolean> {
    await db!.update(employeeInvitations)
      .set({ status: "revoked" })
      .where(eq(employeeInvitations.id, id));
    return true;
  }

  async getEmployeeInvitationByEmail(email: string, companyId: string): Promise<EmployeeInvitation | undefined> {
    const [result] = await db!.select()
      .from(employeeInvitations)
      .where(
        and(
          eq(employeeInvitations.email, email),
          eq(employeeInvitations.companyId, companyId),
          eq(employeeInvitations.status, "pending")
        )
      );
    return result;
  }

  async getEmployeeInvitationByEmailAnyStatus(email: string, companyId: string): Promise<EmployeeInvitation | undefined> {
    const results = await db!.select()
      .from(employeeInvitations)
      .where(
        and(
          eq(employeeInvitations.email, email.toLowerCase()),
          eq(employeeInvitations.companyId, companyId)
        )
      )
      .orderBy(desc(employeeInvitations.createdAt))
      .limit(1);
    return results[0];
  }

  // Level Progress Events (Time-based XP requirements)
  async getActiveLevelProgress(userId: string): Promise<LevelProgressEvent | undefined> {
    const [result] = await db!.select()
      .from(levelProgressEvents)
      .where(
        and(
          eq(levelProgressEvents.userId, userId),
          eq(levelProgressEvents.status, "active")
        )
      )
      .orderBy(desc(levelProgressEvents.startedAt))
      .limit(1);
    return result;
  }

  async getLevelProgressHistory(userId: string): Promise<LevelProgressEvent[]> {
    return await db!.select()
      .from(levelProgressEvents)
      .where(eq(levelProgressEvents.userId, userId))
      .orderBy(desc(levelProgressEvents.startedAt));
  }

  async createLevelProgress(event: InsertLevelProgressEvent): Promise<LevelProgressEvent> {
    const [result] = await db!.insert(levelProgressEvents)
      .values(event)
      .returning();
    return result;
  }

  async updateLevelProgress(id: string, updates: Partial<LevelProgressEvent>): Promise<LevelProgressEvent | undefined> {
    const [result] = await db!.update(levelProgressEvents)
      .set(updates)
      .where(eq(levelProgressEvents.id, id))
      .returning();
    return result;
  }

  async completeLevelProgress(id: string): Promise<LevelProgressEvent | undefined> {
    const [result] = await db!.update(levelProgressEvents)
      .set({
        status: "completed",
        completedAt: new Date(),
      })
      .where(eq(levelProgressEvents.id, id))
      .returning();
    return result;
  }

  async getAllActiveLevelProgress(companyId?: string): Promise<LevelProgressEvent[]> {
    const conditions: any[] = [eq(levelProgressEvents.status, "active")];
    if (companyId) conditions.push(eq(levelProgressEvents.companyId, companyId));
    
    return await db!.select()
      .from(levelProgressEvents)
      .where(and(...conditions));
  }

  async getOverdueLevelProgress(companyId?: string): Promise<LevelProgressEvent[]> {
    const now = new Date();
    const conditions: any[] = [
      eq(levelProgressEvents.status, "active"),
      lte(levelProgressEvents.deadlineAt, now)
    ];
    if (companyId) conditions.push(eq(levelProgressEvents.companyId, companyId));
    
    return await db!.select()
      .from(levelProgressEvents)
      .where(and(...conditions));
  }

  // Tour Status
  async getTourStatusByEmail(email: string): Promise<UserTourStatus | undefined> {
    const [result] = await db!.select()
      .from(userTourStatus)
      .where(eq(userTourStatus.email, email))
      .limit(1);
    return result;
  }

  async createOrUpdateTourStatus(
    email: string, 
    updates: { employeeTourCompleted?: boolean; managerTourCompleted?: boolean; ownerTourCompleted?: boolean }
  ): Promise<UserTourStatus> {
    const existing = await this.getTourStatusByEmail(email);
    
    if (existing) {
      const [updated] = await db!.update(userTourStatus)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(userTourStatus.email, email))
        .returning();
      return updated;
    }
    
    const [created] = await db!.insert(userTourStatus)
      .values({
        email,
        employeeTourCompleted: updates.employeeTourCompleted ?? false,
        managerTourCompleted: updates.managerTourCompleted ?? false,
        ownerTourCompleted: updates.ownerTourCompleted ?? false,
      })
      .returning();
    return created;
  }

  // Employee Documents Implementation
  async getEmployeeDocuments(userId: string): Promise<EmployeeDocument[]> {
    return await db!.select().from(employeeDocuments).where(eq(employeeDocuments.userId, userId)).orderBy(desc(employeeDocuments.createdAt));
  }

  async getEmployeeDocument(id: string): Promise<EmployeeDocument | undefined> {
    const [result] = await db!.select().from(employeeDocuments).where(eq(employeeDocuments.id, id));
    return result;
  }

  async createEmployeeDocument(doc: InsertEmployeeDocument): Promise<EmployeeDocument> {
    const [result] = await db!.insert(employeeDocuments).values(doc).returning();
    return result;
  }

  async updateEmployeeDocument(id: string, updates: Partial<InsertEmployeeDocument>): Promise<EmployeeDocument | undefined> {
    const [result] = await db!.update(employeeDocuments).set(updates).where(eq(employeeDocuments.id, id)).returning();
    return result;
  }

  async deleteEmployeeDocument(id: string): Promise<boolean> {
    await db!.delete(employeeDocuments).where(eq(employeeDocuments.id, id));
    return true;
  }

  // Document Management Implementation
  async getDocumentsByUserId(userId: string): Promise<EmployeeDocument[]> {
    return await db!.select().from(employeeDocuments).where(eq(employeeDocuments.userId, userId)).orderBy(desc(employeeDocuments.createdAt));
  }

  async getDocumentsByUserIds(userIds: string[]): Promise<EmployeeDocument[]> {
    if (userIds.length === 0) return [];
    return await db!.select().from(employeeDocuments).where(inArray(employeeDocuments.userId, userIds)).orderBy(desc(employeeDocuments.createdAt));
  }

  async getDocumentsBySenderId(senderId: string): Promise<EmployeeDocument[]> {
    return await db!.select().from(employeeDocuments).where(eq(employeeDocuments.assignedBy, senderId)).orderBy(desc(employeeDocuments.createdAt));
  }

  async createDocument(doc: InsertEmployeeDocument): Promise<EmployeeDocument> {
    const [result] = await db!.insert(employeeDocuments).values(doc).returning();
    return result;
  }

  async getDocument(id: string): Promise<EmployeeDocument | undefined> {
    const [result] = await db!.select().from(employeeDocuments).where(eq(employeeDocuments.id, id));
    return result;
  }

  async updateDocument(id: string, updates: Partial<EmployeeDocument>): Promise<EmployeeDocument | undefined> {
    const [result] = await db!.update(employeeDocuments).set(updates).where(eq(employeeDocuments.id, id)).returning();
    return result;
  }

  async deleteDocument(id: string): Promise<boolean> {
    await db!.delete(employeeDocuments).where(eq(employeeDocuments.id, id));
    return true;
  }

  // Document Templates Implementation
  async getDocumentTemplates(departmentId?: string): Promise<DocumentTemplate[]> {
    if (departmentId) {
      return await db!.select().from(documentTemplates)
        .where(or(eq(documentTemplates.departmentId, departmentId), isNull(documentTemplates.departmentId)))
        .orderBy(desc(documentTemplates.createdAt));
    }
    return await db!.select().from(documentTemplates).orderBy(desc(documentTemplates.createdAt));
  }

  async getDocumentTemplate(id: string): Promise<DocumentTemplate | undefined> {
    const [result] = await db!.select().from(documentTemplates).where(eq(documentTemplates.id, id));
    return result;
  }

  async createDocumentTemplate(template: InsertDocumentTemplate): Promise<DocumentTemplate> {
    const [result] = await db!.insert(documentTemplates).values(template).returning();
    return result;
  }

  async updateDocumentTemplate(id: string, updates: Partial<InsertDocumentTemplate>): Promise<DocumentTemplate | undefined> {
    const [result] = await db!.update(documentTemplates).set({ ...updates, updatedAt: new Date() }).where(eq(documentTemplates.id, id)).returning();
    return result;
  }

  async deleteDocumentTemplate(id: string): Promise<boolean> {
    await db!.delete(documentTemplates).where(eq(documentTemplates.id, id));
    return true;
  }

  // Shift/Break Tracking Implementation
  async getShiftSessionById(id: string): Promise<ShiftSession | undefined> {
    const [result] = await db!.select().from(shiftSessions)
      .where(eq(shiftSessions.id, id))
      .limit(1);
    return result;
  }

  async getCurrentShiftSession(userId: string): Promise<ShiftSession | undefined> {
    const [result] = await db!.select().from(shiftSessions)
      .where(and(
        eq(shiftSessions.userId, userId),
        isNull(shiftSessions.shiftEndAt)
      ))
      .orderBy(desc(shiftSessions.shiftStartAt))
      .limit(1);
    return result;
  }

  async getShiftSessionsByDate(userId: string, date: string): Promise<ShiftSession[]> {
    return await db!.select().from(shiftSessions)
      .where(and(
        eq(shiftSessions.userId, userId),
        eq(shiftSessions.sessionDate, date)
      ))
      .orderBy(desc(shiftSessions.shiftStartAt));
  }

  async getShiftSessionsByDepartment(departmentId: string): Promise<ShiftSession[]> {
    return await db!.select().from(shiftSessions)
      .where(eq(shiftSessions.departmentId, departmentId))
      .orderBy(desc(shiftSessions.shiftStartAt));
  }

  async getAllActiveShifts(): Promise<ShiftSession[]> {
    return await db!.select().from(shiftSessions)
      .where(isNull(shiftSessions.shiftEndAt))
      .orderBy(desc(shiftSessions.shiftStartAt));
  }

  async getShiftHistoryByUser(userId: string): Promise<ShiftSession[]> {
    return await db!.select().from(shiftSessions)
      .where(eq(shiftSessions.userId, userId))
      .orderBy(desc(shiftSessions.shiftStartAt));
  }

  async createShiftSession(session: InsertShiftSession): Promise<ShiftSession> {
    const [result] = await db!.insert(shiftSessions).values(session).returning();
    return result;
  }

  async updateShiftSession(id: string, updates: Partial<ShiftSession>): Promise<ShiftSession | undefined> {
    const [result] = await db!.update(shiftSessions).set(updates).where(eq(shiftSessions.id, id)).returning();
    return result;
  }

  // Break Sessions Implementation
  async getActiveBreakSession(shiftSessionId: string): Promise<BreakSession | undefined> {
    const [result] = await db!.select().from(breakSessions)
      .where(and(
        eq(breakSessions.shiftSessionId, shiftSessionId),
        isNull(breakSessions.breakEndAt)
      ))
      .orderBy(desc(breakSessions.breakStartAt))
      .limit(1);
    return result;
  }

  async getBreakSessionsByShift(shiftSessionId: string): Promise<BreakSession[]> {
    return await db!.select().from(breakSessions)
      .where(eq(breakSessions.shiftSessionId, shiftSessionId))
      .orderBy(desc(breakSessions.breakStartAt));
  }

  async createBreakSession(session: InsertBreakSession): Promise<BreakSession> {
    const [result] = await db!.insert(breakSessions).values(session).returning();
    return result;
  }

  async updateBreakSession(id: string, updates: Partial<BreakSession>): Promise<BreakSession | undefined> {
    const [result] = await db!.update(breakSessions).set(updates).where(eq(breakSessions.id, id)).returning();
    return result;
  }

  // ============ TIME-OFF REQUESTS (DatabaseStorage) ============

  async createTimeOffRequest(request: InsertTimeOffRequest, dates: Date[]): Promise<TimeOffRequestWithDays> {
    const [createdRequest] = await db!.insert(timeOffRequests).values(request).returning();
    
    const createdDays: TimeOffRequestDay[] = [];
    for (const date of dates) {
      const [day] = await db!.insert(timeOffRequestDays).values({
        requestId: createdRequest.id,
        date,
      }).returning();
      createdDays.push(day);
    }

    const user = await this.getUser(createdRequest.userId);
    
    return {
      ...createdRequest,
      days: createdDays,
      userName: user?.displayName,
      userAvatar: user?.avatar || undefined,
    };
  }

  async getTimeOffRequest(id: string): Promise<TimeOffRequestWithDays | undefined> {
    const [request] = await db!.select().from(timeOffRequests).where(eq(timeOffRequests.id, id));
    if (!request) return undefined;

    const days = await db!.select().from(timeOffRequestDays).where(eq(timeOffRequestDays.requestId, id));
    const user = await this.getUser(request.userId);

    return {
      ...request,
      days,
      userName: user?.displayName,
      userAvatar: user?.avatar || undefined,
    };
  }

  async getTimeOffRequestsByUser(userId: string): Promise<TimeOffRequestWithDays[]> {
    const requests = await db!.select().from(timeOffRequests)
      .where(eq(timeOffRequests.userId, userId))
      .orderBy(desc(timeOffRequests.createdAt));

    const user = await this.getUser(userId);
    const results: TimeOffRequestWithDays[] = [];

    for (const request of requests) {
      const days = await db!.select().from(timeOffRequestDays).where(eq(timeOffRequestDays.requestId, request.id));
      results.push({
        ...request,
        days,
        userName: user?.displayName,
        userAvatar: user?.avatar || undefined,
      });
    }

    return results;
  }

  async getTimeOffRequestsByDepartment(departmentId: string, status?: TimeOffStatus): Promise<TimeOffRequestWithDays[]> {
    const requests = status
      ? await db!.select().from(timeOffRequests).where(and(eq(timeOffRequests.departmentId, departmentId), eq(timeOffRequests.status, status))).orderBy(desc(timeOffRequests.createdAt))
      : await db!.select().from(timeOffRequests).where(eq(timeOffRequests.departmentId, departmentId)).orderBy(desc(timeOffRequests.createdAt));

    const results: TimeOffRequestWithDays[] = [];

    for (const request of requests) {
      const days = await db!.select().from(timeOffRequestDays).where(eq(timeOffRequestDays.requestId, request.id));
      const user = await this.getUser(request.userId);
      results.push({
        ...request,
        days,
        userName: user?.displayName,
        userAvatar: user?.avatar || undefined,
      });
    }

    return results;
  }

  async getPendingTimeOffRequestsByDepartment(departmentId: string): Promise<TimeOffRequestWithDays[]> {
    return this.getTimeOffRequestsByDepartment(departmentId, "pending");
  }

  async getAllPendingTimeOffRequests(companyId?: string): Promise<TimeOffRequestWithDays[]> {
    const conditions = [eq(timeOffRequests.status, "pending")];
    if (companyId) {
      conditions.push(eq(timeOffRequests.companyId, companyId));
    }
    
    const requests = await db!.select().from(timeOffRequests)
      .where(and(...conditions))
      .orderBy(desc(timeOffRequests.createdAt));

    const results: TimeOffRequestWithDays[] = [];

    for (const request of requests) {
      const days = await db!.select().from(timeOffRequestDays).where(eq(timeOffRequestDays.requestId, request.id));
      const user = await this.getUser(request.userId);
      results.push({
        ...request,
        days,
        userName: user?.displayName,
        userAvatar: user?.avatar || undefined,
        userRole: user?.role,
      });
    }

    return results;
  }

  async getApprovedTimeOffForDate(date: Date, companyId?: string): Promise<{userId: string, type: TimeOffType}[]> {
    const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
    const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59);
    
    const conditions = [
      eq(timeOffRequests.status, "approved"),
      gte(timeOffRequestDays.date, startOfDay),
      lte(timeOffRequestDays.date, endOfDay)
    ];
    if (companyId) {
      conditions.push(eq(timeOffRequests.companyId, companyId));
    }
    
    const results = await db!.select({
      userId: timeOffRequests.userId,
      type: timeOffRequests.type,
    })
    .from(timeOffRequests)
    .innerJoin(timeOffRequestDays, eq(timeOffRequestDays.requestId, timeOffRequests.id))
    .where(and(...conditions));
    
    return results.map(r => ({ userId: r.userId, type: r.type as TimeOffType }));
  }

  async updateTimeOffRequestStatus(id: string, status: TimeOffStatus, reviewedBy: string, managerNotes?: string): Promise<TimeOffRequestWithDays | undefined> {
    const existingRequest = await this.getTimeOffRequest(id);
    if (!existingRequest) return undefined;

    const previousStatus = existingRequest.status;
    
    const [updated] = await db!.update(timeOffRequests).set({
      status,
      reviewedBy,
      reviewedAt: new Date(),
      managerNotes: managerNotes || null,
      updatedAt: new Date(),
    }).where(eq(timeOffRequests.id, id)).returning();

    if (!updated) return undefined;

    if (existingRequest.type === "pto") {
      const numDays = existingRequest.days.length;
      
      if (status === "approved" && previousStatus !== "approved") {
        const user = await this.getUser(existingRequest.userId);
        if (user) {
          const newPtoUsed = (user.ptoDaysUsed || 0) + numDays;
          await this.updateUser(existingRequest.userId, { ptoDaysUsed: newPtoUsed });
        }
      } else if ((status === "denied" || status === "cancelled") && previousStatus === "approved") {
        const user = await this.getUser(existingRequest.userId);
        if (user) {
          const newPtoUsed = Math.max(0, (user.ptoDaysUsed || 0) - numDays);
          await this.updateUser(existingRequest.userId, { ptoDaysUsed: newPtoUsed });
        }
      }
    }

    return this.getTimeOffRequest(id);
  }

  async cancelTimeOffRequest(id: string): Promise<boolean> {
    const request = await this.getTimeOffRequest(id);
    if (!request || request.status !== "pending") return false;

    await db!.update(timeOffRequests).set({
      status: "cancelled",
      updatedAt: new Date(),
    }).where(eq(timeOffRequests.id, id));

    return true;
  }

  async deleteTimeOffRequestDay(dayId: string): Promise<boolean> {
    await db!.delete(timeOffRequestDays).where(eq(timeOffRequestDays.id, dayId));
    return true;
  }

  async getTimeOffCalendarByDepartment(departmentId: string, year: number, month: number, companyId?: string): Promise<{date: Date, userId: string, userName: string, type: TimeOffType, status: TimeOffStatus}[]> {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const conditions = [
      eq(timeOffRequests.departmentId, departmentId),
      or(eq(timeOffRequests.status, "approved"), eq(timeOffRequests.status, "pending"))
    ];
    if (companyId) {
      conditions.push(eq(timeOffRequests.companyId, companyId));
    }

    const requests = await db!.select().from(timeOffRequests)
      .where(and(...conditions));

    const results: {date: Date, userId: string, userName: string, type: TimeOffType, status: TimeOffStatus}[] = [];

    for (const request of requests) {
      // Skip removal requests - they shouldn't appear as dots on the calendar
      if (request.type === "removal") continue;
      
      const days = await db!.select().from(timeOffRequestDays)
        .where(and(
          eq(timeOffRequestDays.requestId, request.id),
          gte(timeOffRequestDays.date, startDate),
          lte(timeOffRequestDays.date, endDate)
        ));

      const user = await this.getUser(request.userId);
      
      for (const day of days) {
        results.push({
          date: day.date,
          userId: request.userId,
          userName: user?.displayName || "Unknown",
          type: request.type as TimeOffType,
          status: request.status as TimeOffStatus,
        });
      }
    }

    return results;
  }

  async getOverlappingRequests(departmentId: string, dates: Date[], companyId?: string): Promise<{date: Date, userId: string, userName: string, type: TimeOffType}[]> {
    if (dates.length === 0) return [];

    const conditions = [
      eq(timeOffRequests.departmentId, departmentId),
      eq(timeOffRequests.status, "approved")
    ];
    if (companyId) {
      conditions.push(eq(timeOffRequests.companyId, companyId));
    }

    const requests = await db!.select().from(timeOffRequests)
      .where(and(...conditions));

    const results: {date: Date, userId: string, userName: string, type: TimeOffType}[] = [];

    for (const request of requests) {
      const days = await db!.select().from(timeOffRequestDays)
        .where(eq(timeOffRequestDays.requestId, request.id));

      const user = await this.getUser(request.userId);

      for (const day of days) {
        const dayTime = new Date(day.date).setHours(0, 0, 0, 0);
        for (const checkDate of dates) {
          const checkTime = new Date(checkDate).setHours(0, 0, 0, 0);
          if (dayTime === checkTime) {
            results.push({
              date: day.date,
              userId: request.userId,
              userName: user?.displayName || "Unknown",
              type: request.type as TimeOffType,
            });
          }
        }
      }
    }

    return results;
  }

  // ============ HOLIDAYS (DatabaseStorage) ============

  async getHolidaysByCountry(country: string, year: number): Promise<TimeOffHoliday[]> {
    return await db!.select().from(timeOffHolidays)
      .where(and(
        eq(timeOffHolidays.country, country),
        eq(timeOffHolidays.year, year)
      ))
      .orderBy(timeOffHolidays.date);
  }

  async createHoliday(holiday: InsertTimeOffHoliday): Promise<TimeOffHoliday> {
    const [result] = await db!.insert(timeOffHolidays).values(holiday).returning();
    return result;
  }

  async seedHolidays(): Promise<void> {
    const existingHolidays = await db!.select().from(timeOffHolidays).limit(1);
    if (existingHolidays.length > 0) {
      console.log("[DatabaseStorage] Holidays already seeded, skipping...");
      return;
    }

    console.log("[DatabaseStorage] Seeding holidays for USA and Romania (2025-2026)...");

    const holidays: InsertTimeOffHoliday[] = [
      { name: "New Year's Day", date: new Date("2025-01-01"), country: "US", year: 2025 },
      { name: "Martin Luther King Jr. Day", date: new Date("2025-01-20"), country: "US", year: 2025 },
      { name: "Presidents Day", date: new Date("2025-02-17"), country: "US", year: 2025 },
      { name: "Memorial Day", date: new Date("2025-05-26"), country: "US", year: 2025 },
      { name: "Independence Day", date: new Date("2025-07-04"), country: "US", year: 2025 },
      { name: "Labor Day", date: new Date("2025-09-01"), country: "US", year: 2025 },
      { name: "Columbus Day", date: new Date("2025-10-13"), country: "US", year: 2025 },
      { name: "Veterans Day", date: new Date("2025-11-11"), country: "US", year: 2025 },
      { name: "Thanksgiving Day", date: new Date("2025-11-27"), country: "US", year: 2025 },
      { name: "Christmas Day", date: new Date("2025-12-25"), country: "US", year: 2025 },
      { name: "New Year's Day", date: new Date("2026-01-01"), country: "US", year: 2026 },
      { name: "Martin Luther King Jr. Day", date: new Date("2026-01-19"), country: "US", year: 2026 },
      { name: "Presidents Day", date: new Date("2026-02-16"), country: "US", year: 2026 },
      { name: "Memorial Day", date: new Date("2026-05-25"), country: "US", year: 2026 },
      { name: "Independence Day (Observed)", date: new Date("2026-07-03"), country: "US", year: 2026 },
      { name: "Labor Day", date: new Date("2026-09-07"), country: "US", year: 2026 },
      { name: "Columbus Day", date: new Date("2026-10-12"), country: "US", year: 2026 },
      { name: "Veterans Day", date: new Date("2026-11-11"), country: "US", year: 2026 },
      { name: "Thanksgiving Day", date: new Date("2026-11-26"), country: "US", year: 2026 },
      { name: "Christmas Day", date: new Date("2026-12-25"), country: "US", year: 2026 },
      { name: "New Year's Day", date: new Date("2025-01-01"), country: "RO", year: 2025 },
      { name: "Day After New Year", date: new Date("2025-01-02"), country: "RO", year: 2025 },
      { name: "Unification Day", date: new Date("2025-01-24"), country: "RO", year: 2025 },
      { name: "Orthodox Easter Sunday", date: new Date("2025-04-20"), country: "RO", year: 2025 },
      { name: "Orthodox Easter Monday", date: new Date("2025-04-21"), country: "RO", year: 2025 },
      { name: "Labour Day", date: new Date("2025-05-01"), country: "RO", year: 2025 },
      { name: "Children's Day", date: new Date("2025-06-01"), country: "RO", year: 2025 },
      { name: "Pentecost Sunday", date: new Date("2025-06-08"), country: "RO", year: 2025 },
      { name: "Pentecost Monday", date: new Date("2025-06-09"), country: "RO", year: 2025 },
      { name: "Assumption of Mary", date: new Date("2025-08-15"), country: "RO", year: 2025 },
      { name: "St. Andrew's Day", date: new Date("2025-11-30"), country: "RO", year: 2025 },
      { name: "National Day", date: new Date("2025-12-01"), country: "RO", year: 2025 },
      { name: "Christmas Day", date: new Date("2025-12-25"), country: "RO", year: 2025 },
      { name: "Second Day of Christmas", date: new Date("2025-12-26"), country: "RO", year: 2025 },
      { name: "New Year's Day (Anul Nou)", date: new Date("2026-01-01"), country: "RO", year: 2026 },
      { name: "Day After New Year", date: new Date("2026-01-02"), country: "RO", year: 2026 },
      { name: "Epiphany (Boboteaza)", date: new Date("2026-01-06"), country: "RO", year: 2026 },
      { name: "St. John the Baptist (Sfântul Ioan Botezătorul)", date: new Date("2026-01-07"), country: "RO", year: 2026 },
      { name: "Unification Day (Ziua Unirii)", date: new Date("2026-01-24"), country: "RO", year: 2026 },
      { name: "Orthodox Good Friday", date: new Date("2026-04-10"), country: "RO", year: 2026 },
      { name: "Orthodox Holy Saturday", date: new Date("2026-04-11"), country: "RO", year: 2026 },
      { name: "Orthodox Easter Sunday (Paște)", date: new Date("2026-04-12"), country: "RO", year: 2026 },
      { name: "Orthodox Easter Monday", date: new Date("2026-04-13"), country: "RO", year: 2026 },
      { name: "Labour Day (Ziua Muncii)", date: new Date("2026-05-01"), country: "RO", year: 2026 },
      { name: "Pentecost Sunday (Rusalii)", date: new Date("2026-05-31"), country: "RO", year: 2026 },
      { name: "Children's Day / Pentecost Monday", date: new Date("2026-06-01"), country: "RO", year: 2026 },
      { name: "Assumption of Mary (Adormirea Maicii Domnului)", date: new Date("2026-08-15"), country: "RO", year: 2026 },
      { name: "St. Andrew's Day (Sfântul Andrei)", date: new Date("2026-11-30"), country: "RO", year: 2026 },
      { name: "National Day (Ziua Națională)", date: new Date("2026-12-01"), country: "RO", year: 2026 },
      { name: "Christmas Day (Crăciunul)", date: new Date("2026-12-25"), country: "RO", year: 2026 },
      { name: "Second Day of Christmas", date: new Date("2026-12-26"), country: "RO", year: 2026 },
    ];

    for (const holiday of holidays) {
      await db!.insert(timeOffHolidays).values(holiday).onConflictDoNothing();
    }

    console.log("[DatabaseStorage] Holidays seeded successfully");
  }

  // ============ ASSESSMENT SYSTEM ============

  // Assessment Cycles
  async getAssessmentCycles(companyId?: string): Promise<AssessmentCycle[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return await db!.select().from(assessmentCycles)
      .where(eq(assessmentCycles.companyId, companyId))
      .orderBy(desc(assessmentCycles.createdAt));
  }

  async getAssessmentCycleById(id: string): Promise<AssessmentCycle | undefined> {
    const result = await db!.select().from(assessmentCycles).where(eq(assessmentCycles.id, id));
    return result[0];
  }

  async createAssessmentCycle(cycle: InsertAssessmentCycle): Promise<AssessmentCycle> {
    const [created] = await db!.insert(assessmentCycles).values(cycle).returning();
    return created;
  }

  async updateAssessmentCycle(id: string, updates: Partial<InsertAssessmentCycle>): Promise<AssessmentCycle | undefined> {
    const existing = await this.getAssessmentCycleById(id);
    if (!existing) return undefined;
    const [updated] = await db!.update(assessmentCycles)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(assessmentCycles.id, id))
      .returning();
    return updated;
  }

  async deleteAssessmentCycle(id: string): Promise<boolean> {
    await db!.delete(assessmentAnswers).where(
      inArray(assessmentAnswers.assignmentId, 
        db!.select({ id: assessmentAssignments.id }).from(assessmentAssignments).where(eq(assessmentAssignments.cycleId, id))
      )
    );
    await db!.delete(assessmentAssignments).where(eq(assessmentAssignments.cycleId, id));
    await db!.delete(assessmentQuestions).where(
      inArray(assessmentQuestions.groupId,
        db!.select({ id: assessmentQuestionGroups.id }).from(assessmentQuestionGroups).where(eq(assessmentQuestionGroups.cycleId, id))
      )
    );
    await db!.delete(assessmentQuestionGroups).where(eq(assessmentQuestionGroups.cycleId, id));
    await db!.delete(assessmentCycles).where(eq(assessmentCycles.id, id));
    return true;
  }

  // Assessment Question Groups
  async getAssessmentQuestionGroups(cycleId?: string, departmentId?: string, careerPathId?: string, companyId?: string): Promise<AssessmentQuestionGroup[]> {
    let conditions: any[] = [];
    if (cycleId) {
      conditions.push(eq(assessmentQuestionGroups.cycleId, cycleId));
    }
    if (departmentId) {
      conditions.push(or(
        isNull(assessmentQuestionGroups.departmentId),
        eq(assessmentQuestionGroups.departmentId, departmentId)
      ));
    }
    if (careerPathId) {
      conditions.push(or(
        isNull(assessmentQuestionGroups.careerPathId),
        eq(assessmentQuestionGroups.careerPathId, careerPathId)
      ));
    }
    if (companyId) {
      conditions.push(eq(assessmentQuestionGroups.companyId, companyId));
    }
    if (conditions.length === 0) {
      return await db!.select().from(assessmentQuestionGroups);
    }
    return await db!.select().from(assessmentQuestionGroups).where(and(...conditions));
  }

  async getAssessmentQuestionGroupById(id: string): Promise<AssessmentQuestionGroup | undefined> {
    const result = await db!.select().from(assessmentQuestionGroups).where(eq(assessmentQuestionGroups.id, id));
    return result[0];
  }

  async createAssessmentQuestionGroup(group: InsertAssessmentQuestionGroup): Promise<AssessmentQuestionGroup> {
    const [created] = await db!.insert(assessmentQuestionGroups).values(group).returning();
    return created;
  }

  async updateAssessmentQuestionGroup(id: string, updates: Partial<InsertAssessmentQuestionGroup>): Promise<AssessmentQuestionGroup | undefined> {
    const existing = await this.getAssessmentQuestionGroupById(id);
    if (!existing) return undefined;
    const [updated] = await db!.update(assessmentQuestionGroups)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(assessmentQuestionGroups.id, id))
      .returning();
    return updated;
  }

  async deleteAssessmentQuestionGroup(id: string): Promise<boolean> {
    await db!.delete(assessmentQuestions).where(eq(assessmentQuestions.groupId, id));
    await db!.delete(assessmentQuestionGroups).where(eq(assessmentQuestionGroups.id, id));
    return true;
  }

  // Assessment Questions
  async getAssessmentQuestions(groupId: string): Promise<AssessmentQuestion[]> {
    return await db!.select().from(assessmentQuestions)
      .where(eq(assessmentQuestions.groupId, groupId))
      .orderBy(assessmentQuestions.sortOrder);
  }

  async getAssessmentQuestionById(id: string): Promise<AssessmentQuestion | undefined> {
    const result = await db!.select().from(assessmentQuestions).where(eq(assessmentQuestions.id, id));
    return result[0];
  }

  async createAssessmentQuestion(question: InsertAssessmentQuestion): Promise<AssessmentQuestion> {
    const [created] = await db!.insert(assessmentQuestions).values(question).returning();
    return created;
  }

  async updateAssessmentQuestion(id: string, updates: Partial<InsertAssessmentQuestion>): Promise<AssessmentQuestion | undefined> {
    const existing = await this.getAssessmentQuestionById(id);
    if (!existing) return undefined;
    const [updated] = await db!.update(assessmentQuestions)
      .set(updates)
      .where(eq(assessmentQuestions.id, id))
      .returning();
    return updated;
  }

  async deleteAssessmentQuestion(id: string): Promise<boolean> {
    await db!.delete(assessmentAnswers).where(eq(assessmentAnswers.questionId, id));
    await db!.delete(assessmentQuestions).where(eq(assessmentQuestions.id, id));
    return true;
  }

  async copyQuestionsToGroup(sourceGroupId: string, targetGroupId: string): Promise<AssessmentQuestion[]> {
    const sourceQuestions = await this.getAssessmentQuestions(sourceGroupId);
    const copiedQuestions: AssessmentQuestion[] = [];
    for (const question of sourceQuestions) {
      const newQuestion = await this.createAssessmentQuestion({
        groupId: targetGroupId,
        questionText: question.questionText,
        responseType: question.responseType,
        category: question.category,
        sortOrder: question.sortOrder,
        isActive: question.isActive,
      });
      copiedQuestions.push(newQuestion);
    }
    return copiedQuestions;
  }

  // Assessment Assignments
  async getAssessmentAssignments(filters: { cycleId?: string; assessorId?: string; assesseeId?: string; isSelfAssessment?: boolean; companyId?: string }): Promise<AssessmentAssignment[]> {
    let conditions: any[] = [];
    if (filters.cycleId) {
      conditions.push(eq(assessmentAssignments.cycleId, filters.cycleId));
    }
    if (filters.assessorId) {
      conditions.push(eq(assessmentAssignments.assessorId, filters.assessorId));
    }
    if (filters.assesseeId) {
      conditions.push(eq(assessmentAssignments.assesseeId, filters.assesseeId));
    }
    if (filters.isSelfAssessment !== undefined) {
      conditions.push(eq(assessmentAssignments.isSelfAssessment, filters.isSelfAssessment));
    }
    if (filters.companyId) {
      conditions.push(eq(assessmentAssignments.companyId, filters.companyId));
    }
    if (conditions.length === 0) {
      return await db!.select().from(assessmentAssignments);
    }
    return await db!.select().from(assessmentAssignments).where(and(...conditions));
  }

  async getAssessmentAssignmentById(id: string): Promise<AssessmentAssignment | undefined> {
    const result = await db!.select().from(assessmentAssignments).where(eq(assessmentAssignments.id, id));
    return result[0];
  }

  async createAssessmentAssignment(assignment: InsertAssessmentAssignment): Promise<AssessmentAssignment> {
    const [created] = await db!.insert(assessmentAssignments).values(assignment).returning();
    return created;
  }

  async updateAssessmentAssignment(id: string, updates: Partial<AssessmentAssignment>): Promise<AssessmentAssignment | undefined> {
    const existing = await this.getAssessmentAssignmentById(id);
    if (!existing) return undefined;
    const { id: _, ...updateFields } = updates;
    const [updated] = await db!.update(assessmentAssignments)
      .set({ ...updateFields, updatedAt: new Date() })
      .where(eq(assessmentAssignments.id, id))
      .returning();
    return updated;
  }

  async getAssessmentAssignmentWithDetails(id: string): Promise<AssessmentAssignmentWithDetails | undefined> {
    const assignment = await this.getAssessmentAssignmentById(id);
    if (!assignment) return undefined;

    const assessee = await this.getUser(assignment.assesseeId);
    const assessor = await this.getUser(assignment.assessorId);
    const cycle = await this.getAssessmentCycleById(assignment.cycleId);
    const questionsList = await this.getAssessmentQuestions(assignment.questionGroupId);
    let answers = await this.getAssessmentAnswers(assignment.id);
    
    // For manager assessments, also fetch self-assessment answers to show combined view
    let selfAssignmentAnswers: AssessmentAnswer[] = [];
    if (!assignment.isSelfAssessment) {
      // Find the corresponding self-assessment assignment
      const selfAssignments = await this.getAssessmentAssignments({
        cycleId: assignment.cycleId,
        assesseeId: assignment.assesseeId,
        isSelfAssessment: true,
      });
      
      if (selfAssignments.length > 0 && selfAssignments[0].questionGroupId === assignment.questionGroupId) {
        selfAssignmentAnswers = await this.getAssessmentAnswers(selfAssignments[0].id);
      }
    }

    const questionsWithAnswers: AssessmentQuestionWithAnswers[] = questionsList.map(q => {
      // For manager assessments, get self answer from self-assignment and assessor answer from this assignment
      let selfAnswer = answers.find(a => a.questionId === q.id && a.responderRole === "self");
      
      // If this is a manager assessment, use the self-assessment's answers for self responses
      if (!assignment.isSelfAssessment && selfAssignmentAnswers.length > 0) {
        selfAnswer = selfAssignmentAnswers.find(a => a.questionId === q.id && a.responderRole === "self");
      }
      
      const assessorAnswer = answers.find(a => a.questionId === q.id && a.responderRole === "assessor");
      return { ...q, selfAnswer, assessorAnswer };
    });

    let careerTemplate = null;
    let dept = null;
    if (assessee?.careerPathId) {
      careerTemplate = await this.getCareerTemplate(assessee.careerPathId);
    }
    if (assessee?.departmentId) {
      dept = await this.getDepartment(assessee.departmentId);
    }

    return {
      ...assignment,
      assesseeName: assessee?.displayName || "Unknown",
      assesseeAvatar: assessee?.avatar || undefined,
      assesseeRole: assessee?.role,
      assesseeCareerPath: careerTemplate?.name || undefined,
      assesseeDepartment: dept?.name || undefined,
      assessorName: assessor?.displayName || "Unknown",
      cycleName: cycle?.name || "Unknown Cycle",
      questions: questionsWithAnswers,
    };
  }

  // Assessment Answers
  async getAssessmentAnswers(assignmentId: string): Promise<AssessmentAnswer[]> {
    return await db!.select().from(assessmentAnswers).where(eq(assessmentAnswers.assignmentId, assignmentId));
  }

  async getAssessmentAnswerById(id: string): Promise<AssessmentAnswer | undefined> {
    const result = await db!.select().from(assessmentAnswers).where(eq(assessmentAnswers.id, id));
    return result[0];
  }

  async createAssessmentAnswer(answer: InsertAssessmentAnswer): Promise<AssessmentAnswer> {
    const [created] = await db!.insert(assessmentAnswers).values(answer).returning();
    return created;
  }

  async updateAssessmentAnswer(id: string, updates: Partial<InsertAssessmentAnswer>): Promise<AssessmentAnswer | undefined> {
    const existing = await this.getAssessmentAnswerById(id);
    if (!existing) return undefined;
    const [updated] = await db!.update(assessmentAnswers)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(assessmentAnswers.id, id))
      .returning();
    return updated;
  }

  async upsertAssessmentAnswer(answer: InsertAssessmentAnswer): Promise<AssessmentAnswer> {
    const existing = await db!.select().from(assessmentAnswers).where(
      and(
        eq(assessmentAnswers.assignmentId, answer.assignmentId),
        eq(assessmentAnswers.questionId, answer.questionId),
        eq(assessmentAnswers.responderId, answer.responderId)
      )
    );
    if (existing.length > 0) {
      const [updated] = await db!.update(assessmentAnswers)
        .set({ ...answer, updatedAt: new Date() })
        .where(eq(assessmentAnswers.id, existing[0].id))
        .returning();
      return updated;
    }
    return await this.createAssessmentAnswer(answer);
  }

  // ============ COIN REWARDS SYSTEM ============

  // Overtime Sessions
  async getOvertimeSession(id: string): Promise<OvertimeSession | undefined> {
    const result = await db!.select().from(overtimeSessions).where(eq(overtimeSessions.id, id));
    return result[0];
  }

  async getOvertimeSessionByShift(shiftSessionId: string): Promise<OvertimeSession | undefined> {
    const result = await db!.select().from(overtimeSessions).where(eq(overtimeSessions.shiftSessionId, shiftSessionId));
    return result[0];
  }

  async getOvertimeSessionsByUser(userId: string, companyId: string): Promise<OvertimeSession[]> {
    return await db!.select().from(overtimeSessions)
      .where(and(
        eq(overtimeSessions.userId, userId),
        eq(overtimeSessions.companyId, companyId)
      ))
      .orderBy(desc(overtimeSessions.createdAt));
  }

  async getActiveOvertimeSession(userId: string): Promise<OvertimeSession | undefined> {
    const result = await db!.select().from(overtimeSessions)
      .where(and(
        eq(overtimeSessions.userId, userId),
        eq(overtimeSessions.status, "active")
      ));
    return result[0];
  }

  async createOvertimeSession(session: InsertOvertimeSession): Promise<OvertimeSession> {
    const [created] = await db!.insert(overtimeSessions).values(session).returning();
    return created;
  }

  async updateOvertimeSession(id: string, updates: Partial<OvertimeSession>): Promise<OvertimeSession | undefined> {
    const existing = await this.getOvertimeSession(id);
    if (!existing) return undefined;
    const { id: _, ...updateFields } = updates;
    const [updated] = await db!.update(overtimeSessions)
      .set(updateFields)
      .where(eq(overtimeSessions.id, id))
      .returning();
    return updated;
  }

  // Coin Transactions
  async getCoinTransactions(userId: string, companyId: string, limit?: number): Promise<CoinTransaction[]> {
    let query = db!.select().from(coinTransactions)
      .where(and(
        eq(coinTransactions.userId, userId),
        eq(coinTransactions.companyId, companyId)
      ))
      .orderBy(desc(coinTransactions.occurredAt));
    
    if (limit) {
      query = query.limit(limit) as typeof query;
    }
    return await query;
  }

  async getCoinBalance(userId: string): Promise<number> {
    const user = await this.getUser(userId);
    return user?.coins ?? 0;
  }

  async createCoinTransaction(transaction: InsertCoinTransaction): Promise<CoinTransaction> {
    const [created] = await db!.insert(coinTransactions).values(transaction).returning();
    return created;
  }

  async addCoins(userId: string, companyId: string, amount: number, source: string, description: string, referenceId?: string, metadata?: Record<string, unknown>): Promise<{ user: User; transaction: CoinTransaction }> {
    const user = await this.getUser(userId);
    if (!user) throw new Error("User not found");

    const newBalance = (user.coins || 0) + amount;
    const [updatedUser] = await db!.update(users)
      .set({ coins: newBalance })
      .where(eq(users.id, userId))
      .returning();

    const transaction = await this.createCoinTransaction({
      companyId,
      userId,
      source,
      referenceId: referenceId || null,
      deltaCoins: amount,
      balanceAfter: newBalance,
      description,
      metadata: metadata || null,
    });

    return { user: updatedUser, transaction };
  }

  async deductCoins(userId: string, companyId: string, amount: number, source: string, description: string, referenceId?: string): Promise<{ user: User; transaction: CoinTransaction }> {
    const user = await this.getUser(userId);
    if (!user) throw new Error("User not found");

    const currentBalance = user.coins || 0;
    if (currentBalance < amount) {
      throw new Error("Insufficient coins");
    }

    const newBalance = currentBalance - amount;
    const [updatedUser] = await db!.update(users)
      .set({ coins: newBalance })
      .where(eq(users.id, userId))
      .returning();

    const transaction = await this.createCoinTransaction({
      companyId,
      userId,
      source,
      referenceId: referenceId || null,
      deltaCoins: -amount,
      balanceAfter: newBalance,
      description,
    });

    return { user: updatedUser, transaction };
  }

  // Holiday Catalog
  async getHolidayCatalog(countryCode: string, year: number): Promise<HolidayCatalogEntry[]> {
    return await db!.select().from(holidayCatalog)
      .where(and(
        eq(holidayCatalog.countryCode, countryCode),
        eq(holidayCatalog.year, year)
      ))
      .orderBy(holidayCatalog.date);
  }

  async isHoliday(countryCode: string, date: string): Promise<{ isHoliday: boolean; holidayName?: string }> {
    const result = await db!.select().from(holidayCatalog)
      .where(and(
        eq(holidayCatalog.countryCode, countryCode),
        eq(holidayCatalog.date, date)
      ));
    
    if (result.length > 0) {
      return { isHoliday: true, holidayName: result[0].name };
    }
    return { isHoliday: false };
  }

  async seedHolidayCatalog(): Promise<void> {
    const existingHolidays = await db!.select().from(holidayCatalog).limit(1);
    if (existingHolidays.length > 0) {
      console.log("[DatabaseStorage] Holiday catalog already seeded, skipping...");
      return;
    }

    console.log("[DatabaseStorage] Seeding holiday catalog for RO, US, GB, DE, FR (2025-2027)...");

    const holidays: InsertHolidayCatalogEntry[] = [
      // Romania (RO) 2025
      { countryCode: "RO", date: "2025-01-01", name: "New Year's Day", year: 2025 },
      { countryCode: "RO", date: "2025-01-02", name: "Day After New Year", year: 2025 },
      { countryCode: "RO", date: "2025-01-24", name: "Unification Day", year: 2025 },
      { countryCode: "RO", date: "2025-04-20", name: "Orthodox Easter Sunday", year: 2025 },
      { countryCode: "RO", date: "2025-04-21", name: "Orthodox Easter Monday", year: 2025 },
      { countryCode: "RO", date: "2025-05-01", name: "Labour Day", year: 2025 },
      { countryCode: "RO", date: "2025-06-01", name: "Children's Day", year: 2025 },
      { countryCode: "RO", date: "2025-06-08", name: "Pentecost Sunday", year: 2025 },
      { countryCode: "RO", date: "2025-06-09", name: "Pentecost Monday", year: 2025 },
      { countryCode: "RO", date: "2025-08-15", name: "Assumption of Mary", year: 2025 },
      { countryCode: "RO", date: "2025-11-30", name: "St. Andrew's Day", year: 2025 },
      { countryCode: "RO", date: "2025-12-01", name: "National Day", year: 2025 },
      { countryCode: "RO", date: "2025-12-25", name: "Christmas Day", year: 2025 },
      { countryCode: "RO", date: "2025-12-26", name: "Second Day of Christmas", year: 2025 },
      // Romania (RO) 2026
      { countryCode: "RO", date: "2026-01-01", name: "New Year's Day", year: 2026 },
      { countryCode: "RO", date: "2026-01-02", name: "Day After New Year", year: 2026 },
      { countryCode: "RO", date: "2026-01-24", name: "Unification Day", year: 2026 },
      { countryCode: "RO", date: "2026-04-12", name: "Orthodox Easter Sunday", year: 2026 },
      { countryCode: "RO", date: "2026-04-13", name: "Orthodox Easter Monday", year: 2026 },
      { countryCode: "RO", date: "2026-05-01", name: "Labour Day", year: 2026 },
      { countryCode: "RO", date: "2026-05-31", name: "Pentecost Sunday", year: 2026 },
      { countryCode: "RO", date: "2026-06-01", name: "Children's Day / Pentecost Monday", year: 2026 },
      { countryCode: "RO", date: "2026-08-15", name: "Assumption of Mary", year: 2026 },
      { countryCode: "RO", date: "2026-11-30", name: "St. Andrew's Day", year: 2026 },
      { countryCode: "RO", date: "2026-12-01", name: "National Day", year: 2026 },
      { countryCode: "RO", date: "2026-12-25", name: "Christmas Day", year: 2026 },
      { countryCode: "RO", date: "2026-12-26", name: "Second Day of Christmas", year: 2026 },
      // Romania (RO) 2027
      { countryCode: "RO", date: "2027-01-01", name: "New Year's Day", year: 2027 },
      { countryCode: "RO", date: "2027-01-02", name: "Day After New Year", year: 2027 },
      { countryCode: "RO", date: "2027-01-24", name: "Unification Day", year: 2027 },
      { countryCode: "RO", date: "2027-05-02", name: "Orthodox Easter Sunday", year: 2027 },
      { countryCode: "RO", date: "2027-05-03", name: "Orthodox Easter Monday", year: 2027 },
      { countryCode: "RO", date: "2027-05-01", name: "Labour Day", year: 2027 },
      { countryCode: "RO", date: "2027-06-01", name: "Children's Day", year: 2027 },
      { countryCode: "RO", date: "2027-06-20", name: "Pentecost Sunday", year: 2027 },
      { countryCode: "RO", date: "2027-06-21", name: "Pentecost Monday", year: 2027 },
      { countryCode: "RO", date: "2027-08-15", name: "Assumption of Mary", year: 2027 },
      { countryCode: "RO", date: "2027-11-30", name: "St. Andrew's Day", year: 2027 },
      { countryCode: "RO", date: "2027-12-01", name: "National Day", year: 2027 },
      { countryCode: "RO", date: "2027-12-25", name: "Christmas Day", year: 2027 },
      { countryCode: "RO", date: "2027-12-26", name: "Second Day of Christmas", year: 2027 },

      // United States (US) 2025
      { countryCode: "US", date: "2025-01-01", name: "New Year's Day", year: 2025 },
      { countryCode: "US", date: "2025-01-20", name: "Martin Luther King Jr. Day", year: 2025 },
      { countryCode: "US", date: "2025-02-17", name: "Presidents Day", year: 2025 },
      { countryCode: "US", date: "2025-05-26", name: "Memorial Day", year: 2025 },
      { countryCode: "US", date: "2025-07-04", name: "Independence Day", year: 2025 },
      { countryCode: "US", date: "2025-09-01", name: "Labor Day", year: 2025 },
      { countryCode: "US", date: "2025-10-13", name: "Columbus Day", year: 2025 },
      { countryCode: "US", date: "2025-11-11", name: "Veterans Day", year: 2025 },
      { countryCode: "US", date: "2025-11-27", name: "Thanksgiving Day", year: 2025 },
      { countryCode: "US", date: "2025-12-25", name: "Christmas Day", year: 2025 },
      // United States (US) 2026
      { countryCode: "US", date: "2026-01-01", name: "New Year's Day", year: 2026 },
      { countryCode: "US", date: "2026-01-19", name: "Martin Luther King Jr. Day", year: 2026 },
      { countryCode: "US", date: "2026-02-16", name: "Presidents Day", year: 2026 },
      { countryCode: "US", date: "2026-05-25", name: "Memorial Day", year: 2026 },
      { countryCode: "US", date: "2026-07-03", name: "Independence Day (Observed)", year: 2026 },
      { countryCode: "US", date: "2026-09-07", name: "Labor Day", year: 2026 },
      { countryCode: "US", date: "2026-10-12", name: "Columbus Day", year: 2026 },
      { countryCode: "US", date: "2026-11-11", name: "Veterans Day", year: 2026 },
      { countryCode: "US", date: "2026-11-26", name: "Thanksgiving Day", year: 2026 },
      { countryCode: "US", date: "2026-12-25", name: "Christmas Day", year: 2026 },
      // United States (US) 2027
      { countryCode: "US", date: "2027-01-01", name: "New Year's Day", year: 2027 },
      { countryCode: "US", date: "2027-01-18", name: "Martin Luther King Jr. Day", year: 2027 },
      { countryCode: "US", date: "2027-02-15", name: "Presidents Day", year: 2027 },
      { countryCode: "US", date: "2027-05-31", name: "Memorial Day", year: 2027 },
      { countryCode: "US", date: "2027-07-05", name: "Independence Day (Observed)", year: 2027 },
      { countryCode: "US", date: "2027-09-06", name: "Labor Day", year: 2027 },
      { countryCode: "US", date: "2027-10-11", name: "Columbus Day", year: 2027 },
      { countryCode: "US", date: "2027-11-11", name: "Veterans Day", year: 2027 },
      { countryCode: "US", date: "2027-11-25", name: "Thanksgiving Day", year: 2027 },
      { countryCode: "US", date: "2027-12-24", name: "Christmas Day (Observed)", year: 2027 },

      // United Kingdom (GB) 2025
      { countryCode: "GB", date: "2025-01-01", name: "New Year's Day", year: 2025 },
      { countryCode: "GB", date: "2025-04-18", name: "Good Friday", year: 2025 },
      { countryCode: "GB", date: "2025-04-21", name: "Easter Monday", year: 2025 },
      { countryCode: "GB", date: "2025-05-05", name: "Early May Bank Holiday", year: 2025 },
      { countryCode: "GB", date: "2025-05-26", name: "Spring Bank Holiday", year: 2025 },
      { countryCode: "GB", date: "2025-08-25", name: "Summer Bank Holiday", year: 2025 },
      { countryCode: "GB", date: "2025-12-25", name: "Christmas Day", year: 2025 },
      { countryCode: "GB", date: "2025-12-26", name: "Boxing Day", year: 2025 },
      // United Kingdom (GB) 2026
      { countryCode: "GB", date: "2026-01-01", name: "New Year's Day", year: 2026 },
      { countryCode: "GB", date: "2026-04-03", name: "Good Friday", year: 2026 },
      { countryCode: "GB", date: "2026-04-06", name: "Easter Monday", year: 2026 },
      { countryCode: "GB", date: "2026-05-04", name: "Early May Bank Holiday", year: 2026 },
      { countryCode: "GB", date: "2026-05-25", name: "Spring Bank Holiday", year: 2026 },
      { countryCode: "GB", date: "2026-08-31", name: "Summer Bank Holiday", year: 2026 },
      { countryCode: "GB", date: "2026-12-25", name: "Christmas Day", year: 2026 },
      { countryCode: "GB", date: "2026-12-28", name: "Boxing Day (Observed)", year: 2026 },
      // United Kingdom (GB) 2027
      { countryCode: "GB", date: "2027-01-01", name: "New Year's Day", year: 2027 },
      { countryCode: "GB", date: "2027-03-26", name: "Good Friday", year: 2027 },
      { countryCode: "GB", date: "2027-03-29", name: "Easter Monday", year: 2027 },
      { countryCode: "GB", date: "2027-05-03", name: "Early May Bank Holiday", year: 2027 },
      { countryCode: "GB", date: "2027-05-31", name: "Spring Bank Holiday", year: 2027 },
      { countryCode: "GB", date: "2027-08-30", name: "Summer Bank Holiday", year: 2027 },
      { countryCode: "GB", date: "2027-12-27", name: "Christmas Day (Observed)", year: 2027 },
      { countryCode: "GB", date: "2027-12-28", name: "Boxing Day (Observed)", year: 2027 },

      // Germany (DE) 2025
      { countryCode: "DE", date: "2025-01-01", name: "Neujahr", year: 2025 },
      { countryCode: "DE", date: "2025-04-18", name: "Karfreitag", year: 2025 },
      { countryCode: "DE", date: "2025-04-21", name: "Ostermontag", year: 2025 },
      { countryCode: "DE", date: "2025-05-01", name: "Tag der Arbeit", year: 2025 },
      { countryCode: "DE", date: "2025-05-29", name: "Christi Himmelfahrt", year: 2025 },
      { countryCode: "DE", date: "2025-06-09", name: "Pfingstmontag", year: 2025 },
      { countryCode: "DE", date: "2025-10-03", name: "Tag der Deutschen Einheit", year: 2025 },
      { countryCode: "DE", date: "2025-12-25", name: "Erster Weihnachtstag", year: 2025 },
      { countryCode: "DE", date: "2025-12-26", name: "Zweiter Weihnachtstag", year: 2025 },
      // Germany (DE) 2026
      { countryCode: "DE", date: "2026-01-01", name: "Neujahr", year: 2026 },
      { countryCode: "DE", date: "2026-04-03", name: "Karfreitag", year: 2026 },
      { countryCode: "DE", date: "2026-04-06", name: "Ostermontag", year: 2026 },
      { countryCode: "DE", date: "2026-05-01", name: "Tag der Arbeit", year: 2026 },
      { countryCode: "DE", date: "2026-05-14", name: "Christi Himmelfahrt", year: 2026 },
      { countryCode: "DE", date: "2026-05-25", name: "Pfingstmontag", year: 2026 },
      { countryCode: "DE", date: "2026-10-03", name: "Tag der Deutschen Einheit", year: 2026 },
      { countryCode: "DE", date: "2026-12-25", name: "Erster Weihnachtstag", year: 2026 },
      { countryCode: "DE", date: "2026-12-26", name: "Zweiter Weihnachtstag", year: 2026 },
      // Germany (DE) 2027
      { countryCode: "DE", date: "2027-01-01", name: "Neujahr", year: 2027 },
      { countryCode: "DE", date: "2027-03-26", name: "Karfreitag", year: 2027 },
      { countryCode: "DE", date: "2027-03-29", name: "Ostermontag", year: 2027 },
      { countryCode: "DE", date: "2027-05-01", name: "Tag der Arbeit", year: 2027 },
      { countryCode: "DE", date: "2027-05-06", name: "Christi Himmelfahrt", year: 2027 },
      { countryCode: "DE", date: "2027-05-17", name: "Pfingstmontag", year: 2027 },
      { countryCode: "DE", date: "2027-10-03", name: "Tag der Deutschen Einheit", year: 2027 },
      { countryCode: "DE", date: "2027-12-25", name: "Erster Weihnachtstag", year: 2027 },
      { countryCode: "DE", date: "2027-12-26", name: "Zweiter Weihnachtstag", year: 2027 },

      // France (FR) 2025
      { countryCode: "FR", date: "2025-01-01", name: "Jour de l'An", year: 2025 },
      { countryCode: "FR", date: "2025-04-21", name: "Lundi de Pâques", year: 2025 },
      { countryCode: "FR", date: "2025-05-01", name: "Fête du Travail", year: 2025 },
      { countryCode: "FR", date: "2025-05-08", name: "Victoire 1945", year: 2025 },
      { countryCode: "FR", date: "2025-05-29", name: "Ascension", year: 2025 },
      { countryCode: "FR", date: "2025-06-09", name: "Lundi de Pentecôte", year: 2025 },
      { countryCode: "FR", date: "2025-07-14", name: "Fête Nationale", year: 2025 },
      { countryCode: "FR", date: "2025-08-15", name: "Assomption", year: 2025 },
      { countryCode: "FR", date: "2025-11-01", name: "Toussaint", year: 2025 },
      { countryCode: "FR", date: "2025-11-11", name: "Armistice", year: 2025 },
      { countryCode: "FR", date: "2025-12-25", name: "Noël", year: 2025 },
      // France (FR) 2026
      { countryCode: "FR", date: "2026-01-01", name: "Jour de l'An", year: 2026 },
      { countryCode: "FR", date: "2026-04-06", name: "Lundi de Pâques", year: 2026 },
      { countryCode: "FR", date: "2026-05-01", name: "Fête du Travail", year: 2026 },
      { countryCode: "FR", date: "2026-05-08", name: "Victoire 1945", year: 2026 },
      { countryCode: "FR", date: "2026-05-14", name: "Ascension", year: 2026 },
      { countryCode: "FR", date: "2026-05-25", name: "Lundi de Pentecôte", year: 2026 },
      { countryCode: "FR", date: "2026-07-14", name: "Fête Nationale", year: 2026 },
      { countryCode: "FR", date: "2026-08-15", name: "Assomption", year: 2026 },
      { countryCode: "FR", date: "2026-11-01", name: "Toussaint", year: 2026 },
      { countryCode: "FR", date: "2026-11-11", name: "Armistice", year: 2026 },
      { countryCode: "FR", date: "2026-12-25", name: "Noël", year: 2026 },
      // France (FR) 2027
      { countryCode: "FR", date: "2027-01-01", name: "Jour de l'An", year: 2027 },
      { countryCode: "FR", date: "2027-03-29", name: "Lundi de Pâques", year: 2027 },
      { countryCode: "FR", date: "2027-05-01", name: "Fête du Travail", year: 2027 },
      { countryCode: "FR", date: "2027-05-08", name: "Victoire 1945", year: 2027 },
      { countryCode: "FR", date: "2027-05-06", name: "Ascension", year: 2027 },
      { countryCode: "FR", date: "2027-05-17", name: "Lundi de Pentecôte", year: 2027 },
      { countryCode: "FR", date: "2027-07-14", name: "Fête Nationale", year: 2027 },
      { countryCode: "FR", date: "2027-08-15", name: "Assomption", year: 2027 },
      { countryCode: "FR", date: "2027-11-01", name: "Toussaint", year: 2027 },
      { countryCode: "FR", date: "2027-11-11", name: "Armistice", year: 2027 },
      { countryCode: "FR", date: "2027-12-25", name: "Noël", year: 2027 },
    ];

    for (const holiday of holidays) {
      await db!.insert(holidayCatalog).values(holiday).onConflictDoNothing();
    }

    console.log("[DatabaseStorage] Holiday catalog seeded successfully");
  }

  // Company Holiday Overrides
  async getCompanyHolidayOverrides(companyId: string, year?: number): Promise<CompanyHolidayOverride[]> {
    if (year) {
      const yearStart = `${year}-01-01`;
      const yearEnd = `${year}-12-31`;
      return await db!.select().from(companyHolidayOverrides)
        .where(and(
          eq(companyHolidayOverrides.companyId, companyId),
          gte(companyHolidayOverrides.date, yearStart),
          lte(companyHolidayOverrides.date, yearEnd)
        ))
        .orderBy(companyHolidayOverrides.date);
    }
    return await db!.select().from(companyHolidayOverrides)
      .where(eq(companyHolidayOverrides.companyId, companyId))
      .orderBy(companyHolidayOverrides.date);
  }

  async createCompanyHolidayOverride(override: InsertCompanyHolidayOverride): Promise<CompanyHolidayOverride> {
    const [created] = await db!.insert(companyHolidayOverrides).values(override).returning();
    return created;
  }

  async deleteCompanyHolidayOverride(id: string): Promise<boolean> {
    const result = await db!.delete(companyHolidayOverrides).where(eq(companyHolidayOverrides.id, id)).returning();
    return result.length > 0;
  }

  // Marketplace Items
  async getMarketplaceItems(companyId?: string): Promise<MarketplaceItem[]> {
    if (companyId) {
      return await db!.select().from(marketplaceItems)
        .where(or(
          isNull(marketplaceItems.companyId),
          eq(marketplaceItems.companyId, companyId)
        ))
        .orderBy(marketplaceItems.name);
    }
    return await db!.select().from(marketplaceItems)
      .where(isNull(marketplaceItems.companyId))
      .orderBy(marketplaceItems.name);
  }

  async getMarketplaceItemById(id: string): Promise<MarketplaceItem | undefined> {
    const result = await db!.select().from(marketplaceItems).where(eq(marketplaceItems.id, id));
    return result[0];
  }

  async createMarketplaceItem(item: InsertMarketplaceItem): Promise<MarketplaceItem> {
    const [created] = await db!.insert(marketplaceItems).values(item).returning();
    return created;
  }

  async updateMarketplaceItem(id: string, updates: Partial<InsertMarketplaceItem>): Promise<MarketplaceItem | undefined> {
    const existing = await this.getMarketplaceItemById(id);
    if (!existing) return undefined;
    const [updated] = await db!.update(marketplaceItems)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(marketplaceItems.id, id))
      .returning();
    return updated;
  }

  async deleteMarketplaceItem(id: string): Promise<boolean> {
    const result = await db!.delete(marketplaceItems).where(eq(marketplaceItems.id, id)).returning();
    return result.length > 0;
  }

  async seedDefaultMarketplaceItems(): Promise<void> {
    const existingItems = await db!.select().from(marketplaceItems).where(isNull(marketplaceItems.companyId)).limit(1);
    if (existingItems.length > 0) {
      console.log("[DatabaseStorage] Default marketplace items already seeded, skipping...");
      return;
    }

    console.log("[DatabaseStorage] Seeding default marketplace items...");

    const defaultItems: InsertMarketplaceItem[] = [
      { companyId: null, name: "Monitor", description: "High-quality external monitor", coinCost: 200, category: "electronics", isActive: true },
      { companyId: null, name: "Keyboard", description: "Mechanical keyboard", coinCost: 80, category: "electronics", isActive: true },
      { companyId: null, name: "Mouse", description: "Ergonomic wireless mouse", coinCost: 50, category: "electronics", isActive: true },
      { companyId: null, name: "Microphone", description: "Professional USB microphone", coinCost: 120, category: "electronics", isActive: true },
      { companyId: null, name: "Studio Speakers", description: "Desktop studio speakers", coinCost: 150, category: "electronics", isActive: true },
      { companyId: null, name: "Headphones", description: "Noise-cancelling headphones", coinCost: 100, category: "electronics", isActive: true },
      { companyId: null, name: "Power Bank", description: "Portable power bank", coinCost: 40, category: "accessories", isActive: true },
    ];

    for (const item of defaultItems) {
      await db!.insert(marketplaceItems).values(item).onConflictDoNothing();
    }

    console.log("[DatabaseStorage] Default marketplace items seeded successfully");
  }

  // Marketplace Orders
  async getMarketplaceOrders(companyId: string, filters?: { status?: string; userId?: string }): Promise<MarketplaceOrderWithDetails[]> {
    let conditions = [eq(marketplaceOrders.companyId, companyId)];
    
    if (filters?.status) {
      conditions.push(eq(marketplaceOrders.status, filters.status));
    }
    if (filters?.userId) {
      conditions.push(eq(marketplaceOrders.userId, filters.userId));
    }

    const orders = await db!.select().from(marketplaceOrders)
      .where(and(...conditions))
      .orderBy(desc(marketplaceOrders.submittedAt));

    const ordersWithDetails: MarketplaceOrderWithDetails[] = [];
    for (const order of orders) {
      const user = await this.getUser(order.userId);
      const item = await this.getMarketplaceItemById(order.itemId);
      ordersWithDetails.push({
        ...order,
        userName: user?.displayName,
        userAvatar: user?.avatar || undefined,
        userEmail: user?.email,
        itemImageUrl: item?.imageUrl || undefined,
      });
    }
    return ordersWithDetails;
  }

  async getMarketplaceOrderById(id: string): Promise<MarketplaceOrder | undefined> {
    const result = await db!.select().from(marketplaceOrders).where(eq(marketplaceOrders.id, id));
    return result[0];
  }

  async getMarketplaceOrdersByUser(userId: string, companyId: string): Promise<MarketplaceOrderWithDetails[]> {
    return await this.getMarketplaceOrders(companyId, { userId });
  }

  async getPendingMarketplaceOrders(companyId: string): Promise<MarketplaceOrderWithDetails[]> {
    return await this.getMarketplaceOrders(companyId, { status: "pending" });
  }

  async createMarketplaceOrder(order: InsertMarketplaceOrder): Promise<MarketplaceOrder> {
    await this.deductCoins(
      order.userId,
      order.companyId,
      order.totalCoinCost,
      "marketplace_purchase",
      `Purchased ${order.itemNameSnapshot}`,
      order.itemId
    );

    const [created] = await db!.insert(marketplaceOrders).values(order).returning();
    return created;
  }

  async updateMarketplaceOrder(id: string, updates: Partial<MarketplaceOrder>): Promise<MarketplaceOrder | undefined> {
    const existing = await this.getMarketplaceOrderById(id);
    if (!existing) return undefined;
    const { id: _, ...updateFields } = updates;
    const [updated] = await db!.update(marketplaceOrders)
      .set(updateFields)
      .where(eq(marketplaceOrders.id, id))
      .returning();
    return updated;
  }

  async approveMarketplaceOrder(id: string, reviewedBy: string, notes?: string): Promise<MarketplaceOrder | undefined> {
    return await this.updateMarketplaceOrder(id, {
      status: "approved",
      reviewedBy,
      reviewedAt: new Date(),
      reviewerNotes: notes,
    });
  }

  async rejectMarketplaceOrder(id: string, reviewedBy: string, notes?: string): Promise<MarketplaceOrder | undefined> {
    const order = await this.getMarketplaceOrderById(id);
    if (!order) return undefined;

    await this.addCoins(
      order.userId,
      order.companyId,
      order.totalCoinCost,
      "marketplace_refund",
      `Refund for rejected order: ${order.itemNameSnapshot}`,
      order.id
    );

    return await this.updateMarketplaceOrder(id, {
      status: "rejected",
      reviewedBy,
      reviewedAt: new Date(),
      reviewerNotes: notes,
    });
  }

  async fulfillMarketplaceOrder(id: string): Promise<MarketplaceOrder | undefined> {
    return await this.updateMarketplaceOrder(id, {
      status: "fulfilled",
      fulfilledAt: new Date(),
    });
  }

  async createRankPromotion(promotion: InsertRankPromotion): Promise<RankPromotion> {
    const [result] = await db!.insert(rankPromotions).values(promotion).returning();
    return result;
  }

  async getPendingRankPromotion(userId: string): Promise<RankPromotion | undefined> {
    const [result] = await db!.select().from(rankPromotions)
      .where(and(eq(rankPromotions.userId, userId), eq(rankPromotions.status, "pending")))
      .limit(1);
    return result;
  }

  async getRankPromotionsByCompany(companyId: string, status?: string): Promise<RankPromotion[]> {
    const conditions = [eq(rankPromotions.companyId, companyId)];
    if (status) {
      conditions.push(eq(rankPromotions.status, status));
    }
    return await db!.select().from(rankPromotions)
      .where(and(...conditions))
      .orderBy(desc(rankPromotions.createdAt));
  }

  async getRankPromotion(id: string): Promise<RankPromotion | undefined> {
    const [result] = await db!.select().from(rankPromotions).where(eq(rankPromotions.id, id));
    return result;
  }

  async approveRankPromotion(id: string, reviewedBy: string): Promise<RankPromotion | undefined> {
    const [result] = await db!.update(rankPromotions)
      .set({ status: "approved", reviewedBy, reviewedAt: new Date() })
      .where(eq(rankPromotions.id, id))
      .returning();
    return result;
  }

  async rejectRankPromotion(id: string, reviewedBy: string, reason?: string): Promise<RankPromotion | undefined> {
    const [result] = await db!.update(rankPromotions)
      .set({ status: "rejected", reviewedBy, reviewedAt: new Date(), rejectionReason: reason || null })
      .where(eq(rankPromotions.id, id))
      .returning();
    return result;
  }

  // Notion Integration
  async getNotionIntegration(companyId: number): Promise<NotionIntegration | undefined> {
    const [result] = await db!.select().from(notionIntegrations).where(eq(notionIntegrations.companyId, companyId));
    return result;
  }

  async getAllEnabledNotionIntegrations(): Promise<NotionIntegration[]> {
    return db!.select().from(notionIntegrations).where(eq(notionIntegrations.enabled, true));
  }

  async upsertNotionIntegration(config: InsertNotionIntegration): Promise<NotionIntegration> {
    const existing = await this.getNotionIntegration(config.companyId);
    if (existing) {
      const { companyId, id, createdAt, ...updateFields } = config as any;
      const [updated] = await db!.update(notionIntegrations)
        .set({ ...updateFields, updatedAt: new Date() })
        .where(eq(notionIntegrations.companyId, config.companyId))
        .returning();
      return updated;
    }
    const { id, createdAt, updatedAt, ...insertFields } = config as any;
    const [created] = await db!.insert(notionIntegrations).values(insertFields).returning();
    return created;
  }

  async deleteNotionIntegration(companyId: number): Promise<boolean> {
    const result = await db!.delete(notionIntegrations).where(eq(notionIntegrations.companyId, companyId));
    return true;
  }

  // Notion Projects
  async getNotionProjects(companyId: number): Promise<NotionProject[]> {
    return await db!.select().from(notionProjects)
      .where(eq(notionProjects.companyId, companyId))
      .orderBy(desc(notionProjects.lastSyncAt));
  }

  async getNotionProjectByPageId(companyId: number, notionPageId: string): Promise<NotionProject | undefined> {
    const [result] = await db!.select().from(notionProjects)
      .where(and(eq(notionProjects.companyId, companyId), eq(notionProjects.notionPageId, notionPageId)));
    return result;
  }

  async upsertNotionProject(project: InsertNotionProject): Promise<NotionProject> {
    const existing = await this.getNotionProjectByPageId(project.companyId, project.notionPageId);
    if (existing) {
      const { id, companyId, notionPageId, createdAt, updatedAt, lastSyncAt, ...updateFields } = project as any;
      const [updated] = await db!.update(notionProjects)
        .set({ ...updateFields, lastSyncAt: new Date() })
        .where(eq(notionProjects.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await db!.insert(notionProjects).values({ ...project, lastSyncAt: new Date() }).returning();
    return created;
  }

  async updateNotionProject(id: number, updates: Partial<NotionProject>): Promise<NotionProject | undefined> {
    const [updated] = await db!.update(notionProjects)
      .set(updates)
      .where(eq(notionProjects.id, id))
      .returning();
    return updated;
  }

  // Notion Status History
  async getNotionStatusHistory(companyId: number, notionPageId: string): Promise<NotionStatusHistory[]> {
    return await db!.select().from(notionStatusHistory)
      .where(and(eq(notionStatusHistory.companyId, companyId), eq(notionStatusHistory.notionPageId, notionPageId)))
      .orderBy(desc(notionStatusHistory.enteredAt));
  }

  async getActiveStatusEntry(companyId: number, notionPageId: string): Promise<NotionStatusHistory | undefined> {
    const [result] = await db!.select().from(notionStatusHistory)
      .where(and(
        eq(notionStatusHistory.companyId, companyId),
        eq(notionStatusHistory.notionPageId, notionPageId),
        isNull(notionStatusHistory.leftAt)
      ))
      .orderBy(desc(notionStatusHistory.enteredAt))
      .limit(1);
    return result;
  }

  async createNotionStatusEntry(entry: { companyId: number; notionPageId: string; status: string; enteredAt: Date }): Promise<NotionStatusHistory> {
    const [created] = await db!.insert(notionStatusHistory).values({
      companyId: entry.companyId,
      notionPageId: entry.notionPageId,
      status: entry.status,
      enteredAt: entry.enteredAt,
    }).returning();
    return created;
  }

  async closeStatusEntry(id: number, leftAt: Date): Promise<NotionStatusHistory | undefined> {
    const [entry] = await db!.select().from(notionStatusHistory).where(eq(notionStatusHistory.id, id));
    if (!entry) return undefined;
    const durationSeconds = Math.floor((leftAt.getTime() - entry.enteredAt.getTime()) / 1000);
    const [updated] = await db!.update(notionStatusHistory)
      .set({ leftAt, durationSeconds })
      .where(eq(notionStatusHistory.id, id))
      .returning();
    return updated;
  }
}

export class MemStorage implements IStorage {
  private usersMap: Map<string, User>;
  private notifications: Map<string, Notification>;
  private badges: Map<string, Badge>;
  private userBadges: Map<string, UserBadge>;
  private xpEvents: Map<string, XpEvent>;
  private pointEvents: Map<string, PointEvent>;
  private tutorials: Map<string, Tutorial>;
  private tutorialRequirements: Map<string, TutorialRequirement>;
  private tutorialCompletions: Map<string, TutorialCompletion>;
  private teams: Map<string, Team>;
  private departments: Map<string, Department>;
  private rewardRequests: Map<string, RewardRequest>;
  private xpRules: Map<string, XpRule>;
  private userSettings: Map<string, UserSettings>;
  private pointApprovals: Map<string, PointApproval>;
  private houses: Map<string, House>;
  private houseMembers: Map<string, HouseMember>;
  private assignments: Map<string, Assignment>;
  private assignmentQuestions: Map<string, AssignmentQuestion>;
  private assignmentAssignees: Map<string, AssignmentAssignee>;
  private careerTemplatesMap: Map<string, CareerTemplate>;
  private managerCareerTracksMap: Map<string, ManagerCareerTrack>;

  constructor() {
    this.usersMap = new Map();
    this.notifications = new Map();
    this.badges = new Map();
    this.userBadges = new Map();
    this.xpEvents = new Map();
    this.pointEvents = new Map();
    this.tutorials = new Map();
    this.tutorialRequirements = new Map();
    this.tutorialCompletions = new Map();
    this.teams = new Map();
    this.departments = new Map();
    this.rewardRequests = new Map();
    this.xpRules = new Map();
    this.userSettings = new Map();
    this.pointApprovals = new Map();
    this.houses = new Map();
    this.houseMembers = new Map();
    this.assignments = new Map();
    this.assignmentQuestions = new Map();
    this.assignmentAssignees = new Map();
    this.careerTemplatesMap = new Map();
    this.managerCareerTracksMap = new Map();

    this.seedData();
  }

  private seedData() {
    // Seed departments
    const dept1: Department = {
      id: "dept-1",
      name: "Post-Production",
      description: null,
      tenantId: "tenant-1",
      createdAt: new Date(),
    };
    this.departments.set(dept1.id, dept1);

    // Seed teams
    const team1: Team = {
      id: "team-1",
      name: "Video Editors",
      departmentId: "dept-1",
      managerId: "mgr-1",
      createdAt: new Date(),
    };
    this.teams.set(team1.id, team1);

    const team2: Team = {
      id: "team-2",
      name: "Motion Graphics",
      departmentId: "dept-1",
      managerId: "mgr-1",
      createdAt: new Date(),
    };
    this.teams.set(team2.id, team2);

    // Seed badges (rarities: normal=white, rare=blue, legendary=gold, special=green for manager-created)
    const seedBadges: InsertBadge[] = [
      { name: "Quick Learner", description: "Completed 5 tutorials in one week", icon: "zap", category: "achievement", rarity: "rare" },
      { name: "Speed Demon", description: "Delivered 10 projects ahead of deadline", icon: "clock", category: "achievement", rarity: "rare" },
      { name: "First Steps", description: "Completed your first tutorial", icon: "book", category: "achievement", rarity: "normal" },
      { name: "Color Master", description: "Unlocked all nodes in the Colorist skill tree", icon: "sparkles", category: "specialization", rarity: "legendary" },
      { name: "Team Player", description: "Helped 5 colleagues with their projects", icon: "heart", category: "achievement", rarity: "rare" },
      { name: "Perfectionist", description: "Achieved 100% on 3 quiz attempts", icon: "target", category: "achievement", rarity: "rare" },
      { name: "Early Bird", description: "Completed 5 projects before noon", icon: "star", category: "achievement", rarity: "normal" },
      { name: "Motion Specialist", description: "Completed all Motion Graphics tutorials", icon: "flame", category: "specialization", rarity: "rare" },
      { name: "Sound Wizard", description: "Mastered the Sound skill tree", icon: "award", category: "specialization", rarity: "legendary" },
      { name: "Workflow Pro", description: "Optimized team workflow 10 times", icon: "trophy", category: "achievement", rarity: "legendary" },
    ];

    seedBadges.forEach(badge => {
      const id = randomUUID();
      this.badges.set(id, { 
        id,
        name: badge.name,
        description: badge.description,
        icon: badge.icon,
        category: badge.category,
        rarity: badge.rarity || "normal",
        isSystemBadge: true,
        createdBy: null,
        createdAt: new Date(),
      });
    });

    // Seed users with cumulative XP values matching RANK_XP_THRESHOLDS
    // Entry: [0, 500, 1100, 1800, 2600, 3600], Junior: [3600, 4800, 6400, 8400, 10800, 14000]
    // Mid: [14000, 17000, 21000, 26000, 32000, 40000], Senior: [40000, 49000, 60000, 73000, 88000, 108000]
    const seedUsersList: InsertUser[] = [
      {
        username: "alex.chen",
        password: "hashed",
        email: "alex@company.com",
        displayName: "Alex Chen",
        role: "employee",
        teamId: "team-1",
        departmentId: "dept-1",
        currentRank: "Junior",
        currentLevel: 3,
        currentPoints: 650,
        totalXpLifetime: 7200,
        lifetimePoints: 3850,
        titleLabel: "Video Editor",
      },
      {
        username: "jordan.lee",
        password: "hashed",
        email: "jordan@company.com",
        displayName: "Jordan Lee",
        role: "employee",
        teamId: "team-1",
        departmentId: "dept-1",
        currentRank: "Junior",
        currentLevel: 2,
        currentPoints: 420,
        totalXpLifetime: 5200,
        lifetimePoints: 2800,
        titleLabel: "Video Editor",
      },
      {
        username: "sam.taylor",
        password: "hashed",
        email: "sam@company.com",
        displayName: "Sam Taylor",
        role: "employee",
        teamId: "team-1",
        departmentId: "dept-1",
        currentRank: "Junior",
        currentLevel: 2,
        currentPoints: 280,
        totalXpLifetime: 5000,
        lifetimePoints: 2400,
        titleLabel: "Video Editor",
      },
      {
        username: "morgan.kim",
        password: "hashed",
        email: "morgan@company.com",
        displayName: "Morgan Kim",
        role: "employee",
        teamId: "team-1",
        departmentId: "dept-1",
        currentRank: "Junior",
        currentLevel: 1,
        currentPoints: 450,
        totalXpLifetime: 3800,
        lifetimePoints: 1250,
        titleLabel: "Video Editor",
      },
      {
        username: "casey.brown",
        password: "hashed",
        email: "casey@company.com",
        displayName: "Casey Brown",
        role: "employee",
        teamId: "team-1",
        departmentId: "dept-1",
        currentRank: "Team Member",
        currentLevel: 5,
        currentPoints: 780,
        totalXpLifetime: 3000,
        lifetimePoints: 3500,
        titleLabel: "Video Editor",
      },
      {
        username: "sarah.wilson",
        password: "hashed",
        email: "sarah@company.com",
        displayName: "Sarah Wilson",
        role: "manager",
        teamId: "team-1",
        departmentId: "dept-1",
        currentRank: "Manager",
        currentLevel: 3,
        currentPoints: 1200,
        totalXpLifetime: 52000,
        lifetimePoints: 28000,
        titleLabel: "Department Manager",
      },
      {
        username: "james.founder",
        password: "Sogard1988!",
        email: "james@company.com",
        displayName: "James Founder",
        role: "owner",
        currentRank: "Owner",
        currentLevel: 2,
        currentPoints: 2800,
        totalXpLifetime: 250000,
        lifetimePoints: 95000,
        titleLabel: "CEO",
      },
      // Motion Graphics team members
      {
        username: "emma.davis",
        password: "hashed",
        email: "emma@company.com",
        displayName: "Emma Davis",
        role: "employee",
        teamId: "team-2",
        departmentId: "dept-1",
        currentRank: "Senior",
        currentLevel: 2,
        currentPoints: 950,
        totalXpLifetime: 52000,
        lifetimePoints: 12500,
        titleLabel: "Motion Designer",
      },
      {
        username: "liam.martinez",
        password: "hashed",
        email: "liam@company.com",
        displayName: "Liam Martinez",
        role: "employee",
        teamId: "team-2",
        departmentId: "dept-1",
        currentRank: "Junior",
        currentLevel: 4,
        currentPoints: 820,
        totalXpLifetime: 9000,
        lifetimePoints: 5600,
        titleLabel: "Motion Designer",
      },
      {
        username: "olivia.garcia",
        password: "hashed",
        email: "olivia@company.com",
        displayName: "Olivia Garcia",
        role: "employee",
        teamId: "team-2",
        departmentId: "dept-1",
        currentRank: "Junior",
        currentLevel: 3,
        currentPoints: 580,
        totalXpLifetime: 6800,
        lifetimePoints: 4100,
        titleLabel: "Motion Designer",
      },
      {
        username: "noah.johnson",
        password: "hashed",
        email: "noah@company.com",
        displayName: "Noah Johnson",
        role: "employee",
        teamId: "team-2",
        departmentId: "dept-1",
        currentRank: "Team Member",
        currentLevel: 5,
        currentPoints: 690,
        totalXpLifetime: 2800,
        lifetimePoints: 3200,
        titleLabel: "Motion Designer",
      },
    ];

    seedUsersList.forEach(user => {
      const id = user.username === "alex.chen" ? "emp-1" 
        : user.username === "sarah.wilson" ? "mgr-1"
        : user.username === "james.founder" ? "own-1"
        : randomUUID();
      this.usersMap.set(id, { 
        id,
        username: user.username,
        password: user.password,
        email: user.email,
        displayName: user.displayName,
        bio: null,
        avatar: null,
        role: user.role || "employee",
        teamId: user.teamId || null,
        departmentId: user.departmentId || null,
        currentRank: user.currentRank || "Team Member",
        currentLevel: user.currentLevel || 1,
        currentPoints: user.currentPoints || 0,
        totalXpLifetime: user.totalXpLifetime || 0,
        lifetimePoints: user.lifetimePoints || 0,
        titleLabel: user.titleLabel || "Team Member",
        careerPathId: null,
        createdAt: new Date(),
      });
    });
    
    this.seedUsersToDatabase();
    
    this.seedRemainingData();
  }

  private async seedUsersToDatabase() {
    if (!db) return;
    
    try {
      for (const [id, user] of Array.from(this.usersMap.entries())) {
        const existing = await db.select({ id: users.id }).from(users).where(eq(users.id, id));
        if (existing.length === 0) {
          await db.insert(users).values({
            id: user.id,
            username: user.username,
            password: user.password,
            email: user.email,
            displayName: user.displayName,
            avatar: user.avatar,
            role: user.role,
            teamId: user.teamId,
            departmentId: user.departmentId,
            currentRank: user.currentRank,
            currentLevel: user.currentLevel,
            currentPoints: user.currentPoints,
            totalXpLifetime: user.totalXpLifetime,
            lifetimePoints: user.lifetimePoints,
            titleLabel: user.titleLabel,
          });
        }
      }
    } catch (e) {
    }
  }

  private seedRemainingData() {
    // Award some badges to users
    const badgeIds = Array.from(this.badges.keys());
    if (badgeIds.length >= 5) {
      // Alex gets 5 badges
      [badgeIds[0], badgeIds[1], badgeIds[2], badgeIds[3], badgeIds[4]].forEach(badgeId => {
        const ubId = randomUUID();
        this.userBadges.set(ubId, {
          id: ubId,
          userId: "emp-1",
          badgeId,
          awardedBy: null,
          reason: null,
          earnedAt: new Date(),
        });
      });
    }

    // Seed notifications
    const notifications: InsertNotification[] = [
      {
        userId: "emp-1",
        type: "xp_gain",
        title: "XP Earned!",
        message: "You earned 50 XP for completing the Color Grading Basics tutorial.",
        data: { amount: 50 },
        read: false,
      },
      {
        userId: "emp-1",
        type: "level_up",
        title: "Level Up!",
        message: "Congratulations! You've reached Level 3 in Junior rank!",
        data: { newLevel: 3, rank: "Junior" },
        read: false,
      },
      {
        userId: "emp-1",
        type: "badge_unlock",
        title: "New Badge Unlocked!",
        message: "You've earned the 'Quick Learner' badge for completing 5 tutorials.",
        data: { badgeName: "Quick Learner", badgeIcon: "zap" },
        read: true,
      },
      {
        userId: "mgr-1",
        type: "approval_request",
        title: "Reward Approval Needed",
        message: "Alex Chen has requested a level-up reward.",
        data: { requestId: "req-1" },
        read: false,
      },
    ];

    notifications.forEach(notif => {
      const id = randomUUID();
      this.notifications.set(id, {
        id,
        userId: notif.userId,
        type: notif.type,
        title: notif.title,
        message: notif.message,
        data: notif.data ?? null,
        read: notif.read ?? false,
        createdAt: new Date(Date.now() - Math.random() * 1000 * 60 * 60 * 24),
      });
    });

    // Seed tutorials (updated for new schema without requirement fields)
    const tutorials: InsertTutorial[] = [
      {
        title: "Color Grading Fundamentals",
        description: "Learn the basics of color grading in DaVinci Resolve",
        youtubeUrl: "https://youtube.com/watch?v=example1",
        xpReward: 50,
        category: "colorist",
        skillTreeId: "colorist",
        companyId: "default-company",
        createdBy: "mgr-1",
      },
      {
        title: "Advanced Motion Graphics",
        description: "Create stunning motion graphics in After Effects",
        youtubeUrl: "https://youtube.com/watch?v=example2",
        xpReward: 75,
        category: "motion",
        skillTreeId: "motion",
        companyId: "default-company",
        createdBy: "mgr-1",
      },
      {
        title: "Sound Design Basics",
        description: "Master the fundamentals of audio editing",
        youtubeUrl: "https://youtube.com/watch?v=example3",
        xpReward: 50,
        category: "sound",
        skillTreeId: "sound",
        companyId: "default-company",
        createdBy: "mgr-1",
      },
    ];

    const tutorialIds: string[] = [];
    tutorials.forEach(tutorial => {
      const id = randomUUID();
      tutorialIds.push(id);
      this.tutorials.set(id, { 
        id,
        companyId: tutorial.companyId,
        title: tutorial.title,
        description: tutorial.description,
        youtubeUrl: tutorial.youtubeUrl || null,
        xpReward: tutorial.xpReward || 50,
        category: tutorial.category || "general",
        skillTreeId: tutorial.skillTreeId || null,
        createdBy: tutorial.createdBy,
        createdAt: new Date(),
      });
    });

    // Seed tutorial requirements
    if (tutorialIds.length >= 2) {
      const req1Id = randomUUID();
      this.tutorialRequirements.set(req1Id, {
        id: req1Id,
        tutorialId: tutorialIds[0],
        teamId: "team-1",
        isMandatory: true,
        requiredRank: "Entry",
        requiredLevel: 1,
        assignedBy: "mgr-1",
        createdAt: new Date(),
      });

      const req2Id = randomUUID();
      this.tutorialRequirements.set(req2Id, {
        id: req2Id,
        tutorialId: tutorialIds[1],
        teamId: "team-2",
        isMandatory: false,
        requiredRank: "Junior",
        requiredLevel: 2,
        assignedBy: "mgr-1",
        createdAt: new Date(),
      });
    }

    // Seed XP events
    const xpEvents: InsertXpEvent[] = [
      { userId: "emp-1", amount: 75, source: "tutorial", reason: "Completed Q4 Marketing Video tutorial" },
      { userId: "emp-1", amount: 50, source: "tutorial", reason: "Color Grading Fundamentals" },
      { userId: "emp-1", amount: 25, source: "assignment", reason: "Passed Color Theory assignment" },
    ];

    xpEvents.forEach(event => {
      const id = randomUUID();
      this.xpEvents.set(id, {
        ...event,
        id,
        metadata: null,
        createdAt: new Date(Date.now() - Math.random() * 1000 * 60 * 60 * 48),
      });
    });

    // Seed Point events (manager-awarded points)
    const pointEventsList: InsertPointEvent[] = [
      { userId: "emp-1", managerId: "mgr-1", amount: 100, reason: "Excellent work on client project" },
      { userId: "emp-1", managerId: "mgr-1", amount: 50, reason: "Helped team meet deadline" },
      { userId: "emp-1", managerId: "mgr-1", amount: 25, reason: "Great collaboration with motion team" },
    ];

    pointEventsList.forEach(event => {
      const id = randomUUID();
      this.pointEvents.set(id, {
        ...event,
        id,
        metadata: null,
        createdAt: new Date(Date.now() - Math.random() * 1000 * 60 * 60 * 48),
      });
    });

    // Seed reward requests
    const rewardRequests: RewardRequest[] = [
      {
        id: "req-1",
        companyId: null,
        userId: "emp-1",
        type: "level_up",
        status: "pending",
        requestedBy: "emp-1",
        approvedBy: null,
        rewardDetails: { level: 3, reward: "$50 Amazon Gift Card" },
        createdAt: new Date(),
        resolvedAt: null,
      },
      {
        id: "req-2",
        companyId: null,
        userId: "jordan.lee",
        type: "contribution",
        status: "pending",
        requestedBy: "jordan.lee",
        approvedBy: null,
        rewardDetails: { points: 100, description: "Extra project contribution" },
        createdAt: new Date(),
        resolvedAt: null,
      },
    ];

    rewardRequests.forEach(req => {
      this.rewardRequests.set(req.id, req);
    });

    // Seed XP rules
    const defaultXpRules: InsertXpRule[] = [
      {
        name: "Tutorial Completion",
        description: "XP awarded for completing a tutorial",
        xpAmount: 50,
        source: "tutorial",
        companyId: "default-company",
        createdBy: "own-1",
      },
      {
        name: "Assignment Pass",
        description: "XP awarded for passing an assignment",
        xpAmount: 100,
        source: "assignment",
        companyId: "default-company",
        createdBy: "own-1",
      },
      {
        name: "Skill Completion",
        description: "XP awarded for completing a skill tree node",
        xpAmount: 75,
        source: "skill_completion",
        companyId: "default-company",
        createdBy: "own-1",
      },
    ];

    defaultXpRules.forEach(rule => {
      const id = randomUUID();
      this.xpRules.set(id, { 
        id,
        name: rule.name,
        companyId: rule.companyId,
        description: rule.description,
        xpAmount: rule.xpAmount,
        source: rule.source,
        teamId: rule.teamId || null,
        createdBy: rule.createdBy,
        createdAt: new Date(),
      });
    });
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    const memUser = this.usersMap.get(id);
    if (!memUser) return undefined;
    
    if (db) {
      try {
        const dbUsers = await db.select({ avatar: users.avatar }).from(users).where(eq(users.id, id));
        if (dbUsers.length > 0 && dbUsers[0].avatar) {
          memUser.avatar = dbUsers[0].avatar;
          this.usersMap.set(id, memUser);
        }
      } catch {
      }
    }
    
    return memUser;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.usersMap.values()).find(
      (user) => user.username === username,
    );
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.usersMap.values()).find(
      (user) => user.email?.toLowerCase() === email.toLowerCase(),
    );
  }

  async getUsersByRole(role: UserRole): Promise<User[]> {
    const memUsers = Array.from(this.usersMap.values()).filter(u => u.role === role);
    await this.syncAvatarsFromDb(memUsers);
    return memUsers;
  }

  async getUsersByTeam(teamId: string): Promise<User[]> {
    const memUsers = Array.from(this.usersMap.values()).filter(u => u.teamId === teamId);
    await this.syncAvatarsFromDb(memUsers);
    return memUsers;
  }

  async getUsersByDepartment(departmentId: string): Promise<User[]> {
    const memUsers = Array.from(this.usersMap.values()).filter(u => u.departmentId === departmentId);
    await this.syncAvatarsFromDb(memUsers);
    return memUsers;
  }

  async getUsersByCompany(companyId: string): Promise<User[]> {
    const memUsers = Array.from(this.usersMap.values()).filter(
      u => u.companyId === companyId && u.status !== "suspended"
    );
    await this.syncAvatarsFromDb(memUsers);
    return memUsers;
  }

  async getAllUsers(): Promise<User[]> {
    const memUsers = Array.from(this.usersMap.values()).filter(u => u.status !== "suspended");
    await this.syncAvatarsFromDb(memUsers);
    return memUsers;
  }

  async getSuspendedUsers(): Promise<User[]> {
    return Array.from(this.usersMap.values()).filter(u => u.status === "suspended");
  }

  async suspendUser(id: string, suspendedBy: string): Promise<User | undefined> {
    const user = this.usersMap.get(id);
    if (!user) return undefined;
    
    user.status = "suspended";
    user.suspendedAt = new Date();
    user.suspendedBy = suspendedBy;
    this.usersMap.set(id, user);
    
    await this.blockEmail(user.email, suspendedBy, undefined, "suspended");
    
    return user;
  }

  async reactivateUser(id: string): Promise<User | undefined> {
    const user = this.usersMap.get(id);
    if (!user) return undefined;
    
    user.status = "active";
    user.suspendedAt = null;
    user.suspendedBy = null;
    this.usersMap.set(id, user);
    
    await this.unblockEmail(user.email);
    
    return user;
  }
  
  private async syncAvatarsFromDb(memUsers: User[]): Promise<void> {
    if (!db || memUsers.length === 0) return;
    
    try {
      const userIds = memUsers.map(u => u.id);
      const dbUsers = await db.select({ id: users.id, avatar: users.avatar }).from(users).where(inArray(users.id, userIds));
      const avatarMap = new Map(dbUsers.map(u => [u.id, u.avatar]));
      
      for (const memUser of memUsers) {
        const dbAvatar = avatarMap.get(memUser.id);
        if (dbAvatar) {
          memUser.avatar = dbAvatar;
          this.usersMap.set(memUser.id, memUser);
        }
      }
    } catch {
    }
  }

  async createUser(insertUser: InsertUser, explicitId?: string): Promise<User> {
    const id = explicitId || randomUUID();
    const user: User = { 
      id,
      username: insertUser.username,
      password: insertUser.password,
      email: insertUser.email,
      displayName: insertUser.displayName,
      bio: insertUser.bio || null,
      avatar: insertUser.avatar || null,
      role: insertUser.role || "employee",
      companyId: insertUser.companyId || null,
      teamId: insertUser.teamId || null,
      departmentId: insertUser.departmentId || null,
      currentRank: insertUser.currentRank || "Team Member",
      currentLevel: insertUser.currentLevel || 1,
      currentPoints: insertUser.currentPoints || 0,
      totalXpLifetime: insertUser.totalXpLifetime || 0,
      lifetimePoints: insertUser.lifetimePoints || 0,
      titleLabel: insertUser.titleLabel || "Team Member",
      careerPathId: insertUser.careerPathId || null,
      createdAt: new Date(),
      status: "active",
      suspendedAt: null,
      suspendedBy: null,
      ptoDaysTotal: insertUser.ptoDaysTotal || 21,
      ptoDaysUsed: insertUser.ptoDaysUsed || 0,
      employmentStartDate: insertUser.employmentStartDate || new Date(),
      workStatus: insertUser.workStatus || "home",
      workStatusSource: insertUser.workStatusSource || "manual",
      country: insertUser.country || null,
      city: insertUser.city || null,
      timezone: insertUser.timezone || null,
      coins: insertUser.coins || 0,
      workingHoursStart: insertUser.workingHoursStart || null,
      workingHoursEnd: insertUser.workingHoursEnd || null,
    };
    this.usersMap.set(id, user);
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const user = this.usersMap.get(id);
    if (!user) return undefined;
    const updated = { ...user, ...updates };
    this.usersMap.set(id, updated);
    
    // Sync ALL update fields to the database if available
    if (db) {
      const { id: _, ...dbUpdates } = updates;
      if (Object.keys(dbUpdates).length > 0) {
        try {
          await db.update(users).set(dbUpdates).where(eq(users.id, id));
          console.log(`[storage] Updated user ${id} in database with fields:`, Object.keys(dbUpdates));
        } catch (err) {
          console.error(`[storage] Failed to update user ${id} in database:`, err);
        }
      }
    } else {
      console.warn(`[storage] Database not available - user ${id} changes only saved to memory`);
    }
    
    return updated;
  }

  private blockedEmailsSet = new Set<string>();

  async deleteUser(id: string, blockedBy?: string): Promise<boolean> {
    const user = this.usersMap.get(id);
    // Delete from memory maps
    for (const [key, notif] of this.notifications.entries()) {
      if (notif.userId === id) this.notifications.delete(key);
    }
    for (const [key, ub] of this.userBadges.entries()) {
      if (ub.userId === id) this.userBadges.delete(key);
    }
    for (const [key, evt] of this.xpEvents.entries()) {
      if (evt.userId === id) this.xpEvents.delete(key);
    }
    for (const [key, evt] of this.pointEvents.entries()) {
      if (evt.userId === id) this.pointEvents.delete(key);
    }
    for (const [key, hm] of this.houseMembers.entries()) {
      if (hm.userId === id) this.houseMembers.delete(key);
    }
    for (const [key, us] of this.userSettings.entries()) {
      if (us.userId === id) this.userSettings.delete(key);
    }
    const deleted = this.usersMap.delete(id);
    // Block the email to prevent re-login
    if (user?.email) {
      await this.blockEmail(user.email, blockedBy || id, undefined, "account_deleted");
    }
    return deleted;
  }

  // Blocked Emails
  async blockEmail(email: string, blockedBy: string, companyId?: string, reason?: string): Promise<BlockedEmail> {
    const normalizedEmail = email.toLowerCase();
    this.blockedEmailsSet.add(normalizedEmail);
    return {
      id: randomUUID(),
      email: normalizedEmail,
      reason: reason || "account_deleted",
      blockedBy,
      blockedAt: new Date(),
      companyId: companyId || null,
    };
  }

  async isEmailBlocked(email: string): Promise<boolean> {
    return this.blockedEmailsSet.has(email.toLowerCase());
  }

  async unblockEmail(email: string): Promise<boolean> {
    return this.blockedEmailsSet.delete(email.toLowerCase());
  }

  // Notifications
  async getNotifications(userId: string): Promise<Notification[]> {
    return Array.from(this.notifications.values())
      .filter(n => n.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const id = randomUUID();
    const notif: Notification = { 
      id,
      userId: notification.userId,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      data: notification.data ?? null,
      link: notification.link ?? null,
      read: notification.read ?? false,
      createdAt: new Date(),
    };
    this.notifications.set(id, notif);
    return notif;
  }

  async markNotificationRead(id: string): Promise<Notification | undefined> {
    const notif = this.notifications.get(id);
    if (!notif) return undefined;
    const updated = { ...notif, read: true };
    this.notifications.set(id, updated);
    return updated;
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    Array.from(this.notifications.entries()).forEach(([id, notif]) => {
      if (notif.userId === userId && !notif.read) {
        this.notifications.set(id, { ...notif, read: true });
      }
    });
  }

  async deleteNotification(id: string): Promise<boolean> {
    return this.notifications.delete(id);
  }

  async deleteAllNotifications(userId: string): Promise<void> {
    const idsToDelete: string[] = [];
    this.notifications.forEach((notification, id) => {
      if (notification.userId === userId) {
        idsToDelete.push(id);
      }
    });
    idsToDelete.forEach(id => this.notifications.delete(id));
  }

  // Push Subscriptions - MemStorage stub implementations (push requires DB)
  async getPushSubscriptions(userId: string): Promise<PushSubscription[]> {
    // Push subscriptions require database - return empty array for MemStorage
    return [];
  }

  async createPushSubscription(subscription: InsertPushSubscription): Promise<PushSubscription> {
    // Push subscriptions require database
    throw new Error("Push subscriptions require database storage");
  }

  async deletePushSubscription(endpoint: string): Promise<boolean> {
    return false;
  }

  async deletePushSubscriptionsByUser(userId: string): Promise<void> {
    // No-op for MemStorage
  }

  // Badges - Persisted to PostgreSQL database
  async getAllBadges(companyId?: string): Promise<Badge[]> {
    if (db) {
      if (companyId) {
        return await db.select().from(badges).where(
          or(isNull(badges.companyId), eq(badges.companyId, companyId))
        );
      }
      // Security: if no companyId, only return system badges (not tenant-owned)
      return await db.select().from(badges).where(isNull(badges.companyId));
    }
    if (companyId) {
      return Array.from(this.badges.values()).filter(b => !b.companyId || b.companyId === companyId);
    }
    // Security: if no companyId, only return system badges (not tenant-owned)
    return Array.from(this.badges.values()).filter(b => !b.companyId);
  }

  async getBadge(id: string): Promise<Badge | undefined> {
    if (db) {
      const result = await db.select().from(badges).where(eq(badges.id, id));
      return result[0];
    }
    return this.badges.get(id);
  }

  async createBadge(badge: InsertBadge): Promise<Badge> {
    if (db) {
      const [newBadge] = await db.insert(badges).values({
        name: badge.name,
        description: badge.description,
        icon: badge.icon,
        category: badge.category,
        rarity: badge.rarity || "normal",
        isSystemBadge: badge.isSystemBadge ?? true,
        createdBy: badge.createdBy || null,
      }).returning();
      return newBadge;
    }
    // Fallback to in-memory
    const id = randomUUID();
    const newBadge: Badge = { 
      id,
      name: badge.name,
      description: badge.description,
      icon: badge.icon,
      category: badge.category,
      rarity: badge.rarity || "normal",
      isSystemBadge: badge.isSystemBadge ?? true,
      createdBy: badge.createdBy || null,
      createdAt: new Date(),
    };
    this.badges.set(id, newBadge);
    return newBadge;
  }

  async getAwardableBadges(companyId?: string): Promise<Badge[]> {
    // Return all special badges (manually created by managers) that can be awarded
    if (db) {
      if (companyId) {
        return await db.select().from(badges).where(
          and(
            eq(badges.rarity, "special"),
            or(isNull(badges.companyId), eq(badges.companyId, companyId))
          )
        );
      }
      return await db.select().from(badges).where(eq(badges.rarity, "special"));
    }
    let result = Array.from(this.badges.values()).filter(b => b.rarity === "special");
    if (companyId) {
      result = result.filter(b => !b.companyId || b.companyId === companyId);
    }
    return result;
  }

  async hasUserBadge(userId: string, badgeId: string): Promise<boolean> {
    if (db) {
      const result = await db.select().from(userBadges)
        .where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badgeId)));
      return result.length > 0;
    }
    return Array.from(this.userBadges.values()).some(ub => ub.userId === userId && ub.badgeId === badgeId);
  }

  async getUserBadges(userId: string): Promise<(UserBadge & { badge: Badge })[]> {
    if (db) {
      const results = await db.select().from(userBadges)
        .innerJoin(badges, eq(userBadges.badgeId, badges.id))
        .where(eq(userBadges.userId, userId));
      return results.map(r => ({
        ...r.user_badges,
        badge: r.badges,
      }));
    }
    const userBadgesList = Array.from(this.userBadges.values()).filter(ub => ub.userId === userId);
    return userBadgesList.map(ub => ({
      ...ub,
      badge: this.badges.get(ub.badgeId)!,
    })).filter(ub => ub.badge);
  }

  async getAllUserBadges(): Promise<UserBadge[]> {
    if (db) {
      return await db.select().from(userBadges);
    }
    return Array.from(this.userBadges.values());
  }

  async awardBadge(userId: string, badgeId: string, awardedBy?: string, reason?: string): Promise<UserBadge> {
    if (db) {
      const [userBadge] = await db.insert(userBadges).values({
        userId,
        badgeId,
        awardedBy: awardedBy || null,
        reason: reason || null,
      }).returning();
      return userBadge;
    }
    // Fallback to in-memory
    const id = randomUUID();
    const userBadge: UserBadge = {
      id,
      userId,
      badgeId,
      awardedBy: awardedBy || null,
      reason: reason || null,
      earnedAt: new Date(),
    };
    this.userBadges.set(id, userBadge);
    return userBadge;
  }

  // XP Events
  async getXpEvents(userId: string, limit = 50): Promise<XpEvent[]> {
    return Array.from(this.xpEvents.values())
      .filter(e => e.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
      .slice(0, limit);
  }

  async createXpEvent(event: InsertXpEvent): Promise<XpEvent> {
    const id = randomUUID();
    const xpEvent: XpEvent = { ...event, id, metadata: null, createdAt: new Date() };
    this.xpEvents.set(id, xpEvent);
    return xpEvent;
  }

  async getTeamXpStats(teamId: string): Promise<{ totalXp: number; avgXp: number }> {
    const teamUsers = await this.getUsersByTeam(teamId);
    const totalXp = teamUsers.reduce((sum, u) => sum + (u.totalXpLifetime || 0), 0);
    const avgXp = teamUsers.length > 0 ? Math.round(totalXp / teamUsers.length) : 0;
    return { totalXp, avgXp };
  }

  // Point Events
  async getPointEvents(userId: string, limit = 50): Promise<PointEvent[]> {
    return Array.from(this.pointEvents.values())
      .filter(e => e.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
      .slice(0, limit);
  }

  async createPointEvent(event: InsertPointEvent): Promise<PointEvent> {
    const id = randomUUID();
    const pointEvent: PointEvent = { ...event, id, metadata: null, createdAt: new Date() };
    this.pointEvents.set(id, pointEvent);
    return pointEvent;
  }

  async awardPoints(userId: string, managerId: string, amount: number, reason: string): Promise<{ user: User; event: PointEvent; leveledUp: boolean }> {
    const user = this.usersMap.get(userId);
    if (!user) {
      throw new Error(`User ${userId} not found`);
    }

    // Create the point event
    const event = await this.createPointEvent({
      userId,
      managerId,
      amount,
      reason,
    });

    // House Points are for rewards/bonuses only - they do NOT affect career progression
    // Career progression is driven by XP from tutorials and skill completions
    const lifetimePoints = (user.lifetimePoints || 0) + amount;

    // Update user
    const updatedUser = await this.updateUser(userId, {
      lifetimePoints,
    });

    return {
      user: updatedUser!,
      event,
      leveledUp: false, // House Points never cause level ups - only XP does
    };
  }

  // Tutorials
  async getAllTutorials(companyId?: string): Promise<Tutorial[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return Array.from(this.tutorials.values()).filter(t => t.companyId === companyId);
  }

  async getTutorial(id: string): Promise<Tutorial | undefined> {
    return this.tutorials.get(id);
  }

  async createTutorial(tutorial: InsertTutorial): Promise<Tutorial> {
    const id = randomUUID();
    const newTutorial: Tutorial = { 
      id,
      title: tutorial.title,
      description: tutorial.description,
      youtubeUrl: tutorial.youtubeUrl || null,
      xpReward: tutorial.xpReward || 50,
      category: tutorial.category || "general",
      skillTreeId: tutorial.skillTreeId || null,
      createdBy: tutorial.createdBy,
      createdAt: new Date(),
    };
    this.tutorials.set(id, newTutorial);
    return newTutorial;
  }

  // Tutorial Requirements
  async getTutorialRequirements(teamId?: string): Promise<TutorialRequirement[]> {
    let requirements = Array.from(this.tutorialRequirements.values());
    if (teamId) {
      requirements = requirements.filter(r => r.teamId === teamId || r.teamId === null);
    }
    return requirements;
  }

  async createTutorialRequirement(req: InsertTutorialRequirement): Promise<TutorialRequirement> {
    const id = randomUUID();
    const requirement: TutorialRequirement = {
      id,
      tutorialId: req.tutorialId,
      teamId: req.teamId || null,
      isMandatory: req.isMandatory || false,
      requiredRank: req.requiredRank || null,
      requiredLevel: req.requiredLevel ?? null,
      assignedBy: req.assignedBy,
      createdAt: new Date(),
    };
    this.tutorialRequirements.set(id, requirement);
    return requirement;
  }

  async updateTutorialRequirement(id: string, updates: Partial<TutorialRequirement>): Promise<TutorialRequirement | undefined> {
    const requirement = this.tutorialRequirements.get(id);
    if (!requirement) return undefined;
    const updated = { ...requirement, ...updates };
    this.tutorialRequirements.set(id, updated);
    return updated;
  }

  async deleteTutorialRequirement(id: string): Promise<boolean> {
    return this.tutorialRequirements.delete(id);
  }

  // Teams & Departments
  async getAllTeams(companyId?: string): Promise<Team[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return Array.from(this.teams.values()).filter(t => t.companyId === companyId);
  }

  async getTeam(id: string): Promise<Team | undefined> {
    return this.teams.get(id);
  }

  async getAllDepartments(tenantId?: string): Promise<Department[]> {
    // Security: require tenantId for tenant data
    if (!tenantId) return [];
    return Array.from(this.departments.values()).filter(d => d.tenantId === tenantId);
  }

  async getDepartment(id: string): Promise<Department | undefined> {
    return this.departments.get(id);
  }

  async getDepartmentByName(name: string, tenantId: string): Promise<Department | undefined> {
    return Array.from(this.departments.values())
      .find(d => d.name === name && d.tenantId === tenantId);
  }

  async createDepartment(dept: InsertDepartment): Promise<Department> {
    const id = randomUUID();
    const newDepartment: Department = {
      id,
      name: dept.name,
      description: dept.description || null,
      tenantId: dept.tenantId,
      createdAt: new Date(),
    };
    this.departments.set(id, newDepartment);
    return newDepartment;
  }

  async updateDepartment(id: string, data: Partial<InsertDepartment>): Promise<Department | undefined> {
    const department = this.departments.get(id);
    if (!department) return undefined;
    const updated = { ...department, ...data };
    this.departments.set(id, updated);
    return updated;
  }

  async deleteDepartment(id: string): Promise<boolean> {
    return this.departments.delete(id);
  }

  // Reward Requests
  async getRewardRequests(status?: string, companyId?: string): Promise<RewardRequest[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    
    let requests = Array.from(this.rewardRequests.values()).filter(r => r.companyId === companyId);
    if (status) {
      requests = requests.filter(r => r.status === status);
    }
    return requests.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async getTeamRewardRequests(teamId: string, status?: string, companyId?: string): Promise<RewardRequest[]> {
    const teamUsers = await this.getUsersByTeam(teamId);
    const userIds = teamUsers.map(u => u.id);
    let requests = Array.from(this.rewardRequests.values()).filter(r => userIds.includes(r.userId));
    if (status) {
      requests = requests.filter(r => r.status === status);
    }
    if (companyId) {
      requests = requests.filter(r => r.companyId === companyId);
    }
    return requests;
  }

  async updateRewardRequest(id: string, updates: Partial<RewardRequest>): Promise<RewardRequest | undefined> {
    const request = this.rewardRequests.get(id);
    if (!request) return undefined;
    const updated = { ...request, ...updates };
    if (updates.status === "approved" || updates.status === "denied") {
      updated.resolvedAt = new Date();
    }
    this.rewardRequests.set(id, updated);
    return updated;
  }

  // XP Rules
  async getAllXpRules(companyId?: string): Promise<XpRule[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    return Array.from(this.xpRules.values()).filter(r => r.companyId === companyId);
  }

  async getXpRule(id: string): Promise<XpRule | undefined> {
    return this.xpRules.get(id);
  }

  async createXpRule(rule: InsertXpRule): Promise<XpRule> {
    const id = randomUUID();
    const newRule: XpRule = { 
      id,
      name: rule.name,
      description: rule.description,
      xpAmount: rule.xpAmount,
      source: rule.source,
      teamId: rule.teamId || null,
      createdBy: rule.createdBy,
      createdAt: new Date(),
    };
    this.xpRules.set(id, newRule);
    return newRule;
  }

  async updateXpRule(id: string, updates: Partial<XpRule>): Promise<XpRule | undefined> {
    const rule = this.xpRules.get(id);
    if (!rule) return undefined;
    const updated = { ...rule, ...updates };
    this.xpRules.set(id, updated);
    return updated;
  }

  async deleteXpRule(id: string): Promise<boolean> {
    return this.xpRules.delete(id);
  }

  // User Settings
  async getUserSettings(userId: string): Promise<UserSettings | undefined> {
    return this.userSettings.get(userId);
  }

  async updateUserSettings(userId: string, settings: Partial<InsertUserSettings>): Promise<UserSettings> {
    const existing = this.userSettings.get(userId);
    const updated: UserSettings = {
      id: existing?.id || randomUUID(),
      userId,
      theme: settings.theme || existing?.theme || "light",
      emailNotifications: settings.emailNotifications ?? existing?.emailNotifications ?? true,
      pushNotifications: settings.pushNotifications ?? existing?.pushNotifications ?? true,
      showXpInLeaderboard: settings.showXpInLeaderboard ?? existing?.showXpInLeaderboard ?? true,
      dailyGoalXp: settings.dailyGoalXp ?? existing?.dailyGoalXp ?? 100,
      teamNotifications: settings.teamNotifications ?? existing?.teamNotifications ?? true,
      approvalNotifications: settings.approvalNotifications ?? existing?.approvalNotifications ?? true,
      auditLogNotifications: settings.auditLogNotifications ?? existing?.auditLogNotifications ?? true,
      integrationAlerts: settings.integrationAlerts ?? existing?.integrationAlerts ?? true,
    };
    this.userSettings.set(userId, updated);
    return updated;
  }

  // Leaderboard
  async getPointApprovals(status?: string, companyId?: string): Promise<PointApproval[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    
    let approvals = Array.from(this.pointApprovals.values()).filter(a => a.companyId === companyId);
    if (status) {
      approvals = approvals.filter(a => a.status === status);
    }
    return approvals.sort((a, b) => 
      (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)
    );
  }

  async createPointApproval(approval: InsertPointApproval): Promise<PointApproval> {
    const id = randomUUID();
    const pointApproval: PointApproval = {
      ...approval,
      id,
      companyId: approval.companyId || null,
      status: approval.status || "pending",
      approvedBy: null,
      createdAt: new Date(),
      resolvedAt: null,
    };
    this.pointApprovals.set(id, pointApproval);
    return pointApproval;
  }

  async updatePointApproval(id: string, updates: Partial<PointApproval>): Promise<PointApproval | undefined> {
    const approval = this.pointApprovals.get(id);
    if (!approval) return undefined;
    const updated = { ...approval, ...updates };
    this.pointApprovals.set(id, updated);
    return updated;
  }

  async getManagerDailyPointsGiven(managerId: string, date: Date, type?: 'award' | 'deduct'): Promise<number> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const todayEvents = Array.from(this.pointEvents.values()).filter(e => {
      if (e.managerId !== managerId) return false;
      const eventDate = e.createdAt ? new Date(e.createdAt) : null;
      if (!eventDate) return false;
      if (eventDate < startOfDay || eventDate > endOfDay) return false;
      if (type === 'award') return e.amount > 0;
      if (type === 'deduct') return e.amount < 0;
      return true;
    });

    return todayEvents.reduce((sum, e) => sum + Math.abs(e.amount), 0);
  }

  async getLeaderboard(teamId?: string, limit = 10, companyId?: string): Promise<User[]> {
    let users = Array.from(this.usersMap.values()).filter(u => u.role === "employee");
    if (teamId) {
      users = users.filter(u => u.teamId === teamId);
    }
    if (companyId) {
      users = users.filter(u => u.companyId === companyId);
    }
    return users
      .sort((a, b) => (b.lifetimePoints || 0) - (a.lifetimePoints || 0))
      .slice(0, limit);
  }

  // Houses - using database for persistence
  async getHouses(roleScope?: string, companyId?: string): Promise<House[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    if (!db) return [];
    
    let conditions: any[] = [eq(houses.companyId, companyId)];
    if (roleScope) {
      conditions.push(eq(houses.roleScope, roleScope));
    }
    
    const result = await db.select().from(houses).where(and(...conditions));
    return result.sort((a, b) => a.name.localeCompare(b.name));
  }

  async getHouse(id: string): Promise<House | undefined> {
    if (!db) return undefined;
    const result = await db.select().from(houses).where(eq(houses.id, id));
    return result[0];
  }

  async createHouse(house: InsertHouse): Promise<House> {
    if (!db) throw new Error("Database not available");
    const id = randomUUID();
    const newHouse: House = {
      id,
      companyId: house.companyId,
      name: house.name,
      roleScope: house.roleScope,
      description: house.description || null,
      color: house.color || "blue",
      icon: house.icon || "users",
      headOfHouseId: house.headOfHouseId || null,
      createdBy: house.createdBy!,
      createdAt: new Date(),
    };
    await db.insert(houses).values(newHouse);
    return newHouse;
  }

  async updateHouse(id: string, updates: Partial<House>): Promise<House | undefined> {
    if (!db) return undefined;
    const existing = await this.getHouse(id);
    if (!existing) return undefined;
    
    const { id: _, ...updateFields } = updates;
    await db.update(houses).set(updateFields).where(eq(houses.id, id));
    
    return { ...existing, ...updates };
  }

  async deleteHouse(id: string): Promise<boolean> {
    if (!db) return false;
    // Also remove all house members
    await db.delete(houseMembers).where(eq(houseMembers.houseId, id));
    await db.delete(houses).where(eq(houses.id, id));
    return true;
  }

  async getHouseMembers(houseId: string): Promise<HouseMember[]> {
    if (!db) return [];
    return await db.select().from(houseMembers).where(eq(houseMembers.houseId, houseId));
  }

  async getUserHouse(userId: string, roleScope: string): Promise<House | undefined> {
    if (!db) return undefined;
    const memberships = await db.select().from(houseMembers).where(eq(houseMembers.userId, userId));
    if (memberships.length === 0) return undefined;
    
    for (const membership of memberships) {
      const house = await this.getHouse(membership.houseId);
      if (house && house.roleScope === roleScope) {
        return house;
      }
    }
    return undefined;
  }

  async assignUserToHouse(houseId: string, userId: string, assignedBy: string): Promise<HouseMember> {
    if (!db) throw new Error("Database not available");
    // Get the house to check its roleScope
    const house = await this.getHouse(houseId);
    if (!house) throw new Error("House not found");
    
    // Remove user from any existing house in the same roleScope
    const userMemberships = await db.select().from(houseMembers).where(eq(houseMembers.userId, userId));
    for (const membership of userMemberships) {
      const memberHouse = await this.getHouse(membership.houseId);
      if (memberHouse && memberHouse.roleScope === house.roleScope) {
        await db.delete(houseMembers).where(eq(houseMembers.id, membership.id));
      }
    }

    // Add new membership
    const id = randomUUID();
    const member: HouseMember = {
      id,
      houseId,
      userId,
      assignedBy,
      assignedAt: new Date(),
    };
    await db.insert(houseMembers).values(member);
    return member;
  }

  async removeUserFromHouse(houseId: string, userId: string): Promise<boolean> {
    if (!db) return false;
    const memberships = await db.select().from(houseMembers)
      .where(eq(houseMembers.houseId, houseId));
    const membership = memberships.find(m => m.userId === userId);
    if (membership) {
      await db.delete(houseMembers).where(eq(houseMembers.id, membership.id));
      return true;
    }
    return false;
  }

  async getHouseLeaderboard(roleScope?: string, companyId?: string): Promise<{ house: House; totalPoints: number; memberCount: number }[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    
    // Get all houses filtered by roleScope and companyId
    const allHouses = await this.getHouses(roleScope, companyId);
    if (allHouses.length === 0) return [];

    // Get all members and users in batch queries to avoid N+1
    const allMembers = db ? await db.select().from(houseMembers) : [];
    const allUsers = db ? await db.select().from(users) : [];
    
    // Create a lookup map for users
    const userMap = new Map(allUsers.map(u => [u.id, u]));
    
    // Aggregate points for each house
    const leaderboard = allHouses.map(house => {
      const members = allMembers.filter(m => m.houseId === house.id);
      const totalPoints = members.reduce((sum, member) => {
        const user = userMap.get(member.userId);
        return sum + (user?.lifetimePoints || 0);
      }, 0);
      
      return {
        house,
        totalPoints,
        memberCount: members.length,
      };
    });
    
    return leaderboard.sort((a, b) => b.totalPoints - a.totalPoints);
  }

  async getHouseCupDeadline(): Promise<{ deadline: Date; updatedBy: string | null }> {
    if (!db) {
      const currentYear = new Date().getFullYear();
      return { deadline: new Date(currentYear, 10, 30, 23, 59, 59), updatedBy: null };
    }
    const result = await db.select().from(houseCupSettings).orderBy(desc(houseCupSettings.updatedAt)).limit(1);
    if (result.length > 0) {
      return { deadline: result[0].deadline, updatedBy: result[0].updatedBy };
    }
    const currentYear = new Date().getFullYear();
    return { deadline: new Date(currentYear, 10, 30, 23, 59, 59), updatedBy: null };
  }

  async setHouseCupDeadline(deadline: Date, updatedBy: string): Promise<HouseCupSettings> {
    if (!db) throw new Error("Database not available");
    const existing = await db.select().from(houseCupSettings).limit(1);
    if (existing.length > 0) {
      await db.update(houseCupSettings).set({ deadline, updatedBy, updatedAt: new Date() }).where(eq(houseCupSettings.id, existing[0].id));
      return { ...existing[0], deadline, updatedBy, updatedAt: new Date() };
    }
    const id = randomUUID();
    const newSetting: HouseCupSettings = { id, deadline, updatedBy, updatedAt: new Date() };
    await db.insert(houseCupSettings).values(newSetting);
    return newSetting;
  }

  async getHouseTopMembers(houseId: string, limit: number = 3): Promise<{ userId: string; displayName: string; avatar: string | null; lifetimePoints: number }[]> {
    if (!db) return [];
    const members = await db.select().from(houseMembers).where(eq(houseMembers.houseId, houseId));
    if (members.length === 0) return [];
    
    const userIds = members.map(m => m.userId);
    const memberUsers = await db.select().from(users).where(inArray(users.id, userIds)).orderBy(desc(users.lifetimePoints)).limit(limit);
    
    return memberUsers.map(u => ({
      userId: u.id,
      displayName: u.displayName,
      avatar: u.avatar,
      lifetimePoints: u.lifetimePoints,
    }));
  }

  async getHousePointActivity(houseId: string, limit: number = 10): Promise<{ event: PointEvent; user: { displayName: string; avatar: string | null } }[]> {
    if (!db) return [];
    const members = await db.select().from(houseMembers).where(eq(houseMembers.houseId, houseId));
    if (members.length === 0) return [];
    
    const userIds = members.map(m => m.userId);
    const events = await db.select().from(pointEvents).where(inArray(pointEvents.userId, userIds)).orderBy(desc(pointEvents.createdAt)).limit(limit);
    
    const userMap = new Map<string, { displayName: string; avatar: string | null }>();
    const memberUsers = await db.select().from(users).where(inArray(users.id, userIds));
    for (const u of memberUsers) {
      userMap.set(u.id, { displayName: u.displayName, avatar: u.avatar });
    }
    
    return events.map(event => ({
      event,
      user: userMap.get(event.userId) || { displayName: "Unknown", avatar: null },
    }));
  }

  // Assignments
  async createAssignment(assignment: InsertAssignment): Promise<Assignment> {
    const id = randomUUID();
    const newAssignment: Assignment = {
      id,
      title: assignment.title,
      description: assignment.description,
      category: assignment.category,
      difficulty: assignment.difficulty || "beginner",
      duration: assignment.duration || 30,
      xpReward: assignment.xpReward || 100,
      passingScore: assignment.passingScore || 70,
      linkedTutorialId: assignment.linkedTutorialId || null,
      status: assignment.status || "draft",
      createdBy: assignment.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.assignments.set(id, newAssignment);
    return newAssignment;
  }

  async getAssignment(id: string): Promise<Assignment | undefined> {
    return this.assignments.get(id);
  }

  async getAssignments(): Promise<Assignment[]> {
    return Array.from(this.assignments.values()).sort((a, b) => 
      (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)
    );
  }

  async getAssignmentsByCreator(creatorId: string): Promise<Assignment[]> {
    return Array.from(this.assignments.values())
      .filter(a => a.createdBy === creatorId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async updateAssignment(id: string, updates: Partial<InsertAssignment>): Promise<Assignment | undefined> {
    const assignment = this.assignments.get(id);
    if (!assignment) return undefined;
    const updated: Assignment = { 
      ...assignment, 
      ...updates, 
      updatedAt: new Date() 
    };
    this.assignments.set(id, updated);
    return updated;
  }

  async deleteAssignment(id: string): Promise<boolean> {
    // Also delete related questions and assignees
    Array.from(this.assignmentQuestions.entries()).forEach(([qId, question]) => {
      if (question.assignmentId === id) {
        this.assignmentQuestions.delete(qId);
      }
    });
    Array.from(this.assignmentAssignees.entries()).forEach(([aId, assignee]) => {
      if (assignee.assignmentId === id) {
        this.assignmentAssignees.delete(aId);
      }
    });
    return this.assignments.delete(id);
  }

  // Assignment Questions
  async createAssignmentQuestion(question: InsertAssignmentQuestion): Promise<AssignmentQuestion> {
    const id = randomUUID();
    const newQuestion: AssignmentQuestion = {
      id,
      assignmentId: question.assignmentId,
      questionText: question.questionText,
      questionType: question.questionType || "multiple_choice",
      options: question.options || null,
      correctAnswer: question.correctAnswer,
      orderIndex: question.orderIndex || 0,
      createdAt: new Date(),
    };
    this.assignmentQuestions.set(id, newQuestion);
    return newQuestion;
  }

  async getAssignmentQuestions(assignmentId: string): Promise<AssignmentQuestion[]> {
    return Array.from(this.assignmentQuestions.values())
      .filter(q => q.assignmentId === assignmentId)
      .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
  }

  async updateAssignmentQuestion(id: string, updates: Partial<InsertAssignmentQuestion>): Promise<AssignmentQuestion | undefined> {
    const question = this.assignmentQuestions.get(id);
    if (!question) return undefined;
    const updated: AssignmentQuestion = { ...question, ...updates };
    this.assignmentQuestions.set(id, updated);
    return updated;
  }

  async deleteAssignmentQuestion(id: string): Promise<boolean> {
    return this.assignmentQuestions.delete(id);
  }

  // Assignment Assignees
  async assignUserToAssignment(assignee: InsertAssignmentAssignee): Promise<AssignmentAssignee> {
    const id = randomUUID();
    const newAssignee: AssignmentAssignee = {
      id,
      assignmentId: assignee.assignmentId,
      userId: assignee.userId,
      status: assignee.status || "pending",
      score: assignee.score ?? null,
      startedAt: assignee.startedAt || null,
      completedAt: assignee.completedAt || null,
      assignedBy: assignee.assignedBy,
      assignedAt: new Date(),
    };
    this.assignmentAssignees.set(id, newAssignee);
    return newAssignee;
  }

  async getAssignmentAssignees(assignmentId: string): Promise<AssignmentAssignee[]> {
    return Array.from(this.assignmentAssignees.values())
      .filter(a => a.assignmentId === assignmentId);
  }

  async getUserAssignments(userId: string): Promise<AssignmentAssignee[]> {
    return Array.from(this.assignmentAssignees.values())
      .filter(a => a.userId === userId)
      .sort((a, b) => (b.assignedAt?.getTime() || 0) - (a.assignedAt?.getTime() || 0));
  }

  async getAssignmentAssignee(assignmentId: string, userId: string): Promise<AssignmentAssignee | undefined> {
    return Array.from(this.assignmentAssignees.values())
      .find(a => a.assignmentId === assignmentId && a.userId === userId);
  }

  async updateAssignmentProgress(id: string, updates: { status?: string; score?: number; startedAt?: Date; completedAt?: Date }): Promise<AssignmentAssignee | undefined> {
    const assignee = this.assignmentAssignees.get(id);
    if (!assignee) return undefined;
    const updated: AssignmentAssignee = { ...assignee, ...updates };
    this.assignmentAssignees.set(id, updated);
    return updated;
  }

  // Career Templates
  async getCareerTemplates(companyId?: string): Promise<CareerTemplate[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    const templates = Array.from(this.careerTemplatesMap.values()).filter(t => t.companyId === companyId);
    return templates.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async getCareerTemplate(id: string): Promise<CareerTemplate | undefined> {
    return this.careerTemplatesMap.get(id);
  }

  async createCareerTemplate(template: InsertCareerTemplate): Promise<CareerTemplate> {
    const id = randomUUID();
    const newTemplate: CareerTemplate = {
      id,
      companyId: template.companyId,
      name: template.name,
      description: template.description ?? null,
      ranks: template.ranks,
      status: template.status ?? "draft",
      createdBy: template.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.careerTemplatesMap.set(id, newTemplate);
    return newTemplate;
  }

  async updateCareerTemplate(id: string, updates: Partial<InsertCareerTemplate>): Promise<CareerTemplate | undefined> {
    const existing = this.careerTemplatesMap.get(id);
    if (!existing) return undefined;
    const updated: CareerTemplate = { ...existing, ...updates, updatedAt: new Date() };
    this.careerTemplatesMap.set(id, updated);
    return updated;
  }

  async deleteCareerTemplate(id: string): Promise<boolean> {
    return this.careerTemplatesMap.delete(id);
  }

  // Manager Career Tracks
  async getManagerCareerTracks(companyId?: string): Promise<ManagerCareerTrack[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    const tracks = Array.from(this.managerCareerTracksMap.values()).filter(t => t.companyId === companyId);
    return tracks.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async getManagerCareerTrack(id: string): Promise<ManagerCareerTrack | undefined> {
    return this.managerCareerTracksMap.get(id);
  }

  async getDefaultManagerCareerTrack(): Promise<ManagerCareerTrack | undefined> {
    return Array.from(this.managerCareerTracksMap.values()).find(t => t.isDefault === true);
  }

  async createManagerCareerTrack(track: InsertManagerCareerTrack): Promise<ManagerCareerTrack> {
    const id = randomUUID();
    const newTrack: ManagerCareerTrack = {
      id,
      name: track.name,
      description: track.description ?? null,
      departmentId: track.departmentId ?? null,
      ranks: track.ranks,
      isDefault: track.isDefault ?? false,
      status: track.status ?? "active",
      createdBy: track.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.managerCareerTracksMap.set(id, newTrack);
    return newTrack;
  }

  async updateManagerCareerTrack(id: string, updates: Partial<InsertManagerCareerTrack>): Promise<ManagerCareerTrack | undefined> {
    const existing = this.managerCareerTracksMap.get(id);
    if (!existing) return undefined;
    const updated: ManagerCareerTrack = { ...existing, ...updates, updatedAt: new Date() };
    this.managerCareerTracksMap.set(id, updated);
    return updated;
  }

  async deleteManagerCareerTrack(id: string): Promise<boolean> {
    return this.managerCareerTracksMap.delete(id);
  }

  // Custom Skills (MemStorage stub)
  private customSkillsMap: Map<string, CustomSkill> = new Map();

  async getCustomSkills(departmentId: string, pathId: string): Promise<CustomSkill[]> {
    return Array.from(this.customSkillsMap.values())
      .filter(s => s.departmentId === departmentId && s.pathId === pathId)
      .sort((a, b) => (a.tier - b.tier) || ((a.orderIndex || 0) - (b.orderIndex || 0)));
  }

  async getAllCustomSkills(companyId?: string): Promise<CustomSkill[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    const skills = Array.from(this.customSkillsMap.values()).filter(s => s.companyId === companyId);
    return skills.sort((a, b) => (a.tier - b.tier) || ((a.orderIndex || 0) - (b.orderIndex || 0)));
  }

  async createCustomSkill(skill: InsertCustomSkill): Promise<CustomSkill> {
    const id = randomUUID();
    const newSkill: CustomSkill = {
      id,
      departmentId: skill.departmentId,
      pathId: skill.pathId,
      tier: skill.tier,
      name: skill.name,
      description: skill.description,
      xpReward: skill.xpReward ?? 50,
      xpRequired: skill.xpRequired ?? 0,
      orderIndex: skill.orderIndex ?? 0,
      createdBy: skill.createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.customSkillsMap.set(id, newSkill);
    return newSkill;
  }

  async updateCustomSkill(id: string, updates: Partial<InsertCustomSkill>): Promise<CustomSkill | undefined> {
    const existing = this.customSkillsMap.get(id);
    if (!existing) return undefined;
    const updated: CustomSkill = { ...existing, ...updates, updatedAt: new Date() };
    this.customSkillsMap.set(id, updated);
    return updated;
  }

  async deleteCustomSkill(id: string): Promise<boolean> {
    return this.customSkillsMap.delete(id);
  }

  // Skill Tutorials (MemStorage stub)
  private skillTutorialsMap: Map<string, SkillTutorial> = new Map();

  async getAllSkillTutorials(companyId?: string): Promise<SkillTutorial[]> {
    // Security: require companyId for tenant data
    if (!companyId) return [];
    // Include tutorials with matching companyId OR empty companyId (legacy/global tutorials)
    return Array.from(this.skillTutorialsMap.values()).filter(t => t.companyId === companyId || t.companyId === "");
  }

  async getSkillTutorial(skillId: string): Promise<SkillTutorial | undefined> {
    return Array.from(this.skillTutorialsMap.values()).find(t => t.skillId === skillId);
  }

  async upsertSkillTutorial(data: InsertSkillTutorial): Promise<SkillTutorial> {
    const existing = await this.getSkillTutorial(data.skillId);
    if (existing) {
      const updated: SkillTutorial = { ...existing, ...data, updatedAt: new Date() };
      this.skillTutorialsMap.set(existing.id, updated);
      return updated;
    } else {
      const id = randomUUID();
      const newTutorial: SkillTutorial = {
        id,
        companyId: data.companyId || "",
        skillId: data.skillId,
        tutorialUrl: data.tutorialUrl || null,
        tutorialTitle: data.tutorialTitle || null,
        videoUrl: data.videoUrl || null,
        passingScore: data.passingScore ?? 100,
        updatedBy: data.updatedBy || null,
        updatedAt: new Date(),
      };
      this.skillTutorialsMap.set(id, newTutorial);
      return newTutorial;
    }
  }

  async updateSkillTutorialVideo(skillId: string, videoUrl: string): Promise<SkillTutorial | undefined> {
    const existing = await this.getSkillTutorial(skillId);
    if (!existing) return undefined;
    const updated: SkillTutorial = { ...existing, videoUrl, updatedAt: new Date() };
    this.skillTutorialsMap.set(existing.id, updated);
    return updated;
  }

  async updateSkillTutorialPassingScore(skillId: string, passingScore: number): Promise<SkillTutorial | undefined> {
    const existing = await this.getSkillTutorial(skillId);
    if (!existing) return undefined;
    const updated: SkillTutorial = { ...existing, passingScore, updatedAt: new Date() };
    this.skillTutorialsMap.set(existing.id, updated);
    return updated;
  }

  // Skill Quiz Questions (MemStorage stub)
  private skillQuizQuestionsMap: Map<string, SkillQuizQuestion> = new Map();
  private skillQuizAnswersMap: Map<string, SkillQuizAnswer> = new Map();
  private skillCompletionsMap: Map<string, SkillCompletion> = new Map();

  async getSkillQuizQuestions(skillId: string): Promise<(SkillQuizQuestion & { answers: SkillQuizAnswer[] })[]> {
    const questions = Array.from(this.skillQuizQuestionsMap.values())
      .filter(q => q.skillId === skillId)
      .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
    
    return questions.map(q => {
      const answers = Array.from(this.skillQuizAnswersMap.values())
        .filter(a => a.questionId === q.id)
        .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
      return { ...q, answers };
    });
  }

  async upsertSkillQuizQuestion(question: InsertSkillQuizQuestion): Promise<SkillQuizQuestion> {
    const id = randomUUID();
    const newQuestion: SkillQuizQuestion = {
      id,
      skillId: question.skillId,
      questionText: question.questionText,
      orderIndex: question.orderIndex || 0,
      createdAt: new Date(),
    };
    this.skillQuizQuestionsMap.set(id, newQuestion);
    return newQuestion;
  }

  async deleteSkillQuizQuestion(questionId: string): Promise<boolean> {
    // Delete associated answers first
    Array.from(this.skillQuizAnswersMap.entries()).forEach(([id, answer]) => {
      if (answer.questionId === questionId) {
        this.skillQuizAnswersMap.delete(id);
      }
    });
    return this.skillQuizQuestionsMap.delete(questionId);
  }

  async getSkillQuizAnswers(questionId: string): Promise<SkillQuizAnswer[]> {
    return Array.from(this.skillQuizAnswersMap.values())
      .filter(a => a.questionId === questionId)
      .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
  }

  async upsertSkillQuizAnswer(answer: InsertSkillQuizAnswer): Promise<SkillQuizAnswer> {
    const id = randomUUID();
    const newAnswer: SkillQuizAnswer = {
      id,
      questionId: answer.questionId,
      answerText: answer.answerText,
      isCorrect: answer.isCorrect || false,
      orderIndex: answer.orderIndex || 0,
    };
    this.skillQuizAnswersMap.set(id, newAnswer);
    return newAnswer;
  }

  async deleteSkillQuizAnswer(answerId: string): Promise<boolean> {
    return this.skillQuizAnswersMap.delete(answerId);
  }

  async getSkillCompletion(userId: string, skillId: string): Promise<SkillCompletion | undefined> {
    return Array.from(this.skillCompletionsMap.values())
      .find(c => c.userId === userId && c.skillId === skillId);
  }

  async getAllSkillCompletions(userId: string): Promise<SkillCompletion[]> {
    return Array.from(this.skillCompletionsMap.values())
      .filter(c => c.userId === userId);
  }

  async createSkillCompletion(completion: InsertSkillCompletion): Promise<SkillCompletion> {
    const id = randomUUID();
    const newCompletion: SkillCompletion = {
      id,
      userId: completion.userId,
      skillId: completion.skillId,
      quizScore: completion.quizScore ?? null,
      passed: completion.passed ?? false,
      xpAwarded: completion.xpAwarded ?? null,
      completedAt: new Date(),
      status: completion.status || "approved",
      approvedAt: null,
      approvedBy: null,
    };
    this.skillCompletionsMap.set(id, newCompletion);
    return newCompletion;
  }

  async updateSkillCompletion(id: string, updates: Partial<SkillCompletion>): Promise<SkillCompletion | undefined> {
    const existing = this.skillCompletionsMap.get(id);
    if (!existing) return undefined;
    const updated: SkillCompletion = { ...existing, ...updates };
    this.skillCompletionsMap.set(id, updated);
    return updated;
  }

  // Tutorial Project Assets (MemStorage stub)
  private tutorialProjectAssetsMap: Map<string, TutorialProjectAsset> = new Map();
  private tutorialProjectSubmissionsMap: Map<string, TutorialProjectSubmission> = new Map();

  async getTutorialProjectAsset(skillId: string, companyId: string): Promise<TutorialProjectAsset | undefined> {
    return Array.from(this.tutorialProjectAssetsMap.values())
      .find(a => a.skillId === skillId && a.companyId === companyId);
  }

  async createTutorialProjectAsset(asset: InsertTutorialProjectAsset): Promise<TutorialProjectAsset> {
    const id = randomUUID();
    const newAsset: TutorialProjectAsset = {
      id,
      companyId: asset.companyId,
      skillId: asset.skillId,
      objectKey: asset.objectKey,
      fileName: asset.fileName,
      fileSize: asset.fileSize,
      uploadedBy: asset.uploadedBy,
      uploadedAt: new Date(),
    };
    this.tutorialProjectAssetsMap.set(id, newAsset);
    return newAsset;
  }

  async updateTutorialProjectAsset(id: string, updates: Partial<InsertTutorialProjectAsset>): Promise<TutorialProjectAsset | undefined> {
    const existing = this.tutorialProjectAssetsMap.get(id);
    if (!existing) return undefined;
    const updated: TutorialProjectAsset = { ...existing, ...updates };
    this.tutorialProjectAssetsMap.set(id, updated);
    return updated;
  }

  async deleteTutorialProjectAsset(skillId: string, companyId: string): Promise<boolean> {
    const asset = await this.getTutorialProjectAsset(skillId, companyId);
    if (!asset) return false;
    return this.tutorialProjectAssetsMap.delete(asset.id);
  }

  async getTutorialProjectSubmission(userId: string, skillId: string): Promise<TutorialProjectSubmission | undefined> {
    return Array.from(this.tutorialProjectSubmissionsMap.values())
      .find(s => s.userId === userId && s.skillId === skillId);
  }

  async getTutorialProjectSubmissionsBySkill(skillId: string, companyId: string): Promise<TutorialProjectSubmission[]> {
    return Array.from(this.tutorialProjectSubmissionsMap.values())
      .filter(s => s.skillId === skillId && s.companyId === companyId);
  }

  async getPendingProjectSubmissions(companyId: string): Promise<TutorialProjectSubmission[]> {
    return Array.from(this.tutorialProjectSubmissionsMap.values())
      .filter(s => s.companyId === companyId && s.status === "pending");
  }

  async createTutorialProjectSubmission(submission: InsertTutorialProjectSubmission): Promise<TutorialProjectSubmission> {
    const id = randomUUID();
    const newSubmission: TutorialProjectSubmission = {
      id,
      companyId: submission.companyId,
      userId: submission.userId,
      skillId: submission.skillId,
      objectKey: submission.objectKey,
      fileName: submission.fileName,
      fileSize: submission.fileSize,
      status: submission.status || "pending",
      feedback: submission.feedback || null,
      quizDurationSeconds: submission.quizDurationSeconds || null,
      downloadStartedAt: submission.downloadStartedAt || null,
      workDurationSeconds: submission.workDurationSeconds || null,
      submittedAt: new Date(),
      reviewedAt: null,
      reviewedBy: submission.reviewedBy || null,
    };
    this.tutorialProjectSubmissionsMap.set(id, newSubmission);
    return newSubmission;
  }

  async updateTutorialProjectSubmission(id: string, updates: Partial<TutorialProjectSubmission>): Promise<TutorialProjectSubmission | undefined> {
    const existing = this.tutorialProjectSubmissionsMap.get(id);
    if (!existing) return undefined;
    const updated: TutorialProjectSubmission = { ...existing, ...updates };
    this.tutorialProjectSubmissionsMap.set(id, updated);
    return updated;
  }

  async getAllTutorialProjectSubmissions(userId: string): Promise<TutorialProjectSubmission[]> {
    return Array.from(this.tutorialProjectSubmissionsMap.values())
      .filter(s => s.userId === userId);
  }

  // Company Deletion Schedule (MemStorage stub - not persisted)
  private companyDeletionSchedules: Map<string, CompanyDeletionSchedule> = new Map();

  async getCompanyDeletionSchedule(tenantId: string): Promise<CompanyDeletionSchedule | undefined> {
    return Array.from(this.companyDeletionSchedules.values())
      .filter(s => s.tenantId === tenantId && s.status === "pending")
      .sort((a, b) => (b.scheduledAt?.getTime() || 0) - (a.scheduledAt?.getTime() || 0))[0];
  }

  async scheduleCompanyDeletion(schedule: InsertCompanyDeletionSchedule): Promise<CompanyDeletionSchedule> {
    const id = randomUUID();
    const newSchedule: CompanyDeletionSchedule = {
      id,
      tenantId: schedule.tenantId,
      scheduledBy: schedule.scheduledBy,
      scheduledAt: new Date(),
      deletionDate: schedule.deletionDate,
      status: "pending",
      cancelledAt: null,
      cancelledBy: null,
    };
    this.companyDeletionSchedules.set(id, newSchedule);
    return newSchedule;
  }

  async cancelCompanyDeletion(id: string, cancelledBy: string): Promise<CompanyDeletionSchedule | undefined> {
    const existing = this.companyDeletionSchedules.get(id);
    if (!existing) return undefined;
    const updated: CompanyDeletionSchedule = {
      ...existing,
      status: "cancelled",
      cancelledAt: new Date(),
      cancelledBy,
    };
    this.companyDeletionSchedules.set(id, updated);
    return updated;
  }

  // Career Path States
  private careerPathStatesMap: Map<string, CareerPathState> = new Map();
  private careerPathStateBadgesMap: Map<string, CareerPathStateBadge> = new Map();
  private careerPathStateSkillsMap: Map<string, CareerPathStateSkill> = new Map();
  private careerPathTransitionsMap: Map<string, CareerPathTransition> = new Map();

  async getCareerPathStates(userId: string): Promise<CareerPathState[]> {
    return Array.from(this.careerPathStatesMap.values())
      .filter(s => s.userId === userId)
      .sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0));
  }

  async getActiveCareerPathState(userId: string): Promise<CareerPathState | undefined> {
    return Array.from(this.careerPathStatesMap.values())
      .find(s => s.userId === userId && s.isActive === true);
  }

  async getCareerPathState(userId: string, departmentId: string): Promise<CareerPathState | undefined> {
    return Array.from(this.careerPathStatesMap.values())
      .find(s => s.userId === userId && s.departmentId === departmentId);
  }

  async createCareerPathState(state: InsertCareerPathState): Promise<CareerPathState> {
    const id = randomUUID();
    const now = new Date();
    const newState: CareerPathState = {
      id,
      userId: state.userId,
      departmentId: state.departmentId,
      isActive: state.isActive ?? false,
      currentRank: state.currentRank ?? "Team Member",
      currentLevel: state.currentLevel ?? 1,
      currentPoints: state.currentPoints ?? 0,
      totalXpLifetime: state.totalXpLifetime ?? 0,
      lifetimePoints: state.lifetimePoints ?? 0,
      createdAt: now,
      updatedAt: now,
    };
    this.careerPathStatesMap.set(id, newState);
    return newState;
  }

  async updateCareerPathState(id: string, updates: Partial<CareerPathState>): Promise<CareerPathState | undefined> {
    const existing = this.careerPathStatesMap.get(id);
    if (!existing) return undefined;
    const updated: CareerPathState = { ...existing, ...updates, updatedAt: new Date() };
    this.careerPathStatesMap.set(id, updated);
    return updated;
  }

  async setActiveCareerPathState(userId: string, stateId: string): Promise<void> {
    // Deactivate all other states for this user
    const entries = Array.from(this.careerPathStatesMap.entries());
    for (const [id, state] of entries) {
      if (state.userId === userId) {
        this.careerPathStatesMap.set(id, { ...state, isActive: false, updatedAt: new Date() });
      }
    }
    // Activate the target state
    const targetState = this.careerPathStatesMap.get(stateId);
    if (targetState) {
      this.careerPathStatesMap.set(stateId, { ...targetState, isActive: true, updatedAt: new Date() });
    }
  }

  async getCareerPathStateBadges(careerStateId: string): Promise<CareerPathStateBadge[]> {
    return Array.from(this.careerPathStateBadgesMap.values())
      .filter(b => b.careerStateId === careerStateId);
  }

  async addCareerPathStateBadge(data: InsertCareerPathStateBadge): Promise<CareerPathStateBadge> {
    const id = randomUUID();
    const newBadge: CareerPathStateBadge = {
      id,
      careerStateId: data.careerStateId,
      badgeId: data.badgeId,
      awardedBy: data.awardedBy ?? null,
      reason: data.reason ?? null,
      earnedAt: new Date(),
    };
    this.careerPathStateBadgesMap.set(id, newBadge);
    return newBadge;
  }

  async getCareerPathStateSkills(careerStateId: string): Promise<CareerPathStateSkill[]> {
    return Array.from(this.careerPathStateSkillsMap.values())
      .filter(s => s.careerStateId === careerStateId);
  }

  async addCareerPathStateSkill(data: InsertCareerPathStateSkill): Promise<CareerPathStateSkill> {
    const id = randomUUID();
    const newSkill: CareerPathStateSkill = {
      id,
      careerStateId: data.careerStateId,
      skillId: data.skillId,
      quizScore: data.quizScore ?? null,
      passed: data.passed ?? false,
      xpAwarded: data.xpAwarded ?? 0,
      completedAt: new Date(),
    };
    this.careerPathStateSkillsMap.set(id, newSkill);
    return newSkill;
  }

  async getCareerPathTransitions(userId: string): Promise<CareerPathTransition[]> {
    return Array.from(this.careerPathTransitionsMap.values())
      .filter(t => t.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async createCareerPathTransition(transition: InsertCareerPathTransition): Promise<CareerPathTransition> {
    const id = randomUUID();
    const newTransition: CareerPathTransition = {
      id,
      userId: transition.userId,
      fromDepartmentId: transition.fromDepartmentId ?? null,
      toDepartmentId: transition.toDepartmentId,
      fromCareerStateId: transition.fromCareerStateId ?? null,
      toCareerStateId: transition.toCareerStateId,
      performedBy: transition.performedBy,
      reason: transition.reason ?? null,
      createdAt: new Date(),
    };
    this.careerPathTransitionsMap.set(id, newTransition);
    return newTransition;
  }

  async changeEmployeeCareer(
    userId: string,
    toDepartmentId: string,
    performedBy: string,
    reason?: string
  ): Promise<{ newState: CareerPathState; transition: CareerPathTransition }> {
    // Get user to sync their current stats to the old career state
    const user = await this.getUser(userId);
    if (!user) throw new Error("User not found");

    // Get current active state (if any) and sync user's current progress to it
    let currentState = await this.getActiveCareerPathState(userId);
    let fromDepartmentId: string | null = null;
    let fromCareerStateId: string | null = null;

    // First career change - if no current state but user has a department,
    // create a career state for their current department first to preserve their progress
    if (!currentState && user.departmentId) {
      currentState = await this.createCareerPathState({
        userId,
        departmentId: user.departmentId,
        isActive: true,
        currentRank: user.currentRank,
        currentLevel: user.currentLevel,
        currentPoints: user.currentPoints,
        totalXpLifetime: user.totalXpLifetime,
        lifetimePoints: user.lifetimePoints,
      });
      
      // Save current badges to the new career state
      const userBadgesData = await this.getUserBadges(userId);
      for (const ub of userBadgesData) {
        await this.addCareerPathStateBadge({
          careerStateId: currentState.id,
          badgeId: ub.badgeId,
          awardedBy: ub.awardedBy ?? undefined,
          reason: ub.reason ?? undefined,
        });
      }
      
      // Save current skill completions to the new career state
      const allSkillCompletions = Array.from(this.skillCompletionsMap.values())
        .filter(sc => sc.userId === userId);
      for (const sc of allSkillCompletions) {
        await this.addCareerPathStateSkill({
          careerStateId: currentState.id,
          skillId: sc.skillId,
          quizScore: sc.quizScore ?? undefined,
          passed: sc.passed,
          xpAwarded: sc.xpAwarded ?? undefined,
        });
      }
    }

    if (currentState) {
      fromDepartmentId = currentState.departmentId;
      fromCareerStateId = currentState.id;
      
      // Save user's current progress to the current state before switching
      await this.updateCareerPathState(currentState.id, {
        currentRank: user.currentRank,
        currentLevel: user.currentLevel,
        currentPoints: user.currentPoints,
        totalXpLifetime: user.totalXpLifetime,
        lifetimePoints: user.lifetimePoints,
        isActive: false,
      });

      // Copy current userBadges to careerPathStateBadges for preservation
      const userBadgesData = await this.getUserBadges(userId);
      for (const ub of userBadgesData) {
        // Check if this badge is already in the career state
        const existingStateBadges = await this.getCareerPathStateBadges(currentState.id);
        const alreadyHas = existingStateBadges.some(sb => sb.badgeId === ub.badgeId);
        if (!alreadyHas) {
          await this.addCareerPathStateBadge({
            careerStateId: currentState.id,
            badgeId: ub.badgeId,
            awardedBy: ub.awardedBy ?? undefined,
            reason: ub.reason ?? undefined,
          });
        }
      }
      
      // Copy current skill completions to careerPathStateSkills for preservation
      const allSkillCompletions = Array.from(this.skillCompletionsMap.values())
        .filter(sc => sc.userId === userId);
      const existingStateSkills = await this.getCareerPathStateSkills(currentState.id);
      for (const sc of allSkillCompletions) {
        const alreadyHas = existingStateSkills.some(ss => ss.skillId === sc.skillId);
        if (!alreadyHas) {
          await this.addCareerPathStateSkill({
            careerStateId: currentState.id,
            skillId: sc.skillId,
            quizScore: sc.quizScore ?? undefined,
            passed: sc.passed,
            xpAwarded: sc.xpAwarded ?? undefined,
          });
        }
      }
    }

    // Check if user already has a state for the target department
    let newState = await this.getCareerPathState(userId, toDepartmentId);
    
    if (newState) {
      // Restore the existing state for this department
      await this.setActiveCareerPathState(userId, newState.id);
      
      // Restore user's stats from the saved state
      await this.updateUser(userId, {
        currentRank: newState.currentRank,
        currentLevel: newState.currentLevel,
        currentPoints: newState.currentPoints,
        totalXpLifetime: newState.totalXpLifetime,
        lifetimePoints: newState.lifetimePoints,
        departmentId: toDepartmentId,
      });

      // Restore badges from the career state
      const savedBadges = await this.getCareerPathStateBadges(newState.id);
      for (const savedBadge of savedBadges) {
        const hasBadge = await this.hasUserBadge(userId, savedBadge.badgeId);
        if (!hasBadge) {
          await this.awardBadge(userId, savedBadge.badgeId, savedBadge.awardedBy ?? undefined, savedBadge.reason ?? undefined);
        }
      }
      
      // Restore skill completions from the career state
      const savedSkills = await this.getCareerPathStateSkills(newState.id);
      for (const savedSkill of savedSkills) {
        const existingCompletion = await this.getSkillCompletion(userId, savedSkill.skillId);
        if (!existingCompletion) {
          await this.createSkillCompletion({
            userId,
            skillId: savedSkill.skillId,
            quizScore: savedSkill.quizScore ?? undefined,
            passed: savedSkill.passed,
            xpAwarded: savedSkill.xpAwarded ?? undefined,
          });
        }
      }
    } else {
      // Create a fresh state for the new department (starting from 0)
      newState = await this.createCareerPathState({
        userId,
        departmentId: toDepartmentId,
        isActive: true,
        currentRank: "Team Member",
        currentLevel: 1,
        currentPoints: 0,
        totalXpLifetime: 0,
        lifetimePoints: 0,
      });

      // Update user to reset stats for the new department
      await this.updateUser(userId, {
        currentRank: "Team Member",
        currentLevel: 1,
        currentPoints: 0,
        totalXpLifetime: 0,
        lifetimePoints: 0,
        departmentId: toDepartmentId,
      });
    }

    // Create the transition record
    const transition = await this.createCareerPathTransition({
      userId,
      fromDepartmentId,
      toDepartmentId,
      fromCareerStateId,
      toCareerStateId: newState.id,
      performedBy,
      reason,
    });

    // Send notification to user
    await this.createNotification({
      userId,
      type: "career_change",
      title: "Career Path Changed",
      message: reason 
        ? `Your career path has been changed. Reason: ${reason}`
        : "Your career path has been changed by management.",
      data: { 
        fromDepartmentId, 
        toDepartmentId, 
        transitionId: transition.id 
      },
    });

    return { newState, transition };
  }

  // ============ ONBOARDING METHODS (MemStorage stubs) ============
  private onboardingStatesMap: Map<string, any> = new Map();
  private companiesMap: Map<string, any> = new Map();
  private invitationsMap: Map<string, any> = new Map();
  
  async getOrCreateOnboardingState(authUserId: string): Promise<any> {
    const existing = this.onboardingStatesMap.get(authUserId);
    if (existing) return existing;
    
    const newState = {
      id: randomUUID(),
      authUserId,
      currentStep: 1,
      wizardData: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.onboardingStatesMap.set(authUserId, newState);
    return newState;
  }

  async getOnboardingState(authUserId: string): Promise<any | undefined> {
    return this.onboardingStatesMap.get(authUserId);
  }

  async updateOnboardingState(authUserId: string, updates: any): Promise<any> {
    const existing = this.onboardingStatesMap.get(authUserId);
    if (!existing) return { authUserId, ...updates };
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    this.onboardingStatesMap.set(authUserId, updated);
    return updated;
  }

  async createOrUpdateCompany(authUserId: string, companyName: string): Promise<any> {
    const slug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const company = {
      id: randomUUID(),
      name: companyName,
      slug: `${slug}-${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.companiesMap.set(company.id, company);
    return company;
  }

  async createInvitations(companyId: string, invitedBy: string, emails: string[]): Promise<any[]> {
    const invitations = emails.map((email) => ({
      id: randomUUID(),
      email,
      companyId,
      invitedBy,
      status: "pending",
      createdAt: new Date(),
    }));
    invitations.forEach((inv) => this.invitationsMap.set(inv.id, inv));
    return invitations;
  }

  async completeOnboarding(authUserId: string, careerPaths: string[], masterPasswordHash: string): Promise<void> {
    const state = this.onboardingStatesMap.get(authUserId);
    if (state) {
      state.completedAt = new Date();
      state.currentStep = 6;
      state.wizardData = { ...state.wizardData, selectedCareerPaths: careerPaths, masterPasswordHash };
      this.onboardingStatesMap.set(authUserId, state);
    }
  }

  async getCompanyById(companyId: string): Promise<any | undefined> {
    return this.companiesMap.get(companyId);
  }

  async updateCompany(companyId: string, updates: { name?: string; logo?: string | null; primaryColor?: string; accentColor?: string; coinRewardsEnabled?: boolean }): Promise<any | undefined> {
    const company = this.companiesMap.get(companyId);
    if (!company) return undefined;
    const updated = { ...company, ...updates, updatedAt: new Date() };
    this.companiesMap.set(companyId, updated);
    return updated;
  }

  // Employee Invitations Implementation
  async createEmployeeInvitation(invitation: InsertEmployeeInvitation): Promise<EmployeeInvitation> {
    const id = randomUUID();
    const newInvitation: EmployeeInvitation = {
      ...invitation,
      id,
      status: invitation.status || "pending",
      expiresAt: invitation.expiresAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days default
      acceptedAt: null,
      acceptedUserId: null,
      createdAt: new Date(),
    };
    await db!.insert(employeeInvitations).values(newInvitation);
    return newInvitation;
  }

  async getEmployeeInvitationByToken(token: string): Promise<EmployeeInvitation | undefined> {
    const result = await db!.select().from(employeeInvitations).where(eq(employeeInvitations.token, token));
    return result[0];
  }

  async getEmployeeInvitationsByCompany(companyId: string): Promise<EmployeeInvitation[]> {
    return await db!.select().from(employeeInvitations).where(eq(employeeInvitations.companyId, companyId));
  }

  async acceptEmployeeInvitation(token: string, userId: string): Promise<EmployeeInvitation | undefined> {
    const existing = await this.getEmployeeInvitationByToken(token);
    if (!existing) return undefined;

    const updates = {
      status: "accepted",
      acceptedAt: new Date(),
      acceptedUserId: userId,
    };

    await db!.update(employeeInvitations)
      .set(updates)
      .where(eq(employeeInvitations.token, token));

    return { ...existing, ...updates };
  }

  async revokeEmployeeInvitation(id: string): Promise<boolean> {
    await db!.update(employeeInvitations)
      .set({ status: "revoked" })
      .where(eq(employeeInvitations.id, id));
    return true;
  }

  async getEmployeeInvitationByEmail(email: string, companyId: string): Promise<EmployeeInvitation | undefined> {
    const result = await db!.select()
      .from(employeeInvitations)
      .where(
        and(
          eq(employeeInvitations.email, email),
          eq(employeeInvitations.companyId, companyId),
          eq(employeeInvitations.status, "pending")
        )
      );
    return result[0];
  }

  async getEmployeeInvitationByEmailAnyStatus(email: string, companyId: string): Promise<EmployeeInvitation | undefined> {
    const results = await db!.select()
      .from(employeeInvitations)
      .where(
        and(
          eq(employeeInvitations.email, email.toLowerCase()),
          eq(employeeInvitations.companyId, companyId)
        )
      )
      .orderBy(desc(employeeInvitations.createdAt))
      .limit(1);
    return results[0];
  }

  // Level Progress Events (stubs - MemStorage uses database for these)
  async getActiveLevelProgress(userId: string): Promise<LevelProgressEvent | undefined> {
    const [result] = await db!.select()
      .from(levelProgressEvents)
      .where(and(eq(levelProgressEvents.userId, userId), eq(levelProgressEvents.status, "active")))
      .orderBy(desc(levelProgressEvents.startedAt))
      .limit(1);
    return result;
  }

  async getLevelProgressHistory(userId: string): Promise<LevelProgressEvent[]> {
    return await db!.select().from(levelProgressEvents).where(eq(levelProgressEvents.userId, userId)).orderBy(desc(levelProgressEvents.startedAt));
  }

  async createLevelProgress(event: InsertLevelProgressEvent): Promise<LevelProgressEvent> {
    const [result] = await db!.insert(levelProgressEvents).values(event).returning();
    return result;
  }

  async updateLevelProgress(id: string, updates: Partial<LevelProgressEvent>): Promise<LevelProgressEvent | undefined> {
    const [result] = await db!.update(levelProgressEvents).set(updates).where(eq(levelProgressEvents.id, id)).returning();
    return result;
  }

  async completeLevelProgress(id: string): Promise<LevelProgressEvent | undefined> {
    const [result] = await db!.update(levelProgressEvents).set({ status: "completed", completedAt: new Date() }).where(eq(levelProgressEvents.id, id)).returning();
    return result;
  }

  async getAllActiveLevelProgress(companyId?: string): Promise<LevelProgressEvent[]> {
    const conditions: any[] = [eq(levelProgressEvents.status, "active")];
    if (companyId) conditions.push(eq(levelProgressEvents.companyId, companyId));
    return await db!.select().from(levelProgressEvents).where(and(...conditions));
  }

  async getOverdueLevelProgress(companyId?: string): Promise<LevelProgressEvent[]> {
    const conditions: any[] = [eq(levelProgressEvents.status, "active"), lte(levelProgressEvents.deadlineAt, new Date())];
    if (companyId) conditions.push(eq(levelProgressEvents.companyId, companyId));
    return await db!.select().from(levelProgressEvents).where(and(...conditions));
  }

  // Tour Status (MemStorage uses database for these since it requires persistence)
  async getTourStatusByEmail(email: string): Promise<UserTourStatus | undefined> {
    const [result] = await db!.select().from(userTourStatus).where(eq(userTourStatus.email, email)).limit(1);
    return result;
  }

  async createOrUpdateTourStatus(
    email: string, 
    updates: { employeeTourCompleted?: boolean; managerTourCompleted?: boolean; ownerTourCompleted?: boolean }
  ): Promise<UserTourStatus> {
    const existing = await this.getTourStatusByEmail(email);
    if (existing) {
      const [updated] = await db!.update(userTourStatus).set({ ...updates, updatedAt: new Date() }).where(eq(userTourStatus.email, email)).returning();
      return updated;
    }
    const [created] = await db!.insert(userTourStatus).values({
      email,
      employeeTourCompleted: updates.employeeTourCompleted ?? false,
      managerTourCompleted: updates.managerTourCompleted ?? false,
      ownerTourCompleted: updates.ownerTourCompleted ?? false,
    }).returning();
    return created;
  }

  // Employee Documents Implementation
  async getEmployeeDocuments(userId: string): Promise<EmployeeDocument[]> {
    return await db!.select().from(employeeDocuments).where(eq(employeeDocuments.userId, userId)).orderBy(desc(employeeDocuments.createdAt));
  }

  async getEmployeeDocument(id: string): Promise<EmployeeDocument | undefined> {
    const [result] = await db!.select().from(employeeDocuments).where(eq(employeeDocuments.id, id));
    return result;
  }

  async createEmployeeDocument(doc: InsertEmployeeDocument): Promise<EmployeeDocument> {
    const [result] = await db!.insert(employeeDocuments).values(doc).returning();
    return result;
  }

  async updateEmployeeDocument(id: string, updates: Partial<InsertEmployeeDocument>): Promise<EmployeeDocument | undefined> {
    const [result] = await db!.update(employeeDocuments).set(updates).where(eq(employeeDocuments.id, id)).returning();
    return result;
  }

  async deleteEmployeeDocument(id: string): Promise<boolean> {
    await db!.delete(employeeDocuments).where(eq(employeeDocuments.id, id));
    return true;
  }

  // Document Management Implementation
  async getDocumentsByUserId(userId: string): Promise<EmployeeDocument[]> {
    return await db!.select().from(employeeDocuments).where(eq(employeeDocuments.userId, userId)).orderBy(desc(employeeDocuments.createdAt));
  }

  async getDocumentsByUserIds(userIds: string[]): Promise<EmployeeDocument[]> {
    if (userIds.length === 0) return [];
    return await db!.select().from(employeeDocuments).where(inArray(employeeDocuments.userId, userIds)).orderBy(desc(employeeDocuments.createdAt));
  }

  async getDocumentsBySenderId(senderId: string): Promise<EmployeeDocument[]> {
    return await db!.select().from(employeeDocuments).where(eq(employeeDocuments.assignedBy, senderId)).orderBy(desc(employeeDocuments.createdAt));
  }

  async createDocument(doc: InsertEmployeeDocument): Promise<EmployeeDocument> {
    const [result] = await db!.insert(employeeDocuments).values(doc).returning();
    return result;
  }

  async getDocument(id: string): Promise<EmployeeDocument | undefined> {
    const [result] = await db!.select().from(employeeDocuments).where(eq(employeeDocuments.id, id));
    return result;
  }

  async updateDocument(id: string, updates: Partial<EmployeeDocument>): Promise<EmployeeDocument | undefined> {
    const [result] = await db!.update(employeeDocuments).set(updates).where(eq(employeeDocuments.id, id)).returning();
    return result;
  }

  async deleteDocument(id: string): Promise<boolean> {
    await db!.delete(employeeDocuments).where(eq(employeeDocuments.id, id));
    return true;
  }

  // Document Templates Implementation (MemStorage uses DB)
  async getDocumentTemplates(departmentId?: string): Promise<DocumentTemplate[]> {
    if (departmentId) {
      return await db!.select().from(documentTemplates)
        .where(or(eq(documentTemplates.departmentId, departmentId), isNull(documentTemplates.departmentId)))
        .orderBy(desc(documentTemplates.createdAt));
    }
    return await db!.select().from(documentTemplates).orderBy(desc(documentTemplates.createdAt));
  }

  async getDocumentTemplate(id: string): Promise<DocumentTemplate | undefined> {
    const [result] = await db!.select().from(documentTemplates).where(eq(documentTemplates.id, id));
    return result;
  }

  async createDocumentTemplate(template: InsertDocumentTemplate): Promise<DocumentTemplate> {
    const [result] = await db!.insert(documentTemplates).values(template).returning();
    return result;
  }

  async updateDocumentTemplate(id: string, updates: Partial<InsertDocumentTemplate>): Promise<DocumentTemplate | undefined> {
    const [result] = await db!.update(documentTemplates).set({ ...updates, updatedAt: new Date() }).where(eq(documentTemplates.id, id)).returning();
    return result;
  }

  async deleteDocumentTemplate(id: string): Promise<boolean> {
    await db!.delete(documentTemplates).where(eq(documentTemplates.id, id));
    return true;
  }

  // Shift/Break Tracking Implementation (MemStorage stubs - uses DB)
  async getShiftSessionById(id: string): Promise<ShiftSession | undefined> {
    const [result] = await db!.select().from(shiftSessions)
      .where(eq(shiftSessions.id, id))
      .limit(1);
    return result;
  }

  async getCurrentShiftSession(userId: string): Promise<ShiftSession | undefined> {
    const [result] = await db!.select().from(shiftSessions)
      .where(and(
        eq(shiftSessions.userId, userId),
        isNull(shiftSessions.shiftEndAt)
      ))
      .orderBy(desc(shiftSessions.shiftStartAt))
      .limit(1);
    return result;
  }

  async getShiftSessionsByDate(userId: string, date: string): Promise<ShiftSession[]> {
    return await db!.select().from(shiftSessions)
      .where(and(
        eq(shiftSessions.userId, userId),
        eq(shiftSessions.sessionDate, date)
      ))
      .orderBy(desc(shiftSessions.shiftStartAt));
  }

  async getShiftSessionsByDepartment(departmentId: string): Promise<ShiftSession[]> {
    return await db!.select().from(shiftSessions)
      .where(eq(shiftSessions.departmentId, departmentId))
      .orderBy(desc(shiftSessions.shiftStartAt));
  }

  async getAllActiveShifts(): Promise<ShiftSession[]> {
    return await db!.select().from(shiftSessions)
      .where(isNull(shiftSessions.shiftEndAt))
      .orderBy(desc(shiftSessions.shiftStartAt));
  }

  async getShiftHistoryByUser(userId: string): Promise<ShiftSession[]> {
    return await db!.select().from(shiftSessions)
      .where(eq(shiftSessions.userId, userId))
      .orderBy(desc(shiftSessions.shiftStartAt));
  }

  async createShiftSession(session: InsertShiftSession): Promise<ShiftSession> {
    const [result] = await db!.insert(shiftSessions).values(session).returning();
    return result;
  }

  async updateShiftSession(id: string, updates: Partial<ShiftSession>): Promise<ShiftSession | undefined> {
    const [result] = await db!.update(shiftSessions).set(updates).where(eq(shiftSessions.id, id)).returning();
    return result;
  }

  async getActiveBreakSession(shiftSessionId: string): Promise<BreakSession | undefined> {
    const [result] = await db!.select().from(breakSessions)
      .where(and(
        eq(breakSessions.shiftSessionId, shiftSessionId),
        isNull(breakSessions.breakEndAt)
      ))
      .orderBy(desc(breakSessions.breakStartAt))
      .limit(1);
    return result;
  }

  async getBreakSessionsByShift(shiftSessionId: string): Promise<BreakSession[]> {
    return await db!.select().from(breakSessions)
      .where(eq(breakSessions.shiftSessionId, shiftSessionId))
      .orderBy(desc(breakSessions.breakStartAt));
  }

  async createBreakSession(session: InsertBreakSession): Promise<BreakSession> {
    const [result] = await db!.insert(breakSessions).values(session).returning();
    return result;
  }

  async updateBreakSession(id: string, updates: Partial<BreakSession>): Promise<BreakSession | undefined> {
    const [result] = await db!.update(breakSessions).set(updates).where(eq(breakSessions.id, id)).returning();
    return result;
  }

  // ============ TIME-OFF REQUESTS ============

  async createTimeOffRequest(request: InsertTimeOffRequest, dates: Date[]): Promise<TimeOffRequestWithDays> {
    const [createdRequest] = await db!.insert(timeOffRequests).values(request).returning();
    
    const createdDays: TimeOffRequestDay[] = [];
    for (const date of dates) {
      const [day] = await db!.insert(timeOffRequestDays).values({
        requestId: createdRequest.id,
        date,
      }).returning();
      createdDays.push(day);
    }

    const user = await this.getUser(createdRequest.userId);
    
    return {
      ...createdRequest,
      days: createdDays,
      userName: user?.displayName,
      userAvatar: user?.avatar || undefined,
    };
  }

  async getTimeOffRequest(id: string): Promise<TimeOffRequestWithDays | undefined> {
    const [request] = await db!.select().from(timeOffRequests).where(eq(timeOffRequests.id, id));
    if (!request) return undefined;

    const days = await db!.select().from(timeOffRequestDays).where(eq(timeOffRequestDays.requestId, id));
    const user = await this.getUser(request.userId);

    return {
      ...request,
      days,
      userName: user?.displayName,
      userAvatar: user?.avatar || undefined,
    };
  }

  async getTimeOffRequestsByUser(userId: string): Promise<TimeOffRequestWithDays[]> {
    const requests = await db!.select().from(timeOffRequests)
      .where(eq(timeOffRequests.userId, userId))
      .orderBy(desc(timeOffRequests.createdAt));

    const user = await this.getUser(userId);
    const results: TimeOffRequestWithDays[] = [];

    for (const request of requests) {
      const days = await db!.select().from(timeOffRequestDays).where(eq(timeOffRequestDays.requestId, request.id));
      results.push({
        ...request,
        days,
        userName: user?.displayName,
        userAvatar: user?.avatar || undefined,
      });
    }

    return results;
  }

  async getTimeOffRequestsByDepartment(departmentId: string, status?: TimeOffStatus): Promise<TimeOffRequestWithDays[]> {
    let query = db!.select().from(timeOffRequests).where(eq(timeOffRequests.departmentId, departmentId));
    
    const requests = status
      ? await db!.select().from(timeOffRequests).where(and(eq(timeOffRequests.departmentId, departmentId), eq(timeOffRequests.status, status))).orderBy(desc(timeOffRequests.createdAt))
      : await db!.select().from(timeOffRequests).where(eq(timeOffRequests.departmentId, departmentId)).orderBy(desc(timeOffRequests.createdAt));

    const results: TimeOffRequestWithDays[] = [];

    for (const request of requests) {
      const days = await db!.select().from(timeOffRequestDays).where(eq(timeOffRequestDays.requestId, request.id));
      const user = await this.getUser(request.userId);
      results.push({
        ...request,
        days,
        userName: user?.displayName,
        userAvatar: user?.avatar || undefined,
      });
    }

    return results;
  }

  async getPendingTimeOffRequestsByDepartment(departmentId: string): Promise<TimeOffRequestWithDays[]> {
    return this.getTimeOffRequestsByDepartment(departmentId, "pending");
  }

  async getAllPendingTimeOffRequests(companyId?: string): Promise<TimeOffRequestWithDays[]> {
    const conditions = [eq(timeOffRequests.status, "pending")];
    if (companyId) {
      conditions.push(eq(timeOffRequests.companyId, companyId));
    }
    
    const requests = await db!.select().from(timeOffRequests)
      .where(and(...conditions))
      .orderBy(desc(timeOffRequests.createdAt));

    const results: TimeOffRequestWithDays[] = [];

    for (const request of requests) {
      const days = await db!.select().from(timeOffRequestDays).where(eq(timeOffRequestDays.requestId, request.id));
      const user = await this.getUser(request.userId);
      results.push({
        ...request,
        days,
        userName: user?.displayName,
        userAvatar: user?.avatar || undefined,
        userRole: user?.role,
      });
    }

    return results;
  }

  async getApprovedTimeOffForDate(date: Date, companyId?: string): Promise<{userId: string, type: TimeOffType}[]> {
    const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
    const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59);
    
    const conditions = [
      eq(timeOffRequests.status, "approved"),
      gte(timeOffRequestDays.date, startOfDay),
      lte(timeOffRequestDays.date, endOfDay)
    ];
    if (companyId) {
      conditions.push(eq(timeOffRequests.companyId, companyId));
    }
    
    const results = await db!.select({
      userId: timeOffRequests.userId,
      type: timeOffRequests.type,
    })
    .from(timeOffRequests)
    .innerJoin(timeOffRequestDays, eq(timeOffRequestDays.requestId, timeOffRequests.id))
    .where(and(...conditions));
    
    return results.map(r => ({ userId: r.userId, type: r.type as TimeOffType }));
  }

  async updateTimeOffRequestStatus(id: string, status: TimeOffStatus, reviewedBy: string, managerNotes?: string): Promise<TimeOffRequestWithDays | undefined> {
    const existingRequest = await this.getTimeOffRequest(id);
    if (!existingRequest) return undefined;

    const previousStatus = existingRequest.status;
    
    const [updated] = await db!.update(timeOffRequests).set({
      status,
      reviewedBy,
      reviewedAt: new Date(),
      managerNotes: managerNotes || null,
      updatedAt: new Date(),
    }).where(eq(timeOffRequests.id, id)).returning();

    if (!updated) return undefined;

    // Handle PTO balance adjustments
    if (existingRequest.type === "pto") {
      const numDays = existingRequest.days.length;
      
      if (status === "approved" && previousStatus !== "approved") {
        // Deduct PTO days when approving
        const user = await this.getUser(existingRequest.userId);
        if (user) {
          const newPtoUsed = (user.ptoDaysUsed || 0) + numDays;
          await this.updateUser(existingRequest.userId, { ptoDaysUsed: newPtoUsed });
        }
      } else if ((status === "denied" || status === "cancelled") && previousStatus === "approved") {
        // Restore PTO days when denying/cancelling an approved request
        const user = await this.getUser(existingRequest.userId);
        if (user) {
          const newPtoUsed = Math.max(0, (user.ptoDaysUsed || 0) - numDays);
          await this.updateUser(existingRequest.userId, { ptoDaysUsed: newPtoUsed });
        }
      }
    }

    return this.getTimeOffRequest(id);
  }

  async cancelTimeOffRequest(id: string): Promise<boolean> {
    const request = await this.getTimeOffRequest(id);
    if (!request || request.status !== "pending") return false;

    await db!.update(timeOffRequests).set({
      status: "cancelled",
      updatedAt: new Date(),
    }).where(eq(timeOffRequests.id, id));

    return true;
  }

  async deleteTimeOffRequestDay(dayId: string): Promise<boolean> {
    await db!.delete(timeOffRequestDays).where(eq(timeOffRequestDays.id, dayId));
    return true;
  }

  async getTimeOffCalendarByDepartment(departmentId: string, year: number, month: number, companyId?: string): Promise<{date: Date, userId: string, userName: string, type: TimeOffType, status: TimeOffStatus}[]> {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const conditions = [
      eq(timeOffRequests.departmentId, departmentId),
      or(eq(timeOffRequests.status, "approved"), eq(timeOffRequests.status, "pending"))
    ];
    if (companyId) {
      conditions.push(eq(timeOffRequests.companyId, companyId));
    }

    const requests = await db!.select().from(timeOffRequests)
      .where(and(...conditions));

    const results: {date: Date, userId: string, userName: string, type: TimeOffType, status: TimeOffStatus}[] = [];

    for (const request of requests) {
      // Skip removal requests - they shouldn't appear as dots on the calendar
      if (request.type === "removal") continue;
      
      const days = await db!.select().from(timeOffRequestDays)
        .where(and(
          eq(timeOffRequestDays.requestId, request.id),
          gte(timeOffRequestDays.date, startDate),
          lte(timeOffRequestDays.date, endDate)
        ));

      const user = await this.getUser(request.userId);
      
      for (const day of days) {
        results.push({
          date: day.date,
          userId: request.userId,
          userName: user?.displayName || "Unknown",
          type: request.type as TimeOffType,
          status: request.status as TimeOffStatus,
        });
      }
    }

    return results;
  }

  async getOverlappingRequests(departmentId: string, dates: Date[], companyId?: string): Promise<{date: Date, userId: string, userName: string, type: TimeOffType}[]> {
    if (dates.length === 0) return [];

    const conditions = [
      eq(timeOffRequests.departmentId, departmentId),
      eq(timeOffRequests.status, "approved")
    ];
    if (companyId) {
      conditions.push(eq(timeOffRequests.companyId, companyId));
    }

    const requests = await db!.select().from(timeOffRequests)
      .where(and(...conditions));

    const results: {date: Date, userId: string, userName: string, type: TimeOffType}[] = [];

    for (const request of requests) {
      const days = await db!.select().from(timeOffRequestDays)
        .where(eq(timeOffRequestDays.requestId, request.id));

      const user = await this.getUser(request.userId);

      for (const day of days) {
        const dayTime = new Date(day.date).setHours(0, 0, 0, 0);
        for (const checkDate of dates) {
          const checkTime = new Date(checkDate).setHours(0, 0, 0, 0);
          if (dayTime === checkTime) {
            results.push({
              date: day.date,
              userId: request.userId,
              userName: user?.displayName || "Unknown",
              type: request.type as TimeOffType,
            });
          }
        }
      }
    }

    return results;
  }

  // ============ HOLIDAYS ============

  async getHolidaysByCountry(country: string, year: number): Promise<TimeOffHoliday[]> {
    return await db!.select().from(timeOffHolidays)
      .where(and(
        eq(timeOffHolidays.country, country),
        eq(timeOffHolidays.year, year)
      ))
      .orderBy(timeOffHolidays.date);
  }

  async createHoliday(holiday: InsertTimeOffHoliday): Promise<TimeOffHoliday> {
    const [result] = await db!.insert(timeOffHolidays).values(holiday).returning();
    return result;
  }

  async seedHolidays(): Promise<void> {
    const existingHolidays = await db!.select().from(timeOffHolidays).limit(1);
    if (existingHolidays.length > 0) {
      console.log("[DatabaseStorage] Holidays already seeded, skipping...");
      return;
    }

    console.log("[DatabaseStorage] Seeding holidays for USA and Romania (2025-2026)...");

    const holidays: InsertTimeOffHoliday[] = [
      // USA 2025
      { name: "New Year's Day", date: new Date("2025-01-01"), country: "US", year: 2025 },
      { name: "Martin Luther King Jr. Day", date: new Date("2025-01-20"), country: "US", year: 2025 },
      { name: "Presidents Day", date: new Date("2025-02-17"), country: "US", year: 2025 },
      { name: "Memorial Day", date: new Date("2025-05-26"), country: "US", year: 2025 },
      { name: "Independence Day", date: new Date("2025-07-04"), country: "US", year: 2025 },
      { name: "Labor Day", date: new Date("2025-09-01"), country: "US", year: 2025 },
      { name: "Columbus Day", date: new Date("2025-10-13"), country: "US", year: 2025 },
      { name: "Veterans Day", date: new Date("2025-11-11"), country: "US", year: 2025 },
      { name: "Thanksgiving Day", date: new Date("2025-11-27"), country: "US", year: 2025 },
      { name: "Christmas Day", date: new Date("2025-12-25"), country: "US", year: 2025 },
      // USA 2026
      { name: "New Year's Day", date: new Date("2026-01-01"), country: "US", year: 2026 },
      { name: "Martin Luther King Jr. Day", date: new Date("2026-01-19"), country: "US", year: 2026 },
      { name: "Presidents Day", date: new Date("2026-02-16"), country: "US", year: 2026 },
      { name: "Memorial Day", date: new Date("2026-05-25"), country: "US", year: 2026 },
      { name: "Independence Day (Observed)", date: new Date("2026-07-03"), country: "US", year: 2026 },
      { name: "Labor Day", date: new Date("2026-09-07"), country: "US", year: 2026 },
      { name: "Columbus Day", date: new Date("2026-10-12"), country: "US", year: 2026 },
      { name: "Veterans Day", date: new Date("2026-11-11"), country: "US", year: 2026 },
      { name: "Thanksgiving Day", date: new Date("2026-11-26"), country: "US", year: 2026 },
      { name: "Christmas Day", date: new Date("2026-12-25"), country: "US", year: 2026 },
      // Romania 2025
      { name: "New Year's Day", date: new Date("2025-01-01"), country: "RO", year: 2025 },
      { name: "Day After New Year", date: new Date("2025-01-02"), country: "RO", year: 2025 },
      { name: "Unification Day", date: new Date("2025-01-24"), country: "RO", year: 2025 },
      { name: "Orthodox Easter Sunday", date: new Date("2025-04-20"), country: "RO", year: 2025 },
      { name: "Orthodox Easter Monday", date: new Date("2025-04-21"), country: "RO", year: 2025 },
      { name: "Labour Day", date: new Date("2025-05-01"), country: "RO", year: 2025 },
      { name: "Children's Day", date: new Date("2025-06-01"), country: "RO", year: 2025 },
      { name: "Pentecost Sunday", date: new Date("2025-06-08"), country: "RO", year: 2025 },
      { name: "Pentecost Monday", date: new Date("2025-06-09"), country: "RO", year: 2025 },
      { name: "Assumption of Mary", date: new Date("2025-08-15"), country: "RO", year: 2025 },
      { name: "St. Andrew's Day", date: new Date("2025-11-30"), country: "RO", year: 2025 },
      { name: "National Day", date: new Date("2025-12-01"), country: "RO", year: 2025 },
      { name: "Christmas Day", date: new Date("2025-12-25"), country: "RO", year: 2025 },
      { name: "Second Day of Christmas", date: new Date("2025-12-26"), country: "RO", year: 2025 },
      // Romania 2026
      { name: "New Year's Day (Anul Nou)", date: new Date("2026-01-01"), country: "RO", year: 2026 },
      { name: "Day After New Year", date: new Date("2026-01-02"), country: "RO", year: 2026 },
      { name: "Epiphany (Boboteaza)", date: new Date("2026-01-06"), country: "RO", year: 2026 },
      { name: "St. John the Baptist (Sfântul Ioan Botezătorul)", date: new Date("2026-01-07"), country: "RO", year: 2026 },
      { name: "Unification Day (Ziua Unirii)", date: new Date("2026-01-24"), country: "RO", year: 2026 },
      { name: "Orthodox Good Friday", date: new Date("2026-04-10"), country: "RO", year: 2026 },
      { name: "Orthodox Holy Saturday", date: new Date("2026-04-11"), country: "RO", year: 2026 },
      { name: "Orthodox Easter Sunday (Paște)", date: new Date("2026-04-12"), country: "RO", year: 2026 },
      { name: "Orthodox Easter Monday", date: new Date("2026-04-13"), country: "RO", year: 2026 },
      { name: "Labour Day (Ziua Muncii)", date: new Date("2026-05-01"), country: "RO", year: 2026 },
      { name: "Pentecost Sunday (Rusalii)", date: new Date("2026-05-31"), country: "RO", year: 2026 },
      { name: "Children's Day / Pentecost Monday", date: new Date("2026-06-01"), country: "RO", year: 2026 },
      { name: "Assumption of Mary (Adormirea Maicii Domnului)", date: new Date("2026-08-15"), country: "RO", year: 2026 },
      { name: "St. Andrew's Day (Sfântul Andrei)", date: new Date("2026-11-30"), country: "RO", year: 2026 },
      { name: "National Day (Ziua Națională)", date: new Date("2026-12-01"), country: "RO", year: 2026 },
      { name: "Christmas Day (Crăciunul)", date: new Date("2026-12-25"), country: "RO", year: 2026 },
      { name: "Second Day of Christmas", date: new Date("2026-12-26"), country: "RO", year: 2026 },
    ];

    for (const holiday of holidays) {
      await db!.insert(timeOffHolidays).values(holiday).onConflictDoNothing();
    }

    console.log("[DatabaseStorage] Holidays seeded successfully");
  }

  // ============ ASSESSMENT SYSTEM (Stubs - assessment requires database) ============

  async getAssessmentCycles(_companyId?: string): Promise<AssessmentCycle[]> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentCycleById(_id: string): Promise<AssessmentCycle | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async createAssessmentCycle(_cycle: InsertAssessmentCycle): Promise<AssessmentCycle> {
    throw new Error("Assessment system requires database storage");
  }

  async updateAssessmentCycle(_id: string, _updates: Partial<InsertAssessmentCycle>): Promise<AssessmentCycle | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async deleteAssessmentCycle(_id: string): Promise<boolean> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentQuestionGroups(_cycleId?: string, _departmentId?: string, _careerPathId?: string, _companyId?: string): Promise<AssessmentQuestionGroup[]> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentQuestionGroupById(_id: string): Promise<AssessmentQuestionGroup | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async createAssessmentQuestionGroup(_group: InsertAssessmentQuestionGroup): Promise<AssessmentQuestionGroup> {
    throw new Error("Assessment system requires database storage");
  }

  async updateAssessmentQuestionGroup(_id: string, _updates: Partial<InsertAssessmentQuestionGroup>): Promise<AssessmentQuestionGroup | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async deleteAssessmentQuestionGroup(_id: string): Promise<boolean> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentQuestions(_groupId: string): Promise<AssessmentQuestion[]> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentQuestionById(_id: string): Promise<AssessmentQuestion | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async createAssessmentQuestion(_question: InsertAssessmentQuestion): Promise<AssessmentQuestion> {
    throw new Error("Assessment system requires database storage");
  }

  async updateAssessmentQuestion(_id: string, _updates: Partial<InsertAssessmentQuestion>): Promise<AssessmentQuestion | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async deleteAssessmentQuestion(_id: string): Promise<boolean> {
    throw new Error("Assessment system requires database storage");
  }

  async copyQuestionsToGroup(_sourceGroupId: string, _targetGroupId: string): Promise<AssessmentQuestion[]> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentAssignments(_filters: { cycleId?: string; assessorId?: string; assesseeId?: string; isSelfAssessment?: boolean; companyId?: string }): Promise<AssessmentAssignment[]> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentAssignmentById(_id: string): Promise<AssessmentAssignment | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async createAssessmentAssignment(_assignment: InsertAssessmentAssignment): Promise<AssessmentAssignment> {
    throw new Error("Assessment system requires database storage");
  }

  async updateAssessmentAssignment(_id: string, _updates: Partial<AssessmentAssignment>): Promise<AssessmentAssignment | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentAssignmentWithDetails(_id: string): Promise<AssessmentAssignmentWithDetails | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentAnswers(_assignmentId: string): Promise<AssessmentAnswer[]> {
    throw new Error("Assessment system requires database storage");
  }

  async getAssessmentAnswerById(_id: string): Promise<AssessmentAnswer | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async createAssessmentAnswer(_answer: InsertAssessmentAnswer): Promise<AssessmentAnswer> {
    throw new Error("Assessment system requires database storage");
  }

  async updateAssessmentAnswer(_id: string, _updates: Partial<InsertAssessmentAnswer>): Promise<AssessmentAnswer | undefined> {
    throw new Error("Assessment system requires database storage");
  }

  async upsertAssessmentAnswer(_answer: InsertAssessmentAnswer): Promise<AssessmentAnswer> {
    throw new Error("Assessment system requires database storage");
  }

  // ============ COIN REWARDS SYSTEM (Stubs - requires database) ============

  async getOvertimeSession(_id: string): Promise<OvertimeSession | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getOvertimeSessionByShift(_shiftSessionId: string): Promise<OvertimeSession | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getOvertimeSessionsByUser(_userId: string, _companyId: string): Promise<OvertimeSession[]> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getActiveOvertimeSession(_userId: string): Promise<OvertimeSession | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async createOvertimeSession(_session: InsertOvertimeSession): Promise<OvertimeSession> {
    throw new Error("Coin rewards system requires database storage");
  }

  async updateOvertimeSession(_id: string, _updates: Partial<OvertimeSession>): Promise<OvertimeSession | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getCoinTransactions(_userId: string, _companyId: string, _limit?: number): Promise<CoinTransaction[]> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getCoinBalance(_userId: string): Promise<number> {
    throw new Error("Coin rewards system requires database storage");
  }

  async createCoinTransaction(_transaction: InsertCoinTransaction): Promise<CoinTransaction> {
    throw new Error("Coin rewards system requires database storage");
  }

  async addCoins(_userId: string, _companyId: string, _amount: number, _source: string, _description: string, _referenceId?: string, _metadata?: Record<string, unknown>): Promise<{ user: User; transaction: CoinTransaction }> {
    throw new Error("Coin rewards system requires database storage");
  }

  async deductCoins(_userId: string, _companyId: string, _amount: number, _source: string, _description: string, _referenceId?: string, _metadata?: Record<string, unknown>): Promise<{ user: User; transaction: CoinTransaction }> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getHolidayCatalog(_countryCode: string, _year: number): Promise<HolidayCatalogEntry[]> {
    throw new Error("Coin rewards system requires database storage");
  }

  async isHoliday(_countryCode: string, _date: string): Promise<{ isHoliday: boolean; holidayName?: string }> {
    throw new Error("Coin rewards system requires database storage");
  }

  async seedHolidayCatalog(): Promise<void> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getCompanyHolidayOverrides(_companyId: string, _year?: number): Promise<CompanyHolidayOverride[]> {
    throw new Error("Coin rewards system requires database storage");
  }

  async createCompanyHolidayOverride(_override: InsertCompanyHolidayOverride): Promise<CompanyHolidayOverride> {
    throw new Error("Coin rewards system requires database storage");
  }

  async deleteCompanyHolidayOverride(_id: string): Promise<boolean> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getMarketplaceItems(_companyId?: string): Promise<MarketplaceItem[]> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getMarketplaceItemById(_id: string): Promise<MarketplaceItem | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async createMarketplaceItem(_item: InsertMarketplaceItem): Promise<MarketplaceItem> {
    throw new Error("Coin rewards system requires database storage");
  }

  async updateMarketplaceItem(_id: string, _updates: Partial<InsertMarketplaceItem>): Promise<MarketplaceItem | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async deleteMarketplaceItem(_id: string): Promise<boolean> {
    throw new Error("Coin rewards system requires database storage");
  }

  async seedDefaultMarketplaceItems(): Promise<void> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getMarketplaceOrders(_companyId: string, _filters?: { userId?: string; status?: string }): Promise<MarketplaceOrderWithDetails[]> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getMarketplaceOrderById(_id: string): Promise<MarketplaceOrder | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getMarketplaceOrdersByUser(_userId: string, _companyId: string): Promise<MarketplaceOrderWithDetails[]> {
    throw new Error("Coin rewards system requires database storage");
  }

  async getPendingMarketplaceOrders(_companyId: string): Promise<MarketplaceOrderWithDetails[]> {
    throw new Error("Coin rewards system requires database storage");
  }

  async createMarketplaceOrder(_order: InsertMarketplaceOrder): Promise<MarketplaceOrder> {
    throw new Error("Coin rewards system requires database storage");
  }

  async updateMarketplaceOrder(_id: string, _updates: Partial<MarketplaceOrder>): Promise<MarketplaceOrder | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async approveMarketplaceOrder(_id: string, _reviewedBy: string, _notes?: string): Promise<MarketplaceOrder | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async rejectMarketplaceOrder(_id: string, _reviewedBy: string, _notes?: string): Promise<MarketplaceOrder | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async fulfillMarketplaceOrder(_id: string): Promise<MarketplaceOrder | undefined> {
    throw new Error("Coin rewards system requires database storage");
  }

  async createRankPromotion(_promotion: InsertRankPromotion): Promise<RankPromotion> {
    throw new Error("Rank promotions require database storage");
  }
  async getPendingRankPromotion(_userId: string): Promise<RankPromotion | undefined> {
    return undefined;
  }
  async getRankPromotionsByCompany(_companyId: string, _status?: string): Promise<RankPromotion[]> {
    return [];
  }
  async getRankPromotion(_id: string): Promise<RankPromotion | undefined> {
    return undefined;
  }
  async approveRankPromotion(_id: string, _reviewedBy: string): Promise<RankPromotion | undefined> {
    throw new Error("Rank promotions require database storage");
  }
  async rejectRankPromotion(_id: string, _reviewedBy: string, _reason?: string): Promise<RankPromotion | undefined> {
    throw new Error("Rank promotions require database storage");
  }

  // Notion Integration
  async getNotionIntegration(_companyId: number): Promise<NotionIntegration | undefined> {
    throw new Error("Notion integration requires database storage");
  }
  async getAllEnabledNotionIntegrations(): Promise<NotionIntegration[]> {
    return [];
  }
  async upsertNotionIntegration(_config: InsertNotionIntegration): Promise<NotionIntegration> {
    throw new Error("Notion integration requires database storage");
  }
  async deleteNotionIntegration(_companyId: number): Promise<boolean> {
    throw new Error("Notion integration requires database storage");
  }
  async getNotionProjects(_companyId: number): Promise<NotionProject[]> {
    throw new Error("Notion integration requires database storage");
  }
  async getNotionProjectByPageId(_companyId: number, _notionPageId: string): Promise<NotionProject | undefined> {
    throw new Error("Notion integration requires database storage");
  }
  async upsertNotionProject(_project: InsertNotionProject): Promise<NotionProject> {
    throw new Error("Notion integration requires database storage");
  }
  async updateNotionProject(_id: number, _updates: Partial<NotionProject>): Promise<NotionProject | undefined> {
    throw new Error("Notion integration requires database storage");
  }
  async getNotionStatusHistory(_companyId: number, _notionPageId: string): Promise<NotionStatusHistory[]> {
    throw new Error("Notion integration requires database storage");
  }
  async getActiveStatusEntry(_companyId: number, _notionPageId: string): Promise<NotionStatusHistory | undefined> {
    throw new Error("Notion integration requires database storage");
  }
  async createNotionStatusEntry(_entry: { companyId: number; notionPageId: string; status: string; enteredAt: Date }): Promise<NotionStatusHistory> {
    throw new Error("Notion integration requires database storage");
  }
  async closeStatusEntry(_id: number, _leftAt: Date): Promise<NotionStatusHistory | undefined> {
    throw new Error("Notion integration requires database storage");
  }
}

export const storage = process.env.DATABASE_URL ? new DatabaseStorage() : new MemStorage();
