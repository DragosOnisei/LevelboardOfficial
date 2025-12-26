import { motion } from "framer-motion";
import { Check, Lock, TrendingUp, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import { 
  RANKS, 
  RANK_POINT_THRESHOLDS, 
  MANAGER_RANKS, 
  MANAGER_RANK_POINT_THRESHOLDS,
  type Rank,
  type ManagerRank,
  type CareerTemplate
} from "@shared/schema";

interface CareerRank {
  name: string;
  color: string;
  levels: number;
  xpPerLevel: number;
  xpToRankUp: number;
  levelUpBonus: string;
  salaryRaisePercent: number;
}

const RANK_DESCRIPTIONS: Record<Rank, string> = {
  Entry: "Starting your journey. Learn the fundamentals and build your foundation.",
  Junior: "Growing your skills. Take on more responsibilities and expand your expertise.",
  Mid: "Established professional. Lead smaller projects and mentor newcomers.",
  Senior: "Expert level. Drive major initiatives and shape team direction.",
  Lead: "Team leadership. Guide teams and influence organizational decisions.",
  Supervisor: "Executive level. Strategic oversight and company-wide impact.",
};

const MANAGER_RANK_DESCRIPTIONS: Record<ManagerRank, string> = {
  "Team Lead": "Leading a team. Coordinate projects and support team growth.",
  "Manager": "Department management. Drive team performance and develop talent.",
  "Senior Manager": "Multi-team oversight. Shape department strategy and culture.",
  "Director": "Strategic leadership. Align teams with organizational goals.",
  "Senior Director": "Executive influence. Drive cross-functional initiatives.",
  "VP": "C-suite leadership. Shape company vision and long-term strategy.",
};

const RANK_COLORS: Record<Rank, { bg: string; border: string; text: string }> = {
  Entry: { bg: "bg-slate-500/10", border: "border-slate-500/30", text: "text-slate-500" },
  Junior: { bg: "bg-green-500/10", border: "border-green-500/30", text: "text-green-500" },
  Mid: { bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-500" },
  Senior: { bg: "bg-purple-500/10", border: "border-purple-500/30", text: "text-purple-500" },
  Lead: { bg: "bg-amber-500/10", border: "border-amber-500/30", text: "text-amber-500" },
  Supervisor: { bg: "bg-red-500/10", border: "border-red-500/30", text: "text-red-500" },
};

const MANAGER_RANK_COLORS: Record<ManagerRank, { bg: string; border: string; text: string }> = {
  "Team Lead": { bg: "bg-teal-500/10", border: "border-teal-500/30", text: "text-teal-500" },
  "Manager": { bg: "bg-cyan-500/10", border: "border-cyan-500/30", text: "text-cyan-500" },
  "Senior Manager": { bg: "bg-indigo-500/10", border: "border-indigo-500/30", text: "text-indigo-500" },
  "Director": { bg: "bg-violet-500/10", border: "border-violet-500/30", text: "text-violet-500" },
  "Senior Director": { bg: "bg-fuchsia-500/10", border: "border-fuchsia-500/30", text: "text-fuchsia-500" },
  "VP": { bg: "bg-rose-500/10", border: "border-rose-500/30", text: "text-rose-500" },
};

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function CareerOverviewPage() {
  const { user } = useAuth();

  const { data: careerTemplate, isLoading: isLoadingCareer } = useQuery<CareerTemplate>({
    queryKey: ['/api/career-templates', user?.careerPathId],
    enabled: !!user?.careerPathId,
  });

  if (!user) return null;

  const isManager = user.role === "manager";
  const currentLevel = user.currentLevel;
  const currentPoints = user.currentPoints || 0;

  const hasCustomCareer = !!careerTemplate && careerTemplate.ranks && Array.isArray(careerTemplate.ranks) && careerTemplate.ranks.length > 0;
  
  const customRanks: CareerRank[] = hasCustomCareer ? (careerTemplate.ranks as CareerRank[]) : [];
  const customRankNames = customRanks.map(r => r.name);

  const ranks: string[] = hasCustomCareer ? customRankNames : (isManager ? [...MANAGER_RANKS] : [...RANKS]);
  const rankDescriptions = isManager ? MANAGER_RANK_DESCRIPTIONS : RANK_DESCRIPTIONS;
  const rankColors = isManager ? MANAGER_RANK_COLORS : RANK_COLORS;

  const currentRank = user.currentRank || (hasCustomCareer ? customRankNames[0] : (isManager ? "Team Lead" : "Entry"));
  const currentRankIndex = ranks.indexOf(currentRank);

  const getPointThresholds = (rankName: string): number[] => {
    if (hasCustomCareer) {
      const rank = customRanks.find(r => r.name === rankName);
      if (rank) {
        return Array.from({ length: rank.levels }, (_, i) => rank.xpPerLevel * (i + 1));
      }
    }
    if (isManager) {
      return MANAGER_RANK_POINT_THRESHOLDS[rankName as ManagerRank] || [1000, 1200, 1400, 1600, 2000];
    }
    return RANK_POINT_THRESHOLDS[rankName as Rank] || [500, 800, 1000, 1200, 1600];
  };

  const defaultColors = [
    { bg: "bg-slate-500/10", border: "border-slate-500/30", text: "text-slate-500" },
    { bg: "bg-green-500/10", border: "border-green-500/30", text: "text-green-500" },
    { bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-500" },
    { bg: "bg-purple-500/10", border: "border-purple-500/30", text: "text-purple-500" },
    { bg: "bg-amber-500/10", border: "border-amber-500/30", text: "text-amber-500" },
    { bg: "bg-red-500/10", border: "border-red-500/30", text: "text-red-500" },
  ];

  const getColorForRank = (rankName: string, index: number): { bg: string; border: string; text: string } => {
    if (isManager && (rankColors as Record<string, any>)[rankName]) {
      return (rankColors as Record<string, any>)[rankName];
    }
    if (!isManager && (RANK_COLORS as Record<string, any>)[rankName]) {
      return (RANK_COLORS as Record<string, any>)[rankName];
    }
    return defaultColors[index % defaultColors.length];
  };

  const getDescriptionForRank = (rankName: string, index: number): string => {
    if (hasCustomCareer) {
      const rank = customRanks[index];
      if (rank?.levelUpBonus) {
        return rank.levelUpBonus;
      }
      if (index === 0) return "Starting your journey in this career path.";
      if (index === customRanks.length - 1) return "Top level of this career path.";
      return "Growing your expertise and taking on more responsibility.";
    }
    return (rankDescriptions as Record<string, string>)[rankName] || "Progress through this rank.";
  };

  if (isLoadingCareer && user.careerPathId) {
    return (
      <div className="p-6 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const firstRank = ranks[0];
  const lastRank = ranks[ranks.length - 1];

  return (
    <div className="p-6 space-y-8 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-career-title">
          <TrendingUp className="h-6 w-6 text-primary" />
          Career Overview
        </h1>
        <p className="text-muted-foreground mt-1">
          Your journey from {firstRank} to {lastRank}
        </p>
        {hasCustomCareer && careerTemplate && (
          <p className="text-sm text-muted-foreground mt-1">
            Career Path: {String(careerTemplate.name)}
          </p>
        )}
      </div>

      <div>
        <div className="relative">
          <div className="absolute left-7 top-8 bottom-8 w-0.5 bg-border -z-10" />
          
          <div className="space-y-4">
            {ranks.map((rank, index) => {
              const isCompleted = index < currentRankIndex;
              const isCurrent = index === currentRankIndex;
              const isLocked = index > currentRankIndex;
              const stepColors = getColorForRank(rank, index);
              const thresholds = getPointThresholds(rank);
              const stepDescription = getDescriptionForRank(rank, index);
              const customColor = hasCustomCareer ? customRanks[index]?.color : null;

              return (
                <motion.div
                  key={rank}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="relative z-10"
                  data-testid={`career-step-${rank.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <Card 
                    className={`${isCurrent && !customColor ? `${stepColors.border} border-2` : ""} ${isCurrent && customColor ? "border-2" : ""} ${isLocked ? "opacity-60" : ""}`}
                    style={isCurrent && customColor ? { borderColor: hexToRgba(customColor, 0.5) } : undefined}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <div 
                          className={`relative z-10 h-14 w-14 rounded-lg flex items-center justify-center border ${
                            isCompleted 
                              ? "bg-green-500/20 border-green-500/30" 
                              : isCurrent && !customColor
                                ? `${stepColors.bg} ${stepColors.border}` 
                                : !isCurrent ? "bg-muted border-border" : ""
                          }`}
                          style={isCurrent && customColor ? {
                            backgroundColor: hexToRgba(customColor, 0.15),
                            borderColor: hexToRgba(customColor, 0.4),
                          } : undefined}
                        >
                          {isCompleted ? (
                            <Check className="h-6 w-6 text-green-500" />
                          ) : isLocked ? (
                            <Lock className="h-5 w-5 text-muted-foreground" />
                          ) : (
                            <span 
                              className={`text-xl font-bold ${!customColor ? stepColors.text : ""}`}
                              style={customColor ? { color: customColor } : undefined}
                            >
                              {rank[0]}
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`font-semibold ${isLocked ? "text-muted-foreground" : ""}`}>
                              {rank}
                            </span>
                            {isCompleted && (
                              <Badge variant="secondary" className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                                Completed
                              </Badge>
                            )}
                            {isCurrent && (
                              <Badge className="bg-primary/10 text-primary border-primary/20">
                                Current
                              </Badge>
                            )}
                            {isLocked && (
                              <Badge variant="outline" className="text-muted-foreground">
                                Locked
                              </Badge>
                            )}
                          </div>
                          <p className={`text-sm mt-1 ${isLocked ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
                            {stepDescription}
                          </p>
                          {!isCurrent && (
                            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                              <span>{thresholds.length} Levels</span>
                              <span>Points per level: {thresholds[0]?.toLocaleString()} - {thresholds[thresholds.length - 1]?.toLocaleString()}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {isCurrent && (
                        <div className="mt-4 ml-[4.5rem] space-y-2">
                          {thresholds.map((pointsNeeded, levelIndex) => {
                            const level = levelIndex + 1;
                            const levelCompleted = level < currentLevel;
                            const levelCurrent = level === currentLevel;
                            const levelLocked = level > currentLevel;

                            return (
                              <div 
                                key={level}
                                className={`flex items-center gap-3 p-2 rounded-md ${
                                  levelCurrent && !customColor ? `${stepColors.bg} ${stepColors.border} border` : ""
                                } ${levelCurrent && customColor ? "border" : ""} ${levelLocked ? "opacity-50" : ""}`}
                                style={customColor && levelCurrent ? {
                                  backgroundColor: hexToRgba(customColor, 0.1),
                                  borderColor: hexToRgba(customColor, 0.3),
                                } : undefined}
                                data-testid={`level-${rank.toLowerCase().replace(/\s+/g, "-")}-${level}`}
                              >
                                <div 
                                  className={`h-8 w-8 rounded-md flex items-center justify-center text-sm font-medium ${
                                    levelCompleted 
                                      ? "bg-green-500/20 text-green-500" 
                                      : levelCurrent && !customColor
                                        ? `${stepColors.bg} ${stepColors.text}` 
                                        : !levelCurrent ? "bg-muted text-muted-foreground" : ""
                                  }`}
                                  style={customColor && levelCurrent ? {
                                    backgroundColor: hexToRgba(customColor, 0.15),
                                    color: customColor,
                                  } : undefined}
                                >
                                  {levelCompleted ? (
                                    <Check className="h-4 w-4" />
                                  ) : (
                                    `L${level}`
                                  )}
                                </div>
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className={`text-sm font-medium ${levelLocked ? "text-muted-foreground" : ""}`}>
                                      Level {level}
                                    </span>
                                    {levelCurrent && (
                                      <Badge variant="outline" className="text-xs h-5">You are here</Badge>
                                    )}
                                  </div>
                                  <span className="text-xs text-muted-foreground">
                                    {pointsNeeded.toLocaleString()} Points to level up
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
