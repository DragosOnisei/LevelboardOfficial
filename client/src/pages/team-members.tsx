import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Users, Search, UserPlus, Filter, Calendar, Plus, Minus, Star, AlertCircle, Home, Settings2, Award, Check,
  Trophy, Medal, Zap, Target, Heart, Flame, Crown, Shield, Sparkles, Gift, Clock, BookOpen, Edit
} from "lucide-react";
import { format, subDays } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { RankBadge } from "@/components/game/rank-badge";
import { BadgeDisplay } from "@/components/game/badge-display";
import { HouseBadge, HouseColorDot } from "@/components/game/house-badge";
import { ManageHousesList, AssignHouseDialog } from "@/components/game/house-management";
import type { User, Rank, Badge as BadgeType, UserBadge, House, CareerTemplate } from "@shared/schema";

function MemberBadges({ userId }: { userId: string }) {
  const { data: userBadges = [] } = useQuery<(UserBadge & { badge: BadgeType })[]>({
    queryKey: ["/api/users", userId, "badges"],
  });

  const badges = userBadges.map(ub => ({
    id: ub.badge.id,
    name: ub.badge.name,
    description: ub.badge.description,
    icon: ub.badge.icon,
    rarity: ub.badge.rarity as "normal" | "rare" | "legendary" | "special",
    earnedAt: ub.earnedAt ? new Date(ub.earnedAt) : undefined,
  }));

  if (badges.length === 0) {
    return <span className="text-xs text-muted-foreground">No badges yet</span>;
  }

  return <BadgeDisplay badges={badges} size="sm" />;
}

