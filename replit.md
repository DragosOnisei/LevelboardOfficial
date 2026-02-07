# Levelboard - Gamified Employee Progression Tracking

## Overview
Levelboard is a gamified employee progression tracking application designed to enhance employee engagement and development. It features three distinct role-based dashboards (Employee, Manager, Owner) with customized layouts and functionalities. The system incorporates gamification elements such as XP and badge tracking, skill trees, and a robust notification system. Its core purpose is to provide a comprehensive platform for managing employee progression, performance reviews, and team analytics, fostering a motivated and productive workforce.

## User Preferences
- Design follows guidelines in design_guidelines.md
- Inter font for modern typography
- Smooth animations using Framer Motion
- Responsive layout with mobile support

## System Architecture

Levelboard is built with a modern web stack including **React + TypeScript** for the frontend, **Express.js with TypeScript** for the backend, and **PostgreSQL with Drizzle ORM** for persistent data storage. **TanStack Query** manages server state.

**Core Architectural Principles:**

1.  **Multi-Tenant Data Isolation:** Each company sees only their own employees and data. Implemented via `companyId` on users/authUsers/assessmentCycles with tenant context helpers (`getTenantContext`, `getUsersForTenant`) filtering all data access.
2.  **Role-Based Access Control (RBAC):** The application provides distinct experiences for Employees, Managers, HR, Accountants, and Owners through five separate dashboards, each with tailored features and permissions. HR role sits between manager and owner access-wise: company-wide employee visibility, time-off/promotion approvals, assessment management, but no access to branding/integrations/audit logs. Accountant role has similar access to HR, focused on financial operations: marketplace order approvals, time-off approvals, employee coin balance visibility, and department overview.
3.  **Gamification Engine:**
    *   **XP (Experience Points):** Drives career progression. 100 XP per level, 5 levels per rank (500 XP per rank). XP is cumulative and never resets.
    *   **House Points:** Manager-awarded for achievements, used for team competitions, not career progression.
    *   **Badges:** Awarded for milestones and achievements.
    *   **Coins:** Earned through overtime work (1 coin/hour regular, 2 coins/hour on weekends/holidays). Can be spent in the marketplace or redeemed for time off (8 coins = 1 day).
4.  **Hierarchical Progression Model:**
    *   **Department:** Top-level organizational division.
    *   **Career Path:** Job role within a department, with custom ranks.
    *   **Rank:** Progression levels within a career path, each having 5 levels.
    *   **Manager-Approved Rank Promotions (HR Compliance):** Career rank promotions require manager approval instead of auto-promoting. When an employee's XP crosses a rank threshold, the system creates a pending promotion request, notifies the employee and all managers/owners, and the rank stays unchanged until a manager approves. Level-ups within the same rank remain automatic. XP continues accumulating regardless. Uses `rank_promotions` table and `handleXpUpdateWithRankGating()` helper in routes.ts. API: GET `/api/rank-promotions`, POST `/api/rank-promotions/:id/approve`, POST `/api/rank-promotions/:id/reject`.
5.  **Career Path Preservation:** Employee progress (XP, points, badges, skills) is preserved when changing career paths or departments, allowing restoration upon return.
6.  **Interactive Onboarding & Training:** Role-specific interactive tutorials (using `react-joyride`) guide users through their respective dashboards upon role change or initial access.
7.  **Project Files Workflow with Timing Tracking:** Multi-stage skill tutorial workflow:
    *   **Quiz Timer:** Tracks how long employees take to complete skill quizzes (starts on "Start Quiz", stops on "Submit Answers").
    *   **Project Work Timer:** Tracks time from project file download to submission. Persists across page refreshes using localStorage and server-side via `downloadStartedAt` in skill completions.
    *   **Manager Visibility:** Both quiz completion time and project work duration are displayed to managers when reviewing submissions.
    *   **Auto-Fail Logic:** Project submissions exceeding 23h 59m work time are automatically rejected. Client clears localStorage and prompts re-download.
    *   **Dynamic Button States:** Skill tree buttons show contextual text based on progress:
        - "Start Learning" - skill not started
        - "Continue Learning" - quiz passed, files not downloaded
        - "Upload Project Files" - files downloaded, not yet submitted
        - "Awaiting Review" - submission pending approval
        - "Completed" - fully approved
    *   **Skill Progress API:** `/api/skill-progress` aggregates completions and submissions to return progress status for all skills.
