import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useSearch } from "wouter";
import { 
  Trophy, TrendingUp, Zap, ArrowLeft, Users
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import type { User } from "@shared/schema";

interface LeaderboardMember {
  id: string;
  displayName: string;
  avatar: string | null;
  currentRank: string;
  currentLevel: number;
  lifetimePoints: number;
  totalXpLifetime: number;
}

export default function TeamLeaderboardPage() {
  const { user } = useAuth();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const initialSort = params.get("sort") || "points";
  const [sortBy, setSortBy] = useState<"points" | "xp">(initialSort as "points" | "xp");

  const { data: leaderboard = [], isLoading } = useQuery<LeaderboardMember[]>({
    queryKey: ["/api/manager/leaderboard"],
    enabled: user?.role === "manager" || user?.role === "owner",
  });

  useEffect(() => {
    const newSort = params.get("sort");
    if (newSort === "points" || newSort === "xp") {
      setSortBy(newSort);
    }
  }, [searchString]);

  const sortedLeaderboard = [...leaderboard].sort((a, b) => {
    if (sortBy === "xp") {
      return (b.totalXpLifetime || 0) - (a.totalXpLifetime || 0);
    }
    return (b.lifetimePoints || 0) - (a.lifetimePoints || 0);
  });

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

  const getMedalStyle = (position: number, type: "points" | "xp") => {
    if (type === "points") {
      switch (position) {
        case 0: return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400";
        case 1: return "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300";
        case 2: return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
        default: return "bg-muted text-muted-foreground";
      }
    } else {
      switch (position) {
        case 0: return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
        case 1: return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
        case 2: return "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400";
        default: return "bg-muted text-muted-foreground";
      }
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between flex-wrap gap-4"
      >
        <div className="flex items-center gap-4">
          <Link href="/">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Trophy className="h-6 w-6 text-amber-500" />
              Team Leaderboard
            </h1>
            <p className="text-muted-foreground text-sm">
              View your team's performance rankings
            </p>
          </div>
        </div>
      </motion.div>

      <Tabs value={sortBy} onValueChange={(v) => setSortBy(v as "points" | "xp")}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="points" className="gap-2" data-testid="tab-points">
            <Zap className="h-4 w-4 text-amber-500" />
            House Points
          </TabsTrigger>
          <TabsTrigger value="xp" className="gap-2" data-testid="tab-xp">
            <TrendingUp className="h-4 w-4 text-green-500" />
            XP
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            {sortBy === "points" ? "House Points Rankings" : "XP Rankings"}
            <span className="text-sm font-normal text-muted-foreground ml-2">
              ({sortedLeaderboard.length} members)
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {sortedLeaderboard.length > 0 ? sortedLeaderboard.map((member, index) => (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Link
                  href={`/profile/${member.id}`}
                  className="flex items-center gap-4 p-4 rounded-lg bg-muted/30 hover-elevate cursor-pointer"
                  data-testid={`leaderboard-row-${member.id}`}
                >
                  <span className={`flex items-center justify-center h-8 w-8 rounded-full text-sm font-bold ${getMedalStyle(index, sortBy)}`}>
                    {index + 1}
                  </span>
                  <Avatar className="h-10 w-10">
                    {member.avatar && <AvatarImage src={member.avatar} alt={member.displayName} />}
                    <AvatarFallback className="text-sm">
                      {member.displayName?.split(" ").map(n => n[0]).join("") || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{member.displayName}</p>
                    <p className="text-sm text-muted-foreground">
                      {member.currentRank && member.currentRank !== "Entry" 
                        ? `${member.currentRank} L${member.currentLevel}` 
                        : `Level ${member.currentLevel}`}
                    </p>
                  </div>
                  <div className="text-right">
                    {sortBy === "points" ? (
                      <p className="font-semibold text-amber-600 dark:text-amber-400">
                        {(member.lifetimePoints || 0).toLocaleString()} Points
                      </p>
                    ) : (
                      <p className="font-semibold text-green-600 dark:text-green-400">
                        {(member.totalXpLifetime || 0).toLocaleString()} XP
                      </p>
                    )}
                  </div>
                </Link>
              </motion.div>
            )) : (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No team members found</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
