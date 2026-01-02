import { motion } from "framer-motion";
import { useLocation } from "wouter";
import { 
  Sparkles, BookOpen, Award, Target, ChevronRight, 
  TrendingUp, Zap, Clock 
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import { XpProgressBar } from "@/components/game/xp-progress-bar";
import { RankBadge } from "@/components/game/rank-badge";
import { StatCard } from "@/components/game/stat-card";
import { ActivityTimeline } from "@/components/game/activity-timeline";
import { BadgeDisplay } from "@/components/game/badge-display";
import type { Rank, Badge as BadgeType, XpEvent } from "@shared/schema";
import { RANK_XP_THRESHOLDS, RANKS } from "@shared/schema";

interface DashboardStats {
  user: any;
  badges: BadgeType[];
  recentActivity: XpEvent[];
  tutorialsCompleted: number;
  tutorialsAvailable: number;
}

interface RankConfig {
  name: string;
  levels: number;
  xpPerLevel: number;
  xpToRankUp: number;
  levelUpBonus: string;
  salaryRaisePercent: number;
  color: string;
  levelDeadlineWeeks?: number[];
  levelXpRequired?: number[];
}

interface CareerTemplate {
  id: string;
  name: string;
  description: string | null;
  ranks: RankConfig[];
  status: string;
}

// Helper to get XP per level from a rank config - handles both old and new formats
// Moved outside component so it can be used by getActualRankNameFromXp
function getXpPerLevelArrayStatic(rankConfig: RankConfig): number[] {
  const numTransitions = Math.max((rankConfig.levels || 5) - 1, 0);
  
  // New format: levelXpRequired array (e.g., [100, 150, 200, 250] for 5 levels)
  if (rankConfig.levelXpRequired && rankConfig.levelXpRequired.length > 0) {
    return rankConfig.levelXpRequired.slice(0, numTransitions);
  }
  // Old format: xpPerLevel as a uniform value for all level transitions
  const xpValue = rankConfig.xpPerLevel || 100;
  return Array(numTransitions).fill(xpValue);
}

// Gets the actual rank name from career template based on user's total XP
// Uses XP-based calculation to determine which rank the user is in
function getActualRankNameFromXp(
  totalXp: number, 
  careerTemplate: CareerTemplate | undefined,
  genericRankFallback: string
): string {
  if (!careerTemplate?.ranks || !Array.isArray(careerTemplate.ranks) || careerTemplate.ranks.length === 0) {
    return genericRankFallback;
  }
  
  let cumulativeXp = 0;
  
  for (let i = 0; i < careerTemplate.ranks.length; i++) {
    const rank = careerTemplate.ranks[i];
    // Use the proper helper that handles both xpPerLevel and levelXpRequired
    const xpArray = getXpPerLevelArrayStatic(rank);
    const xpForRank = xpArray.reduce((sum, xp) => sum + xp, 0);
    
    // Check if user is within this rank's XP range
    if (totalXp < cumulativeXp + xpForRank || i === careerTemplate.ranks.length - 1) {
      return rank.name;
    }
    
    cumulativeXp += xpForRank;
  }
  
  // Should not reach here, but fallback to last rank
  return careerTemplate.ranks[careerTemplate.ranks.length - 1].name;
}

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: [`/api/dashboard/stats?role=employee`],
    enabled: !!user,
  });

  // Fetch the career template for the user to get custom XP requirements and deadlines
  const dashboardUser = stats?.user;
  const careerPathId = dashboardUser?.careerPathId as string | undefined;
  
  // Use array format - queryClient's default fetcher joins array segments with "/"
  // So ['/api/career-templates', id] becomes '/api/career-templates/id'
  const { data: careerTemplate } = useQuery<CareerTemplate>({
    queryKey: ['/api/career-templates', careerPathId],
    enabled: !!careerPathId,
  });

  // Helper to get XP per level from career template - handles both old and new formats
  // Returns array of XP needed for each level transition (L1→L2, L2→L3, etc.)
  // For a rank with N levels, there are N-1 transitions
  const getXpPerLevelArray = (rankConfig: RankConfig): number[] => {
    return getXpPerLevelArrayStatic(rankConfig);
  };

  // Determines the user's rank index and level within that rank based on total XP
  // This is the central calculation that all other helpers should use
  const getRankAndLevelFromTotalXp = (totalXp: number): { rankIndex: number; level: number } => {
    if (!careerTemplate?.ranks || !Array.isArray(careerTemplate.ranks) || careerTemplate.ranks.length === 0) {
      // Fallback: use generic rank thresholds
      const genericRanks: Rank[] = ['Entry', 'Junior', 'Mid', 'Senior', 'Lead', 'Supervisor'];
      for (let ri = 0; ri < genericRanks.length; ri++) {
        const thresholds = RANK_XP_THRESHOLDS[genericRanks[ri]];
        const rankStartXp = thresholds[0];
        const rankEndXp = thresholds[thresholds.length - 1];
        if (totalXp >= rankStartXp && totalXp < rankEndXp) {
          // Find level within this rank
          for (let li = 0; li < thresholds.length - 1; li++) {
            if (totalXp >= thresholds[li] && totalXp < thresholds[li + 1]) {
              return { rankIndex: ri, level: li + 1 };
            }
          }
        }
      }
      return { rankIndex: 0, level: 1 }; // Default fallback
    }

    let cumulativeXp = 0;
    
    for (let ri = 0; ri < careerTemplate.ranks.length; ri++) {
      const rank = careerTemplate.ranks[ri];
      const xpArray = getXpPerLevelArray(rank);
      const numLevels = rank.levels || 5;
      
      // Check each level within this rank
      for (let li = 0; li < numLevels; li++) {
        if (li < numLevels - 1) {
          // Not at max level for this rank, check if XP falls within this level
          const xpForNextLevel = xpArray[li] || 100;
          if (totalXp < cumulativeXp + xpForNextLevel) {
            return { rankIndex: ri, level: li + 1 };
          }
          cumulativeXp += xpForNextLevel;
        } else {
          // At max level for this rank (last level before rank-up)
          if (ri === careerTemplate.ranks.length - 1) {
            // Last rank overall, user stays here
            return { rankIndex: ri, level: numLevels };
          }
          // Otherwise move to next rank in next loop iteration
        }
      }
    }
    
    // Maxed out all ranks
    const lastRankIndex = careerTemplate.ranks.length - 1;
    return { rankIndex: lastRankIndex, level: careerTemplate.ranks[lastRankIndex].levels || 5 };
  };

  // Helper to get XP thresholds for current level from career template
  // Returns { levelStartXp, levelTargetXp } for calculating progress
  // Uses totalXp to determine rank/level instead of matching by rank name
  const getXpThresholdsForLevel = (totalXp: number): { levelStartXp: number; levelTargetXp: number } => {
    if (careerTemplate?.ranks && Array.isArray(careerTemplate.ranks)) {
      const { rankIndex, level } = getRankAndLevelFromTotalXp(totalXp);
      
      if (rankIndex >= 0 && rankIndex < careerTemplate.ranks.length) {
        let cumulativeXp = 0;
        
        // Sum up XP for all previous ranks (all levels)
        for (let i = 0; i < rankIndex; i++) {
          const prevRank = careerTemplate.ranks[i];
          const prevLevelXp = getXpPerLevelArray(prevRank);
          for (let j = 0; j < (prevRank.levels - 1); j++) {
            cumulativeXp += prevLevelXp[j] || 100;
          }
        }
        
        const rankConfig = careerTemplate.ranks[rankIndex];
        const levelXpRequired = getXpPerLevelArray(rankConfig);
        
        // Add XP for levels within current rank up to current level (start threshold)
        let levelStartXp = cumulativeXp;
        for (let i = 0; i < level - 1; i++) {
          levelStartXp += levelXpRequired[i] || 100;
        }
        
        // Target is start + XP needed for this level transition
        const xpForThisLevel = levelXpRequired[level - 1] || 100;
        const levelTargetXp = levelStartXp + xpForThisLevel;
        
        return { levelStartXp, levelTargetXp };
      }
    }
    // Fallback to default thresholds using generic rank
    const { rankIndex, level } = getRankAndLevelFromTotalXp(totalXp);
    const genericRanks: Rank[] = ['Entry', 'Junior', 'Mid', 'Senior', 'Lead', 'Supervisor'];
    const rankName = genericRanks[rankIndex] || 'Entry';
    const thresholds = RANK_XP_THRESHOLDS[rankName] || RANK_XP_THRESHOLDS.Entry;
    const levelStartXp = thresholds[level - 1] || 0;
    const levelTargetXp = thresholds[level] || 100;
    return { levelStartXp, levelTargetXp };
  };

  // Helper to get deadline weeks for current level from career template
  // Uses totalXp to determine rank/level instead of matching by rank name
  const getDeadlineWeeksForLevel = (totalXp: number): number => {
    if (careerTemplate?.ranks && Array.isArray(careerTemplate.ranks)) {
      const { rankIndex, level } = getRankAndLevelFromTotalXp(totalXp);
      if (rankIndex >= 0 && rankIndex < careerTemplate.ranks.length) {
        const rankConfig = careerTemplate.ranks[rankIndex];
        const deadlineWeeks = rankConfig.levelDeadlineWeeks || [12, 8, 4, 4];
        // level 1 means L1→L2 transition, so use index 0
        return deadlineWeeks[level - 1] || 4;
      }
    }
    // Fallback defaults: L1→L2=12w, L2→L3=8w, L3→L4=4w, L4→L5=4w
    const { level } = getRankAndLevelFromTotalXp(totalXp);
    const defaults: Record<number, number> = { 1: 12, 2: 8, 3: 4, 4: 4, 5: 0 };
    return defaults[level] || 4;
  };

  if (!user) return null;

  // Calculate total weeks elapsed including previous ranks
  // Uses totalXp to determine rank/level instead of matching by rank name
  const getTotalWeeksToCurrentLevel = (totalXp: number): number => {
    let totalWeeks = 0;
    const { rankIndex, level } = getRankAndLevelFromTotalXp(totalXp);
    
    if (careerTemplate?.ranks && Array.isArray(careerTemplate.ranks)) {
      if (rankIndex >= 0 && rankIndex < careerTemplate.ranks.length) {
        // Sum weeks for all previous ranks (all level transitions)
        for (let i = 0; i < rankIndex; i++) {
          const prevRank = careerTemplate.ranks[i];
          const deadlines = prevRank.levelDeadlineWeeks || [12, 8, 4, 4];
          for (let j = 0; j < (prevRank.levels - 1); j++) {
            totalWeeks += deadlines[j] || 4;
          }
        }
        
        // Add weeks for levels within current rank up to current level
        const rankConfig = careerTemplate.ranks[rankIndex];
        const deadlines = rankConfig.levelDeadlineWeeks || [12, 8, 4, 4];
        for (let i = 0; i < level - 1; i++) {
          totalWeeks += deadlines[i] || 4;
        }
        return totalWeeks;
      }
    }
    
    // Fallback defaults
    const defaults: Record<number, number> = { 1: 12, 2: 8, 3: 4, 4: 4 };
    for (let i = 1; i < level; i++) {
      totalWeeks += defaults[i] || 4;
    }
    return totalWeeks;
  };

  // Calculate deadline directly from user join date using career template data
  const calculateDeadlineFromJoinDate = () => {
    const userData = stats?.user;
    if (!userData) return null;
    
    const totalXp = userData.totalXpLifetime || 0;
    const joinDate = userData.createdAt ? new Date(userData.createdAt) : new Date();
    
    // Get deadline weeks from career template or use defaults (using XP-based calculation)
    const deadlineWeeks = getDeadlineWeeksForLevel(totalXp);
    if (deadlineWeeks === 0) return null; // Max level, no deadline
    
    // Calculate cumulative weeks from start including all previous ranks and levels
    const totalWeeksToCurrentLevel = getTotalWeeksToCurrentLevel(totalXp);
    
    // Deadline for current level = join date + cumulative weeks + deadline for this level
    const levelStartDate = new Date(joinDate.getTime() + totalWeeksToCurrentLevel * 7 * 24 * 60 * 60 * 1000);
    const deadlineDate = new Date(levelStartDate.getTime() + deadlineWeeks * 7 * 24 * 60 * 60 * 1000);
    
    const now = new Date();
    const remainingMs = deadlineDate.getTime() - now.getTime();
    const remainingDays = Math.max(0, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
    
    return {
      remainingDays,
      deadlineDate,
      isOverdue: remainingDays <= 0,
    };
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-48 w-full rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  // Calculate after stats is loaded
  const levelDeadline = calculateDeadlineFromJoinDate();

  const displayBadges = stats?.badges?.map((b, i) => ({
    id: b.id || String(i),
    name: b.name,
    description: b.description,
    icon: b.icon,
    rarity: b.rarity as "common" | "rare" | "epic" | "legendary",
  })) || [];

  const formatSource = (source: string) => {
    return source
      .split("_")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const activities = stats?.recentActivity?.map((e, i) => ({
    id: e.id || String(i),
    type: e.source === "tutorial" ? "tutorial_complete" as const : 
          e.source === "badge_unlock" ? "badge_unlock" as const : "xp_gain" as const,
    title: e.reason,
    description: `Via ${formatSource(e.source)}`,
    xpAmount: e.amount,
    timestamp: new Date(e.createdAt || Date.now()),
  })) || [];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Hero Section - XP and Rank Display */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Card className="overflow-visible bg-gradient-to-br from-primary/5 via-background to-chart-2/5">
          <CardContent className="p-8">
            <div className="flex flex-col lg:flex-row lg:items-center gap-8">
              {/* Level Display */}
              <div className="flex items-center gap-6">
                <motion.div
                  className="relative flex items-center justify-center"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-chart-2/20 rounded-full blur-xl" />
                  <div className="relative flex flex-col items-center justify-center h-28 w-28 rounded-full bg-gradient-to-br from-primary to-chart-2 text-primary-foreground">
                    <span className="text-4xl font-bold">{user.currentLevel}</span>
                    <span className="text-xs uppercase tracking-wider opacity-80">Level</span>
                  </div>
                </motion.div>
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">{careerTemplate?.name || user.titleLabel || "Employee"}</p>
                  <p className="text-2xl font-semibold">{user.displayName}</p>
                  <RankBadge 
                    rank={user.currentRank as Rank} 
                    level={user.currentLevel} 
                    size="lg"
                    displayName={getActualRankNameFromXp(user.totalXpLifetime || 0, careerTemplate, user.currentRank)}
                  />
                </div>
              </div>

              {/* Points Progress (for leveling) */}
              <div className="flex-1 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">Level Progress</h3>
                </div>
                {/* Points Progress Bar */}
                {(() => {
                  const currentXp = user.totalXpLifetime || 0;
                  // Use career template XP requirements if available (XP-based calculation)
                  const { levelStartXp, levelTargetXp } = getXpThresholdsForLevel(currentXp);
                  const xpInLevel = Math.max(currentXp - levelStartXp, 0);
                  const xpNeededForLevel = Math.max(levelTargetXp - levelStartXp, 1); // Guard against divide by zero
                  const progress = Math.min((xpInLevel / xpNeededForLevel) * 100, 100);
                  const remaining = Math.max(xpNeededForLevel - xpInLevel, 0);
                  
                  // Format deadline in months and days for readability
                  const formatDeadline = () => {
                    if (!levelDeadline) return "Max level reached";
                    if (levelDeadline.isOverdue) return "Overdue";
                    const days = levelDeadline.remainingDays;
                    const months = Math.floor(days / 30);
                    const remainingDays = days % 30;
                    
                    if (months > 0 && remainingDays > 0) {
                      return `${months} month${months > 1 ? 's' : ''}, ${remainingDays} day${remainingDays > 1 ? 's' : ''} remaining`;
                    } else if (months > 0) {
                      return `${months} month${months > 1 ? 's' : ''} remaining`;
                    } else {
                      return `${days} day${days !== 1 ? 's' : ''} remaining`;
                    }
                  };
                  
                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          <span>Time to complete</span>
                        </div>
                        <span className="font-medium">
                          {formatDeadline()}
                        </span>
                      </div>
                      <Progress value={progress} className="h-3" />
                      <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <span>{remaining > 0 ? `${remaining.toLocaleString()} XP needed` : "Ready for next level!"}</span>
                        <span>{xpInLevel.toLocaleString()} / {xpNeededForLevel.toLocaleString()} XP</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Quick Stats Grid */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        data-testid="stats-section"
      >
        <StatCard
          title="Lifetime Points"
          value={user.lifetimePoints || 0}
          subtitle="From manager awards"
          icon={Zap}
          color="primary"
        />
        <StatCard
          title="Lifetime XP"
          value={user.totalXpLifetime || 0}
          subtitle="From tutorials/skills"
          icon={Sparkles}
          color="warning"
        />
        <StatCard
          title="Tutorials Completed"
          value={stats?.tutorialsCompleted || 0}
          subtitle={`${stats?.tutorialsAvailable || 0} total available`}
          icon={BookOpen}
          color="info"
        />
        <StatCard
          title="Current Quest"
          value={stats?.tutorialsCompleted ? "In Progress" : "None"}
          subtitle={stats?.tutorialsCompleted ? "Keep going!" : "Start a tutorial"}
          icon={Target}
          color="success"
        />
      </motion.div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Quest Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="lg:col-span-2"
          data-testid="quest-section"
        >
          <Card className="overflow-visible">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                Active Quest
              </CardTitle>
              <Button variant="ghost" size="sm" className="gap-1" onClick={() => setLocation("/skill-tree")} data-testid="button-view-all-quests">
                View All <ChevronRight className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              {stats?.tutorialsAvailable && stats.tutorialsAvailable > 0 ? (
                <div className="p-4 rounded-lg border border-primary/20 bg-primary/5">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <h4 className="font-semibold text-lg">Start Your Journey</h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        Complete tutorials and unlock skills to earn XP and level up
                      </p>
                    </div>
                    <Badge variant="default" className="flex-shrink-0">
                      +XP
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>Progress</span>
                      <span className="font-medium">{stats?.tutorialsCompleted || 0}/{stats?.tutorialsAvailable || 0} tutorials</span>
                    </div>
                    <Progress value={stats?.tutorialsAvailable ? ((stats?.tutorialsCompleted || 0) / stats.tutorialsAvailable) * 100 : 0} className="h-2" />
                  </div>
                  <Button className="w-full mt-4" onClick={() => setLocation("/skill-tree")} data-testid="button-continue-quest">
                    Explore Skill Tree
                    <ChevronRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Target className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                  <p className="text-muted-foreground">No quests available yet.</p>
                  <p className="text-sm text-muted-foreground mt-1">Check back soon for new challenges!</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Badges Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          data-testid="badges-section"
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-amber-500" />
                My Badges
              </CardTitle>
            </CardHeader>
            <CardContent>
              {displayBadges.length > 0 ? (
                <>
                  <BadgeDisplay badges={displayBadges} size="lg" />
                  <p className="text-sm text-muted-foreground mt-4 text-center">
                    {displayBadges.length} badges earned
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No badges earned yet. Complete tutorials and quests to earn badges!
                </p>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Recent Activity */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.4 }}
        data-testid="activity-section"
      >
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-500" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityTimeline activities={activities} maxItems={5} />
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
