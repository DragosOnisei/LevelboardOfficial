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
import { RANK_XP_THRESHOLDS } from "@shared/schema";

interface DashboardStats {
  user: any;
  badges: BadgeType[];
  recentActivity: XpEvent[];
  tutorialsCompleted: number;
  tutorialsAvailable: number;
}

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: [`/api/dashboard/stats?role=employee`],
    enabled: !!user,
  });

  if (!user) return null;

  // Calculate deadline directly from user join date - no extra API call needed
  // Deadline pattern: L1→L2 (12 weeks), L2→L3 (8 weeks), L3→L4 (4 weeks), L4→L5 (4 weeks)
  const calculateDeadlineFromJoinDate = () => {
    const dashboardUser = stats?.user;
    if (!dashboardUser) return null;
    
    const currentLevel = dashboardUser.currentLevel || 1;
    const joinDate = dashboardUser.createdAt ? new Date(dashboardUser.createdAt) : new Date();
    
    // Deadline weeks based on level: L1→L2=12w, L2→L3=8w, L3→L4=4w, L4→L5=4w
    const deadlineWeeksByLevel: Record<number, number> = {
      1: 12, // 12 weeks to go from level 1 to 2
      2: 8,  // 8 weeks to go from level 2 to 3
      3: 4,  // 4 weeks to go from level 3 to 4
      4: 4,  // 4 weeks to go from level 4 to 5
      5: 0,  // Max level, no deadline
    };
    
    // Calculate cumulative weeks from start
    let totalWeeksToCurrentLevel = 0;
    for (let i = 1; i < currentLevel; i++) {
      totalWeeksToCurrentLevel += deadlineWeeksByLevel[i] || 0;
    }
    
    // Deadline for current level = join date + cumulative weeks + deadline for this level
    const deadlineWeeks = deadlineWeeksByLevel[currentLevel] || 0;
    if (deadlineWeeks === 0) return null; // Max level, no deadline
    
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
  console.log('DEBUG stats:', stats);
  console.log('DEBUG stats.user:', stats?.user);
  console.log('DEBUG stats.user.currentLevel:', stats?.user?.currentLevel);
  console.log('DEBUG stats.user.createdAt:', stats?.user?.createdAt);
  const levelDeadline = calculateDeadlineFromJoinDate();
  console.log('DEBUG levelDeadline:', levelDeadline);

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
                  <p className="text-sm text-muted-foreground">{user.titleLabel}</p>
                  <p className="text-2xl font-semibold">{user.displayName}</p>
                  <RankBadge 
                    rank={user.currentRank as Rank} 
                    level={user.currentLevel} 
                    size="lg" 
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
                  const rank = user.currentRank as Rank;
                  const level = user.currentLevel || 1;
                  const currentXp = user.totalXpLifetime || 0;
                  const thresholds = RANK_XP_THRESHOLDS[rank] || RANK_XP_THRESHOLDS.Entry;
                  const xpNeeded = thresholds[level] || thresholds[level - 1] || 100;
                  const progress = Math.min((currentXp / xpNeeded) * 100, 100);
                  const remaining = Math.max(xpNeeded - currentXp, 0);
                  
                  // Format deadline as months and days from levelDeadline (calculated from join date)
                  const formatDeadline = () => {
                    if (!levelDeadline) return "Max level reached";
                    if (levelDeadline.isOverdue) return "Overdue";
                    const days = levelDeadline.remainingDays;
                    const months = Math.floor(days / 30);
                    const remainingDaysInMonth = days % 30;
                    if (months > 0 && remainingDaysInMonth > 0) {
                      return `${months} month${months > 1 ? 's' : ''}, ${remainingDaysInMonth} day${remainingDaysInMonth > 1 ? 's' : ''} remaining`;
                    } else if (months > 0) {
                      return `${months} month${months > 1 ? 's' : ''} remaining`;
                    } else {
                      return `${remainingDaysInMonth} day${remainingDaysInMonth > 1 ? 's' : ''} remaining`;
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
                        <span>{currentXp.toLocaleString()} / {xpNeeded.toLocaleString()} XP</span>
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
