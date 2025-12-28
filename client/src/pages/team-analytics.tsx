import { useState } from "react";
import { motion } from "framer-motion";
import { 
  BarChart3, TrendingUp, Users, Award, Calendar,
  ArrowUp, ArrowDown, Target, Zap
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
} from "recharts";
import type { User } from "@shared/schema";

const dataByTimeRange = {
  "7d": {
    weeklyXp: [
      { week: "Day 1-2", xp: 850, tutorials: 4, assignments: 1 },
      { week: "Day 3-4", xp: 1100, tutorials: 6, assignments: 2 },
      { week: "Day 5-7", xp: 950, tutorials: 5, assignments: 1 },
    ],
    memberActivity: [
      { name: "Alex Chen", xpEarned: 320, tutorials: 2, assignments: 1, badges: 0 },
      { name: "Jordan Lee", xpEarned: 280, tutorials: 2, assignments: 0, badges: 1 },
      { name: "Casey Brown", xpEarned: 240, tutorials: 2, assignments: 1, badges: 0 },
      { name: "Morgan Davis", xpEarned: 180, tutorials: 1, assignments: 0, badges: 0 },
    ],
    dailyActivity: [
      { day: "Mon", active: 3, xp: 280 },
      { day: "Tue", active: 4, xp: 350 },
      { day: "Wed", active: 3, xp: 290 },
      { day: "Thu", active: 5, xp: 420 },
      { day: "Fri", active: 2, xp: 180 },
    ],
    stats: { totalXp: 2900, badgesThisMonth: 3, growth: 12 },
  },
  "30d": {
    weeklyXp: [
      { week: "Week 1", xp: 2450, tutorials: 12, assignments: 3 },
      { week: "Week 2", xp: 3200, tutorials: 18, assignments: 5 },
      { week: "Week 3", xp: 2890, tutorials: 14, assignments: 4 },
      { week: "Week 4", xp: 3650, tutorials: 22, assignments: 6 },
    ],
    memberActivity: [
      { name: "Alex Chen", xpEarned: 850, tutorials: 5, assignments: 2, badges: 1 },
      { name: "Jordan Lee", xpEarned: 720, tutorials: 4, assignments: 1, badges: 2 },
      { name: "Casey Brown", xpEarned: 680, tutorials: 6, assignments: 2, badges: 0 },
      { name: "Morgan Davis", xpEarned: 540, tutorials: 3, assignments: 1, badges: 1 },
    ],
    dailyActivity: [
      { day: "Mon", active: 4, xp: 320 },
      { day: "Tue", active: 5, xp: 480 },
      { day: "Wed", active: 4, xp: 390 },
      { day: "Thu", active: 6, xp: 560 },
      { day: "Fri", active: 3, xp: 280 },
    ],
    stats: { totalXp: 12190, badgesThisMonth: 8, growth: 18 },
  },
  "90d": {
    weeklyXp: [
      { week: "Month 1", xp: 8500, tutorials: 45, assignments: 12 },
      { week: "Month 2", xp: 9800, tutorials: 52, assignments: 15 },
      { week: "Month 3", xp: 11200, tutorials: 58, assignments: 18 },
    ],
    memberActivity: [
      { name: "Alex Chen", xpEarned: 2850, tutorials: 18, assignments: 8, badges: 4 },
      { name: "Jordan Lee", xpEarned: 2420, tutorials: 15, assignments: 6, badges: 3 },
      { name: "Casey Brown", xpEarned: 2180, tutorials: 20, assignments: 7, badges: 2 },
      { name: "Morgan Davis", xpEarned: 1940, tutorials: 12, assignments: 5, badges: 3 },
    ],
    dailyActivity: [
      { day: "Mon", active: 4, xp: 1280 },
      { day: "Tue", active: 5, xp: 1650 },
      { day: "Wed", active: 4, xp: 1420 },
      { day: "Thu", active: 5, xp: 1780 },
      { day: "Fri", active: 3, xp: 980 },
    ],
    stats: { totalXp: 29500, badgesThisMonth: 12, growth: 24 },
  },
};

