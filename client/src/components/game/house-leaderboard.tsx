import { useQuery } from "@tanstack/react-query";
import { Trophy, Users, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { HouseBadge, HOUSE_COLORS, HOUSE_ICONS } from "./house-badge";
import type { House } from "@shared/schema";

interface HouseLeaderboardEntry {
  house: House;
  totalPoints: number;
  memberCount: number;
}

interface HouseLeaderboardProps {
  roleScope?: "employee" | "manager";
  title?: string;
  embedded?: boolean;
}

export function HouseLeaderboard({ 
  roleScope = "employee", 
  title = "House Leaderboard",
  embedded = false 
}: HouseLeaderboardProps) {
  const { data: leaderboard = [], isLoading } = useQuery<HouseLeaderboardEntry[]>({
    queryKey: ["/api/houses/leaderboard", roleScope],
    queryFn: async () => {
      const res = await fetch(`/api/houses/leaderboard?roleScope=${roleScope}`);
      return res.json();
    },
  });

  const getRankBadge = (rank: number) => {
    switch (rank) {
      case 1:
        return (
          <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 border-yellow-500/30">
            <Trophy className="h-3 w-3 mr-1" />
            1st
          </Badge>
        );
      case 2:
        return (
          <Badge variant="secondary" className="bg-gray-400/20 text-gray-600 dark:text-gray-300 border-gray-400/30">
            2nd
          </Badge>
        );
      case 3:
        return (
          <Badge variant="secondary" className="bg-orange-600/20 text-orange-700 dark:text-orange-300 border-orange-600/30">
            3rd
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-muted-foreground">
            {rank}th
          </Badge>
        );
    }
  };

  const formatPoints = (points: number) => {
    if (points >= 1000000) {
      return `${(points / 1000000).toFixed(1)}M`;
    }
    if (points >= 1000) {
      return `${(points / 1000).toFixed(1)}K`;
    }
    return points.toString();
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 bg-muted/50 rounded-lg animate-pulse" />
          ))}
        </div>
      );
    }

    if (leaderboard.length === 0) {
      return (
        <div className="text-center py-8 text-muted-foreground">
          <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>No houses yet</p>
          <p className="text-sm">Create houses and assign members to start competing</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {leaderboard.map((entry, index) => {
          const rank = index + 1;
          const IconComponent = HOUSE_ICONS[entry.house.icon || "users"] || Users;
          const colorClass = HOUSE_COLORS[entry.house.color] || HOUSE_COLORS.blue;
          
          return (
            <div
              key={entry.house.id}
              className={`flex items-center justify-between p-3 rounded-lg border ${
                rank === 1 ? "bg-yellow-500/5 border-yellow-500/20" : "bg-muted/30"
              }`}
              data-testid={`house-leaderboard-entry-${entry.house.id}`}
            >
              <div className="flex items-center gap-3">
                {getRankBadge(rank)}
                <div className={`p-2 rounded-lg ${colorClass.split(" ")[0]}`}>
                  <IconComponent className={`h-4 w-4 ${colorClass.split(" ")[1]}`} />
                </div>
                <div>
                  <p className="font-medium">{entry.house.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {entry.memberCount} {entry.memberCount === 1 ? "member" : "members"}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-bold text-lg">{formatPoints(entry.totalPoints)}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
                  <TrendingUp className="h-3 w-3" />
                  points
                </p>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (embedded) {
    return renderContent();
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-yellow-500" />
          {title}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Points earned by house members
        </p>
      </CardHeader>
      <CardContent>
        {renderContent()}
      </CardContent>
    </Card>
  );
}

export function HouseLeaderboardCompact({ roleScope = "employee" }: { roleScope?: "employee" | "manager" }) {
  const { data: leaderboard = [], isLoading } = useQuery<HouseLeaderboardEntry[]>({
    queryKey: ["/api/houses/leaderboard", roleScope],
    queryFn: async () => {
      const res = await fetch(`/api/houses/leaderboard?roleScope=${roleScope}`);
      return res.json();
    },
  });

  if (isLoading || leaderboard.length === 0) {
    return null;
  }

  const leader = leaderboard[0];
  
  return (
    <div className="flex items-center gap-2 p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
      <Trophy className="h-4 w-4 text-yellow-500" />
      <HouseBadge house={leader.house} size="sm" />
      <span className="text-sm font-medium">{leader.totalPoints} pts</span>
    </div>
  );
}
