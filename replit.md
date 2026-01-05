# Levelboard - Gamified Employee Progression Tracking

## Overview
Levelboard is a gamified employee progression tracking application with three distinct role-based dashboards (Employee, Manager, Owner), each with unique layouts, features, and settings. The system includes XP/badge tracking, skill trees, notifications with smooth animations, and team analytics.

## Tech Stack
- **Frontend**: React + TypeScript, Tailwind CSS, Shadcn/UI, Framer Motion for animations, Recharts for data visualization
- **Backend**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM for persistent data storage
- **State Management**: TanStack Query for server state

## Project Structure
```
client/src/
├── components/
│   ├── game/             # XP bar, badges, stat cards, activity timeline
│   ├── layout/           # App sidebar, header with role switcher
│   ├── notifications/    # Notification center and toast system
│   └── ui/               # Shadcn UI components
├── pages/
│   ├── employee-dashboard.tsx   # Game-focused dashboard with XP, badges, quests
│   ├── manager-dashboard.tsx    # Team analytics, leaderboard, approvals
│   ├── owner-dashboard.tsx      # Enterprise command center, departments
│   └── settings.tsx             # Role-specific settings
├── lib/
│   ├── auth-context.tsx         # Auth context with role switching
│   └── theme-provider.tsx       # Dark/light theme support
server/
├── routes.ts            # API endpoints
├── storage.ts           # DatabaseStorage with Drizzle ORM (falls back to MemStorage if no DB)
├── db.ts                # Database connection
shared/
└── schema.ts            # Data models and types (Drizzle table definitions)
```

## Terminology Hierarchy (IMPORTANT)
The app uses a strict hierarchy for organizational structure:

1. **Department** = Organizational division (e.g., "Post-Production", "Pre-Production", "Marketing")
   - Stored in `users.departmentId` and `departments` table
   - Represents business units within the company

2. **Career Path** = Job track/role within a department (e.g., "Video Editor", "Colorist", "VFX Artist")
   - Stored in `users.careerPathId` and `careerTemplates` table
   - Each career path has its own progression structure with custom ranks

3. **Rank** = Progression levels within a career path (e.g., "Assistant Editor", "Junior Editor", "Editor", "Senior Editor", "Lead Editor")
   - Stored in the `ranks` array within each career template
   - Each rank can have multiple levels (default 5 levels per rank)
   - Generic fallback ranks: Entry, Junior, Mid, Senior, Lead, Supervisor

**Example:** An employee in the "Post-Production" department, on the "Video Editor" career path, at the "Junior Editor" rank, Level 3.

**UI Display Rules:**
- Employee dashboard shows career path name (from careerTemplate.name) and actual rank name (from careerTemplate.ranks)
- The RankBadge component accepts a `displayName` prop to show career-specific rank names while maintaining generic styling
- When no career template is assigned, fallback to generic ranks (Entry, Junior, etc.)

## Key Features

### Role-Based Dashboards
1. **Employee Dashboard** - Game-focused with XP progress bar, level display, badges, quests, recent activity
2. **Manager Dashboard** - Team analytics with leaderboard, XP activity charts, pending approvals
3. **Owner Dashboard** - Enterprise command center with department overview, audit logs, integrations

### Notification System
- Animated notification center using Framer Motion
- Toast notifications with confetti effects for celebrations
- Mark as read, mark all as read, dismiss functionality

### Settings
- Role-specific settings tabs
- Theme toggle (dark/light mode)
- Persisted to backend via API

### Career Path Preservation (Owner Feature)
- Owners can change employee career paths to different departments
- All progress (XP, points, badges, skills) is preserved per department
- When employee returns to a previous department, their saved progress is restored
- Career history shows all departments worked and their preserved states
- Transition logs track all career changes with timestamps and reasons

## API Endpoints

### Users
- `GET /api/users/me?role={role}` - Get current user by role
- `GET /api/users/:id` - Get user by ID
- `GET /api/users` - Get all users

### Notifications
- `GET /api/notifications?userId={userId}` - Get user notifications
- `POST /api/notifications` - Create notification
- `PATCH /api/notifications/:id/read` - Mark as read
- `POST /api/notifications/mark-all-read` - Mark all as read
- `DELETE /api/notifications/:id` - Delete notification

### Dashboard
- `GET /api/dashboard/stats?role={role}` - Get role-specific dashboard data
- `GET /api/leaderboard?teamId={teamId}` - Get leaderboard

### Badges & XP
- `GET /api/badges` - Get all badges
- `GET /api/badges/awardable` - Get special badges managers can award
- `POST /api/badges` - Create a new special badge (managers only)
- `GET /api/users/:userId/badges` - Get user badges
- `POST /api/users/:userId/badges` - Award a badge to user
- `GET /api/xp-events?userId={userId}` - Get XP events

### Settings
- `GET /api/users/:userId/settings` - Get user settings
- `PATCH /api/users/:userId/settings` - Update user settings

### Career Path Management (Owner only)
- `GET /api/users/:userId/career-states` - Get all career states for a user
- `GET /api/users/:userId/career-transitions` - Get career transition history
- `POST /api/users/:userId/career-change` - Change employee career path (preserves progress)
- `GET /api/career-states/:stateId/badges` - Get badges for a career state
- `GET /api/career-states/:stateId/skills` - Get skills for a career state

