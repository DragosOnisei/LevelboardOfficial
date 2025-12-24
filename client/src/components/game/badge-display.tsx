import { motion } from "framer-motion";
import { 
  Zap, Target, Clock, Award, Star, Flame, 
  Sparkles, Trophy, Heart, BookOpen 
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface BadgeItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: "common" | "rare" | "epic" | "legendary";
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
};

const rarityColors: Record<string, { bg: string; border: string; glow: string }> = {
  common: {
    bg: "bg-slate-100 dark:bg-slate-800",
    border: "border-slate-300 dark:border-slate-600",
    glow: "",
  },
  rare: {
    bg: "bg-blue-100 dark:bg-blue-900/30",
    border: "border-blue-400 dark:border-blue-600",
    glow: "shadow-blue-500/20",
  },
  epic: {
    bg: "bg-purple-100 dark:bg-purple-900/30",
    border: "border-purple-400 dark:border-purple-600",
    glow: "shadow-purple-500/30",
  },
  legendary: {
    bg: "bg-gradient-to-br from-yellow-100 to-amber-100 dark:from-yellow-900/30 dark:to-amber-900/30",
    border: "border-yellow-400 dark:border-yellow-500",
    glow: "shadow-yellow-500/40 shadow-lg",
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
    <motion.div
      className={`relative flex items-center justify-center rounded-lg border-2 ${sizeClasses[size]} ${colors.bg} ${colors.border} ${colors.glow}`}
      whileHover={{ scale: 1.1, rotate: 5 }}
      transition={{ type: "spring", stiffness: 400, damping: 17 }}
    >
      <Icon className={`${iconSizes[size]} ${
        badge.rarity === "legendary" 
          ? "text-yellow-600 dark:text-yellow-400" 
          : badge.rarity === "epic"
          ? "text-purple-600 dark:text-purple-400"
          : badge.rarity === "rare"
          ? "text-blue-600 dark:text-blue-400"
          : "text-slate-600 dark:text-slate-400"
      }`} />
      {badge.rarity === "legendary" && (
        <motion.div
          className="absolute inset-0 rounded-lg bg-gradient-to-r from-yellow-400/20 to-amber-400/20"
          animate={{
            opacity: [0.5, 1, 0.5],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      )}
    </motion.div>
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
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <BadgeIcon badge={badge} size={size} />
                </div>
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
    rarity: "epic",
    earnedAt: new Date(),
  },
  {
    id: "3",
    name: "First Steps",
    description: "Completed your first tutorial",
    icon: "book",
    rarity: "common",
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