export default function TeamAnalyticsPage() {
  const { user } = useAuth();
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d">("30d");

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const teamMembers = users.filter(u => u.teamId === user?.teamId && u.role === "employee");
  const currentData = dataByTimeRange[timeRange];
  const totalTeamXp = currentData.stats.totalXp;
  const avgXp = teamMembers.length > 0 ? Math.round(totalTeamXp / teamMembers.length) : 0;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            Team Analytics
          </h1>
          <p className="text-muted-foreground">Performance insights for your team</p>
        </div>
        <Select value={timeRange} onValueChange={(val) => setTimeRange(val as "7d" | "30d" | "90d")}>
          <SelectTrigger className="w-[180px]" data-testid="select-time-range">
            <Calendar className="h-4 w-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card data-testid="stat-team-members">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Team Members</p>
                  <p className="text-2xl font-bold" data-testid="text-team-count">{teamMembers.length}</p>
                </div>
                <div className="p-3 rounded-lg bg-blue-500/10">
                  <Users className="h-5 w-5 text-blue-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card data-testid="stat-total-xp">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Team XP</p>
                  <p className="text-2xl font-bold" data-testid="text-total-xp">{totalTeamXp.toLocaleString()}</p>
                </div>
                <div className="p-3 rounded-lg bg-primary/10">
                  <TrendingUp className="h-5 w-5 text-primary" />
                </div>
              </div>
              <div className="flex items-center gap-1 mt-2 text-sm text-green-600">
                <ArrowUp className="h-4 w-4" />
                <span>{currentData.stats.growth}% from previous period</span>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card data-testid="stat-avg-xp">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Avg XP per Member</p>
                  <p className="text-2xl font-bold" data-testid="text-avg-xp">{avgXp.toLocaleString()}</p>
                </div>
                <div className="p-3 rounded-lg bg-purple-500/10">
                  <Target className="h-5 w-5 text-purple-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card data-testid="stat-badges">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Badges This Period</p>
                  <p className="text-2xl font-bold">{currentData.stats.badgesThisMonth}</p>
                </div>
                <div className="p-3 rounded-lg bg-amber-500/10">
                  <Award className="h-5 w-5 text-amber-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="members" data-testid="tab-members">Member Breakdown</TabsTrigger>
          <TabsTrigger value="activity" data-testid="tab-activity">Daily Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{timeRange === "7d" ? "Daily" : timeRange === "30d" ? "Weekly" : "Monthly"} XP Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={currentData.weeklyXp}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="week" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="xp"
                      stroke="hsl(var(--primary))"
                      fill="hsl(var(--primary) / 0.2)"
                      name="XP Earned"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Tutorials Completed</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={currentData.weeklyXp}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="week" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip />
                      <Bar dataKey="tutorials" fill="#22c55e" radius={[4, 4, 0, 0]} name="Tutorials" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Assignments Passed</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={currentData.weeklyXp}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="week" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip />
                      <Bar dataKey="assignments" fill="#a855f7" radius={[4, 4, 0, 0]} name="Assignments" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="members" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Member Performance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {currentData.memberActivity.map((member, index) => (
                  <div 
                    key={member.name}
                    className="flex items-center justify-between p-4 rounded-lg border"
                    data-testid={`member-row-${index}`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-sm font-medium text-primary">
                          {member.name.split(" ").map(n => n[0]).join("")}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium">{member.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {member.tutorials} tutorials, {member.assignments} assignments
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="font-bold text-lg">{member.xpEarned.toLocaleString()}</p>
                        <p className="text-sm text-muted-foreground">XP earned</p>
                      </div>
                      {member.badges > 0 && (
                        <Badge variant="secondary" className="gap-1">
                          <Award className="h-3 w-3" />
                          {member.badges}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Daily Team Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={currentData.dailyActivity}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="day" className="text-xs" />
                    <YAxis yAxisId="left" className="text-xs" />
                    <YAxis yAxisId="right" orientation="right" className="text-xs" />
                    <Tooltip />
                    <Line yAxisId="left" type="monotone" dataKey="active" stroke="#3b82f6" name="Active Members" strokeWidth={2} />
                    <Line yAxisId="right" type="monotone" dataKey="xp" stroke="#22c55e" name="XP Earned" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
