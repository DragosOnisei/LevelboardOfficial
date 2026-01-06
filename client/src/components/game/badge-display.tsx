import { motion } from "framer-motion";
import { 
  Zap, Target, Clock, Award, Star, Flame, 
  Sparkles, Trophy, Heart, BookOpen, Crown, Castle, Shield 
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface BadgeItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: "normal" | "rare" | "legendary" | "special";
  earnedAt?: Date;
}

interface BadgeDisplayProps {
  badges: BadgeItem[];
  size?: "sm" | "md" | "lg";
  showTooltips?: boolean;
  maxDisplay?: number;
}

const iconMap: Record<string, typeof Zap> = {
  zap: Zap,
  target: Target,
  clock: Clock,
  award: Award,
  star: Star,
  flame: Flame,
  sparkles: Sparkles,
  trophy: Trophy,
  heart: Heart,
  book: BookOpen,
  crown: Crown,
  castle: Castle,
  shield: Shield,
};

// Title badge definitions for leadership positions
export const titleBadgeConfig: Record<string, { icon: string; description: string }> = {
  "Minister": { icon: "crown", description: "The highest leadership position" },
  "Head Master": { icon: "castle", description: "Oversees all houses and departments" },
  "Head of House": { icon: "shield", description: "Leads a house in the organization" },
};

// Helper function to create a title badge from user's titleLabel
export function createTitleBadge(titleLabel: string): BadgeItem | null {
  const config = titleBadgeConfig[titleLabel];
  if (!config) return null;
  
  return {
    id: `title-${titleLabel.toLowerCase().replace(/\s+/g, '-')}`,
    name: titleLabel,
    description: config.description,
    icon: config.icon,
    rarity: "legendary",
  };
}

const rarityColors: Record<string, { bg: string; border: string; glow: string }> = {
  normal: {
    bg: "bg-white dark:bg-slate-800",
    border: "border-slate-300 dark:border-slate-500",
    glow: "",
  },
  rare: {
    bg: "bg-blue-50 dark:bg-blue-950/50",
    border: "border-blue-400 dark:border-blue-500",
    glow: "shadow-blue-500/30 shadow-md",
  },
  legendary: {
    bg: "bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-100 dark:from-amber-900/40 dark:via-yellow-900/30 dark:to-amber-900/40",
    border: "border-amber-400 dark:border-amber-500",
    glow: "shadow-amber-500/50 shadow-lg",
  },
  special: {
    bg: "bg-emerald-50 dark:bg-emerald-950/50",
    border: "border-emerald-400 dark:border-emerald-500",
    glow: "shadow-emerald-500/30 shadow-md",
  },
};

const sizeClasses = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
};

const iconSizes = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
};

function BadgeIcon({ badge, size }: { badge: BadgeItem; size: "sm" | "md" | "lg" }) {
  const Icon = iconMap[badge.icon] || Award;
  const colors = rarityColors[badge.rarity] || rarityColors.common;

  return (
    <div
      className={`relative flex items-center justify-center rounded-lg border-2 transition-transform duration-150 hover:scale-105 ${sizeClasses[size]} ${colors.bg} ${colors.border} ${colors.glow}`}
    >
      <Icon className={`${iconSizes[size]} ${
        badge.rarity === "legendary" 
          ? "text-amber-600 dark:text-amber-400" 
          : badge.rarity === "special"
          ? "text-emerald-600 dark:text-emerald-400"
          : badge.rarity === "rare"
          ? "text-blue-600 dark:text-blue-400"
          : "text-slate-600 dark:text-slate-400"
      }`} />
      </div>
  );
}

export function BadgeDisplay({ badges, size = "md", showTooltips = true, maxDisplay }: BadgeDisplayProps) {
  const displayedBadges = maxDisplay ? badges.slice(0, maxDisplay) : badges;
  const remainingCount = maxDisplay && badges.length > maxDisplay ? badges.length - maxDisplay : 0;

  return (
    <div className="flex flex-wrap gap-2" data-testid="badge-display">
      {displayedBadges.map((badge, index) => (
        <motion.div
          key={badge.id}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: index * 0.05, type: "spring", stiffness: 500, damping: 25 }}
        >
          {showTooltips ? (
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <button type="button" className="cursor-pointer block">
                  <BadgeIcon badge={badge} size={size} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <div className="space-y-1">
                  <p className="font-medium">{badge.name}</p>
                  <p className="text-xs text-muted-foreground">{badge.description}</p>
                  <p className="text-xs capitalize text-muted-foreground/70">
                    {badge.rarity} badge
                  </p>
                </div>
              </TooltipContent>
            </Tooltip>
          ) : (
            <BadgeIcon badge={badge} size={size} />
          )}
        </motion.div>
      ))}
      {remainingCount > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: displayedBadges.length * 0.05 }}
          className={`flex items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 text-muted-foreground ${sizeClasses[size]}`}
        >
          <span className="text-xs font-medium">+{remainingCount}</span>
        </motion.div>
      )}
    </div>
  );
}

// Demo badges
export const demoBadges: BadgeItem[] = [
  {
    id: "1",
    name: "Quick Learner",
    description: "Completed 5 tutorials in one week",
    icon: "zap",
    rarity: "rare",
    earnedAt: new Date(),
  },
  {
    id: "2",
    name: "Speed Demon",
    description: "Delivered 10 projects ahead of deadline",
    icon: "clock",
    rarity: "special",
    earnedAt: new Date(),
  },
  {
    id: "3",
    name: "First Steps",
    description: "Completed your first tutorial",
    icon: "book",
    rarity: "normal",
    earnedAt: new Date(),
  },
  {
    id: "4",
    name: "Color Master",
    description: "Unlocked all nodes in the Colorist skill tree",
    icon: "sparkles",
    rarity: "legendary",
    earnedAt: new Date(),
  },
  {
    id: "5",
    name: "Team Player",
    description: "Helped 5 colleagues with their projects",
    icon: "heart",
    rarity: "rare",
    earnedAt: new Date(),
  },
];
