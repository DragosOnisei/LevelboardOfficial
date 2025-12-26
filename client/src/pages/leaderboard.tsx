import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { 
  Trophy, Medal, TrendingUp, ArrowUp, ArrowDown, Minus,
  Filter, Award, Star
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { useAuth } from "@/lib/auth-context";
import type { User } from "@shared/schema";

interface LeaderboardEntry {
  id: string;
  name: string;
  avatar: string | null;
  rank: string;
  level: number;
  xp: number;
  xpThisMonth: number;
  change: number;
  badges: number;
}

const seededRandom = (seed: string) => {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash % 100) / 100;
};

const generateLeaderboard = (users: User[], sortBy: string, timeFilter: string): LeaderboardEntry[] => {
  return users
    .filter(u => u.role === "employee")
    .map(u => {
      const totalXp = u.totalXpLifetime || 0;
      const xpMultiplier = timeFilter === "this-week" ? 0.15 : timeFilter === "this-month" ? 0.4 : 1;
      const displayXp = Math.floor(totalXp * xpMultiplier);
      
      const userSeed = u.id + timeFilter;
      const randomBadges = Math.floor(seededRandom(userSeed + "badges") * 5) + 1;
      const badgeMultiplier = timeFilter === "this-week" ? 0.3 : timeFilter === "this-month" ? 0.6 : 1;
      const displayBadges = Math.max(1, Math.floor(randomBadges * badgeMultiplier));
      
      const changeBase = Math.floor(seededRandom(userSeed + "change") * 21) - 10;
      
      return {
        id: u.id,
        name: u.displayName,
        avatar: u.avatar,
        rank: u.currentRank,
        level: u.currentLevel,
        xp: displayXp,
        xpThisMonth: Math.floor(displayXp * 0.3),
        change: changeBase,
        badges: displayBadges,
      };
    })
    .sort((a, b) => {
      if (sortBy === "badges") {
        if (b.badges !== a.badges) return b.badges - a.badges;
        return a.name.localeCompare(b.name);
      }
      return b.xp - a.xp;
    });
};

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [timeFilter, setTimeFilter] = useState("all-time");
  const [categoryFilter, setCategoryFilter] = useState("xp");

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const leaderboard = generateLeaderboard(users, categoryFilter, timeFilter);
  const currentUserRank = leaderboard.findIndex(e => e.id === user?.id) + 1;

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
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-500" />
            Leaderboard
          </h1>
          <p className="text-muted-foreground">See how you rank against your teammates</p>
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
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[130px]" data-testid="select-category-filter">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="xp">Total XP</SelectItem>
              <SelectItem value="badges">Badges</SelectItem>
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
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="text-3xl font-bold text-primary">#{currentUserRank}</div>
                  <div>
                    <p className="font-medium">Your Position</p>
                    <p className="text-sm text-muted-foreground">
                      {user?.totalXpLifetime?.toLocaleString() || 0} XP total
                    </p>
                  </div>
                </div>
                <Badge variant="secondary" className="gap-1">
                  <TrendingUp className="h-3 w-3" />
                  Keep going!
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
          {leaderboard.map((entry, index) => {
            const position = index + 1;
            const initials = entry.name.split(" ").map(n => n[0]).join("").toUpperCase();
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
                    className={`${getPositionBg(position)} ${isCurrentUser ? "ring-2 ring-primary" : ""} cursor-pointer hover-elevate`}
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
                          {entry.avatar && <AvatarImage src={entry.avatar} alt={entry.name} />}
                          <AvatarFallback className="bg-primary/10 text-primary text-sm">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{entry.name}</p>
                            {isCurrentUser && (
                              <Badge variant="outline" className="text-xs">You</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {entry.rank} L{entry.level}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        {entry.badges > 0 && (
                          <div className="flex items-center gap-1 text-sm">
                            <Award className="h-4 w-4 text-purple-500" />
                            <span>{entry.badges}</span>
                          </div>
                        )}
                        <div className="text-right min-w-[100px]">
                          <p className="font-bold text-lg">{entry.xp.toLocaleString()} XP</p>
                          <div className={`flex items-center gap-1 text-xs justify-end ${
                            entry.change > 0 ? "text-green-600" :
                            entry.change < 0 ? "text-red-600" :
                            "text-muted-foreground"
                          }`}>
                            {entry.change > 0 ? <ArrowUp className="h-3 w-3" /> :
                             entry.change < 0 ? <ArrowDown className="h-3 w-3" /> :
                             <Minus className="h-3 w-3" />}
                            <span>{Math.abs(entry.change)}% this month</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                </Link>
              </motion.div>
            );
          })}

          {leaderboard.length === 0 && (
            <Card className="p-12 text-center">
              <Trophy className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No rankings yet</h3>
              <p className="text-muted-foreground">
                Start earning XP to appear on the leaderboard!
              </p>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="top-performers" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {leaderboard.slice(0, 3).map((entry, index) => {
              const position = index + 1;
              const initials = entry.name.split(" ").map(n => n[0]).join("").toUpperCase();
              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className={`text-center ${getPositionBg(position)}`}>
                    <CardContent className="pt-6">
                      <Medal className={`h-10 w-10 mx-auto mb-3 ${getMedalColor(position)}`} />
                      <Avatar className="h-16 w-16 mx-auto mb-3">
                        {entry.avatar && <AvatarImage src={entry.avatar} alt={entry.name} />}
                        <AvatarFallback className="bg-primary/10 text-primary text-xl">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <h3 className="font-bold text-lg">{entry.name}</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        {entry.rank} L{entry.level}
                      </p>
                      <p className="text-2xl font-bold text-primary">
                        {entry.xp.toLocaleString()} XP
                      </p>
                      <div className="flex justify-center gap-3 mt-3">
                        <Badge variant="secondary" className="gap-1">
                          <Award className="h-3 w-3" />
                          {entry.badges} badges
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
