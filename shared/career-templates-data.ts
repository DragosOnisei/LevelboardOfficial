export interface RankConfig {
  name: string;
  levels: number;
  xpPerLevel: number; // Deprecated - use levelXpRequired instead
  xpToRankUp: number; // Deprecated - calculated from levelXpRequired
  levelUpBonus: string;
  salaryRaisePercent: number;
  color: string;
  levelDeadlineWeeks?: number[]; // Weeks allowed per level (e.g., [12, 8, 4, 4] for L1→L2, L2→L3, etc.)
  levelXpRequired?: number[]; // XP required per level (e.g., [100, 100, 100, 100] for L1→L2, L2→L3, etc.)
}

// Default deadline weeks per level (L1→L2: 12 weeks, L2→L3: 8 weeks, L3→L4: 4 weeks, L4→L5: 4 weeks)
export const DEFAULT_LEVEL_DEADLINE_WEEKS = [12, 8, 4, 4];

// Default XP required per level (100 XP for each level transition)
export const DEFAULT_LEVEL_XP_REQUIRED = [100, 100, 100, 100];

// Helper to get deadline weeks for a level, with fallback to last value
export function getDeadlineWeeksForLevel(levelDeadlineWeeks: number[] | undefined, levelIndex: number): number {
  if (!levelDeadlineWeeks || levelDeadlineWeeks.length === 0) {
    return DEFAULT_LEVEL_DEADLINE_WEEKS[Math.min(levelIndex, DEFAULT_LEVEL_DEADLINE_WEEKS.length - 1)] || 4;
  }
  return levelDeadlineWeeks[Math.min(levelIndex, levelDeadlineWeeks.length - 1)] || 4;
}

// Helper to get XP required for a level, with fallback to 100
export function getXpRequiredForLevel(levelXpRequired: number[] | undefined, levelIndex: number): number {
  if (!levelXpRequired || levelXpRequired.length === 0) {
    return DEFAULT_LEVEL_XP_REQUIRED[Math.min(levelIndex, DEFAULT_LEVEL_XP_REQUIRED.length - 1)] || 100;
  }
  return levelXpRequired[Math.min(levelIndex, levelXpRequired.length - 1)] || 100;
}

export interface PreBuiltTemplate {
  name: string;
  description: string;
  ranks: RankConfig[];
}

export interface DepartmentCategory {
  name: string;
  icon: string;
  description: string;
  templates: PreBuiltTemplate[];
}

