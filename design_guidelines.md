# Levelboard Design Guidelines

## Design Approach
**Reference-Based Hybrid**: Drawing from Linear's clean productivity UI + Discord's gamification elements + Notion's information hierarchy, creating a modern SaaS product that feels like a premium game interface without being childish.

## Core Design Principles
1. **Role-Based Visual Hierarchy**: Each role (Employee, Manager, Owner) has distinctly different dashboard layouts and information density
2. **Gamification Without Gimmicks**: Game elements feel integrated and purposeful, not tacked-on
3. **Data Clarity First**: Complex analytics and progression data presented with crystal-clear visual hierarchy
4. **Micro-Celebration Moments**: Level-ups and achievements feel rewarding through targeted animations

## Typography System
- **Primary Font**: Inter (Google Fonts) - for UI, data, labels
- **Display Font**: Cal Sans or Outfit (Google Fonts) - for hero numbers, rank displays, celebratory moments
- **Hierarchy**:
  - Hero Stats (Rank/Level/XP): text-4xl to text-6xl, font-bold
  - Section Headers: text-2xl, font-semibold
  - Card Titles: text-lg, font-medium
  - Body: text-base, font-normal
  - Captions/Meta: text-sm, text-muted-foreground

## Layout & Spacing
**Spacing Scale**: Use Tailwind units of 2, 4, 6, 8, 12, 16
- Component padding: p-6 to p-8
- Section gaps: gap-6 to gap-8
- Card spacing: space-y-4
- Generous whitespace for game-like feel

## Role-Specific Dashboard Designs

### Employee Dashboard
**Layout**: Hero-focused single-column with prominent game stats
- **Hero Section**: Full-width card showcasing Rank + Level + XP Progress (large, celebratory)
  - XP bar: animated gradient fill with glow effect
  - Current level number displayed prominently (text-6xl)
  - Next level threshold clearly visible
- **Quick Stats Grid**: 2x2 grid below hero (Skill Points, Badges Earned, Tutorials Completed, Current Quest)
- **Active Quest Card**: Highlighted with subtle border glow, CTA button prominent
- **Recent Activity Timeline**: Vertical timeline of recent XP gains, badge unlocks
- **Navigation**: Sidebar with icon + label, current page highlighted

### Manager Dashboard
**Layout**: Multi-panel analytics-focused grid
- **Header**: Team selector dropdown + date range filter
- **KPI Cards Row**: 4-column grid (Team XP This Month, Pending Approvals, Active Members, Avg Quality Score)
- **Main Content**: 2-column layout
  - Left: Leaderboard table (sortable, compact)
  - Right: XP Activity Chart (line chart, last 30 days)
- **Bottom Section**: Pending Actions (Reward Approvals, Assessment Reviews) in card list
- **Distinct from Employee**: More data-dense, table-heavy, less celebratory

### Owner Dashboard
**Layout**: Command center with organizational overview
- **Tenant Stats Banner**: Horizontal cards showing All Departments, Total Teams, Total Employees, System Health
- **3-Column Layout**:
  - Left: Department/Team Tree (expandable hierarchy)
  - Center: System Activity Feed (audit log preview, integrations status)
  - Right: Quick Actions panel (Create Manager, Configure Template, View Analytics)
- **Bottom**: Cross-tenant analytics charts (2-column grid: XP Distribution by Team, Rank Progression Funnel)
- **Distinct Design**: Most information-dense, enterprise feel, less game aesthetic

## Component Library

### Game Elements
- **XP Progress Bar**: Rounded-full, gradient fill, animated on change, glow effect, percentage label
- **Rank Badge**: Rounded-lg card with icon, rank name, level number, subtle shimmer on hover
- **Skill Tree Node**: Circular nodes, connecting lines, locked/unlocked states, prerequisite paths visible
- **Badge Display**: Grid of badges (grid-cols-4), animated unlock sequence with confetti

### Data Components
- **Leaderboard Table**: Striped rows, avatar + name + stats columns, rank indicator column
- **Analytics Cards**: Rounded-xl, subtle shadow, icon + label + large number + trend indicator
- **Timeline Item**: Dot + connecting line + timestamp + description + XP value badge
- **Assessment Radar Chart**: Centered chart with employee/manager overlay, gap indicators

### Interactive Elements
- **Primary CTA**: Large rounded-lg button, gradient background on hover
- **Secondary Actions**: Ghost buttons with border-on-hover
- **Tutorial Card**: Thumbnail image + title + XP reward badge + progress indicator
- **Quiz Question**: Radio buttons with card-style options, selected state prominent

## Notification System
- **Position**: Top-right floating toast stack
- **Types**: Success (green), Info (blue), Warning (amber), Level-up (gradient with confetti)
- **Dismissible**: Auto-dismiss after 5s or manual close
- **Persistence**: Notification center icon in header (bell icon with badge count)
- **Center Panel**: Slide-in from right, grouped by date, mark-as-read functionality

## Animation Guidelines
**Use Sparingly - High Impact Only**:
- **XP Bar Fill**: Smooth spring animation (0.8s duration)
- **Level-up**: Confetti burst + scale-up animation of new level number
- **Rank-up**: Full-screen celebration overlay with fireworks
- **Badge Unlock**: Fade-in + slight bounce, shimmer effect
- **Skill Node Unlock**: Pulse animation + connecting line draws
- **NO animations**: Table sorting, tab switches, navigation, form interactions

## Images
**Hero Section Images**: NOT applicable for this app - dashboards are data-driven, no marketing hero
**Supporting Images**:
- Tutorial thumbnails: 16:9 aspect ratio, YouTube video previews
- Badge icons: SVG illustrations from Heroicons or custom game-style icons
- Avatar placeholders: User profile photos or initials in colored circles
- Skill tree backgrounds: Subtle gradient or abstract pattern (not photo)

## Dark/Light Mode
- **Light Mode**: Default clean, high contrast for data readability
- **Dark Mode**: True dark (bg-slate-950), elevated surfaces (bg-slate-900), muted text colors
- **Game Elements**: Maintain vibrancy in both modes (gradients adjust saturation, not hue)
- **Charts**: Axis/grid colors adapt to theme

## Accessibility
- All interactive elements min 44px touch target
- ARIA labels for game stats and progress indicators
- Keyboard navigation for skill tree and leaderboards
- High contrast mode support for data visualizations
- Focus indicators visible on all interactive components