import { sql } from "drizzle-orm";
import { index, jsonb, pgTable, timestamp, varchar, boolean, integer, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);

// Companies table for multi-tenant support
export const companies = pgTable("companies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  slug: varchar("slug").unique(),
  logo: text("logo"),
  primaryColor: varchar("primary_color").default("#7c3aed"),
  accentColor: varchar("accent_color").default("#22c55e"),
  departments: jsonb("departments").default([]),
  houseRewardPeriod: varchar("house_reward_period").default("monthly"),
  coinRewardsEnabled: boolean("coin_rewards_enabled").default(true), // Toggle for coin-based rewards system
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Auth user storage table for Google OAuth.
// (IMPORTANT) This table is mandatory for auth, don't drop it.
export const authUsers = pgTable("auth_users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  companyId: varchar("company_id"),
  ownerLevel: integer("owner_level"), // 2 = founding owner (immutable), 1 = created owner
  masterPasswordHash: varchar("master_password_hash"), // Hashed password for company deletion (L2 owners only)
  onboardingComplete: boolean("onboarding_complete").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Onboarding state to track wizard progress
export const onboardingStates = pgTable("onboarding_states", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  authUserId: varchar("auth_user_id").notNull(),
  companyId: varchar("company_id"),
  currentStep: integer("current_step").default(1),
  wizardData: jsonb("wizard_data"), // Store partial data from each step
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Invited users (pending invitations)
export const invitedUsers = pgTable("invited_users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").notNull(),
  companyId: varchar("company_id").notNull(),
  invitedBy: varchar("invited_by").notNull(),
  role: varchar("role").default("employee"),
  status: varchar("status").default("pending"), // pending, accepted, expired
  createdAt: timestamp("created_at").defaultNow(),
});

// Types
export type UpsertUser = typeof authUsers.$inferInsert;
export type User = typeof authUsers.$inferSelect;
export type Company = typeof companies.$inferSelect;
export type InsertCompany = typeof companies.$inferInsert;
export type OnboardingState = typeof onboardingStates.$inferSelect;
export type InsertOnboardingState = typeof onboardingStates.$inferInsert;
export type InvitedUser = typeof invitedUsers.$inferSelect;
export type InsertInvitedUser = typeof invitedUsers.$inferInsert;

// Zod schemas
export const insertCompanySchema = createInsertSchema(companies).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOnboardingStateSchema = createInsertSchema(onboardingStates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertInvitedUserSchema = createInsertSchema(invitedUsers).omit({ id: true, createdAt: true });
