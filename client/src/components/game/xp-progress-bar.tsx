import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RANK_XP_THRESHOLDS, type Rank } from "@shared/schema";

interface XpProgressBarProps {
  currentXp: number;
  currentLevel: number;
  rank: Rank;
  showLabels?: boolean;
  size?: "sm" | "md" | "lg";
  animated?: boolean;
}

export function XpProgressBar({
  currentXp,
  currentLevel,
  rank,
  showLabels = true,
  size = "md",
  animated = true,
}: XpProgressBarProps) {
  const [displayedXp, setDisplayedXp] = useState(0);
  
  const thresholds = RANK_XP_THRESHOLDS[rank] || RANK_XP_THRESHOLDS.Entry;
  const currentThreshold = thresholds[currentLevel - 1] || 0;
  const nextThreshold = thresholds[currentLevel] || thresholds[thresholds.length - 1];
  const xpInLevel = currentXp - currentThreshold;
  const xpNeeded = nextThreshold - currentThreshold;
  const progress = Math.min((xpInLevel / xpNeeded) * 100, 100);

  useEffect(() => {
    if (!animated) {
      setDisplayedXp(currentXp);
      return;
    }
    
    const duration = 800;
    const startTime = Date.now();
    const startXp = displayedXp;
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      const newXp = Math.round(startXp + (currentXp - startXp) * eased);
      setDisplayedXp(newXp);
      
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    
    requestAnimationFrame(animate);
  }, [currentXp, animated]);

  const sizeClasses = {
    sm: "h-2",
    md: "h-3",
    lg: "h-4",
  };

  return (
    <div className="w-full" data-testid="xp-progress-bar">
      {showLabels && (
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-muted-foreground">
            Level {currentLevel}
          </span>
          <span className="text-sm font-medium">
            {xpInLevel.toLocaleString()} / {xpNeeded.toLocaleString()} XP
          </span>
        </div>
      )}
      <div className={`relative w-full ${sizeClasses[size]} bg-muted rounded-full overflow-hidden`}>
        <motion.div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary via-primary to-chart-2 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          style={{
            boxShadow: progress > 5 ? "0 0 10px hsl(var(--primary) / 0.5)" : "none",
          }}
        />
        <motion.div
          className="absolute inset-y-0 left-0 bg-white/20 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.8, ease: "easeOut", delay: 0.1 }}
          style={{
            background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.3) 50%, transparent 100%)",
            backgroundSize: "200% 100%",
            animation: "shimmer 2s infinite linear",
          }}
        />
      </div>
      {showLabels && (
        <div className="flex items-center justify-between mt-1">
          <span className="text-xs text-muted-foreground">
            {currentThreshold.toLocaleString()} XP
          </span>
          <span className="text-xs text-muted-foreground">
            {nextThreshold.toLocaleString()} XP
          </span>
        </div>
      )}
    </div>
  );
}
