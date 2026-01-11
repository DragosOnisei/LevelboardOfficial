import { motion } from "framer-motion";
import { Check, Lock, TrendingUp, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import { 
  RANKS, 
  RANK_XP_THRESHOLDS,
  MANAGER_RANKS, 
  MANAGER_RANK_XP_THRESHOLDS,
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
  Owner: "Company ownership. Full organizational leadership and vision.",
};

const MANAGER_RANK_DESCRIPTIONS: Record<ManagerRank, string> = {
  "Assistant Manager": "Execution support. Supports planning, tracking, and learns workflows.",
  "Junior Manager": "Small scope ownership. Manages small projects or teams, handles priorities.",
  "Manager": "Full ownership. Owns projects end-to-end, main contact between team & leadership.",
  "Senior Manager": "People & systems. Manages multiple teams, coaches managers, improves processes.",
  "Lead Manager": "Strategy & scale. Sets vision, works with leadership, builds the machine.",
};

const RANK_COLOR_PROGRESSION = [
  { bg: "bg-slate-500/10", border: "border-slate-500/30", text: "text-slate-400", badgeBg: "bg-slate-500/10", badgeText: "text-slate-400" },
  { bg: "bg-green-500/10", border: "border-green-500/30", text: "text-green-500", badgeBg: "bg-green-500/10", badgeText: "text-green-500" },
  { bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-500", badgeBg: "bg-blue-500/10", badgeText: "text-blue-500" },
  { bg: "bg-purple-500/10", border: "border-purple-500/30", text: "text-purple-500", badgeBg: "bg-purple-500/10", badgeText: "text-purple-500" },
  { bg: "bg-amber-500/10", border: "border-amber-500/30", text: "text-amber-500", badgeBg: "bg-amber-500/10", badgeText: "text-amber-500" },
];

interface DashboardStats {
  user: {
    id: string;
    careerPathId?: string;
    totalXpLifetime?: number;
    currentRank?: string;
    currentLevel?: number;
    role?: string;
  };
}

export default function CareerOverviewPage() {
  const { user } = useAuth();

  // Fetch dashboard stats to get the actual user data including careerPathId
  const { data: stats, isLoading: isLoadingStats } = useQuery<DashboardStats>({
    queryKey: [`/api/dashboard/stats?role=${user?.role || 'employee'}`],
    enabled: !!user,
  });

  const dashboardUser = stats?.user;
  const careerPathId = dashboardUser?.careerPathId as string | undefined;

  const { data: careerTemplate, isLoading: isLoadingCareer } = useQuery<CareerTemplate>({
    queryKey: ['/api/career-templates', careerPathId],
    enabled: !!careerPathId,
  });

  if (!user) return null;

  const isManager = user.role === "manager";
  // Use dashboardUser data when available, fallback to auth user
  const currentLevel = dashboardUser?.currentLevel || user.currentLevel;
  const totalXpLifetime = dashboardUser?.totalXpLifetime || user.totalXpLifetime || 0;

  // Managers always use fixed progression track, never career path templates
  const hasCustomCareer = !isManager && !!careerTemplate && careerTemplate.ranks && Array.isArray(careerTemplate.ranks) && careerTemplate.ranks.length > 0;
  
  const customRanks: CareerRank[] = hasCustomCareer ? (careerTemplate.ranks as CareerRank[]) : [];
  const customRankNames = customRanks.map(r => r.name);

  // Filter out "Owner" rank - it's not part of the career progression ladder
  const ranks: string[] = hasCustomCareer ? customRankNames : (isManager ? [...MANAGER_RANKS] : [...RANKS].filter(r => r !== "Owner"));
  const rankDescriptions = isManager ? MANAGER_RANK_DESCRIPTIONS : RANK_DESCRIPTIONS;

  // Calculate current rank index based on total XP for custom career templates
  // Simple rule: Every level requires exactly 100 XP
  // Total XP per rank = numLevels * 100 (500 XP for 5 levels)
  const getCurrentRankIndexFromXp = (): number => {
    if (!hasCustomCareer) {
      // For generic ranks, use the stored currentRank value
      const genericRank = dashboardUser?.currentRank || user.currentRank || (isManager ? "Assistant Manager" : "Junior");
      const idx = ranks.indexOf(genericRank);
      return idx >= 0 ? idx : 0;
    }
    
    // For custom career templates, calculate based on total XP
    const totalXp = totalXpLifetime;
    let cumulativeXp = 0;
    
    for (let i = 0; i < customRanks.length; i++) {
      const rank = customRanks[i];
      const numLevels = rank.levels || 5;
      const xpForRank = numLevels * 100; // 500 XP for 5 levels
      
      if (totalXp < cumulativeXp + xpForRank) {
        return i;
      }
      cumulativeXp += xpForRank;
    }
    
    // Maxed out - return last rank
    return customRanks.length - 1;
  };

  const currentRankIndex = getCurrentRankIndexFromXp();
  const currentRank = ranks[currentRankIndex] || ranks[0];

  // Helper to calculate cumulative XP thresholds for levels within a rank
  // Simple rule: Every level requires exactly 100 XP
  // L1=0, L2=100, L3=200, L4=300, L5=400 (relative to rank start)
  const calculateLevelThresholds = (numLevels: number, rankStartXp: number): number[] => {
    const thresholds: number[] = [];
    for (let i = 0; i < numLevels; i++) {
      thresholds.push(rankStartXp + i * 100);
    }
    return thresholds;
  };

  // Calculate cumulative rank start XP based on previous ranks
  // Simple rule: Total XP per rank = numLevels * 100 (500 XP for 5 levels)
  const getRankStartXp = (rankIndex: number): number => {
    if (!hasCustomCareer) return 0; // Generic ranks use absolute thresholds
    
    let cumulativeXp = 0;
    for (let i = 0; i < rankIndex; i++) {
      const rank = customRanks[i];
      const numLevels = rank.levels || 5;
      cumulativeXp += numLevels * 100; // 500 XP for 5 levels
    }
    return cumulativeXp;
  };

  // Get cumulative XP thresholds for a rank (L1-LN thresholds)
  // Simple rule: Each level is 100 XP (L1=0, L2=100, L3=200, L4=300, L5=400 relative to rank start)
  const getXpThresholds = (rankName: string, rankIndex: number): number[] => {
    if (hasCustomCareer) {
      const rank = customRanks.find(r => r.name === rankName);
      if (rank) {
        const rankStartXp = getRankStartXp(rankIndex);
        return calculateLevelThresholds(rank.levels || 5, rankStartXp);
      }
    }
    if (isManager) {
      const thresholds = MANAGER_RANK_XP_THRESHOLDS[rankName as ManagerRank];
      return thresholds ? thresholds.slice(0, 5) : [0, 100, 200, 300, 400];
    }
    const thresholds = RANK_XP_THRESHOLDS[rankName as Rank];
    return thresholds ? thresholds.slice(0, 5) : [0, 100, 200, 300, 400];
  };

  // Get the XP range for a rank (start - end)
  // Simple rule: Total XP per rank = numLevels * 100 (500 XP for 5 levels)
  const getRankXpRange = (rankName: string, rankIndex: number): { start: number; end: number } => {
    if (hasCustomCareer) {
      const rankStart = getRankStartXp(rankIndex);
      const rank = customRanks[rankIndex];
      if (rank) {
        const numLevels = rank.levels || 5;
        const totalXpForRank = numLevels * 100; // 500 XP for 5 levels
        return { start: rankStart, end: rankStart + totalXpForRank };
      }
      return { start: 0, end: 500 };
    }
    if (isManager) {
      const thresholds = MANAGER_RANK_XP_THRESHOLDS[rankName as ManagerRank];
      return thresholds 
        ? { start: thresholds[0], end: thresholds[5] } 
        : { start: 0, end: 500 };
    }
    const thresholds = RANK_XP_THRESHOLDS[rankName as Rank];
    return thresholds 
      ? { start: thresholds[0], end: thresholds[5] } 
      : { start: 0, end: 500 };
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

  if (isLoadingStats || (isLoadingCareer && careerPathId)) {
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
          Career Path
        </h1>
        <p className="text-muted-foreground mt-1">
          Your journey from {firstRank} to {lastRank}
        </p>
        {hasCustomCareer && careerTemplate && (
          <p className="text-sm text-muted-foreground mt-1">
            Career Path: {(careerTemplate as { name: string }).name}
          </p>
        )}
      </div>

      <div>
        <div className="relative">
          <div className="space-y-4">
            {ranks.map((rank, index) => {
              const isCompleted = index < currentRankIndex;
              const isCurrent = index === currentRankIndex;
              const isLocked = index > currentRankIndex;
              const thresholds = getXpThresholds(rank, index);
              const xpRange = getRankXpRange(rank, index);
              const stepDescription = getDescriptionForRank(rank, index);
              const rankColors = RANK_COLOR_PROGRESSION[index % RANK_COLOR_PROGRESSION.length];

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
                    className={`${rankColors.border} border-2 ${isLocked ? "opacity-60" : ""}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <div 
                          className={`relative z-10 h-14 w-14 rounded-lg flex items-center justify-center border ${
                            isCompleted 
                              ? "bg-green-500/20 border-green-500/30" 
                              : `${rankColors.bg} ${rankColors.border}`
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="h-6 w-6 text-green-500" />
                          ) : isLocked ? (
                            <Lock className={`h-5 w-5 ${rankColors.text}`} />
                          ) : (
                            <span className={`text-xl font-bold ${rankColors.text}`}>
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
                              <Badge className={`${rankColors.badgeBg} ${rankColors.badgeText} border-current`}>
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
                              <span>XP: {xpRange.start.toLocaleString()} - {xpRange.end.toLocaleString()}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {isCurrent && (
                        <div className="mt-4 ml-[4.5rem] space-y-2">
                          {thresholds.map((xpThreshold, levelIndex) => {
                            const level = levelIndex + 1;
                            const levelCompleted = level < currentLevel;
                            const levelCurrent = level === currentLevel;
                            const levelLocked = level > currentLevel;
                            const nextThreshold = level < 5 ? thresholds[levelIndex + 1] : xpRange.end;
                            const xpNeeded = nextThreshold - xpThreshold;

                            return (
                              <div 
                                key={level}
                                className={`flex items-center gap-3 p-2 rounded-md ${
                                  levelCurrent ? `${rankColors.bg} ${rankColors.border} border` : ""
                                } ${levelLocked ? "opacity-50" : ""}`}
                                data-testid={`level-${rank.toLowerCase().replace(/\s+/g, "-")}-${level}`}
                              >
                                <div 
                                  className={`h-8 w-8 rounded-md flex items-center justify-center text-sm font-medium ${
                                    levelCompleted 
                                      ? "bg-green-500/20 text-green-500" 
                                      : levelCurrent
                                        ? `${rankColors.bg} ${rankColors.text}` 
                                        : "bg-muted text-muted-foreground"
                                  }`}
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
                                    {nextThreshold.toLocaleString()} XP needed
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
