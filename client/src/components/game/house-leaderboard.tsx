import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trophy, Users, TrendingUp, ChevronDown, Crown, User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { HouseBadge, HOUSE_COLORS, HOUSE_ICONS } from "./house-badge";
import type { House, User as UserType } from "@shared/schema";

interface HouseLeaderboardEntry {
  house: House & { headOfHouseId?: string | null };
  totalPoints: number;
  memberCount: number;
}

interface HouseMember {
  id: string;
  houseId: string;
  userId: string;
  user: UserType | null;
}

interface HouseLeaderboardProps {
  roleScope?: "employee" | "manager";
  title?: string;
  embedded?: boolean;
}

// Subcomponent for each house entry with expandable members
function HouseEntryWithDropdown({ 
  entry, 
  rank, 
  getRankBadge, 
  formatPoints 
}: { 
  entry: HouseLeaderboardEntry; 
  rank: number; 
  getRankBadge: (rank: number) => JSX.Element;
  formatPoints: (points: number) => string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  
  const IconComponent = HOUSE_ICONS[entry.house.icon || "users"] || Users;
  const colorClass = HOUSE_COLORS[entry.house.color] || HOUSE_COLORS.blue;
  
  // Fetch members when expanded
  const { data: members = [], isLoading: membersLoading } = useQuery<HouseMember[]>({
    queryKey: ["/api/houses", entry.house.id, "members"],
    queryFn: async () => {
      const res = await fetch(`/api/houses/${entry.house.id}/members`);
      return res.json();
    },
    enabled: isOpen,
  });

  // Fetch head of house user if set via headOfHouseId
  const { data: headOfHouseFromId } = useQuery<UserType>({
    queryKey: ["/api/users", entry.house.headOfHouseId],
    queryFn: async () => {
      const res = await fetch(`/api/users/${entry.house.headOfHouseId}`);
      return res.json();
    },
    enabled: isOpen && !!entry.house.headOfHouseId,
  });

  // Check if any member has "Head of House" title (fallback if headOfHouseId not set)
  const headOfHouseFromTitle = members.find(m => m.user?.titleLabel === "Head of House")?.user;
  
  // Use headOfHouseId first, then fall back to titleLabel detection
  const headOfHouse = headOfHouseFromId || headOfHouseFromTitle;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <div
          className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors hover-elevate ${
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
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="font-bold text-lg">{formatPoints(entry.totalPoints)}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
                <TrendingUp className="h-3 w-3" />
                points
              </p>
            </div>
            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
          </div>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 ml-4 pl-4 border-l-2 border-muted space-y-2">
          {/* Head of House */}
          <div className="py-2">
            <p className="text-xs font-medium text-muted-foreground uppercase mb-2 flex items-center gap-1">
              <Crown className="h-3 w-3 text-amber-500" />
              Head of House
            </p>
            {headOfHouse ? (
              <div className="flex items-center gap-2 p-2 rounded-md bg-amber-500/10">
                <Avatar className="h-6 w-6">
                  <AvatarImage src={headOfHouse.avatar || undefined} />
                  <AvatarFallback className="text-xs">
                    {headOfHouse.displayName?.charAt(0) || "H"}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium">{headOfHouse.displayName}</span>
                <Badge variant="secondary" className="ml-auto text-xs">Head</Badge>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground italic">No head of house assigned</p>
            )}
          </div>
          
          {/* Staff Members */}
          {(() => {
            // Filter out the head of house from the members list
            const regularMembers = members.filter(m => 
              m.user?.id !== headOfHouse?.id && m.user?.titleLabel !== "Head of House"
            );
            return (
              <div className="py-2">
                <p className="text-xs font-medium text-muted-foreground uppercase mb-2 flex items-center gap-1">
                  <User className="h-3 w-3" />
                  Members ({regularMembers.length})
                </p>
                {membersLoading ? (
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-8 bg-muted/50 rounded animate-pulse" />
                    ))}
                  </div>
                ) : regularMembers.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic">No members assigned yet</p>
                ) : (
                  <div className="space-y-1">
                    {regularMembers.map((member) => (
                      <div key={member.id} className="flex items-center gap-2 p-2 rounded-md bg-muted/30">
                        <Avatar className="h-6 w-6">
                          <AvatarImage src={member.user?.avatar || undefined} />
                          <AvatarFallback className="text-xs">
                            {member.user?.displayName?.charAt(0) || "U"}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm">{member.user?.displayName || "Unknown"}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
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
        {leaderboard.map((entry, index) => (
          <HouseEntryWithDropdown
            key={entry.house.id}
            entry={entry}
            rank={index + 1}
            getRankBadge={getRankBadge}
            formatPoints={formatPoints}
          />
        ))}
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
          House Points earned by members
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
