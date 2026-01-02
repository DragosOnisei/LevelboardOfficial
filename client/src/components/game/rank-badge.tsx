import { motion } from "framer-motion";
import { Shield, Star, Crown, Zap, Award, Trophy } from "lucide-react";
import type { Rank } from "@shared/schema";

interface RankBadgeProps {
  rank: Rank;
  level: number;
  size?: "sm" | "md" | "lg";
  showLevel?: boolean;
  animated?: boolean;
  displayName?: string;
}

const rankIcons: Record<Rank, typeof Shield> = {
  Entry: Shield,
  Junior: Zap,
  Mid: Star,
  Senior: Award,
  Lead: Trophy,
  Supervisor: Crown,
  Owner: Crown,
};

const rankColors: Record<Rank, { bg: string; text: string; border: string }> = {
  Entry: {
    bg: "bg-slate-100 dark:bg-slate-800",
    text: "text-slate-700 dark:text-slate-300",
    border: "border-slate-300 dark:border-slate-600",
  },
  Junior: {
    bg: "bg-green-100 dark:bg-green-900/30",
    text: "text-green-700 dark:text-green-400",
    border: "border-green-300 dark:border-green-700",
  },
  Mid: {
    bg: "bg-blue-100 dark:bg-blue-900/30",
    text: "text-blue-700 dark:text-blue-400",
    border: "border-blue-300 dark:border-blue-700",
  },
  Senior: {
    bg: "bg-purple-100 dark:bg-purple-900/30",
    text: "text-purple-700 dark:text-purple-400",
    border: "border-purple-300 dark:border-purple-700",
  },
  Lead: {
    bg: "bg-amber-100 dark:bg-amber-900/30",
    text: "text-amber-700 dark:text-amber-400",
    border: "border-amber-300 dark:border-amber-700",
  },
  Supervisor: {
    bg: "bg-gradient-to-br from-yellow-100 to-amber-100 dark:from-yellow-900/30 dark:to-amber-900/30",
    text: "text-yellow-700 dark:text-yellow-400",
    border: "border-yellow-400 dark:border-yellow-600",
  },
  Owner: {
    bg: "bg-gradient-to-br from-purple-100 to-indigo-100 dark:from-purple-900/40 dark:to-indigo-900/40",
    text: "text-purple-700 dark:text-purple-300",
    border: "border-purple-500 dark:border-purple-400",
  },
};

export function RankBadge({ rank, level, size = "md", showLevel = true, animated = true, displayName }: RankBadgeProps) {
  const Icon = rankIcons[rank] || Shield;
  const colors = rankColors[rank] || rankColors.Entry;

  const sizeClasses = {
    sm: "px-2 py-1 text-xs gap-1",
    md: "px-3 py-1.5 text-sm gap-1.5",
    lg: "px-4 py-2 text-base gap-2",
  };

  const iconSizes = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  };

  const Component = animated ? motion.div : "div";

  return (
    <Component
      className={`inline-flex items-center rounded-lg border font-medium ${sizeClasses[size]} ${colors.bg} ${colors.text} ${colors.border}`}
      {...(animated ? {
        whileHover: { scale: 1.02 },
        transition: { duration: 0.2 }
      } : {})}
      data-testid="rank-badge"
    >
      <Icon className={iconSizes[size]} />
      <span>{displayName || rank}</span>
      {showLevel && (
        <span className="opacity-70">L{level}</span>
      )}
    </Component>
  );
}