8.  **Comprehensive Self-Assessment System:** A bi-annual performance review system with role-based workflows, configurable questions, and multi-phase deadlines (Kickoff, Self-Assessment, Manager Assessment, Discussion). Supports draft saving and push notifications.
9.  **Notification System:** Animated notification center and toast notifications with celebration effects.
10. **Employee Invitation System:** Secure, token-based invitation system for new employees with a 3-step wizard, Google OAuth validation, and pre-configured assignments.
11. **Coin Rewards System:** A complete overtime-based rewards system:
    *   **Overtime Tracking:** Automatically tracks work beyond 8 hours per shift.
    *   **Coin Earning:** 1 coin/hour for regular overtime, 2 coins/hour on weekends or national holidays.
    *   **Holiday Detection:** Built-in national holiday catalog for Romania, US, UK, Germany, France (2025-2027) with company-level override support.
    *   **Marketplace:** Browse and purchase items (electronics, accessories) with earned coins. Managers/owners can add custom items.
    *   **Order Approval:** Purchases require manager/owner approval before fulfillment.
    *   **Coin-Based Time Off:** Employees can use 8 coins = 1 day off as an alternative to PTO balance.
    *   **Company Toggle:** Owners can enable/disable the entire coin system in settings.

**Technical Implementations & Features:**

*   **UI/UX:** Utilizes **Tailwind CSS** and **Shadcn/UI** for a consistent and modern design. **Framer Motion** provides smooth animations. **Recharts** is used for data visualization on manager dashboards. Dark/light theme support.
*   **State Management:** **TanStack Query** is used for efficient server state management.
*   **Database:** PostgreSQL with Drizzle ORM ensures robust and type-safe data interactions. A fallback to MemStorage is available if no database is configured.
*   **API Design:** RESTful API endpoints for user management, notifications, dashboard data, gamification elements, settings, career path management, and assessments.
*   **Security:** Secure tokens for invitations, Google OAuth for user authentication.
*   **Demo Mode:** A role switcher allows easy demonstration of different dashboard experiences.

## External Dependencies

*   **React:** Frontend library.
*   **TypeScript:** Type-safe JavaScript.
*   **Tailwind CSS:** Utility-first CSS framework.
*   **Shadcn/UI:** UI component library.
*   **Framer Motion:** Animation library.
*   **Recharts:** Charting library for React.
*   **Express.js:** Backend web framework.
*   **PostgreSQL:** Relational database.
*   **Drizzle ORM:** TypeScript ORM for PostgreSQL.
*   **TanStack Query:** Data fetching and state management.
*   **react-joyride:** Interactive tour library for onboarding.
*   **Google OAuth:** For employee invitation authentication.

## Important Notes

### MARKETPLACE_HIDDEN (February 2026)
The marketplace feature has been temporarily hidden from the UI for legal review. **No code has been deleted** — all marketplace functionality is preserved and commented out with the tag `MARKETPLACE_HIDDEN`. When ready to re-enable, search the codebase for `MARKETPLACE_HIDDEN` and uncomment/restore all marked sections. Key locations:
- `client/src/components/layout/app-sidebar.tsx` — Nav items for all 5 roles
- `client/src/App.tsx` — Route for /marketplace
- `client/src/pages/accountant-dashboard.tsx` — Orders section, stat card, queries, mutations
- `client/src/components/notifications/notification-center.tsx` — Notification link routing
- `client/src/pages/settings.tsx` — Settings description text (minor wording change)
- Server-side API routes and marketplace page (`client/src/pages/marketplace.tsx`) remain fully intact and unchanged.
- `client/src/pages/coin-activity.tsx` — Transaction type labels kept (needed for historical data display).