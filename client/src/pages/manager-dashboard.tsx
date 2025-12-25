import { useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { 
  Users, TrendingUp, Clock, CheckCircle, ChevronRight,
  BarChart3, Award, Gift, AlertCircle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatCard } from "@/components/game/stat-card";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { User, RewardRequest } from "@shared/schema";

// Demo data for charts - different datasets for different time ranges
const xpActivityData7Days = [
  { label: "Mon", xp: 450 },
  { label: "Tue", xp: 680 },
  { label: "Wed", xp: 520 },
  { label: "Thu", xp: 890 },
  { label: "Fri", xp: 750 },
  { label: "Sat", xp: 320 },
  { label: "Sun", xp: 180 },
];

const xpActivityData30Days = [
  { label: "Week 1", xp: 2850 },
  { label: "Week 2", xp: 3420 },
  { label: "Week 3", xp: 2980 },
  { label: "Week 4", xp: 3650 },
];

const xpActivityData90Days = [
  { label: "Oct", xp: 8500 },
  { label: "Nov", xp: 9200 },
  { label: "Dec", xp: 10800 },
];

const timeRangeLabels: Record<string, string> = {
  "7days": "Last 7 Days",
  "30days": "Last 30 Days",
  "90days": "Last 90 Days",
};

const getChartData = (range: string) => {
  switch (range) {
    case "7days": return xpActivityData7Days;
    case "30days": return xpActivityData30Days;
    case "90days": return xpActivityData90Days;
    default: return xpActivityData7Days;
  }
};

interface ManagerDashboardStats {
  user: User;
  teamMembers: number;
  activeMembers: number;
  teamXpThisMonth: number;
  pendingApprovals: number;
  leaderboard: User[];
  avgQualityScore: number;
}

export default function ManagerDashboard() {
  const { user } = useAuth();
  const [timeRange, setTimeRange] = useState("7days");
  const [selectedTeam, setSelectedTeam] = useState("team-1");

  const { data: stats, isLoading } = useQuery<ManagerDashboardStats>({
    queryKey: ['/api/dashboard/stats', 'manager', selectedTeam],
    queryFn: async () => {
      const response = await fetch(`/api/dashboard/stats?role=manager&teamId=${selectedTeam}`);
      if (!response.ok) throw new Error('Failed to fetch stats');
      return response.json();
    },
    enabled: !!user,
  });

  const { data: rewardRequests = [] } = useQuery<RewardRequest[]>({
    queryKey: [`/api/reward-requests?status=pending&teamId=${user?.teamId}`],
    enabled: !!user?.teamId,
  });

  if (!user) return null;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <div className="flex justify-between">
          <Skeleton className="h-10 w-48" />
          <div className="flex gap-3">
            <Skeleton className="h-10 w-36" />
            <Skeleton className="h-10 w-40" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-96 rounded-lg" />
          <Skeleton className="h-96 rounded-lg" />
        </div>
      </div>
    );
  }

  const leaderboard = stats?.leaderboard || [];
  const pendingApprovals = rewardRequests.filter(r => r.status === "pending");

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header with Filters */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold">Team Dashboard</h1>
          <p className="text-muted-foreground">Manage your team's performance and progress</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-36" data-testid="select-date-range">
              <SelectValue placeholder="Date range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7days">Last 7 days</SelectItem>
              <SelectItem value="30days">Last 30 days</SelectItem>
              <SelectItem value="90days">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Select value={selectedTeam} onValueChange={setSelectedTeam}>
            <SelectTrigger className="w-40" data-testid="select-team">
              <SelectValue placeholder="Select team" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="team-1">Video Editors</SelectItem>
              <SelectItem value="team-2">Motion Graphics</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      {/* KPI Cards Row */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <StatCard
          title="Team XP This Month"
          value={stats?.teamXpThisMonth?.toLocaleString() || "0"}
          icon={TrendingUp}
          trend={{ value: 18, positive: true }}
          color="primary"
        />
        <StatCard
          title="Pending Approvals"
          value={stats?.pendingApprovals || 0}
          subtitle="Requires action"
          icon={Clock}
          color="warning"
        />
        <StatCard
          title="Active Members"
          value={stats?.activeMembers || 0}
          subtitle={`Out of ${stats?.teamMembers || 0} total`}
          icon={Users}
          color="info"
        />
        <StatCard
          title="Avg Quality Score"
          value={stats?.avgQualityScore?.toFixed(1) || "0.0"}
          subtitle="Out of 5.0"
          icon={Award}
          color="success"
        />
      </motion.div>

      {/* Main Content - 2 Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Leaderboard */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Leaderboard
              </CardTitle>
              <Button variant="ghost" size="sm" className="gap-1">
                View All <ChevronRight className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {leaderboard.length > 0 ? leaderboard.map((member, index) => (
                  <Link
                    key={member.id}
                    href={`/profile/${member.id}`}
                    className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 hover-elevate cursor-pointer"
                    data-testid={`leaderboard-row-${member.id}`}
                  >
                    <span className={`flex items-center justify-center h-7 w-7 rounded-full text-sm font-bold ${
                      index === 0 ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" :
                      index === 1 ? "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300" :
                      index === 2 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" :
                      "bg-muted text-muted-foreground"
                    }`}>
                      {index + 1}
                    </span>
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="text-xs">
                        {member.displayName?.split(" ").map(n => n[0]).join("") || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{member.displayName}</p>
                      <p className="text-xs text-muted-foreground">
                        {member.currentRank} L{member.currentLevel}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">{member.currentXp?.toLocaleString()} XP</p>
                    </div>
                  </Link>
                )) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No team members found
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* XP Activity Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-500" />
                XP Activity ({timeRangeLabels[timeRange]})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={getChartData(timeRange)}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="label" 
                      className="text-xs fill-muted-foreground"
                      tick={{ fontSize: 12 }}
                    />
                    <YAxis 
                      className="text-xs fill-muted-foreground"
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="xp"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--primary))", strokeWidth: 2 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Pending Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              Pending Approvals
              <Badge variant="secondary">{pendingApprovals.length}</Badge>
            </CardTitle>
            <Button variant="ghost" size="sm" className="gap-1">
              View All <ChevronRight className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingApprovals.length > 0 ? pendingApprovals.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 p-4 rounded-lg border"
                  data-testid={`approval-item-${item.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded-lg ${
                      item.type === "level_up" ? "bg-purple-100 dark:bg-purple-900/30" : "bg-blue-100 dark:bg-blue-900/30"
                    }`}>
                      {item.type === "level_up" ? (
                        <Gift className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                      ) : (
                        <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{item.userId}</p>
                      <p className="text-sm text-muted-foreground">{item.type} request</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">{item.type}</Badge>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" data-testid={`button-deny-${item.id}`}>
                        Deny
                      </Button>
                      <Button size="sm" data-testid={`button-approve-${item.id}`}>
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Approve
                      </Button>
                    </div>
                  </div>
                </div>
              )) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No pending approvals
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Team Progress Overview */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-blue-500" />
              Team Progress Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {leaderboard.slice(0, 3).map((member) => (
                <div
                  key={member.id}
                  className="p-4 rounded-lg border space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback>
                        {member.displayName?.split(" ").map(n => n[0]).join("") || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{member.displayName}</p>
                      <p className="text-sm text-muted-foreground">
                        {member.currentRank} Level {member.currentLevel}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Level Progress</span>
                      <span className="font-medium">68%</span>
                    </div>
                    <Progress value={68} className="h-2" />
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">XP Total</span>
                    <span className="font-medium">{member.currentXp?.toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
