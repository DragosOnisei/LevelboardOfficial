import { useState } from "react";
import { motion } from "framer-motion";
import { 
  BarChart3, TrendingUp, Users, Award,
  Filter
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  ResponsiveContainer,
  PieChart as RechartsPie,
  Pie,
  Cell,
} from "recharts";
import type { Department, Team, User, CareerTemplate } from "@shared/schema";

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


export default function AnalyticsPage() {
  const [selectedDept, setSelectedDept] = useState("all");
  const [activeRankIndex, setActiveRankIndex] = useState<number | null>(null);

  const { data: departments = [], isLoading: depsLoading } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ["/api/teams"],
  });

  const { data: users = [], isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: careerTemplates = [] } = useQuery<CareerTemplate[]>({
    queryKey: ["/api/career-templates"],
  });

  // Helper to compute rank name from XP and career template
  const getDisplayRank = (user: User): string => {
    if (!user.careerPathId) return "";
    
    const template = careerTemplates.find(ct => ct.id === user.careerPathId);
    if (!template?.ranks || !Array.isArray(template.ranks) || template.ranks.length === 0) {
      return "";
    }
    
    const totalXp = user.totalXpLifetime || 0;
    let cumulativeXp = 0;
    
    for (const rank of template.ranks as Array<{ name: string; levels?: number }>) {
      const numLevels = rank.levels || 5;
      const xpForRank = numLevels * 100;
      
      if (totalXp < cumulativeXp + xpForRank) {
        return rank.name;
      }
      cumulativeXp += xpForRank;
    }
    
    // Maxed out - return last rank name
    const lastRank = template.ranks[template.ranks.length - 1] as { name: string };
    return lastRank?.name || "";
  };

  const isLoading = depsLoading || usersLoading;

  const employees = users.filter(u => u.role === "employee");
  const totalXp = employees.reduce((sum, u) => sum + (u.totalXpLifetime || 0), 0);
  const avgXp = employees.length > 0 ? Math.round(totalXp / employees.length) : 0;
  
  // Fetch user badges to calculate total earned
  const { data: userBadges = [] } = useQuery<Array<{ id: string }>>({
    queryKey: ["/api/user-badges/all"],
    enabled: !isLoading,
  });
  const totalBadges = userBadges.length;
  
  // Top performers sorted by XP
  const topPerformers = [...users]
    .filter(u => u.role === "employee")
    .sort((a, b) => (b.totalXpLifetime || 0) - (a.totalXpLifetime || 0))
    .slice(0, 5);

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
          <p className="text-muted-foreground">Insights across all departments and houses</p>
        </div>
        <div className="flex items-center gap-3">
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
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Badges Earned</p>
                  <p className="text-2xl font-bold">{totalBadges}</p>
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
          <TabsTrigger value="leaderboard" data-testid="tab-leaderboard">Leaderboard</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Company-Wide Rank & Level Distribution */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="overflow-visible">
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
                  // Build distribution from actual user data - compute ranks from career templates
                  // Exclude owners from analytics
                  const rankLevelCounts: Record<string, { count: number; levels: Record<number, number> }> = {};
                  const employeesOnly = users.filter(u => u.role !== "owner");
                  
                  employeesOnly.forEach(user => {
                    // Use computed rank from career template, fallback to stored rank (but never "Entry")
                    let rank = getDisplayRank(user);
                    if (!rank) {
                      rank = (user.currentRank && user.currentRank !== "Entry") ? user.currentRank : "Team Member";
                    }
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

                  const totalUsers = employeesOnly.length;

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
                              onMouseLeave={() => setActiveRankIndex(null)}
                            >
                              {chartData.map((entry, index) => (
                                <Cell 
                                  key={`cell-${index}`} 
                                  fill={`url(#rankGradient-${index})`}
                                  style={{ 
                                    filter: `drop-shadow(0 0 6px ${entry.color}40)`,
                                    opacity: activeRankIndex === null || activeRankIndex === index ? 1 : 0.4,
                                    cursor: 'pointer',
                                  }}
                                  onMouseEnter={() => setActiveRankIndex(index)}
                                />
                              ))}
                            </Pie>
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
                        {chartData.map((rank, index) => (
                          <div 
                            key={rank.name}
                            className={`p-3 rounded-lg border bg-card/50 transition-all duration-200 ${
                              activeRankIndex === index 
                                ? 'ring-2 ring-offset-2 ring-offset-background' 
                                : activeRankIndex !== null 
                                  ? 'opacity-50' 
                                  : 'hover-elevate'
                            }`}
                            style={activeRankIndex === index ? { 
                              borderColor: rank.color,
                              '--tw-ring-color': rank.color 
                            } as React.CSSProperties : undefined}
                            onMouseEnter={() => setActiveRankIndex(index)}
                            onMouseLeave={() => setActiveRankIndex(null)}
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

        
        <TabsContent value="leaderboard" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Top Performers</CardTitle>
            </CardHeader>
            <CardContent>
              {topPerformers.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No employees yet</p>
              ) : (
                <div className="space-y-4">
                  {topPerformers.map((user, index) => (
                    <div 
                      key={user.id}
                      className="flex items-center justify-between p-4 rounded-lg border"
                    >
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={user.avatar || undefined} alt={user.displayName || user.email} />
                            <AvatarFallback className="text-sm">
                              {(user.displayName || user.email || "?").slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold border-2 border-background ${
                            index === 0 ? "bg-amber-500 text-white" :
                            index === 1 ? "bg-slate-400 text-white" :
                            index === 2 ? "bg-amber-700 text-white" :
                            "bg-muted text-muted-foreground"
                          }`}>
                            {index + 1}
                          </div>
                        </div>
                        <div>
                          <p className="font-medium">{user.displayName || user.email}</p>
                          <p className="text-sm text-muted-foreground">{(() => {
                            const displayRank = getDisplayRank(user);
                            if (displayRank) return `${displayRank} L${user.currentLevel || 1}`;
                            if (user.currentRank && user.currentRank !== "Entry") return `${user.currentRank} L${user.currentLevel || 1}`;
                            return `Level ${user.currentLevel || 1}`;
                          })()}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{(user.totalXpLifetime || 0).toLocaleString()} XP</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
