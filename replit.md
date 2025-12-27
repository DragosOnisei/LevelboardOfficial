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

## Demo Mode
The application includes a role switcher in the sidebar that allows easy switching between Employee, Manager, and Owner views for demonstration purposes. Each role shows a completely different dashboard experience.

## Level Restrictions by Tier
- **Governance tier** (Owner, Board Member): Max Level 2
- **Executive tier** (CEO, COO, CFO, CTO): Max Level 2
- **Management tier**: Max Level 5
- **Staff tier**: Max Level 5

Promotion attempts above the max level for a tier will be rejected by the server.

## Recent Changes
- December 2024: Initial implementation with three role-based dashboards
- Connected all dashboards to backend APIs with real data fetching
- Implemented notification system with smooth animations
- Added role-specific settings with backend persistence
- Dark/light theme support
- December 2024: Added max level restrictions for Governance and Executive tiers (level 2 max)

## User Preferences
- Design follows guidelines in design_guidelines.md
- Inter font for modern typography
- Smooth animations using Framer Motion
- Responsive layout with mobile support
