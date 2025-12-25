import { motion } from "framer-motion";
import { Check, Lock, ChevronRight, Star, TrendingUp, Target, Award, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/lib/auth-context";
import { 
  RANKS, 
  RANK_POINT_THRESHOLDS, 
  MANAGER_RANKS, 
  MANAGER_RANK_POINT_THRESHOLDS,
  type Rank,
  type ManagerRank 
} from "@shared/schema";

// Employee rank descriptions
const RANK_DESCRIPTIONS: Record<Rank, string> = {
  Entry: "Starting your journey. Learn the fundamentals and build your foundation.",
  Junior: "Growing your skills. Take on more responsibilities and expand your expertise.",
  Mid: "Established professional. Lead smaller projects and mentor newcomers.",
  Senior: "Expert level. Drive major initiatives and shape team direction.",
  Lead: "Team leadership. Guide teams and influence organizational decisions.",
  Supervisor: "Executive level. Strategic oversight and company-wide impact.",
};

// Manager rank descriptions
const MANAGER_RANK_DESCRIPTIONS: Record<ManagerRank, string> = {
  "Team Lead": "Leading a team. Coordinate projects and support team growth.",
  "Manager": "Department management. Drive team performance and develop talent.",
  "Senior Manager": "Multi-team oversight. Shape department strategy and culture.",
  "Director": "Strategic leadership. Align teams with organizational goals.",
  "Senior Director": "Executive influence. Drive cross-functional initiatives.",
  "VP": "C-suite leadership. Shape company vision and long-term strategy.",
};

// Employee rank colors
const RANK_COLORS: Record<Rank, { bg: string; border: string; text: string }> = {
  Entry: { bg: "bg-slate-500/10", border: "border-slate-500/30", text: "text-slate-500" },
  Junior: { bg: "bg-green-500/10", border: "border-green-500/30", text: "text-green-500" },
  Mid: { bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-500" },
  Senior: { bg: "bg-purple-500/10", border: "border-purple-500/30", text: "text-purple-500" },
  Lead: { bg: "bg-amber-500/10", border: "border-amber-500/30", text: "text-amber-500" },
  Supervisor: { bg: "bg-red-500/10", border: "border-red-500/30", text: "text-red-500" },
};

// Manager rank colors
const MANAGER_RANK_COLORS: Record<ManagerRank, { bg: string; border: string; text: string }> = {
  "Team Lead": { bg: "bg-teal-500/10", border: "border-teal-500/30", text: "text-teal-500" },
  "Manager": { bg: "bg-cyan-500/10", border: "border-cyan-500/30", text: "text-cyan-500" },
  "Senior Manager": { bg: "bg-indigo-500/10", border: "border-indigo-500/30", text: "text-indigo-500" },
  "Director": { bg: "bg-violet-500/10", border: "border-violet-500/30", text: "text-violet-500" },
  "Senior Director": { bg: "bg-fuchsia-500/10", border: "border-fuchsia-500/30", text: "text-fuchsia-500" },
  "VP": { bg: "bg-rose-500/10", border: "border-rose-500/30", text: "text-rose-500" },
};

export default function CareerOverviewPage() {
  const { user } = useAuth();

  if (!user) return null;

  const isManager = user.role === "manager";
  const currentLevel = user.currentLevel;
  const currentPoints = user.currentPoints || 0;
  const lifetimePoints = user.lifetimePoints || 0;
  const totalXpLifetime = user.totalXpLifetime || 0;

  // Use manager-specific ranks and thresholds for managers
  const ranks = isManager ? MANAGER_RANKS : RANKS;
  const pointThresholds = isManager ? MANAGER_RANK_POINT_THRESHOLDS : RANK_POINT_THRESHOLDS;
  const rankDescriptions = isManager ? MANAGER_RANK_DESCRIPTIONS : RANK_DESCRIPTIONS;
  const rankColors = isManager ? MANAGER_RANK_COLORS : RANK_COLORS;

  // For managers, map their stored rank to manager rank (default to "Team Lead" if not set)
  const currentRank = isManager 
    ? (user.currentRank as ManagerRank) || "Team Lead"
    : (user.currentRank as Rank);
  
  const currentRankIndex = (ranks as readonly string[]).indexOf(currentRank as string);

  const getCurrentLevelProgress = () => {
    const thresholds = (pointThresholds as Record<string, number[]>)[currentRank as string];
    const pointsNeeded = thresholds?.[currentLevel - 1] || thresholds?.[0] || 1000;
    const progressPercent = Math.min((currentPoints / pointsNeeded) * 100, 100);
    
    return {
      current: currentPoints,
      needed: pointsNeeded,
      progress: progressPercent,
    };
  };

  const levelProgress = getCurrentLevelProgress();
  const isMaxLevel = currentLevel >= 5;
  const isMaxRank = currentRankIndex >= ranks.length - 1;
  const nextRank = !isMaxRank ? ranks[currentRankIndex + 1] : null;

  const colors = (rankColors as Record<string, { bg: string; border: string; text: string }>)[currentRank as string] || 
    { bg: "bg-slate-500/10", border: "border-slate-500/30", text: "text-slate-500" };
  const description = (rankDescriptions as Record<string, string>)[currentRank as string] || "";

  return (
    <div className="p-6 space-y-8 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-career-title">
          <TrendingUp className="h-6 w-6 text-primary" />
          Career Overview
        </h1>
        <p className="text-muted-foreground mt-1">
          Your journey from {ranks[0]} to {ranks[ranks.length - 1]}
        </p>
      </div>

      <Card data-testid="card-current-position">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Star className="h-5 w-5 text-amber-500" />
            Your Current Position
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className={`h-16 w-16 rounded-lg flex items-center justify-center ${colors.bg} ${colors.border} border`}>
              <span className={`text-2xl font-bold ${colors.text}`}>
                {(currentRank as string)[0]}
              </span>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xl font-semibold">{currentRank}</span>
                <Badge variant="secondary" data-testid="badge-current-level">Level {currentLevel}</Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {description}
              </p>
            </div>
          </div>

          {!isMaxLevel && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Progress to Level {currentLevel + 1}</span>
                <span className="font-medium">{levelProgress.current.toLocaleString()} / {levelProgress.needed.toLocaleString()} Points</span>
              </div>
              <Progress value={levelProgress.progress} className="h-2" data-testid="progress-level" />
            </div>
          )}

          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="text-center p-3 rounded-lg bg-muted/50">
              <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                <TrendingUp className="h-3.5 w-3.5" />
                <span className="text-xs">Current Points</span>
              </div>
              <p className="text-lg font-semibold" data-testid="text-current-points">{currentPoints.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Toward next level</p>
            </div>
            <div className="text-center p-3 rounded-lg bg-muted/50">
              <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                <Award className="h-3.5 w-3.5" />
                <span className="text-xs">Lifetime Points</span>
              </div>
              <p className="text-lg font-semibold" data-testid="text-lifetime-points">{lifetimePoints.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">From managers</p>
            </div>
            <div className="text-center p-3 rounded-lg bg-muted/50">
              <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                <Sparkles className="h-3.5 w-3.5" />
                <span className="text-xs">Lifetime XP</span>
              </div>
              <p className="text-lg font-semibold" data-testid="text-lifetime-xp">{totalXpLifetime.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">From tutorials/skills</p>
            </div>
          </div>

          {isMaxLevel && !isMaxRank && (
            <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
              <p className="text-sm font-medium text-primary">
                You've reached the maximum level in {currentRank}. Keep earning Points to advance to {nextRank}!
              </p>
            </div>
          )}

          {isMaxLevel && isMaxRank && (
            <div className="p-3 bg-amber-500/10 rounded-lg border border-amber-500/20">
              <p className="text-sm font-medium text-amber-600 dark:text-amber-400">
                Congratulations! You've reached the highest rank in the career path.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {nextRank && (() => {
        const nextColors = (rankColors as Record<string, { bg: string; border: string; text: string }>)[nextRank] || 
          { bg: "bg-slate-500/10", border: "border-slate-500/30", text: "text-slate-500" };
        const nextDescription = (rankDescriptions as Record<string, string>)[nextRank] || "";
        
        return (
          <Card data-testid="card-next-step">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                Next Step
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <div className={`h-14 w-14 rounded-lg flex items-center justify-center ${nextColors.bg} ${nextColors.border} border`}>
                  <span className={`text-xl font-bold ${nextColors.text}`}>
                    {nextRank[0]}
                  </span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-semibold">{nextRank}</span>
                    <Badge variant="outline">Upcoming</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {nextDescription}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        );
      })()}

      <div>
        <h2 className="text-lg font-semibold mb-4">Career Path</h2>
        <div className="relative">
          <div className="absolute left-7 top-8 bottom-8 w-0.5 bg-border" />
          
          <div className="space-y-4">
            {ranks.map((rank, index) => {
              const isCompleted = index < currentRankIndex;
              const isCurrent = index === currentRankIndex;
              const isLocked = index > currentRankIndex;
              const stepColors = (rankColors as Record<string, { bg: string; border: string; text: string }>)[rank] || 
                { bg: "bg-slate-500/10", border: "border-slate-500/30", text: "text-slate-500" };
              const thresholds = (pointThresholds as Record<string, number[]>)[rank] || [1000, 1200, 1400, 1600, 2000];
              const stepDescription = (rankDescriptions as Record<string, string>)[rank] || "";

              return (
                <motion.div
                  key={rank}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  data-testid={`career-step-${rank.toLowerCase().replace(" ", "-")}`}
                >
                  <Card className={`relative ${isCurrent ? `${stepColors.border} border-2` : ""} ${isLocked ? "opacity-60" : ""}`}>
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <div className={`relative z-10 h-14 w-14 rounded-lg flex items-center justify-center border ${
                          isCompleted 
                            ? "bg-green-500/20 border-green-500/30" 
                            : isCurrent 
                              ? `${stepColors.bg} ${stepColors.border}` 
                              : "bg-muted border-border"
                        }`}>
                          {isCompleted ? (
                            <Check className="h-6 w-6 text-green-500" />
                          ) : isLocked ? (
                            <Lock className="h-5 w-5 text-muted-foreground" />
                          ) : (
                            <span className={`text-xl font-bold ${stepColors.text}`}>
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
                              <span>5 Levels</span>
                              <span>Points per level: {thresholds[0].toLocaleString()} - {thresholds[4].toLocaleString()}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {isCurrent && (
                        <div className="mt-4 ml-[4.5rem] space-y-2">
                          {[1, 2, 3, 4, 5].map((level) => {
                            const levelCompleted = level < currentLevel;
                            const levelCurrent = level === currentLevel;
                            const levelLocked = level > currentLevel;
                            const pointsNeeded = thresholds[level - 1];

                            return (
                              <div 
                                key={level}
                                className={`flex items-center gap-3 p-2 rounded-md ${
                                  levelCurrent ? `${stepColors.bg} ${stepColors.border} border` : ""
                                } ${levelLocked ? "opacity-50" : ""}`}
                                data-testid={`level-${rank.toLowerCase().replace(" ", "-")}-${level}`}
                              >
                                <div className={`h-8 w-8 rounded-md flex items-center justify-center text-sm font-medium ${
                                  levelCompleted 
                                    ? "bg-green-500/20 text-green-500" 
                                    : levelCurrent 
                                      ? `${stepColors.bg} ${stepColors.text}` 
                                      : "bg-muted text-muted-foreground"
                                }`}>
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
