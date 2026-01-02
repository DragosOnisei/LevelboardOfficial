import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { AlertTriangle, Clock, Zap } from "lucide-react";

interface XpDeadlineBarProps {
  timePercent: number;
  xpPercent: number;
  currentXpInLevel: number;
  xpRequired: number;
  remainingDays: number;
  remainingWeeks: number;
  warningLevel: "none" | "warning" | "urgent" | "overdue";
  rank: string;
  level: number;
}

function formatTimeRemaining(weeks: number, days: number): string {
  if (weeks <= 0 && days <= 0) {
    return "Overdue";
  }
  
  const totalDays = weeks * 7 + days;
  
  if (totalDays >= 30) {
    const months = Math.floor(totalDays / 30);
    const remainingDays = totalDays % 30;
    if (remainingDays === 0) {
      return `${months} month${months > 1 ? "s" : ""}`;
    }
    return `${months} month${months > 1 ? "s" : ""} and ${remainingDays} day${remainingDays > 1 ? "s" : ""}`;
  }
  
  if (weeks > 0 && days > 0) {
    return `${weeks} week${weeks > 1 ? "s" : ""} and ${days} day${days > 1 ? "s" : ""}`;
  }
  
  if (weeks > 0) {
    return `${weeks} week${weeks > 1 ? "s" : ""}`;
  }
  
  return `${days} day${days > 1 ? "s" : ""}`;
}

export function XpDeadlineBar({
  timePercent,
  xpPercent,
  currentXpInLevel,
  xpRequired,
  remainingDays,
  remainingWeeks,
  warningLevel,
  rank,
  level,
}: XpDeadlineBarProps) {
  const clampedTimePercent = Math.min(Math.max(timePercent, 0), 100);
  const clampedXpPercent = Math.min(Math.max(xpPercent, 0), 100);
  const remainingXpPercent = 100 - clampedXpPercent;
  
  const timeRemaining = formatTimeRemaining(remainingWeeks, remainingDays);
  const xpRemaining = xpRequired - currentXpInLevel;
  
  const isOverdue = warningLevel === "overdue";
  const isUrgent = warningLevel === "urgent";
  const isWarning = warningLevel === "warning";
  
  const barContainerClasses = cn(
    "relative h-5 w-full rounded-full overflow-hidden transition-all duration-300",
    isOverdue && "ring-2 ring-destructive ring-offset-2 ring-offset-background",
    isUrgent && "ring-2 ring-destructive/70 animate-pulse",
    isWarning && "ring-2 ring-amber-500/50 dark:ring-amber-400/50"
  );

  const tooltipContent = (
    <div className="space-y-2 p-1">
      <div className="flex items-center gap-2 font-medium">
        <span>{rank}</span>
        <span className="text-muted-foreground">Level {level}</span>
      </div>
      <div className="space-y-1 text-sm">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            Time elapsed:
          </span>
          <span className="font-medium">{clampedTimePercent.toFixed(0)}%</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Zap className="h-3.5 w-3.5" />
            XP progress:
          </span>
          <span className="font-medium">{clampedXpPercent.toFixed(0)}%</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">XP remaining:</span>
          <span className="font-medium">{xpRemaining} XP</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Time remaining:</span>
          <span className="font-medium">{timeRemaining}</span>
        </div>
      </div>
      {warningLevel !== "none" && (
        <div className={cn(
          "flex items-center gap-1.5 text-sm font-medium pt-1 border-t border-border",
          isOverdue && "text-destructive",
          isUrgent && "text-destructive",
          isWarning && "text-amber-600 dark:text-amber-400"
        )}>
          <AlertTriangle className="h-3.5 w-3.5" />
          {isOverdue && "Deadline has passed!"}
          {isUrgent && "Deadline approaching fast!"}
          {isWarning && "Consider picking up the pace"}
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full space-y-2" data-testid="xp-deadline-bar">
      {isOverdue && (
        <div className="flex items-center justify-center gap-2 text-destructive font-semibold text-sm">
          <AlertTriangle className="h-4 w-4" />
          <span>OVERDUE</span>
          <AlertTriangle className="h-4 w-4" />
        </div>
      )}
      
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={barContainerClasses}>
            <div className="absolute inset-0 bg-muted" />
            
            <motion.div
              className="absolute inset-y-0 left-0 bg-destructive/80 dark:bg-destructive/70"
              initial={{ width: 0 }}
              animate={{ width: `${clampedTimePercent}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
            />
            
            <motion.div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary to-chart-5"
              initial={{ width: 0 }}
              animate={{ width: `${clampedXpPercent}%` }}
              transition={{ duration: 0.8, ease: "easeOut", delay: 0.1 }}
              style={{
                boxShadow: clampedXpPercent > 5 ? "0 0 8px hsl(var(--primary) / 0.4)" : "none",
              }}
            />
            
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${clampedXpPercent}%` }}
              transition={{ duration: 0.8, ease: "easeOut", delay: 0.15 }}
              style={{
                background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.2) 50%, transparent 100%)",
                backgroundSize: "200% 100%",
                animation: "shimmer 2s infinite linear",
              }}
            />
            
            {clampedTimePercent > clampedXpPercent && (
              <motion.div
                className="absolute inset-y-0 flex items-center justify-center"
                initial={{ left: "50%" }}
                animate={{ 
                  left: `${Math.min(clampedTimePercent, 95)}%`,
                }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                style={{
                  transform: "translateX(-50%)",
                }}
              >
                <div className="h-3 w-0.5 bg-destructive-foreground/70 rounded-full" />
              </motion.div>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs">
          {tooltipContent}
        </TooltipContent>
      </Tooltip>
      
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className={cn(
          "text-muted-foreground",
          isOverdue && "text-destructive font-medium",
          isUrgent && "text-destructive",
          isWarning && "text-amber-600 dark:text-amber-400"
        )}>
          {timeRemaining}
        </span>
        
        <span className="font-medium text-foreground">
          {currentXpInLevel} XP
        </span>
        
        <span className="text-muted-foreground">
          next level {xpRequired} XP
        </span>
      </div>
    </div>
  );
}
