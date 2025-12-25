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
import { RANK_POINT_THRESHOLDS } from "@shared/schema";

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
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary" className="gap-1">
                      <Zap className="h-3 w-3" />
                      {user.lifetimePoints?.toLocaleString() || 0} Lifetime Points
                    </Badge>
                    <Badge variant="outline" className="gap-1">
                      <Sparkles className="h-3 w-3" />
                      {user.totalXpLifetime?.toLocaleString() || 0} XP
                    </Badge>
                  </div>
                </div>
                {/* Points Progress Bar */}
                {(() => {
                  const rank = user.currentRank as Rank;
                  const level = user.currentLevel || 1;
                  const currentPoints = user.currentPoints || 0;
                  const thresholds = RANK_POINT_THRESHOLDS[rank] || RANK_POINT_THRESHOLDS.Entry;
                  const pointsNeeded = thresholds[level - 1] || 1000;
                  const progress = Math.min((currentPoints / pointsNeeded) * 100, 100);
                  const remaining = Math.max(pointsNeeded - currentPoints, 0);
                  
                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Points to next level</span>
                        <span className="font-medium">{currentPoints.toLocaleString()} / {pointsNeeded.toLocaleString()}</span>
                      </div>
                      <Progress value={progress} className="h-3" />
                      <p className="text-sm text-muted-foreground">
                        {remaining.toLocaleString()} more points needed from manager
                      </p>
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
      >
        <StatCard
          title="Lifetime Points"
          value={user.lifetimePoints || 0}
          subtitle="From manager awards"
          icon={Zap}
          color="primary"
        />
        <StatCard
          title="Badges Earned"
          value={displayBadges.length}
          subtitle="Keep collecting!"
          icon={Award}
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
          value="Color Master"
          subtitle="75% complete"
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
              <div className="p-4 rounded-lg border border-primary/20 bg-primary/5">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <h4 className="font-semibold text-lg">Become a Color Master</h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      Complete the Colorist skill tree to unlock advanced color grading techniques
                    </p>
                  </div>
                  <Badge variant="default" className="flex-shrink-0">
                    +500 XP
                  </Badge>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Progress</span>
                    <span className="font-medium">3/4 objectives</span>
                  </div>
                  <Progress value={75} className="h-2" />
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                    Complete Basic Tutorial
                  </Badge>
                  <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                    Pass Color Theory Quiz
                  </Badge>
                  <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                    Unlock 3 Skill Nodes
                  </Badge>
                  <Badge variant="outline">
                    Complete Advanced Tutorial
                  </Badge>
                </div>
                <Button className="w-full mt-4" onClick={() => setLocation("/skill-tree")} data-testid="button-continue-quest">
                  Continue Quest
                  <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Badges Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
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
