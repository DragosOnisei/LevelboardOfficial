import { useState } from "react";
import { motion } from "framer-motion";
import { 
  BarChart3, TrendingUp, Users, Award, Download,
  Calendar, Filter, ArrowUp, ArrowDown, Minus
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  PieChart as RechartsPie,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";
import type { Department, Team, User } from "@shared/schema";

// Modern gradient colors for rank distribution
const RANK_COLORS: Record<string, string> = {
  "Entry": "#94a3b8",
  "Junior": "#22d3ee",
  "Mid": "#3b82f6",
  "Senior": "#a855f7",
  "Lead": "#f59e0b",
  "Team Lead": "#10b981",
  "Manager": "#ec4899",
  "Senior Manager": "#8b5cf6",
  "Director": "#14b8a6",
  "Senior Director": "#f97316",
  "VP": "#6366f1",
  "COO": "#ef4444",
  "CFO": "#84cc16",
  "CTO": "#06b6d4",
  "CEO": "#fbbf24",
  "Chairman": "#f43f5e",
  "Board Member": "#64748b",
};

const engagementData = [
  { day: "Mon", active: 28, tutorials: 12, assignments: 5 },
  { day: "Tue", active: 32, tutorials: 18, assignments: 8 },
  { day: "Wed", active: 30, tutorials: 15, assignments: 6 },
  { day: "Thu", active: 34, tutorials: 20, assignments: 10 },
  { day: "Fri", active: 26, tutorials: 10, assignments: 4 },
];

const topPerformers = [
  { name: "Alex Chen", xp: 4350, change: 15, rank: "Junior L3" },
  { name: "Jordan Lee", xp: 3820, change: 12, rank: "Junior L2" },
  { name: "Taylor Swift", xp: 3540, change: -3, rank: "Mid L1" },
  { name: "Casey Brown", xp: 3210, change: 8, rank: "Junior L4" },
  { name: "Morgan Davis", xp: 2980, change: 0, rank: "Entry L5" },
];

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState("30d");
  const [selectedDept, setSelectedDept] = useState("all");

  const { data: departments = [], isLoading: depsLoading } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ["/api/teams"],
  });

  const { data: users = [], isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const isLoading = depsLoading || usersLoading;

  const employees = users.filter(u => u.role === "employee");
  const totalXp = employees.reduce((sum, u) => sum + (u.totalXpLifetime || 0), 0);
  const avgXp = employees.length > 0 ? Math.round(totalXp / employees.length) : 0;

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
            Organization Analytics
          </h1>
          <p className="text-muted-foreground">Insights across all departments and teams</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-[140px]" data-testid="select-time-range">
              <Calendar className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="1y">This year</SelectItem>
            </SelectContent>
          </Select>
          <Select value={selectedDept} onValueChange={setSelectedDept}>
            <SelectTrigger className="w-[180px]" data-testid="select-department">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {departments.map(d => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" className="gap-2" data-testid="button-export">
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total XP Generated</p>
                  <p className="text-2xl font-bold">{totalXp.toLocaleString()}</p>
                </div>
                <div className="p-3 rounded-lg bg-primary/10">
                  <TrendingUp className="h-5 w-5 text-primary" />
                </div>
              </div>
              <div className="flex items-center gap-1 mt-2 text-sm text-green-600">
                <ArrowUp className="h-4 w-4" />
                <span>24% from last month</span>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Active Users</p>
                  <p className="text-2xl font-bold">{employees.length}</p>
                </div>
                <div className="p-3 rounded-lg bg-blue-500/10">
                  <Users className="h-5 w-5 text-blue-500" />
                </div>
              </div>
              <div className="flex items-center gap-1 mt-2 text-sm text-green-600">
                <ArrowUp className="h-4 w-4" />
                <span>8% from last month</span>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Avg XP per User</p>
                  <p className="text-2xl font-bold">{avgXp.toLocaleString()}</p>
                </div>
                <div className="p-3 rounded-lg bg-purple-500/10">
                  <Award className="h-5 w-5 text-purple-500" />
                </div>
              </div>
              <div className="flex items-center gap-1 mt-2 text-sm text-green-600">
                <ArrowUp className="h-4 w-4" />
                <span>12% from last month</span>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Badges Earned</p>
                  <p className="text-2xl font-bold">156</p>
                </div>
                <div className="p-3 rounded-lg bg-amber-500/10">
                  <Award className="h-5 w-5 text-amber-500" />
                </div>
              </div>
              <div className="flex items-center gap-1 mt-2 text-sm text-green-600">
                <ArrowUp className="h-4 w-4" />
                <span>18% from last month</span>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="engagement" data-testid="tab-engagement">Engagement</TabsTrigger>
          <TabsTrigger value="leaderboard" data-testid="tab-leaderboard">Leaderboard</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Company-Wide Rank & Level Distribution */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  Company-Wide Rank & Level Distribution
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Overview of all employees across departments, ranks, and levels
                </p>
              </CardHeader>
              <CardContent>
                {(() => {
                  // Build distribution from actual user data
                  const rankLevelCounts: Record<string, { count: number; levels: Record<number, number> }> = {};
                  
                  users.forEach(user => {
                    const rank = user.currentRank || "Entry";
                    const level = user.currentLevel || 1;
                    
                    if (!rankLevelCounts[rank]) {
                      rankLevelCounts[rank] = { count: 0, levels: {} };
                    }
                    rankLevelCounts[rank].count++;
                    rankLevelCounts[rank].levels[level] = (rankLevelCounts[rank].levels[level] || 0) + 1;
                  });

                  // Convert to chart data sorted by count
                  const chartData = Object.entries(rankLevelCounts)
                    .map(([name, data]) => ({
                      name,
                      value: data.count,
                      levels: data.levels,
                      color: RANK_COLORS[name] || "#6b7280",
                    }))
                    .sort((a, b) => b.value - a.value);

                  const totalUsers = users.length;

                  return (
                    <div className="flex flex-col lg:flex-row gap-6">
                      {/* Pie Chart with glow effect */}
                      <div className="relative flex-shrink-0">
                        <div 
                          className="absolute inset-0 blur-2xl opacity-30"
                          style={{ 
                            background: `radial-gradient(circle, ${chartData[0]?.color || '#3b82f6'} 0%, transparent 70%)` 
                          }}
                        />
                        <ResponsiveContainer width={280} height={280}>
                          <RechartsPie>
                            <defs>
                              {chartData.map((entry, index) => (
                                <linearGradient key={`gradient-${index}`} id={`rankGradient-${index}`} x1="0" y1="0" x2="1" y2="1">
                                  <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                                  <stop offset="100%" stopColor={entry.color} stopOpacity={0.6} />
                                </linearGradient>
                              ))}
                            </defs>
                            <Pie
                              data={chartData}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              outerRadius={110}
                              innerRadius={70}
                              paddingAngle={2}
                              cornerRadius={4}
                              stroke="none"
                            >
                              {chartData.map((entry, index) => (
                                <Cell 
                                  key={`cell-${index}`} 
                                  fill={`url(#rankGradient-${index})`}
                                  style={{ filter: `drop-shadow(0 0 6px ${entry.color}40)` }}
                                />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "hsl(var(--card))",
                                border: "1px solid hsl(var(--border))",
                                borderRadius: "8px",
                                boxShadow: "0 4px 12px rgba(0,0,0,0.15)"
                              }}
                              formatter={(value: number, name: string) => [
                                `${value} users (${((value / totalUsers) * 100).toFixed(1)}%)`,
                                name
                              ]}
                            />
                          </RechartsPie>
                        </ResponsiveContainer>
                        {/* Center label */}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="text-center">
                            <div className="text-3xl font-bold">{totalUsers}</div>
                            <div className="text-xs text-muted-foreground">Total</div>
                          </div>
                        </div>
                      </div>

                      {/* Legend with level breakdown */}
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {chartData.map((rank) => (
                          <div 
                            key={rank.name}
                            className="p-3 rounded-lg border bg-card/50 hover-elevate"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <div 
                                  className="h-3 w-3 rounded-full"
                                  style={{ 
                                    backgroundColor: rank.color,
                                    boxShadow: `0 0 8px ${rank.color}60`
                                  }} 
                                />
                                <span className="font-medium">{rank.name}</span>
                              </div>
                              <Badge variant="secondary" className="text-xs">
                                {rank.value} user{rank.value !== 1 ? 's' : ''}
                              </Badge>
                            </div>
                            {/* Level breakdown */}
                            <div className="flex flex-wrap gap-1">
                              {Object.entries(rank.levels)
                                .sort(([a], [b]) => Number(a) - Number(b))
                                .map(([level, count]) => (
                                  <span 
                                    key={level}
                                    className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                                  >
                                    L{level}: {count}
                                  </span>
                                ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="engagement" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Weekly Engagement</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={engagementData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="day" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip />
                    <Bar dataKey="active" fill="#3b82f6" name="Active Users" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="tutorials" fill="#22c55e" name="Tutorials" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="assignments" fill="#a855f7" name="Assignments" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leaderboard" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Top Performers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {topPerformers.map((user, index) => (
                  <div 
                    key={user.name}
                    className="flex items-center justify-between p-4 rounded-lg border"
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        index === 0 ? "bg-amber-500 text-white" :
                        index === 1 ? "bg-slate-400 text-white" :
                        index === 2 ? "bg-amber-700 text-white" :
                        "bg-muted text-muted-foreground"
                      }`}>
                        {index + 1}
                      </div>
                      <div>
                        <p className="font-medium">{user.name}</p>
                        <p className="text-sm text-muted-foreground">{user.rank}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="font-bold">{user.xp.toLocaleString()} XP</p>
                        <div className={`flex items-center gap-1 text-sm ${
                          user.change > 0 ? "text-green-600" :
                          user.change < 0 ? "text-red-600" :
                          "text-muted-foreground"
                        }`}>
                          {user.change > 0 ? <ArrowUp className="h-3 w-3" /> :
                           user.change < 0 ? <ArrowDown className="h-3 w-3" /> :
                           <Minus className="h-3 w-3" />}
                          <span>{Math.abs(user.change)}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
