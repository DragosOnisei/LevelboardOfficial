import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { 
  Trophy, Medal, Zap, ArrowUp, ArrowDown, Minus,
  Filter, ArrowLeft
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";

interface LeaderboardMember {
  id: string;
  displayName: string;
  avatar: string | null;
  currentRank: string;
  currentLevel: number;
  lifetimePoints: number;
  totalXpLifetime: number;
}

interface DashboardStats {
  leaderboard: LeaderboardMember[];
}

export default function HousePointsLeaderboardPage() {
  const { user } = useAuth();
  const [timeFilter, setTimeFilter] = useState("all-time");

  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['/api/dashboard/stats', 'manager', 'team-1'],
    queryFn: async () => {
      const response = await fetch('/api/dashboard/stats?role=manager&teamId=team-1');
      if (!response.ok) throw new Error('Failed to fetch stats');
      return response.json();
    },
    enabled: user?.role === "manager" || user?.role === "owner",
  });

  const leaderboard = stats?.leaderboard || [];

  const sortedLeaderboard = [...leaderboard].sort((a, b) => 
    (b.lifetimePoints || 0) - (a.lifetimePoints || 0)
  );

  const currentUserRank = sortedLeaderboard.findIndex(e => e.id === user?.id) + 1;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-10 w-64" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-20" />)}
        </div>
      </div>
    );
  }

  const getMedalColor = (position: number) => {
    switch (position) {
      case 1: return "text-amber-500";
      case 2: return "text-slate-400";
      case 3: return "text-amber-700";
      default: return "text-muted-foreground";
    }
  };

  const getPositionBg = (position: number) => {
    switch (position) {
      case 1: return "bg-amber-500/10 border-amber-500/30";
      case 2: return "bg-slate-400/10 border-slate-400/30";
      case 3: return "bg-amber-700/10 border-amber-700/30";
      default: return "";
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <Link href="/">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Zap className="h-6 w-6 text-amber-500" />
              House Points Leaderboard
            </h1>
            <p className="text-muted-foreground">See how your team ranks by house points</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={timeFilter} onValueChange={setTimeFilter}>
            <SelectTrigger className="w-[140px]" data-testid="select-time-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="this-week">This Week</SelectItem>
              <SelectItem value="this-month">This Month</SelectItem>
              <SelectItem value="all-time">All Time</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      {currentUserRank > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="bg-amber-500/5 border-amber-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="text-3xl font-bold text-amber-500">#{currentUserRank}</div>
                  <div>
                    <p className="font-medium">Your Position</p>
                    <p className="text-sm text-muted-foreground">
                      {sortedLeaderboard[currentUserRank - 1]?.lifetimePoints?.toLocaleString() || 0} Points total
                    </p>
                  </div>
                </div>
                <Badge variant="secondary" className="gap-1">
                  <Zap className="h-3 w-3" />
                  Keep earning!
                </Badge>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      <Tabs defaultValue="rankings" className="space-y-6">
        <TabsList>
          <TabsTrigger value="rankings" data-testid="tab-rankings">Rankings</TabsTrigger>
          <TabsTrigger value="top-performers" data-testid="tab-top-performers">Top Performers</TabsTrigger>
        </TabsList>

        <TabsContent value="rankings" className="space-y-3">
          {sortedLeaderboard.map((entry, index) => {
            const position = index + 1;
            const initials = entry.displayName?.split(" ").map(n => n[0]).join("").toUpperCase() || "?";
            const isCurrentUser = entry.id === user?.id;

            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Link href={`/profile/${entry.id}`} data-testid={`link-profile-${entry.id}`}>
                  <Card 
                    className={`${getPositionBg(position)} ${isCurrentUser ? "ring-2 ring-amber-500" : ""} cursor-pointer hover-elevate`}
                    data-testid={`leaderboard-row-${entry.id}`}
                  >
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 text-center">
                          {position <= 3 ? (
                            <Medal className={`h-6 w-6 mx-auto ${getMedalColor(position)}`} />
                          ) : (
                            <span className="text-lg font-bold text-muted-foreground">{position}</span>
                          )}
                        </div>
                        <Avatar className="h-10 w-10">
                          {entry.avatar && <AvatarImage src={entry.avatar} alt={entry.displayName} />}
                          <AvatarFallback className="bg-amber-500/10 text-amber-600 text-sm">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{entry.displayName}</p>
                            {isCurrentUser && (
                              <Badge variant="outline" className="text-xs">You</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {entry.currentRank && entry.currentRank !== "Entry" 
                              ? `${entry.currentRank} L${entry.currentLevel}` 
                              : `Level ${entry.currentLevel}`}
                          </p>
                        </div>
                      </div>
                      <div className="text-right min-w-[100px]">
                        <p className="font-bold text-lg text-amber-600 dark:text-amber-400">
                          {(entry.lifetimePoints || 0).toLocaleString()} Points
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                </Link>
              </motion.div>
            );
          })}

          {sortedLeaderboard.length === 0 && (
            <Card className="p-12 text-center">
              <Trophy className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No rankings yet</h3>
              <p className="text-muted-foreground">
                Team members will appear here as they earn house points
              </p>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="top-performers" className="space-y-6">
          {sortedLeaderboard.length >= 3 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {sortedLeaderboard.slice(0, 3).map((entry, index) => {
                const position = index + 1;
                const initials = entry.displayName?.split(" ").map(n => n[0]).join("").toUpperCase() || "?";
                
                return (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <Link href={`/profile/${entry.id}`}>
                      <Card className={`text-center p-6 hover-elevate cursor-pointer ${getPositionBg(position)}`}>
                        <Medal className={`h-10 w-10 mx-auto mb-3 ${getMedalColor(position)}`} />
                        <Avatar className="h-16 w-16 mx-auto mb-3">
                          {entry.avatar && <AvatarImage src={entry.avatar} alt={entry.displayName} />}
                          <AvatarFallback className="bg-amber-500/10 text-amber-600">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <h3 className="font-semibold">{entry.displayName}</h3>
                        <p className="text-sm text-muted-foreground mb-2">
                          {entry.currentRank && entry.currentRank !== "Entry" 
                            ? `${entry.currentRank} L${entry.currentLevel}` 
                            : `Level ${entry.currentLevel}`}
                        </p>
                        <p className="text-xl font-bold text-amber-600 dark:text-amber-400">
                          {(entry.lifetimePoints || 0).toLocaleString()} Points
                        </p>
                      </Card>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <Card className="p-12 text-center">
              <Trophy className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Not enough data</h3>
              <p className="text-muted-foreground">
                Need at least 3 team members to show top performers
              </p>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
