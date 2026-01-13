import { authUsers, type User, type UpsertUser } from "@shared/models/auth";
import { blockedEmails } from "@shared/schema";
import { db } from "../../db";
import { eq } from "drizzle-orm";

// Interface for auth storage operations
// (IMPORTANT) These user operations are mandatory for Replit Auth.
export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  upsertUser(user: UpsertUser): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    if (!db) throw new Error("Database not initialized");
    const [user] = await db.select().from(authUsers).where(eq(authUsers.id, id));
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    if (!db) throw new Error("Database not initialized");
    return await db.select().from(authUsers);
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    if (!db) throw new Error("Database not initialized");
    
    // Check if this email is blocked (deleted employee trying to log back in)
    if (userData.email) {
      const [blocked] = await db
        .select()
        .from(blockedEmails)
        .where(eq(blockedEmails.email, userData.email.toLowerCase()));
      
      if (blocked) {
        throw new Error("ACCOUNT_BLOCKED: This account has been removed and cannot log in.");
      }
    }
    
    // First check if a user with this email already exists
    if (userData.email) {
      const [existingByEmail] = await db
        .select()
        .from(authUsers)
        .where(eq(authUsers.email, userData.email));
      
      if (existingByEmail) {
        // Update the existing user record (update ID to new provider ID if different)
        const [updated] = await db
          .update(authUsers)
          .set({
            id: userData.id,
            firstName: userData.firstName,
            lastName: userData.lastName,
            profileImageUrl: userData.profileImageUrl,
            updatedAt: new Date(),
          })
          .where(eq(authUsers.email, userData.email))
          .returning();
        return updated;
      }
    }
    
    // No existing user with this email, try to insert or update by ID
    const [user] = await db
      .insert(authUsers)
      .values(userData)
      .onConflictDoUpdate({
        target: authUsers.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }
}

export const authStorage = new AuthStorage();