### Employee Invitations
- `POST /api/invitations` - Create invitation with secure link (owner/manager only)
- `GET /api/invitations/:token` - Get invitation details (public, for invited employees)
- `POST /api/invitations/:token/accept` - Accept invitation (requires Google OAuth with matching email)
- `GET /api/invitations` - List all company invitations (owner/manager only)
- `DELETE /api/invitations/:id` - Revoke an invitation

## Employee Invitation System
Owners and managers can invite new employees using secure shareable links:
1. **3-Step Wizard**: Email entry → Department/House/Career Path assignment → Generate secure link
2. **Secure Tokens**: 32-byte hex tokens with 7-day expiration
3. **Email Validation**: Invited employee must sign in with Google OAuth using the exact email the invitation was sent to
4. **Pre-configured Assignments**: Department, house, and career path are set before the employee joins
5. **One-time Use**: Invitations can only be used once and are marked as accepted after use

## Demo Mode
The application includes a role switcher in the sidebar that allows easy switching between Employee, Manager, and Owner views for demonstration purposes. Each role shows a completely different dashboard experience.

## Level Restrictions by Tier
- **Governance tier** (Owner, Board Member): Max Level 2
- **Executive tier** (CEO, COO, CFO, CTO): Max Level 2
- **Management tier**: Max Level 5
- **Staff tier**: Max Level 5

Promotion attempts above the max level for a tier will be rejected by the server.

## Interactive Tutorials (Role-Based Tours)
Each role has a comprehensive step-by-step tutorial tour using react-joyride:

### Employee Tour (8 steps)
- Triggered automatically after accepting an invitation via Google OAuth
- Covers: Welcome, Sidebar Navigation, Stats Overview, Active Quests, Badges, Recent Activity, Team/House, Completion

### Manager Tour (9 steps)
- Triggered automatically when promoted from employee to manager
- Covers: Welcome, Manager Navigation, Team Stats, Leaderboard, Award Points button, Approvals, XP Rules, Team Analytics, Completion
- Explains special manager powers: awarding points, approving rewards, viewing team analytics

### Owner Tour (11 steps)
- Triggered automatically after completing owner onboarding or when promoted to owner
- Covers: Welcome, Navigation, Departments & Houses, Employee Management, Career Paths, Global Rewards, Integrations, Branding, Audit Logs, Settings, Completion
- Explains full organizational control: creating departments/houses, inviting employees, promotions, career path management

### Promotion Detection
- System automatically detects role changes by comparing stored role with current role
- When promotion occurs, the appropriate tour is triggered
- localStorage keys: `levelboard_show_[role]_tour`, `levelboard_[role]_tour_completed`, `levelboard_user_role`

## XP vs House Points Architecture
**Critical Distinction**:
- **XP (Experience Points)**: Drives career progression (rank/level advancement). Earned from tutorials, skills, and learning activities. Stored in `totalXpLifetime` field. XP is NEVER reset - it's fully cumulative across the entire career.
- **House Points**: Manager-awarded rewards for achievements/bonuses. Used for house competition only, NOT career progression. Stored in `lifetimePoints` field.

### Career Progression System (Simplified 100 XP Per Level)
- **Every level requires exactly 100 XP** - simple and consistent across all ranks and career templates
- Each rank has 5 levels = 500 XP total per rank
- XP thresholds: Entry (0-500), Junior (500-1000), Mid (1000-1500), Senior (1500-2000), Lead (2000-2500), Supervisor (2500-3000)
- XP is **cumulative across entire career** - never resets when ranking up
- Level/rank calculated from `totalXpLifetime` using `getRankAndLevelFromXp()` helper function
- Level up occurs when `totalXpLifetime` exceeds the cumulative threshold for the next level
- Rank up occurs automatically when employee exceeds the final threshold for current rank

### House Competition
- Managers award House Points to employees for achievements
- House Points aggregate to the employee's assigned house
- Monthly/quarterly/yearly competitions based on total House Points per house
- Owners do NOT participate in the point/badge system

## Recent Changes
- December 2024: Initial implementation with three role-based dashboards
- Connected all dashboards to backend APIs with real data fetching
- Implemented notification system with smooth animations
- Added role-specific settings with backend persistence
- Dark/light theme support
- December 2024: Added max level restrictions for Governance and Executive tiers (level 2 max)
- December 2024: Added secure employee invitation system with shareable links
  - 3-step invitation wizard in Employee Management page
  - Public invite page (/invite/:token) for invited employees
  - Google OAuth integration with email validation
  - returnTo redirect support for seamless onboarding flow
- January 2025: Separated XP from House Points for career progression
  - XP (from tutorials/skills) now drives career leveling
  - House Points (manager-awarded) are for rewards/competition only
  - Updated UI terminology to clearly distinguish XP vs House Points
- January 2025: Fixed terminology consistency across the app
  - Clarified Department > Career Path > Rank hierarchy
  - RankBadge now displays actual rank names from career templates (e.g., "Assistant Editor" instead of "Entry")
  - Updated labels to say "Career Path" instead of "Career Template" in user-facing UI
- January 2025: Profile page rebuild with comprehensive employee hub
  - Added PTO tracking (21 days default), tenure calculation from employmentStartDate
  - Stats cards for Career XP, House Points, PTO Available, Tenure
  - Tabbed interface: Overview, Badges, Documents, Settings
  - Merged Settings page into Profile Settings tab
  - Owner-specific display: Shows "Company Owner" for role, explains they oversee all houses
  - Auto-creates owner user record in main users table during onboarding or first profile load

## User Preferences
- Design follows guidelines in design_guidelines.md
- Inter font for modern typography
- Smooth animations using Framer Motion
- Responsive layout with mobile support