export default function TeamMembersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [rankFilter, setRankFilter] = useState("all");
  const [houseFilter, setHouseFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [pointsDialogOpen, setPointsDialogOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<User | null>(null);
  const [pointAmount, setPointAmount] = useState(10);
  const [pointReason, setPointReason] = useState("");
  const [isDeducting, setIsDeducting] = useState(false);
  const [assignHouseDialogOpen, setAssignHouseDialogOpen] = useState(false);
  const [memberForHouse, setMemberForHouse] = useState<User | null>(null);
  const [awardTab, setAwardTab] = useState<"points" | "badges">("points");
  const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null);
  const [badgeReason, setBadgeReason] = useState("");
  const [createBadgeDialogOpen, setCreateBadgeDialogOpen] = useState(false);
  const [newBadgeName, setNewBadgeName] = useState("");
  const [newBadgeDescription, setNewBadgeDescription] = useState("");
  const [newBadgeIcon, setNewBadgeIcon] = useState("award");
  
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteCareerPathId, setInviteCareerPathId] = useState<string>("");
  const [inviteRank, setInviteRank] = useState<string>("Entry");
  const [inviteLevel, setInviteLevel] = useState(1);
  const [inviteHouseId, setInviteHouseId] = useState<string>("");

  const [manageShiftsDialogOpen, setManageShiftsDialogOpen] = useState(false);
  const [memberForShifts, setMemberForShifts] = useState<User | null>(null);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [editStartTime, setEditStartTime] = useState("");
  const [editEndTime, setEditEndTime] = useState("");

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: houses = [] } = useQuery<House[]>({
    queryKey: ["/api/houses", "employee"],
    queryFn: async () => {
      const res = await fetch("/api/houses?roleScope=employee");
      return res.json();
    },
  });

  const { data: memberHouses = {}, isLoading: isLoadingHouses } = useQuery<Record<string, House>>({
    queryKey: ["/api/houses", "member-houses", users],
    queryFn: async () => {
      if (users.length === 0) return {};
      const res = await fetch("/api/houses/batch-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userIds: users.map(u => u.id),
          roleScope: "employee",
        }),
      });
      return res.json();
    },
    enabled: users.length > 0,
  });

  const { data: careerTemplates = [] } = useQuery<CareerTemplate[]>({
    queryKey: ["/api/career-templates"],
  });

  const activeCareerTemplates = careerTemplates.filter(t => t.status === "active");

  interface RankConfig {
    name: string;
    levels: number;
    xpPerLevel: number;
    xpToRankUp: number;
    levelUpBonus: string;
    salaryRaisePercent: number;
    color: string;
  }

  const selectedCareerTemplate = careerTemplates.find(t => t.id === inviteCareerPathId);
  const careerPathRanks: RankConfig[] = selectedCareerTemplate 
    ? (Array.isArray(selectedCareerTemplate.ranks) ? selectedCareerTemplate.ranks as RankConfig[] : [])
    : [];

  const { data: dailyLimit, refetch: refetchDailyLimit } = useQuery<{ dailyGiven: number; dailyLimit: number; remainingLimit: number }>({
    queryKey: ["/api/managers", user?.id, "daily-points", isDeducting ? "deduct" : "award"],
    queryFn: async () => {
      const res = await fetch(`/api/managers/${user?.id}/daily-points?type=${isDeducting ? "deduct" : "award"}`);
      return res.json();
    },
    enabled: !!user?.id && (user?.role === "manager" || user?.role === "owner"),
  });

  const { data: awardableBadges = [] } = useQuery<BadgeType[]>({
    queryKey: ["/api/badges/awardable"],
    enabled: !!user?.id && (user?.role === "manager" || user?.role === "owner"),
  });

  interface ShiftSession {
    id: string;
    userId: string;
    sessionDate: string;
    shiftStartAt: string;
    shiftEndAt: string | null;
    totalBreakSeconds: number;
    overtimeSeconds: number;
    deficitSeconds: number;
    status: "active" | "on_break" | "completed";
  }

  const { data: memberShifts = [], refetch: refetchMemberShifts } = useQuery<ShiftSession[]>({
    queryKey: ["/api/shifts/user", memberForShifts?.id, "history"],
    queryFn: async () => {
      if (!memberForShifts?.id) return [];
      const res = await fetch(`/api/shifts/user/${memberForShifts.id}/history`);
      if (!res.ok) return [];
      const data = await res.json();
      return data.shifts || [];
    },
    enabled: !!memberForShifts?.id && manageShiftsDialogOpen,
  });

  const sevenDaysAgo = subDays(new Date(), 7);
  const recentShifts = memberShifts.filter(shift => {
    const shiftDate = new Date(shift.shiftStartAt);
    return shiftDate >= sevenDaysAgo;
  });

  const updateShiftMutation = useMutation({
    mutationFn: async ({ shiftId, shiftStartAt, shiftEndAt }: { shiftId: string; shiftStartAt: string; shiftEndAt: string | null }) => {
      const res = await apiRequest("PATCH", `/api/shifts/${shiftId}`, {
        shiftStartAt,
        shiftEndAt,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts/user", memberForShifts?.id, "history"] });
      refetchMemberShifts();
      setEditingShiftId(null);
      setEditStartTime("");
      setEditEndTime("");
      toast({
        title: "Shift Updated",
        description: `Successfully updated shift times for ${memberForShifts?.displayName}`,
      });
    },
    onError: (error: any) => {
      let errorMessage = "Failed to update shift. Please try again.";
      try {
        if (error?.message) {
          const parsed = JSON.parse(error.message);
          errorMessage = parsed.error || errorMessage;
        }
      } catch {
        if (typeof error?.message === 'string') {
          errorMessage = error.message;
        }
      }
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const awardPointsMutation = useMutation({
    mutationFn: async ({ userId, amount, reason }: { userId: string; amount: number; reason: string }) => {
      const res = await apiRequest("POST", `/api/users/${userId}/award-points`, {
        amount: isDeducting ? -Math.abs(amount) : Math.abs(amount),
        reason,
        managerId: user?.id,
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/managers", user?.id, "daily-points", "award"] });
      queryClient.invalidateQueries({ queryKey: ["/api/managers", user?.id, "daily-points", "deduct"] });
      queryClient.invalidateQueries({ queryKey: ["/api/houses/leaderboard"] });
      setPointsDialogOpen(false);
      setPointAmount(10);
      setPointReason("");
      
      if (data.requiresApproval) {
        toast({
          title: "Approval Required",
          description: data.message,
        });
      } else {
        toast({
          title: isDeducting ? "Points Deducted" : "Points Awarded",
          description: `Successfully ${isDeducting ? 'deducted' : 'awarded'} ${pointAmount} points to ${selectedMember?.displayName}`,
        });
      }
    },
    onError: (error: any) => {
      let errorMessage = "Failed to process points. Please try again.";
      try {
        if (error?.message) {
          const parsed = JSON.parse(error.message);
          errorMessage = parsed.error || errorMessage;
        }
      } catch {
        if (typeof error?.message === 'string') {
          errorMessage = error.message;
        }
      }
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const awardBadgeMutation = useMutation({
    mutationFn: async ({ userId, badgeId, reason }: { userId: string; badgeId: string; reason: string }) => {
      const res = await apiRequest("POST", `/api/users/${userId}/badges`, {
        badgeId,
        awardedBy: user?.id,
        reason,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", selectedMember?.id, "badges"] });
      setPointsDialogOpen(false);
      setSelectedBadgeId(null);
      setBadgeReason("");
      toast({
        title: "Badge Awarded",
        description: `Successfully awarded badge to ${selectedMember?.displayName}`,
      });
    },
    onError: (error: any) => {
      let errorMessage = "Failed to award badge. Please try again.";
      try {
        if (error?.message) {
          const parsed = JSON.parse(error.message);
          errorMessage = parsed.error || errorMessage;
        }
      } catch {
        if (typeof error?.message === 'string') {
          errorMessage = error.message;
        }
      }
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const createBadgeMutation = useMutation({
    mutationFn: async ({ name, description, icon }: { name: string; description: string; icon: string }) => {
      const res = await apiRequest("POST", "/api/badges", {
        name,
        description,
        icon,
        createdBy: user?.id,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/badges/awardable"] });
      setCreateBadgeDialogOpen(false);
      setNewBadgeName("");
      setNewBadgeDescription("");
      setNewBadgeIcon("award");
      toast({
        title: "Badge Created",
        description: "Your special badge has been created and is ready to award",
      });
    },
    onError: (error: any) => {
      let errorMessage = "Failed to create badge. Please try again.";
      try {
        if (error?.message) {
          const parsed = JSON.parse(error.message);
          errorMessage = parsed.error || errorMessage;
        }
      } catch {
        if (typeof error?.message === 'string') {
          errorMessage = error.message;
        }
      }
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const inviteMemberMutation = useMutation({
    mutationFn: async ({ email, name, rank, level, houseId, careerPathId }: { email: string; name: string; rank: string; level: number; houseId?: string; careerPathId?: string }) => {
      const res = await apiRequest("POST", "/api/users/invite", {
        email,
        displayName: name,
        currentRank: rank,
        currentLevel: level,
        houseId: houseId || null,
        careerPathId: careerPathId || null,
        teamId: user?.teamId,
        invitedBy: user?.id,
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setInviteDialogOpen(false);
      setInviteEmail("");
      setInviteName("");
      setInviteCareerPathId("");
      setInviteRank("Entry");
      setInviteLevel(1);
      setInviteHouseId("");
      toast({
        title: "Invitation Sent",
        description: `An invitation has been sent to ${data.email}`,
      });
    },
    onError: (error: any) => {
      let errorMessage = "Failed to send invitation. Please try again.";
      try {
        if (error?.message) {
          const parsed = JSON.parse(error.message);
          errorMessage = parsed.error || errorMessage;
        }
      } catch {
        if (typeof error?.message === 'string') {
          errorMessage = error.message;
        }
      }
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleOpenPointsDialog = (member: User, deduct: boolean) => {
    setSelectedMember(member);
    setIsDeducting(deduct);
    setPointAmount(10);
    setPointReason("");
    setPointsDialogOpen(true);
  };

  const handleSubmitPoints = () => {
    if (!selectedMember || !pointReason.trim()) {
      toast({
        title: "Missing reason",
        description: "Please provide a reason for the point adjustment.",
        variant: "destructive",
      });
      return;
    }
    awardPointsMutation.mutate({
      userId: selectedMember.id,
      amount: pointAmount,
      reason: pointReason,
    });
  };

  const teamMembers = users.filter(u => 
    (u.teamId === user?.teamId || user?.role === "owner") && 
    u.role === "employee"
  );

  const filteredMembers = teamMembers.filter(member => {
    const matchesSearch = member.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          member.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRank = rankFilter === "all" || member.currentRank === rankFilter;
    const memberHouse = memberHouses[member.id];
    const matchesHouse = houseFilter === "all" || 
                         (houseFilter === "none" && !memberHouse) ||
                         (memberHouse && memberHouse.id === houseFilter);
    return matchesSearch && matchesRank && matchesHouse;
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
    return ((member.totalXpLifetime || 0) % xpForNextLevel) / xpForNextLevel * 100;
  };

  const getTenure = (startDate: Date | string | null | undefined) => {
    if (!startDate) return "New member";
    const start = new Date(startDate);
    const now = new Date();
    
    // Calculate days difference
    const diffTime = now.getTime() - start.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    // Less than a month - show days
    if (diffDays < 30) {
      if (diffDays === 0) return "Today";
      if (diffDays === 1) return "1 day";
      return `${diffDays} days`;
    }
    
    const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    
    if (years === 0) {
      return remainingMonths === 1 ? "1 month" : `${remainingMonths} months`;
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
        <div className="flex items-center gap-2">
          {user?.role === "manager" && (
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" className="gap-2" data-testid="button-manage-houses">
                  <Home className="h-4 w-4" />
                  Manage Houses
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>House Management</SheetTitle>
                </SheetHeader>
                <div className="mt-6">
                  <ManageHousesList roleScope="employee" createdBy={user?.id || ""} />
                </div>
              </SheetContent>
            </Sheet>
          )}
          {user?.role === "manager" && (
            <Button 
              className="gap-2" 
              data-testid="button-invite-member"
              onClick={() => setInviteDialogOpen(true)}
            >
              <UserPlus className="h-4 w-4" />
              Invite Member
            </Button>
          )}
        </div>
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
        <Select value={houseFilter} onValueChange={setHouseFilter}>
          <SelectTrigger className="w-[170px]" data-testid="select-house-filter">
            <Home className="h-4 w-4 mr-2" />
            <SelectValue placeholder="House" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Houses</SelectItem>
            {houses.map(house => (
              <SelectItem key={house.id} value={house.id}>
                <div className="flex items-center gap-2">
                  <HouseColorDot color={house.color} />
                  {house.name}
                </div>
              </SelectItem>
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
                  <div className="mb-4">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-12 w-12">
                        {member.avatar && <AvatarImage src={member.avatar} alt={member.displayName} />}
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium">{member.displayName}</h3>
                      </div>
                    </div>
                    {memberHouses[member.id] && (
                      <div className="mt-2 flex justify-center">
                        <HouseBadge house={memberHouses[member.id]} size="sm" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-primary">
                          {careerTemplates.find(t => t.id === member.careerPathId)?.name || "Unassigned"}
                        </p>
                        <RankBadge 
                          rank={member.currentRank as Rank} 
                          level={member.currentLevel}
                          size="sm"
                        />
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold">{(member.totalXpLifetime || 0).toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">Career XP</p>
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

                    {(user?.role === "manager" || user?.role === "owner") && (
                      <div className="space-y-2 pt-2 border-t">
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="flex-1 gap-1"
                            onClick={() => handleOpenPointsDialog(member, false)}
                            data-testid={`button-award-points-${member.id}`}
                          >
                            <Plus className="h-3 w-3" />
                            Award
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="flex-1 gap-1"
                            onClick={() => handleOpenPointsDialog(member, true)}
                            data-testid={`button-deduct-points-${member.id}`}
                          >
                            <Minus className="h-3 w-3" />
                            Deduct
                          </Button>
                        </div>
                        <Button 
                          size="sm" 
                          variant="secondary"
                          className="w-full gap-1 bg-cyan-600 hover:bg-cyan-700 text-white dark:bg-cyan-700 dark:hover:bg-cyan-600"
                          onClick={() => {
                            setMemberForHouse(member);
                            setAssignHouseDialogOpen(true);
                          }}
                          data-testid={`button-assign-house-${member.id}`}
                        >
                          <Home className="h-3 w-3" />
                          {memberHouses[member.id] ? "Change the House" : "Assign to a House"}
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          className="w-full gap-1"
                          onClick={() => {
                            setMemberForShifts(member);
                            setManageShiftsDialogOpen(true);
                          }}
                          data-testid={`button-manage-shifts-${member.id}`}
                        >
                          <Clock className="h-3 w-3" />
                          Manage Shifts
                        </Button>
                      </div>
                    )}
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
                    {filteredMembers.reduce((sum, m) => sum + (m.totalXpLifetime || 0), 0).toLocaleString()}
                  </p>
                  <p className="text-sm text-muted-foreground">Total XP</p>
                </div>
                <div className="text-center p-4 rounded-lg bg-muted/30">
                  <p className="text-2xl font-bold text-primary">
                    {Math.round(filteredMembers.reduce((sum, m) => sum + (m.totalXpLifetime || 0), 0) / filteredMembers.length).toLocaleString()}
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

      <Dialog open={pointsDialogOpen} onOpenChange={setPointsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {isDeducting ? (
                <Minus className="h-5 w-5 text-destructive" />
              ) : (
                <Award className="h-5 w-5 text-primary" />
              )}
              {isDeducting ? "Deduct House Points" : `Award ${selectedMember?.displayName}`}
            </DialogTitle>
            <DialogDescription>
              {isDeducting 
                ? `Deduct House Points from ${selectedMember?.displayName}`
                : "Award House Points or badges to recognize achievements"
              }
            </DialogDescription>
          </DialogHeader>

          {!isDeducting && (
            <Tabs value={awardTab} onValueChange={(v) => setAwardTab(v as "points" | "badges")}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="points" data-testid="tab-points">
                  <Star className="h-4 w-4 mr-2" />
                  House Points
                </TabsTrigger>
                <TabsTrigger value="badges" data-testid="tab-badges">
                  <Award className="h-4 w-4 mr-2" />
                  Badges
                </TabsTrigger>
              </TabsList>

              <TabsContent value="points" className="space-y-4 py-4">
                {dailyLimit && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <Star className="h-4 w-4 text-amber-500" />
                    <div className="text-sm">
                      <span className="font-medium">{dailyLimit.remainingLimit}</span>
                      <span className="text-muted-foreground"> of {dailyLimit.dailyLimit} House Points remaining today</span>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="amount">House Points Amount</Label>
                  <Input
                    id="amount"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={pointAmount}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      setPointAmount(Math.max(1, parseInt(val) || 1));
                    }}
                    data-testid="input-points-amount"
                  />
                  {pointAmount > 100 && (
                    <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-3 w-3" />
                      Amounts over 100 require owner approval
                    </div>
                  )}
                  {dailyLimit && pointAmount > dailyLimit.remainingLimit && pointAmount <= 100 && (
                    <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-3 w-3" />
                      Exceeds daily limit - requires owner approval
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Textarea
                    id="reason"
                    placeholder="Why is this employee being awarded points?"
                    value={pointReason}
                    onChange={(e) => setPointReason(e.target.value)}
                    data-testid="input-points-reason"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setPointsDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleSubmitPoints}
                    disabled={awardPointsMutation.isPending || !pointReason.trim()}
                    className={(pointAmount > 100 || (dailyLimit && pointAmount > dailyLimit.remainingLimit)) 
                      ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600" 
                      : ""}
                    data-testid="button-submit-points"
                  >
                    {awardPointsMutation.isPending 
                      ? "Processing..." 
                      : (pointAmount > 100 || (dailyLimit && pointAmount > dailyLimit.remainingLimit)
                          ? `Request ${pointAmount} Points`
                          : `Award ${pointAmount} Points`)
                    }
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="badges" className="space-y-4 py-4">
                {awardableBadges.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Award className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p>No special badges available</p>
                    <p className="text-sm mb-4">Create a special badge first to award it</p>
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setPointsDialogOpen(false);
                        setCreateBadgeDialogOpen(true);
                      }}
                      data-testid="button-create-badge-empty"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Create Badge
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <Label>Select Badge</Label>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => {
                          setPointsDialogOpen(false);
                          setCreateBadgeDialogOpen(true);
                        }}
                        data-testid="button-create-new-badge"
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        New
                      </Button>
                    </div>
                    <div className="grid gap-2 max-h-48 overflow-y-auto">
                        {awardableBadges.map((badge) => {
                          const iconMap: Record<string, typeof Zap> = {
                            zap: Zap, target: Target, clock: Clock, award: Award, star: Star,
                            flame: Flame, sparkles: Sparkles, trophy: Trophy, heart: Heart, book: BookOpen,
                            gift: Gift, crown: Crown, shield: Shield, medal: Medal,
                          };
                          const BadgeIcon = iconMap[badge.icon] || Award;
                          const rarityColors: Record<string, string> = {
                            normal: "text-slate-500 dark:text-slate-400",
                            rare: "text-blue-500 dark:text-blue-400",
                            legendary: "text-amber-500 dark:text-amber-400",
                            special: "text-emerald-500 dark:text-emerald-400",
                          };
                          const rarityBadgeColors: Record<string, string> = {
                            normal: "",
                            rare: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30",
                            legendary: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
                            special: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
                          };
                          return (
                            <div
                              key={badge.id}
                              onClick={() => setSelectedBadgeId(badge.id)}
                              className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                                selectedBadgeId === badge.id 
                                  ? "border-primary bg-primary/5" 
                                  : "border-border hover-elevate"
                              }`}
                              data-testid={`badge-option-${badge.id}`}
                            >
                              <div className={`p-2 rounded-lg bg-muted/50 ${rarityColors[badge.rarity] || ""}`}>
                                <BadgeIcon className="h-5 w-5" />
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{badge.name}</span>
                                  <Badge variant="outline" className={`text-xs ${rarityBadgeColors[badge.rarity] || ""}`}>
                                    {badge.rarity}
                                  </Badge>
                                </div>
                                <p className="text-sm text-muted-foreground">{badge.description}</p>
                              </div>
                              {selectedBadgeId === badge.id && (
                                <Check className="h-5 w-5 text-primary" />
                              )}
                            </div>
                          );
                        })}
                      </div>

                    <div className="space-y-2">
                      <Label htmlFor="badge-reason">Reason (optional)</Label>
                      <Textarea
                        id="badge-reason"
                        placeholder="Why are they receiving this badge?"
                        value={badgeReason}
                        onChange={(e) => setBadgeReason(e.target.value)}
                        data-testid="input-badge-reason"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <Button variant="outline" onClick={() => setPointsDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button 
                        onClick={() => {
                          if (selectedMember && selectedBadgeId) {
                            awardBadgeMutation.mutate({
                              userId: selectedMember.id,
                              badgeId: selectedBadgeId,
                              reason: badgeReason,
                            });
                          }
                        }}
                        disabled={awardBadgeMutation.isPending || !selectedBadgeId}
                        data-testid="button-submit-badge"
                      >
                        {awardBadgeMutation.isPending ? "Awarding..." : "Award Badge"}
                      </Button>
                    </div>
                  </>
                )}
              </TabsContent>
            </Tabs>
          )}

          {isDeducting && (
            <>
              <div className="space-y-4 py-4">
                {dailyLimit && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <Star className="h-4 w-4 text-amber-500" />
                    <div className="text-sm">
                      <span className="font-medium">{dailyLimit.remainingLimit}</span>
                      <span className="text-muted-foreground"> of {dailyLimit.dailyLimit} House Points remaining today</span>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="amount">House Points Amount</Label>
                  <Input
                    id="amount"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={pointAmount}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      setPointAmount(Math.max(1, parseInt(val) || 1));
                    }}
                    data-testid="input-points-amount"
                  />
                  {pointAmount > 100 && (
                    <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-3 w-3" />
                      Amounts over 100 require owner approval
                    </div>
                  )}
                  {dailyLimit && pointAmount > dailyLimit.remainingLimit && pointAmount <= 100 && (
                    <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-3 w-3" />
                      Exceeds daily limit - requires owner approval
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Textarea
                    id="reason"
                    placeholder="Why are points being deducted?"
                    value={pointReason}
                    onChange={(e) => setPointReason(e.target.value)}
                    data-testid="input-points-reason"
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setPointsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={handleSubmitPoints}
                  disabled={awardPointsMutation.isPending || !pointReason.trim()}
                  variant="destructive"
                  data-testid="button-submit-points"
                >
                  {awardPointsMutation.isPending 
                    ? "Processing..." 
                    : `Deduct ${pointAmount} Points`
                  }
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {memberForHouse && (
        <AssignHouseDialog
          open={assignHouseDialogOpen}
          onOpenChange={(open) => {
            setAssignHouseDialogOpen(open);
            if (!open) setMemberForHouse(null);
          }}
          user={memberForHouse}
          roleScope="employee"
          assignedBy={user?.id || ""}
        />
      )}

      <Dialog open={createBadgeDialogOpen} onOpenChange={setCreateBadgeDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Create Special Badge
            </DialogTitle>
            <DialogDescription>
              Create a custom badge to recognize special achievements
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="badge-name">Badge Name</Label>
              <Input
                id="badge-name"
                placeholder="e.g., Team Champion"
                value={newBadgeName}
                onChange={(e) => setNewBadgeName(e.target.value)}
                data-testid="input-badge-name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="badge-description">Description</Label>
              <Textarea
                id="badge-description"
                placeholder="What is this badge awarded for?"
                value={newBadgeDescription}
                onChange={(e) => setNewBadgeDescription(e.target.value)}
                data-testid="input-badge-description"
              />
            </div>

            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="grid grid-cols-5 gap-2">
                {[
                  { name: "award", icon: Award },
                  { name: "trophy", icon: Trophy },
                  { name: "medal", icon: Medal },
                  { name: "star", icon: Star },
                  { name: "zap", icon: Zap },
                  { name: "target", icon: Target },
                  { name: "heart", icon: Heart },
                  { name: "flame", icon: Flame },
                  { name: "crown", icon: Crown },
                  { name: "shield", icon: Shield },
                ].map(({ name, icon: Icon }) => (
                  <Button
                    key={name}
                    type="button"
                    size="icon"
                    variant={newBadgeIcon === name ? "default" : "outline"}
                    onClick={() => setNewBadgeIcon(name)}
                    data-testid={`icon-${name}`}
                  >
                    <Icon className="h-4 w-4" />
                  </Button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-lg bg-muted/50 border border-dashed">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 text-white">
                  {(() => {
                    const icons: Record<string, typeof Award> = {
                      award: Award, trophy: Trophy, medal: Medal, star: Star,
                      zap: Zap, target: Target, heart: Heart, flame: Flame,
                      crown: Crown, shield: Shield,
                    };
                    const Icon = icons[newBadgeIcon] || Award;
                    return <Icon className="h-5 w-5" />;
                  })()}
                </div>
                <div>
                  <p className="font-medium">{newBadgeName || "Badge Name"}</p>
                  <p className="text-sm text-muted-foreground">{newBadgeDescription || "Badge description"}</p>
                  <Badge variant="secondary" className="mt-1 text-xs">special</Badge>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateBadgeDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => {
                createBadgeMutation.mutate({
                  name: newBadgeName,
                  description: newBadgeDescription,
                  icon: newBadgeIcon,
                });
              }}
              disabled={createBadgeMutation.isPending || !newBadgeName.trim() || !newBadgeDescription.trim()}
              data-testid="button-create-badge"
            >
              {createBadgeMutation.isPending ? "Creating..." : "Create Badge"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              Invite New Team Member
            </DialogTitle>
            <DialogDescription>
              Send an invitation to a new employee to join your team.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email Address</Label>
              <Input
                id="invite-email"
                type="email"
                placeholder="employee@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                data-testid="input-invite-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-name">Full Name</Label>
              <Input
                id="invite-name"
                placeholder="John Smith"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                data-testid="input-invite-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-career-path">Career Path</Label>
              <Select 
                value={inviteCareerPathId} 
                onValueChange={(value) => {
                  setInviteCareerPathId(value);
                  const template = careerTemplates.find(t => t.id === value);
                  if (template && Array.isArray(template.ranks) && template.ranks.length > 0) {
                    const firstRank = template.ranks[0] as RankConfig;
                    setInviteRank(firstRank.name);
                    setInviteLevel(1);
                  }
                }}
              >
                <SelectTrigger id="invite-career-path" data-testid="select-invite-career-path">
                  <BookOpen className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Select career path" />
                </SelectTrigger>
                <SelectContent>
                  {activeCareerTemplates.length === 0 ? (
                    <div className="px-2 py-4 text-sm text-muted-foreground text-center">
                      No career paths available. Create one first.
                    </div>
                  ) : (
                    activeCareerTemplates.map(template => (
                      <SelectItem key={template.id} value={template.id}>
                        {template.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="invite-rank">Starting Rank</Label>
                <Select value={inviteRank} onValueChange={setInviteRank}>
                  <SelectTrigger id="invite-rank" data-testid="select-invite-rank">
                    <SelectValue placeholder="Select rank" />
                  </SelectTrigger>
                  <SelectContent>
                    {careerPathRanks.length > 0 ? (
                      careerPathRanks.map(rank => (
                        <SelectItem key={rank.name} value={rank.name}>
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: rank.color }} />
                            {rank.name}
                          </div>
                        </SelectItem>
                      ))
                    ) : (
                      <>
                        <SelectItem value="Entry">Entry</SelectItem>
                        <SelectItem value="Junior">Junior</SelectItem>
                        <SelectItem value="Mid">Mid</SelectItem>
                        <SelectItem value="Senior">Senior</SelectItem>
                        <SelectItem value="Lead">Lead</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-level">Starting Level</Label>
                <Input
                  id="invite-level"
                  type="number"
                  min={1}
                  max={selectedCareerTemplate && careerPathRanks.length > 0 
                    ? (careerPathRanks.find(r => r.name === inviteRank)?.levels || 10)
                    : 10}
                  value={inviteLevel}
                  onChange={(e) => setInviteLevel(parseInt(e.target.value) || 1)}
                  className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  data-testid="input-invite-level"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-house">Assign to House (Optional)</Label>
              <Select value={inviteHouseId} onValueChange={setInviteHouseId}>
                <SelectTrigger id="invite-house" data-testid="select-invite-house">
                  <Home className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Select house (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No House</SelectItem>
                  {houses.map(house => (
                    <SelectItem key={house.id} value={house.id}>
                      <div className="flex items-center gap-2">
                        <HouseColorDot color={house.color} />
                        {house.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => {
                inviteMemberMutation.mutate({
                  email: inviteEmail,
                  name: inviteName,
                  rank: inviteRank,
                  level: inviteLevel,
                  houseId: inviteHouseId && inviteHouseId !== "none" ? inviteHouseId : undefined,
                  careerPathId: inviteCareerPathId && inviteCareerPathId !== "default" ? inviteCareerPathId : undefined,
                });
              }}
              disabled={inviteMemberMutation.isPending || !inviteEmail.trim() || !inviteName.trim() || !inviteCareerPathId || activeCareerTemplates.length === 0}
              data-testid="button-send-invite"
            >
              {inviteMemberMutation.isPending ? "Sending..." : "Send Invitation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={manageShiftsDialogOpen} onOpenChange={(open) => {
        setManageShiftsDialogOpen(open);
        if (!open) {
          setMemberForShifts(null);
          setEditingShiftId(null);
          setEditStartTime("");
          setEditEndTime("");
        }
      }}>
        <DialogContent className="max-w-xl" data-testid="dialog-manage-shifts">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Manage Shifts - {memberForShifts?.displayName}
            </DialogTitle>
            <DialogDescription>
              View and edit recent shifts (last 7 days) to correct any mistakes
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 max-h-96 overflow-y-auto">
            {recentShifts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Clock className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No shifts in the last 7 days</p>
              </div>
            ) : (
              recentShifts.map((shift) => {
                const isEditing = editingShiftId === shift.id;
                const shiftStart = new Date(shift.shiftStartAt);
                const shiftEnd = shift.shiftEndAt ? new Date(shift.shiftEndAt) : null;
                
                return (
                  <Card key={shift.id} className="p-4" data-testid={`shift-card-${shift.id}`}>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">
                            {format(shiftStart, "EEEE, MMM d, yyyy")}
                          </span>
                        </div>
                        <Badge variant={shift.status === "completed" ? "secondary" : shift.status === "active" ? "default" : "outline"}>
                          {shift.status}
                        </Badge>
                      </div>

                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label htmlFor={`start-time-${shift.id}`}>Start Time</Label>
                              <Input
                                id={`start-time-${shift.id}`}
                                type="datetime-local"
                                value={editStartTime}
                                onChange={(e) => setEditStartTime(e.target.value)}
                                data-testid={`input-shift-start-${shift.id}`}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor={`end-time-${shift.id}`}>End Time</Label>
                              <Input
                                id={`end-time-${shift.id}`}
                                type="datetime-local"
                                value={editEndTime}
                                onChange={(e) => setEditEndTime(e.target.value)}
                                disabled={!shiftEnd}
                                data-testid={`input-shift-end-${shift.id}`}
                              />
                            </div>
                          </div>
                          <div className="flex gap-2 justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingShiftId(null);
                                setEditStartTime("");
                                setEditEndTime("");
                              }}
                              data-testid={`button-cancel-edit-${shift.id}`}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => {
                                if (editStartTime) {
                                  updateShiftMutation.mutate({
                                    shiftId: shift.id,
                                    shiftStartAt: new Date(editStartTime).toISOString(),
                                    shiftEndAt: editEndTime ? new Date(editEndTime).toISOString() : null,
                                  });
                                }
                              }}
                              disabled={!editStartTime || updateShiftMutation.isPending}
                              data-testid={`button-save-shift-${shift.id}`}
                            >
                              {updateShiftMutation.isPending ? "Saving..." : "Save Changes"}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <div className="grid grid-cols-2 gap-4 flex-1">
                            <div>
                              <p className="text-xs text-muted-foreground">Start Time</p>
                              <p className="text-sm font-medium">{format(shiftStart, "h:mm a")}</p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground">End Time</p>
                              <p className="text-sm font-medium">
                                {shiftEnd ? format(shiftEnd, "h:mm a") : "Ongoing"}
                              </p>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingShiftId(shift.id);
                              setEditStartTime(format(shiftStart, "yyyy-MM-dd'T'HH:mm"));
                              setEditEndTime(shiftEnd ? format(shiftEnd, "yyyy-MM-dd'T'HH:mm") : "");
                            }}
                            data-testid={`button-edit-shift-${shift.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                      )}

                      {shift.overtimeSeconds > 0 && (
                        <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                          <Clock className="h-3 w-3" />
                          <span>+{(() => {
                            const totalMins = Math.floor(shift.overtimeSeconds / 60);
                            const hours = Math.floor(totalMins / 60);
                            const mins = totalMins % 60;
                            return hours > 0 ? `${hours}h ${mins}min` : `${mins}min`;
                          })()} overtime</span>
                        </div>
                      )}
                      {shift.deficitSeconds > 0 && (
                        <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
                          <Clock className="h-3 w-3" />
                          <span>-{(() => {
                            const totalMins = Math.floor(shift.deficitSeconds / 60);
                            const hours = Math.floor(totalMins / 60);
                            const mins = totalMins % 60;
                            return hours > 0 ? `${hours}h ${mins}min` : `${mins}min`;
                          })()} deficit</span>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setManageShiftsDialogOpen(false)} data-testid="button-close-shifts-dialog">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
