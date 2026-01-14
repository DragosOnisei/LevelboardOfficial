import { motion } from "framer-motion";
import { useLocation } from "wouter";
import { 
  Sparkles, BookOpen, Award, Target, ChevronRight, 
  TrendingUp, Zap, Clock, Route, Shield, Layers, Home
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
import { BadgeDisplay, createTitleBadge } from "@/components/game/badge-display";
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

// Helper to get total XP required for a rank
// Simple rule: Every level spans exactly 100 XP
// Total XP per rank = numLevels * 100 (500 XP for 5 levels)
function getTotalXpForRank(rankConfig: RankConfig): number {
  const numLevels = rankConfig.levels || 5;
  return numLevels * 100; // 500 XP for 5 levels
}

// Helper to get XP per level transition from a rank config - handles both old and new formats
// Simple rule: Every level requires exactly 100 XP
function getXpPerLevelArrayStatic(rankConfig: RankConfig, _rankIndex: number = 0): number[] {
  const numLevels = rankConfig.levels || 5;
  
  // Custom format: levelXpRequired array - if specified, use it
  if (rankConfig.levelXpRequired && rankConfig.levelXpRequired.length > 0) {
    return rankConfig.levelXpRequired.slice(0, numLevels);
  }
  
  // Default pattern: 100 XP per level (each level spans 100 XP)
  const result: number[] = [];
  for (let i = 0; i < numLevels; i++) {
    result.push(100);
  }
  return result;
}

// Gets the actual rank name from career template based on user's total XP
// Uses XP-based calculation to determine which rank the user is in
// Simple rule: Each rank has numLevels * 100 XP (500 XP for 5 levels)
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
    const xpForRank = getTotalXpForRank(rank); // 500 XP for 5 levels
    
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
  // rankIndex is required to apply correct XP pattern (200 only for first level-up in rank 0)
  const getXpPerLevelArray = (rankConfig: RankConfig, rankIndex: number): number[] => {
    return getXpPerLevelArrayStatic(rankConfig, rankIndex);
  };

  // Determines the user's rank index and level within that rank based on total XP
  // This is the central calculation that all other helpers should use
  // Simple rule: Each level spans 100 XP (L1: 0-99, L2: 100-199, etc.)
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
      const numLevels = rank.levels || 5;
      const xpPerLevel = 100; // Each level spans 100 XP
      
      // Check each level within this rank
      for (let li = 0; li < numLevels; li++) {
        const levelEndXp = cumulativeXp + xpPerLevel;
        if (totalXp < levelEndXp) {
          return { rankIndex: ri, level: li + 1 };
        }
        cumulativeXp = levelEndXp;
      }
    }
    
    // Maxed out all ranks - stay at last level of last rank
    const lastRankIndex = careerTemplate.ranks.length - 1;
    return { rankIndex: lastRankIndex, level: careerTemplate.ranks[lastRankIndex].levels || 5 };
  };

  // Helper to get XP thresholds for current level from career template
  // Returns { levelStartXp, levelTargetXp } for calculating progress
  // Simple rule: Each level spans 100 XP (L1: 0-99, L2: 100-199, etc.)
  const getXpThresholdsForLevel = (totalXp: number): { levelStartXp: number; levelTargetXp: number } => {
    if (careerTemplate?.ranks && Array.isArray(careerTemplate.ranks)) {
      const { rankIndex, level } = getRankAndLevelFromTotalXp(totalXp);
      
      if (rankIndex >= 0 && rankIndex < careerTemplate.ranks.length) {
        // Calculate cumulative XP for all previous ranks
        let cumulativeXp = 0;
        for (let i = 0; i < rankIndex; i++) {
          const prevRank = careerTemplate.ranks[i];
          const numLevels = prevRank.levels || 5;
          cumulativeXp += numLevels * 100; // 500 XP per 5-level rank
        }
        
        // Add XP for levels within current rank up to current level
        const levelStartXp = cumulativeXp + (level - 1) * 100;
        const levelTargetXp = levelStartXp + 100; // Each level spans 100 XP
        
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

  // Calculate deadline based on when user reached their current level
  // Uses currentLevelStartedAt from the stats API (server-provided promotion timestamp)
  const calculateLevelDeadline = () => {
    const userData = stats?.user;
    if (!userData) return null;
    
    const totalXp = userData.totalXpLifetime || 0;
    
    // Get deadline weeks from career template or use defaults (using XP-based calculation)
    const deadlineWeeks = getDeadlineWeeksForLevel(totalXp);
    if (deadlineWeeks === 0) return null; // Max level, no deadline
    
    // Use server-provided currentLevelStartedAt (from promotion event or join date)
    const levelStartDate = (stats as any)?.currentLevelStartedAt 
      ? new Date((stats as any).currentLevelStartedAt) 
      : new Date(userData.createdAt || Date.now());
    
    // Deadline = level start + deadline weeks for this level
    const deadlineDate = new Date(levelStartDate.getTime() + deadlineWeeks * 7 * 24 * 60 * 60 * 1000);
    
    const now = new Date();
    const remainingMs = deadlineDate.getTime() - now.getTime();
    const remainingDays = Math.max(0, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
    
    return {
      remainingDays,
      deadlineDate,
      isOverdue: remainingMs < 0,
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
  const levelDeadline = calculateLevelDeadline();

  // Create title badge if user has a leadership title
  const titleBadge = stats?.user?.titleLabel ? createTitleBadge(stats.user.titleLabel) : null;
  
  // Map rarity values from DB to display format
  const mapRarity = (rarity: string): "normal" | "rare" | "legendary" | "special" => {
    const rarityMap: Record<string, "normal" | "rare" | "legendary" | "special"> = {
      common: "normal",
      epic: "legendary",
      rare: "rare",
      legendary: "legendary",
      special: "special",
      normal: "normal",
    };
    return rarityMap[rarity] || "normal";
  };
  
  const displayBadges = [
    // Add title badge first if present
    ...(titleBadge ? [titleBadge] : []),
    // Then add regular badges
    ...(stats?.badges?.map((b, i) => ({
      id: b.id || String(i),
      name: b.name,
      description: b.description,
      icon: b.icon,
      rarity: mapRarity(b.rarity),
    })) || [])
  ];

  interface UnifiedActivity {
    id: string;
    type: 'xp' | 'points' | 'coins' | 'shift' | 'house';
    title: string;
    description: string;
    amount?: number;
    unit?: string;
    positive?: boolean;
    createdAt: Date | string | null;
  }

  const activities = (stats?.recentActivity as UnifiedActivity[] | undefined)?.map((e, i) => ({
    id: e.id || String(i),
    type: e.type,
    title: e.title,
    description: e.description,
    amount: e.amount,
    unit: e.unit,
    positive: e.positive !== false,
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
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold">Level Progress</h3>
              </div>
              {(() => {
                const currentXp = dashboardUser?.totalXpLifetime || user.totalXpLifetime || 0;
                const { levelStartXp, levelTargetXp } = getXpThresholdsForLevel(currentXp);
                const { rankIndex, level } = getRankAndLevelFromTotalXp(currentXp);
                
                // Calculate progress as percentage from level start to next level
                const xpInLevel = Math.max(currentXp - levelStartXp, 0);
                const xpRangeForLevel = Math.max(levelTargetXp - levelStartXp, 1);
                const progress = Math.min((xpInLevel / xpRangeForLevel) * 100, 100);
                
                // Get current and next level/rank info
                const currentRankConfig = careerTemplate?.ranks?.[rankIndex];
                const maxLevelInRank = currentRankConfig?.levels || 5;
                const totalRanks = careerTemplate?.ranks?.length || 1;
                const isMaxLevelInRank = level >= maxLevelInRank;
                const isLastRank = rankIndex >= totalRanks - 1;
                const isMaxLevel = isMaxLevelInRank && isLastRank;
                
                // Determine next milestone label - show progress within current level
                const getNextMilestone = (): string => {
                  if (isMaxLevel) return "Max level reached!";
                  
                  const xpNeededForNextLevel = levelTargetXp - currentXp;
                  
                  if (isMaxLevelInRank && !isLastRank) {
                    // At max level of current rank - next is Level 1 of next rank
                    const nextRankConfig = careerTemplate?.ranks?.[rankIndex + 1];
                    const nextRankName = nextRankConfig?.name || "Next Rank";
                    return `${xpInLevel} / ${xpRangeForLevel} XP toward ${nextRankName} L1 (need ${xpNeededForNextLevel} more)`;
                  }
                  
                  // Normal case - next level within current rank
                  return `${xpInLevel} / ${xpRangeForLevel} XP toward Level ${level + 1} (need ${xpNeededForNextLevel} more)`;
                };
                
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
                      <span>{getNextMilestone()}</span>
                    </div>
                  </div>
                );
              })()}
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
          value={dashboardUser?.lifetimePoints || user.lifetimePoints || 0}
          subtitle="From manager awards"
          icon={Zap}
          color="primary"
        />
        <StatCard
          title="Lifetime XP"
          value={dashboardUser?.totalXpLifetime || user.totalXpLifetime || 0}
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
          title="Total House Points"
          value={dashboardUser?.lifetimePoints || user.lifetimePoints || 0}
          subtitle="House competition score"
          icon={Target}
          color="success"
        />
      </motion.div>

      {/* Career Info Grid */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.15 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        data-testid="career-info-section"
      >
        <StatCard
          title="Career Path"
          value={careerTemplate?.name || user.titleLabel || "Not assigned"}
          subtitle={stats?.user?.departmentName || "Department"}
          icon={Route}
          color="primary"
        />
        <StatCard
          title="Rank"
          value={getActualRankNameFromXp(dashboardUser?.totalXpLifetime || user.totalXpLifetime || 0, careerTemplate, dashboardUser?.currentRank || user.currentRank)}
          subtitle={`${careerTemplate?.ranks?.length || 6} ranks total`}
          icon={Shield}
          color="warning"
        />
        <StatCard
          title="Level"
          value={`L${dashboardUser?.currentLevel || user.currentLevel}`}
          subtitle={`${(careerTemplate?.ranks?.[0]?.levels || 5)} levels per rank`}
          icon={Layers}
          color="info"
        />
        <StatCard
          title="House"
          value={stats?.user?.houseName || "Not assigned"}
          subtitle="Team competition"
          icon={Home}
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
