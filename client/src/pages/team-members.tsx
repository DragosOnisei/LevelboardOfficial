import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Users, Search, UserPlus, Filter, Calendar
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { RankBadge } from "@/components/game/rank-badge";
import { BadgeDisplay } from "@/components/game/badge-display";
import type { User, Rank, Badge as BadgeType, UserBadge } from "@shared/schema";

function MemberBadges({ userId }: { userId: string }) {
  const { data: userBadges = [] } = useQuery<(UserBadge & { badge: BadgeType })[]>({
    queryKey: ["/api/users", userId, "badges"],
  });

  const badges = userBadges.map(ub => ({
    id: ub.badge.id,
    name: ub.badge.name,
    description: ub.badge.description,
    icon: ub.badge.icon,
    rarity: ub.badge.rarity as "common" | "rare" | "epic" | "legendary",
    earnedAt: ub.earnedAt ? new Date(ub.earnedAt) : undefined,
  }));

  if (badges.length === 0) {
    return <span className="text-xs text-muted-foreground">No badges yet</span>;
  }

  return <BadgeDisplay badges={badges} size="sm" maxDisplay={4} />;
}

export default function TeamMembersPage() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [rankFilter, setRankFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const teamMembers = users.filter(u => 
    (u.teamId === user?.teamId || user?.role === "owner") && 
    u.role === "employee"
  );

  const filteredMembers = teamMembers.filter(member => {
    const matchesSearch = member.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          member.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRank = rankFilter === "all" || member.currentRank === rankFilter;
    return matchesSearch && matchesRank;
  });

  const uniqueRanks = Array.from(new Set(teamMembers.map(m => m.currentRank)));

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-48" />)}
        </div>
      </div>
    );
  }

  const getXpProgress = (member: User) => {
    const xpForNextLevel = 500;
    return ((member.currentXp || 0) % xpForNextLevel) / xpForNextLevel * 100;
  };

  const getTenure = (startDate: Date | string | null | undefined) => {
    if (!startDate) return "New member";
    const start = new Date(startDate);
    const now = new Date();
    const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    
    if (years === 0) {
      return remainingMonths <= 1 ? "1 month" : `${remainingMonths} months`;
    }
    if (remainingMonths === 0) {
      return years === 1 ? "1 year" : `${years} years`;
    }
    const yearText = years === 1 ? "1 year" : `${years} years`;
    const monthText = remainingMonths === 1 ? "1 month" : `${remainingMonths} months`;
    return `${yearText} and ${monthText}`;
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            Team Members
          </h1>
          <p className="text-muted-foreground">
            {teamMembers.length} members in your team
          </p>
        </div>
        {user?.role === "manager" && (
          <Button className="gap-2" data-testid="button-invite-member">
            <UserPlus className="h-4 w-4" />
            Invite Member
          </Button>
        )}
      </motion.div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search team members..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-members"
          />
        </div>
        <Select value={rankFilter} onValueChange={setRankFilter}>
          <SelectTrigger className="w-[150px]" data-testid="select-rank-filter">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Rank" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Ranks</SelectItem>
            {uniqueRanks.map(rank => (
              <SelectItem key={rank} value={rank}>{rank}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredMembers.map((member, index) => {
          const initials = member.displayName
            .split(" ")
            .map(n => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2);

          return (
            <motion.div
              key={member.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="hover-elevate" data-testid={`member-card-${member.id}`}>
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                      <Avatar className="h-12 w-12">
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="font-medium">{member.displayName}</h3>
                        <p className="text-sm text-muted-foreground">{member.email}</p>
                      </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <RankBadge 
                        rank={member.currentRank as Rank} 
                        level={member.currentLevel}
                        size="sm"
                      />
                      <div className="text-right">
                        <p className="text-lg font-bold">{(member.currentXp || 0).toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">Current XP</p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Level Progress</span>
                        <span>{Math.round(getXpProgress(member))}%</span>
                      </div>
                      <Progress value={getXpProgress(member)} className="h-2" />
                    </div>

                    <div className="flex items-center gap-1 text-sm text-muted-foreground mb-3">
                      <Calendar className="h-4 w-4" />
                      <span>{getTenure(member.createdAt)}</span>
                    </div>

                    <MemberBadges userId={member.id} />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {filteredMembers.length === 0 && (
        <Card className="p-12 text-center">
          <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No team members found</h3>
          <p className="text-muted-foreground">
            {searchQuery || rankFilter !== "all" 
              ? "Try adjusting your search or filter criteria"
              : "Your team doesn't have any members yet"
            }
          </p>
        </Card>
      )}

      {filteredMembers.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Team Statistics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="text-center p-4 rounded-lg bg-muted/30">
                  <p className="text-2xl font-bold text-primary">{filteredMembers.length}</p>
                  <p className="text-sm text-muted-foreground">Members</p>
                </div>
                <div className="text-center p-4 rounded-lg bg-muted/30">
                  <p className="text-2xl font-bold text-primary">
                    {filteredMembers.reduce((sum, m) => sum + (m.currentXp || 0), 0).toLocaleString()}
                  </p>
                  <p className="text-sm text-muted-foreground">Total XP</p>
                </div>
                <div className="text-center p-4 rounded-lg bg-muted/30">
                  <p className="text-2xl font-bold text-primary">
                    {Math.round(filteredMembers.reduce((sum, m) => sum + (m.currentXp || 0), 0) / filteredMembers.length).toLocaleString()}
                  </p>
                  <p className="text-sm text-muted-foreground">Avg XP</p>
                </div>
                <div className="text-center p-4 rounded-lg bg-muted/30">
                  <p className="text-2xl font-bold text-primary">{uniqueRanks.length}</p>
                  <p className="text-sm text-muted-foreground">Rank Levels</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
