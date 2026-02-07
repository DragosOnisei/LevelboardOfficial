import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import { authStorage } from "../replit_integrations/auth/storage";
import { db } from "../db";
import { employeeInvitations, users, houseMembers } from "@shared/schema";
import { authUsers, onboardingStates } from "@shared/models/auth";
import { eq, and, gt } from "drizzle-orm";
import { storage } from "../storage";

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: sessionTtl,
    },
  });
}

export async function setupGoogleAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  // Always register serialize/deserialize (needed for session)
  passport.serializeUser((user: any, done) => {
    done(null, user);
  });

  passport.deserializeUser((user: any, done) => {
    done(null, user);
  });

  // Auth user endpoint - always available (includes onboarding status and pending invitation)
  app.get("/api/auth/user", async (req, res) => {
    if (req.isAuthenticated() && req.user) {
      try {
        const userId = (req.user as any).id;
        const userEmail = (req.user as any).email;
        const fullUser = await authStorage.getUser(userId);
        
        // Check if user has a pending invitation (by email)
        let pendingInvitationToken: string | null = null;
        if (userEmail && (!fullUser?.onboardingComplete) && db) {
          try {
            const [invitation] = await db
              .select()
              .from(employeeInvitations)
              .where(
                and(
                  eq(employeeInvitations.email, userEmail.toLowerCase()),
                  eq(employeeInvitations.status, "pending"),
                  gt(employeeInvitations.expiresAt, new Date())
                )
              );
            if (invitation) {
              pendingInvitationToken = invitation.token;
            }
          } catch (err) {
            console.error("Error checking pending invitation:", err);
          }
        }
        
        if (fullUser) {
          res.json({
            ...req.user,
            companyId: fullUser.companyId,
            ownerLevel: fullUser.ownerLevel,
            onboardingComplete: fullUser.onboardingComplete,
            pendingInvitationToken,
          });
        } else {
          res.json({
            ...req.user,
            pendingInvitationToken,
          });
        }
      } catch {
        res.json(req.user);
      }
    } else {
      res.status(401).json({ message: "Not authenticated" });
    }
  });

  // Logout endpoint - always available
  app.get("/api/logout", (req, res) => {
    req.logout(() => {
      res.redirect("/");
    });
  });

  // Development-only test login bypass
  if (process.env.NODE_ENV !== "production") {
    // Owner login (John Doe)
    app.get("/api/auth/dev-login", async (req, res) => {
      try {
        const testUserId = "test-user-johndoe-999";
        const testEmail = "johndoe999test@gmail.com";
        
        // Create or get test user in auth storage
        const user = await authStorage.upsertUser({
          id: testUserId,
          email: testEmail,
          firstName: "John",
          lastName: "Doe",
          profileImageUrl: null,
        });

        // Log in the test user
        const sessionUser = {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          profileImageUrl: user.profileImageUrl,
        };

        req.login(sessionUser, (err) => {
          if (err) {
            console.error("Dev login error:", err);
            return res.status(500).json({ error: "Failed to log in test user" });
          }
          
          // Check onboarding status
          const redirectUrl = user.onboardingComplete ? "/dashboard" : "/onboarding";
          res.redirect(redirectUrl);
        });
      } catch (error) {
        console.error("Dev login error:", error);
        res.status(500).json({ error: "Failed to create test user" });
      }
    });

    // Manager login (John Manager)
    app.get("/api/auth/dev-login-manager", async (req, res) => {
      try {
        const testUserId = "test-user-johnmanager-999";
        const testEmail = "johnmanager999test@gmail.com";
        
        // Create or get test user in auth storage
        const user = await authStorage.upsertUser({
          id: testUserId,
          email: testEmail,
          firstName: "John",
          lastName: "Manager",
          profileImageUrl: null,
        });

        // Mark as onboarding complete and set ownerLevel to 0 (not owner)
        const { onboardingStates, authUsers } = await import("@shared/models/auth");
        const { db } = await import("../db");
        const { eq } = await import("drizzle-orm");

        // Ensure auth user has companyId and onboarding complete (use same company as John Doe owner)
        await db!.update(authUsers).set({
          onboardingComplete: true,
          ownerLevel: 0,
          companyId: "7ad40837-5981-4374-8721-ed982f9e2d5d", // TEST COMPANY
        }).where(eq(authUsers.id, testUserId));

        // Create user in main users table if not exists
        const existingUser = await storage.getUser(testUserId);
        if (!existingUser) {
          await storage.createUser({
            username: "johnmanager999",
            password: "oauth",
            email: testEmail,
            displayName: "John Manager",
            avatar: null,
            role: "manager",
            departmentId: "79149c34-af80-4e88-a5a5-34ece916d2c5", // Post-Production
            careerPathId: "28340b53-75f0-45c8-bea6-de8356645ad0", // Video Editor
            currentRank: "Senior Editor",
            currentLevel: 3,
            currentPoints: 0,
            totalXpLifetime: 1200,
            lifetimePoints: 500,
            titleLabel: "Manager",
            employmentStartDate: new Date("2023-01-15"),
          }, testUserId);

          // Assign to a house
          await storage.assignUserToHouse("d5f7b85a-1634-46dc-ac54-e488243bc996", testUserId, "test-user-johndoe-999");
        }

        const sessionUser = {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          profileImageUrl: user.profileImageUrl,
        };

        req.login(sessionUser, (err) => {
          if (err) {
            console.error("Dev login manager error:", err);
            return res.status(500).json({ error: "Failed to log in test manager" });
          }
          res.redirect("/dashboard");
        });
      } catch (error) {
        console.error("Dev login manager error:", error);
        res.status(500).json({ error: "Failed to create test manager" });
      }
    });

    // Staff/Employee login (John Staff)
    app.get("/api/auth/dev-login-staff", async (req, res) => {
      try {
        const testUserId = "test-user-johnstaff-999";
        const testEmail = "johnstaff999test@gmail.com";
        
        // Create or get test user in auth storage
        const user = await authStorage.upsertUser({
          id: testUserId,
          email: testEmail,
          firstName: "John",
          lastName: "Staff",
          profileImageUrl: null,
        });

        // Mark as onboarding complete and set ownerLevel to 0 (not owner)
        const { onboardingStates, authUsers } = await import("@shared/models/auth");
        const { db } = await import("../db");
        const { eq } = await import("drizzle-orm");

        // Ensure auth user has companyId and onboarding complete (use same company as John Doe owner)
        await db!.update(authUsers).set({
          onboardingComplete: true,
          ownerLevel: 0,
          companyId: "7ad40837-5981-4374-8721-ed982f9e2d5d", // TEST COMPANY
        }).where(eq(authUsers.id, testUserId));

        // Create user in main users table if not exists
        const existingUser = await storage.getUser(testUserId);
        if (!existingUser) {
          await storage.createUser({
            username: "johnstaff999",
            password: "oauth",
            email: testEmail,
            displayName: "John Staff",
            avatar: null,
            role: "employee",
            departmentId: "79149c34-af80-4e88-a5a5-34ece916d2c5", // Post-Production
            careerPathId: "28340b53-75f0-45c8-bea6-de8356645ad0", // Video Editor
            currentRank: "Assistant Editor",
            currentLevel: 1,
            currentPoints: 0,
            totalXpLifetime: 0,
            lifetimePoints: 0,
            titleLabel: "Team Member",
            employmentStartDate: new Date("2024-06-01"),
          }, testUserId);

          // Assign to a house
          await storage.assignUserToHouse("d5f7b85a-1634-46dc-ac54-e488243bc996", testUserId, "test-user-johndoe-999");
        }

        const sessionUser = {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          profileImageUrl: user.profileImageUrl,
        };

        req.login(sessionUser, (err) => {
          if (err) {
            console.error("Dev login staff error:", err);
            return res.status(500).json({ error: "Failed to log in test staff" });
          }
          res.redirect("/dashboard");
        });
      } catch (error) {
        console.error("Dev login staff error:", error);
        res.status(500).json({ error: "Failed to create test staff" });
      }
    });
    
    app.get("/api/auth/dev-login-hr", async (req, res) => {
      try {
        const testUserId = "test-user-johnhr-999";
        const testEmail = "johnhr999test@gmail.com";
        
        const user = await authStorage.upsertUser({
          id: testUserId,
          email: testEmail,
          firstName: "John",
          lastName: "HR",
          profileImageUrl: null,
        });

        const { authUsers } = await import("@shared/models/auth");
        const { db } = await import("../db");
        const { eq } = await import("drizzle-orm");

        await db!.update(authUsers).set({
          onboardingComplete: true,
          ownerLevel: 0,
          companyId: "7ad40837-5981-4374-8721-ed982f9e2d5d",
        }).where(eq(authUsers.id, testUserId));

        const existingUser = await storage.getUser(testUserId);
        if (!existingUser) {
          await storage.createUser({
            username: "johnhr999",
            password: "oauth",
            email: testEmail,
            displayName: "John HR",
            avatar: null,
            role: "hr",
            departmentId: null,
            careerPathId: null,
            currentRank: "HR Manager",
            currentLevel: 1,
            currentPoints: 0,
            totalXpLifetime: 0,
            lifetimePoints: 0,
            titleLabel: "HR Director",
            employmentStartDate: new Date("2024-01-10"),
          }, testUserId);
        }

        const sessionUser = {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          profileImageUrl: user.profileImageUrl,
        };

        req.login(sessionUser, (err) => {
          if (err) {
            console.error("Dev login HR error:", err);
            return res.status(500).json({ error: "Failed to log in test HR user" });
          }
          res.redirect("/dashboard");
        });
      } catch (error) {
        console.error("Dev login HR error:", error);
        res.status(500).json({ error: "Failed to create test HR user" });
      }
    });

    app.get("/api/auth/dev-login-accountant", async (req, res) => {
      try {
        const testUserId = "test-user-johnaccountant-999";
        const testEmail = "johnaccountant999test@gmail.com";
        
        const user = await authStorage.upsertUser({
          id: testUserId,
          email: testEmail,
          firstName: "John",
          lastName: "Accountant",
          profileImageUrl: null,
        });

        const { authUsers } = await import("@shared/models/auth");
        const { db } = await import("../db");
        const { eq } = await import("drizzle-orm");

        await db!.update(authUsers).set({
          onboardingComplete: true,
          ownerLevel: 0,
          companyId: "7ad40837-5981-4374-8721-ed982f9e2d5d",
        }).where(eq(authUsers.id, testUserId));

        const existingUser = await storage.getUser(testUserId);
        if (!existingUser) {
          await storage.createUser({
            username: "johnaccountant999",
            password: "oauth",
            email: testEmail,
            displayName: "John Accountant",
            avatar: null,
            role: "accountant",
            departmentId: null,
            careerPathId: null,
            currentRank: "Senior Accountant",
            currentLevel: 1,
            currentPoints: 0,
            totalXpLifetime: 0,
            lifetimePoints: 0,
            titleLabel: "Accountant",
            employmentStartDate: new Date("2024-03-01"),
          }, testUserId);
        }

        const sessionUser = {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          profileImageUrl: user.profileImageUrl,
        };

        req.login(sessionUser, (err) => {
          if (err) {
            console.error("Dev login Accountant error:", err);
            return res.status(500).json({ error: "Failed to log in test accountant user" });
          }
          res.redirect("/dashboard");
        });
      } catch (error) {
        console.error("Dev login Accountant error:", error);
        res.status(500).json({ error: "Failed to create test accountant user" });
      }
    });

    console.log("Development mode: Test logins available at /api/auth/dev-login, /api/auth/dev-login-manager, /api/auth/dev-login-hr, /api/auth/dev-login-accountant, /api/auth/dev-login-staff");
  }

  // Only register Google OAuth routes if credentials are configured
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    console.warn("Google OAuth credentials not configured. Google sign-in will be disabled.");
    
    // Provide a fallback route that explains the issue
    app.get("/api/auth/google", (req, res) => {
      res.status(503).json({ message: "Google OAuth is not configured" });
    });
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: "/api/auth/google/callback",
        scope: ["email", "profile"],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value || null;
          const firstName = profile.name?.givenName || null;
          const lastName = profile.name?.familyName || null;
          const profileImageUrl = profile.photos?.[0]?.value || null;

          const user = await authStorage.upsertUser({
            id: profile.id,
            email,
            firstName,
            lastName,
            profileImageUrl,
          });

          done(null, {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            profileImageUrl: user.profileImageUrl,
          });
        } catch (error) {
          const err = error as Error;
          if (err.message?.includes("ACCOUNT_BLOCKED")) {
            // Redirect to a blocked page instead of generic auth failure
            return done(null, false, { message: "account_blocked" });
          }
          done(err);
        }
      }
    )
  );

  app.get(
    "/api/auth/google",
    (req, res, next) => {
      // Store returnTo URL in session for post-auth redirect
      // Security: Only allow relative paths that start with "/" and don't contain "//"
      const returnTo = req.query.returnTo as string;
      if (returnTo && 
          returnTo.startsWith('/') && 
          !returnTo.startsWith('//') && 
          !returnTo.includes('://')) {
        (req.session as any).returnTo = returnTo;
      }
      next();
    },
    passport.authenticate("google", { scope: ["email", "profile"] })
  );

  app.get(
    "/api/auth/google/callback",
    (req, res, next) => {
      passport.authenticate("google", async (err: any, user: any, info: any) => {
        if (err) {
          return res.redirect("/?error=auth_failed");
        }
        if (!user) {
          // Check if account was blocked
          if (info?.message === "account_blocked") {
            return res.redirect("/?error=account_blocked");
          }
          return res.redirect("/?error=auth_failed");
        }
        req.logIn(user, async (loginErr) => {
          if (loginErr) {
            return res.redirect("/?error=auth_failed");
          }
          
          // Check if user has a pending invitation and auto-accept it
          const returnTo = (req.session as any).returnTo;
          delete (req.session as any).returnTo;
          
          if (user.email && db) {
            try {
              // Find pending invitation for this email
              const [invitation] = await db
                .select()
                .from(employeeInvitations)
                .where(
                  and(
                    eq(employeeInvitations.email, user.email.toLowerCase()),
                    eq(employeeInvitations.status, "pending"),
                    gt(employeeInvitations.expiresAt, new Date())
                  )
                );
              
              if (invitation) {
                // Auto-accept the invitation
                try {
                  // Create the user account in the main users table
                  const newUser = await storage.createUser({
                    username: user.email.split("@")[0] + "_" + Date.now().toString(36),
                    password: "oauth",
                    email: user.email,
                    displayName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email.split("@")[0],
                    avatar: user.profileImageUrl || null,
                    role: "employee",
                    departmentId: invitation.departmentId,
                    careerPathId: invitation.careerPathId,
                    currentRank: "Entry",
                    currentLevel: 1,
                    currentPoints: 0,
                    totalXpLifetime: 0,
                    lifetimePoints: 0,
                    titleLabel: "Team Member",
                  });

                  // Assign user to house
                  await storage.assignUserToHouse(invitation.houseId, newUser.id, invitation.createdBy);

                  // Mark invitation as accepted
                  await storage.acceptEmployeeInvitation(invitation.token, newUser.id);

                  // Mark onboarding state as complete
                  await db.update(onboardingStates).set({
                    currentStep: 6,
                    completedAt: new Date(),
                    companyId: invitation.companyId,
                    updatedAt: new Date(),
                  }).where(eq(onboardingStates.authUserId, user.id));

                  // Mark authUser as onboarding complete (employee, not owner)
                  await db.update(authUsers).set({
                    onboardingComplete: true,
                    ownerLevel: 0,
                    companyId: invitation.companyId,
                    updatedAt: new Date(),
                  }).where(eq(authUsers.id, user.id));

                  console.log(`Auto-accepted invitation for ${user.email}`);
                  
                  // Redirect to dashboard with tour flag (frontend will check localStorage)
                  return res.redirect("/?invitation_accepted=true");
                } catch (acceptErr) {
                  console.error("Error auto-accepting invitation:", acceptErr);
                  // Fall through to normal redirect if auto-accept fails
                }
              }
            } catch (invErr) {
              console.error("Error checking for pending invitation:", invErr);
            }
          }
          
          res.redirect(returnTo || "/");
        });
      })(req, res, next);
    }
  );
}

export const isAuthenticated: RequestHandler = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  return res.status(401).json({ message: "Unauthorized" });
};
