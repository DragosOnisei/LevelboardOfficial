# Levelboard

## Overview

Levelboard is a multi-tenant SaaS web application that gamifies employee performance and career progression. The platform transforms workplace advancement into an engaging game-like experience with ranks, levels, XP, skill points, badges, quests, and tutorials. It supports three distinct user roles (Employee, Manager, Owner) with role-specific dashboards and capabilities. The system is designed for white-label deployment with customizable branding per tenant.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state caching and synchronization
- **Styling**: Tailwind CSS with CSS variables for theming (light/dark mode support)
- **UI Components**: shadcn/ui component library (Radix UI primitives + Tailwind)
- **Animations**: Framer Motion for micro-interactions and celebrations
- **Charts**: Recharts for analytics visualizations
- **Build Tool**: Vite with React plugin

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript (ESM modules)
- **API Style**: RESTful JSON API under `/api/*` prefix
- **Session Management**: Express sessions with connect-pg-simple for PostgreSQL storage
- **Development**: tsx for TypeScript execution, Vite dev server with HMR

### Data Storage
- **Database**: PostgreSQL (configured via DATABASE_URL environment variable)
- **ORM**: Drizzle ORM with drizzle-zod for schema validation
- **Schema Location**: `shared/schema.ts` (shared between client and server)
- **Migrations**: Drizzle Kit with `db:push` command

### Authentication & Authorization
- **Role-Based Access Control**: Three roles (employee, manager, owner) with distinct permissions
- **Demo Mode**: Client-side role switching for development/demo purposes
- **Session-Based Auth**: Express sessions with PostgreSQL session store

### Key Design Patterns
- **Monorepo Structure**: Client (`client/`), server (`server/`), and shared code (`shared/`)
- **Path Aliases**: `@/` for client source, `@shared/` for shared modules
- **Role-Specific Dashboards**: Each role has dedicated dashboard and navigation
- **Gamification Model**: Rank → Level (1-5) → XP progression system with skill points and badges

### Game Mechanics
- **Ranks**: Entry → Junior → Mid → Senior → Lead → Supervisor (configurable)
- **Levels**: 5 levels per rank with XP thresholds
- **XP Sources**: Configurable per team (tutorials, assessments, contributions, etc.)
- **Skill Points**: Separate from XP, earned and spent in specialization skill trees

## External Dependencies

### Database
- **PostgreSQL**: Primary data store (required, provision via Replit Database or external)
- **Drizzle ORM**: Schema definition and query building

### UI/UX Libraries
- **Radix UI**: Accessible component primitives (dialogs, dropdowns, tooltips, etc.)
- **Framer Motion**: Animation library for gamification effects
- **Recharts**: Data visualization for analytics dashboards
- **canvas-confetti**: Celebration effects for level-ups and achievements

### Development Tools
- **Vite**: Frontend build tool with HMR
- **esbuild**: Server bundling for production
- **Drizzle Kit**: Database migrations

### Planned Integrations (from design docs)
- **Notion API**: Workflow integration for XP tracking from project events
- **External authentication providers**: May be added for production deployment