export const PRE_BUILT_CAREER_TEMPLATES: DepartmentCategory[] = [
  {
    name: "Post-Production",
    icon: "film",
    description: "Video editing, color grading, VFX, and audio post",
    templates: [
      {
        name: "Video Editor",
        description: "Core video editing career path from assistant to lead editor",
        ranks: [
          { name: "Assistant Editor", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Software certification", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Editor", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Project lead opportunity", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Editor", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Client direct access", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Editor", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Mentorship role", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Lead Editor", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Creative director track", salaryRaisePercent: 15, color: "#f59e0b" },
        ],
      },
      {
        name: "Colorist",
        description: "Color grading and correction specialist progression",
        ranks: [
          { name: "Color Assistant", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "DaVinci certification", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Colorist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Look development", salaryRaisePercent: 6, color: "#22c55e" },
          { name: "Colorist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Feature film access", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Senior Colorist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Suite ownership", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "Lead Colorist", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Department head track", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "VFX Artist",
        description: "Visual effects compositing and animation path",
        ranks: [
          { name: "VFX Trainee", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Software training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior VFX Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Specialty focus", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "VFX Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Hero shot work", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Senior VFX Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Sequence supervision", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "VFX Supervisor", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Department leadership", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Sound Designer",
        description: "Audio post-production and sound design career path",
        ranks: [
          { name: "Audio Assistant", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Pro Tools certification", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Sound Editor", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Dialogue specialty", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Sound Designer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Feature projects", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Sound Designer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Mixing credits", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Supervising Sound Editor", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Post supervisor track", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
      {
        name: "Motion Graphics Artist",
        description: "Animation and motion graphics progression",
        ranks: [
          { name: "Graphics Assistant", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "After Effects mastery", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Motion Designer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Template creation", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Motion Graphics Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Brand packages", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Motion Designer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Creative lead role", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Motion Graphics Lead", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Art direction", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Pre-Production",
    icon: "clipboard",
    description: "Script development, planning, and creative design",
    templates: [
      {
        name: "Screenwriter",
        description: "Script development and story writing progression",
        ranks: [
          { name: "Script Reader", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Coverage training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Story Assistant", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Writers room access", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Staff Writer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Episode credit", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Story Editor", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Co-producer credit", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "Showrunner Track", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Executive producer", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "Storyboard Artist",
        description: "Visual planning and storyboard creation path",
        ranks: [
          { name: "Storyboard Intern", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Digital tools training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Storyboard Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Sequence assignments", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Storyboard Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Action sequences", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Storyboard Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Director collaboration", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Storyboard Supervisor", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Visual development lead", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
      {
        name: "Concept Artist",
        description: "Visual development and concept design progression",
        ranks: [
          { name: "Art Intern", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Prop designs", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Concept Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Character work", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Concept Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Environment lead", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Senior Concept Artist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Key frame artist", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "Art Director", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Production design", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Casting Director",
        description: "Talent acquisition and casting progression",
        ranks: [
          { name: "Casting Assistant", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Session coordination", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Casting Associate", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Background casting", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Casting Director", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Principal casting", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Senior Casting Director", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Star negotiations", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "Head of Casting", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Studio-wide oversight", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Production",
    icon: "camera",
    description: "On-set production, directing, and cinematography",
    templates: [
      {
        name: "Director",
        description: "Creative leadership and directing career path",
        ranks: [
          { name: "Director Trainee", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Set observation", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "2nd Unit Director", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "B-roll direction", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "1st Unit Director", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Episode credits", salaryRaisePercent: 12, color: "#3b82f6" },
          { name: "Series Director", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Pilot direction", salaryRaisePercent: 18, color: "#a855f7" },
          { name: "Showrunner/Director", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Executive producer", salaryRaisePercent: 25, color: "#f59e0b" },
        ],
      },
      {
        name: "Cinematographer",
        description: "Camera and lighting progression path",
        ranks: [
          { name: "Camera PA", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Equipment training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Camera Assistant", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Focus puller", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Camera Operator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Steadicam cert", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Cinematographer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Feature work", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "Director of Photography", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "ASC membership", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "Production Manager",
        description: "Production management and logistics progression",
        ranks: [
          { name: "Production Assistant", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Department exposure", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Production Coordinator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Scheduling tools", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Production Supervisor", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Budget management", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Unit Production Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "DGA eligibility", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Line Producer", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Producer credit", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Gaffer",
        description: "Electrical and lighting department progression",
        ranks: [
          { name: "Lighting Technician", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Safety certification", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Best Boy Electric", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Crew management", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Gaffer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Lighting design", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Chief Lighting Technician", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Large scale sets", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "Head of Lighting", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 17, color: "#f59e0b" },
        ],
      },
      {
        name: "Set Designer",
        description: "Production design and set construction path",
        ranks: [
          { name: "Art Department PA", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Drafting training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Set Dresser", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Prop coordination", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Set Designer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "CAD certification", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Art Director", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Build supervision", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Production Designer", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Marketing",
    icon: "megaphone",
    description: "Marketing, advertising, and brand management",
    templates: [
      {
        name: "Marketing Specialist",
        description: "General marketing and campaign management path",
        ranks: [
          { name: "Marketing Intern", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Analytics training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Marketing Coordinator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Campaign support", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Marketing Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Campaign lead", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Marketing Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Strategy development", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Marketing Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Department lead", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
      {
        name: "Content Creator",
        description: "Content creation and social media progression",
        ranks: [
          { name: "Content Intern", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Platform training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Content Coordinator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Content calendar", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Content Creator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Brand voice", salaryRaisePercent: 7, color: "#3b82f6" },
          { name: "Senior Content Creator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Video content", salaryRaisePercent: 10, color: "#a855f7" },
          { name: "Content Lead", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Editorial direction", salaryRaisePercent: 14, color: "#f59e0b" },
        ],
      },
      {
        name: "Brand Manager",
        description: "Brand strategy and management progression",
        ranks: [
          { name: "Brand Coordinator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Guidelines mastery", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Brand Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Collateral ownership", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Brand Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Brand campaigns", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Senior Brand Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Multi-brand", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "Brand Director", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Portfolio management", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "SEO Specialist",
        description: "Search optimization and analytics path",
        ranks: [
          { name: "SEO Analyst", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Tool certifications", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "SEO Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Technical SEO", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior SEO Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Strategy ownership", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "SEO Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Team leadership", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "SEO Director", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
      {
        name: "Public Relations",
        description: "PR and communications progression",
        ranks: [
          { name: "PR Coordinator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Media training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "PR Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Press releases", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "PR Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Media relationships", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Senior PR Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Crisis management", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "PR Director", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Executive comms", salaryRaisePercent: 17, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Information Technology",
    icon: "server",
    description: "Software development, infrastructure, and IT support",
    templates: [
      {
        name: "Software Developer",
        description: "Full-stack software development career path",
        ranks: [
          { name: "Junior Developer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Tech stack cert", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "Developer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Feature ownership", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "Senior Developer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Architecture role", salaryRaisePercent: 11, color: "#3b82f6" },
          { name: "Staff Engineer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Tech lead", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "Principal Engineer", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "CTO track", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "DevOps Engineer",
        description: "Infrastructure and operations progression",
        ranks: [
          { name: "DevOps Associate", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Cloud certs", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "DevOps Engineer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "CI/CD ownership", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "Senior DevOps Engineer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Platform design", salaryRaisePercent: 11, color: "#3b82f6" },
          { name: "DevOps Lead", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Team leadership", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "Infrastructure Architect", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Platform strategy", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "Data Analyst",
        description: "Data analysis and business intelligence path",
        ranks: [
          { name: "Data Analyst Intern", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "SQL mastery", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Data Analyst", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Visualization tools", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Data Analyst", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Model development", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Data Scientist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "ML expertise", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "Principal Data Scientist", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "AI strategy", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "IT Support",
        description: "Technical support and helpdesk progression",
        ranks: [
          { name: "IT Support Technician", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "CompTIA A+", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "IT Support Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Network+", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior IT Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Security+", salaryRaisePercent: 7, color: "#3b82f6" },
          { name: "IT Team Lead", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Team management", salaryRaisePercent: 10, color: "#a855f7" },
          { name: "IT Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 14, color: "#f59e0b" },
        ],
      },
      {
        name: "Cybersecurity",
        description: "Information security and compliance path",
        ranks: [
          { name: "Security Analyst", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Security+", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "Security Engineer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "CISSP track", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "Senior Security Engineer", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Pen testing", salaryRaisePercent: 12, color: "#3b82f6" },
          { name: "Security Architect", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Zero trust design", salaryRaisePercent: 16, color: "#a855f7" },
          { name: "CISO Track", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Executive leadership", salaryRaisePercent: 22, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Finance & Accounting",
    icon: "calculator",
    description: "Financial management, accounting, and analysis",
    templates: [
      {
        name: "Accountant",
        description: "Accounting and financial reporting progression",
        ranks: [
          { name: "Accounting Clerk", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Software training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Staff Accountant", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "CPA track", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Accountant", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "GL ownership", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Accounting Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Close process", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "Controller", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "CFO track", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Financial Analyst",
        description: "Financial planning and analysis progression",
        ranks: [
          { name: "FP&A Analyst", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Modeling skills", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "Financial Analyst", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Budget ownership", salaryRaisePercent: 6, color: "#22c55e" },
          { name: "Senior Financial Analyst", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Strategic projects", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Finance Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Team leadership", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "Director of Finance", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "CFO track", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Human Resources",
    icon: "users",
    description: "HR management, recruiting, and employee development",
    templates: [
      {
        name: "HR Generalist",
        description: "General HR operations and employee relations",
        ranks: [
          { name: "HR Coordinator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "HRIS training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "HR Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Policy development", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "HR Generalist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "ER expertise", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior HR Generalist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "SHRM cert", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "HR Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Department lead", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
      {
        name: "Recruiter",
        description: "Talent acquisition and recruitment path",
        ranks: [
          { name: "Recruiting Coordinator", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "ATS mastery", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Recruiter", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Full-cycle", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Recruiter", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Executive search", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Lead Recruiter", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Team leadership", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Head of Talent", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "TA strategy", salaryRaisePercent: 17, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Sales",
    icon: "trending-up",
    description: "Sales, business development, and account management",
    templates: [
      {
        name: "Sales Representative",
        description: "Core sales career progression",
        ranks: [
          { name: "Sales Development Rep", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "CRM certification", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "Account Executive", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Full sales cycle", salaryRaisePercent: 8, color: "#22c55e" },
          { name: "Senior Account Executive", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Enterprise deals", salaryRaisePercent: 12, color: "#3b82f6" },
          { name: "Sales Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Team leadership", salaryRaisePercent: 16, color: "#a855f7" },
          { name: "Director of Sales", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Revenue leadership", salaryRaisePercent: 22, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Customer Support",
    icon: "headphones",
    description: "Customer service and technical support",
    templates: [
      {
        name: "Support Specialist",
        description: "Customer support career progression",
        ranks: [
          { name: "Support Agent", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Product training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Support Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Escalation handling", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Support Specialist", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Technical support", salaryRaisePercent: 7, color: "#3b82f6" },
          { name: "Support Team Lead", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Team leadership", salaryRaisePercent: 10, color: "#a855f7" },
          { name: "Support Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 14, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Management",
    icon: "briefcase",
    description: "Leadership, team management, and organizational development",
    templates: [
      {
        name: "Manager",
        description: "Leadership and team management career path from execution support to strategic leadership",
        ranks: [
          { name: "Assistant Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Execution support", salaryRaisePercent: 5, color: "#94a3b8" },
          { name: "Junior Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Small scope ownership", salaryRaisePercent: 8, color: "#22c55e" },
          { name: "Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Full ownership", salaryRaisePercent: 12, color: "#3b82f6" },
          { name: "Senior Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "People & systems", salaryRaisePercent: 16, color: "#a855f7" },
          { name: "Lead Manager", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Strategy & scale", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
    ],
  },
];
