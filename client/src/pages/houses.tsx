import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useSearch } from "wouter";
import { 
  Trophy, Clock, Users, Zap, Home, Calendar, Settings2, 
  ChevronDown, ChevronUp, Medal, Crown, Star, TrendingUp
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { HouseBadge, HouseColorDot } from "@/components/game/house-badge";
import type { House, PointEvent, User } from "@shared/schema";
import { format, formatDistanceToNow } from "date-fns";

interface HouseLeaderboardEntry {
  house: House;
  totalPoints: number;
  memberCount: number;
}

interface TopMember {
  userId: string;
  displayName: string;
  avatar: string | null;
  lifetimePoints: number;
}

interface HouseActivityItem extends PointEvent {
  userDisplayName: string;
  userAvatar: string | null;
}

interface HouseCupDeadline {
  deadline: string;
  daysRemaining: number;
}

const HOUSE_COLORS: Record<string, string> = {
  blue: "from-blue-500/20 to-blue-600/10 border-blue-500/30",
  green: "from-green-500/20 to-green-600/10 border-green-500/30",
  red: "from-red-500/20 to-red-600/10 border-red-500/30",
  purple: "from-purple-500/20 to-purple-600/10 border-purple-500/30",
  orange: "from-orange-500/20 to-orange-600/10 border-orange-500/30",
  yellow: "from-yellow-500/20 to-yellow-600/10 border-yellow-500/30",
};

const HOUSE_TEXT_COLORS: Record<string, string> = {
  blue: "text-blue-600 dark:text-blue-400",
  green: "text-green-600 dark:text-green-400",
  red: "text-red-600 dark:text-red-400",
  purple: "text-purple-600 dark:text-purple-400",
  orange: "text-orange-600 dark:text-orange-400",
  yellow: "text-yellow-600 dark:text-yellow-400",
};

function HouseCupCountdown({ deadline, daysRemaining, canEdit, onEditClick }: { 
  deadline: string; 
  daysRemaining: number;
  canEdit: boolean;
  onEditClick: () => void;
}) {
  const deadlineDate = new Date(deadline);
  const isUrgent = daysRemaining <= 30;
  const isVeryUrgent = daysRemaining <= 7;
  
  return (
    <Card className="overflow-hidden">
      <div className={`bg-gradient-to-r ${isVeryUrgent ? 'from-red-500/20 to-orange-500/20' : isUrgent ? 'from-amber-500/20 to-yellow-500/20' : 'from-primary/10 to-primary/5'}`}>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-full ${isVeryUrgent ? 'bg-red-500/20' : isUrgent ? 'bg-amber-500/20' : 'bg-primary/20'}`}>
                <Trophy className={`h-8 w-8 ${isVeryUrgent ? 'text-red-500' : isUrgent ? 'text-amber-500' : 'text-primary'}`} />
              </div>
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  House Cup Countdown
                  {isVeryUrgent && <Badge variant="destructive" className="text-xs">Final Week</Badge>}
                </h2>
                <p className="text-muted-foreground">
                  Award ceremony: {format(deadlineDate, "MMMM d, yyyy")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="text-center">
                <p className={`text-4xl font-bold ${isVeryUrgent ? 'text-red-500' : isUrgent ? 'text-amber-500' : 'text-primary'}`}>
                  {daysRemaining}
                </p>
                <p className="text-sm text-muted-foreground">days remaining</p>
              </div>
              {canEdit && (
                <Button variant="outline" size="sm" onClick={onEditClick} data-testid="button-edit-deadline">
                  <Settings2 className="h-4 w-4 mr-1" />
                  Edit
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </div>
    </Card>
  );
}

interface HouseMember {
  id: string;
  houseId: string;
  userId: string;
  user: User | null;
}

function HouseCard({ 
  entry, 
  rank, 
  topMembers = [],
  activity = [],
  isExpanded,
  onToggle
}: { 
  entry: HouseLeaderboardEntry & { house: House & { headOfHouseId?: string | null } }; 
  rank: number;
  topMembers: TopMember[];
  activity: HouseActivityItem[];
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const colorClass = HOUSE_COLORS[entry.house.color] || HOUSE_COLORS.blue;
  const textColorClass = HOUSE_TEXT_COLORS[entry.house.color] || HOUSE_TEXT_COLORS.blue;
  
  // Fetch members to find Head of House by title
  const { data: members = [] } = useQuery<HouseMember[]>({
    queryKey: ["/api/houses", entry.house.id, "members"],
    queryFn: async () => {
      const res = await fetch(`/api/houses/${entry.house.id}/members`);
      return res.json();
    },
    enabled: isExpanded,
  });
  
  // Fetch head of house user if set via headOfHouseId
  const { data: headOfHouseFromId } = useQuery<User>({
    queryKey: ["/api/users", entry.house.headOfHouseId],
    queryFn: async () => {
      const res = await fetch(`/api/users/${entry.house.headOfHouseId}`);
      return res.json();
    },
    enabled: isExpanded && !!entry.house.headOfHouseId,
  });
  
  // Check if any member has "Head of House" title (fallback if headOfHouseId not set)
  const headOfHouseFromTitle = members.find(m => m.user?.titleLabel === "Head of House")?.user;
  
  // Use headOfHouseId first, then fall back to titleLabel detection
  const headOfHouse = headOfHouseFromId || headOfHouseFromTitle;
  
  const getRankIcon = (r: number) => {
    switch (r) {
      case 1: return <Crown className="h-5 w-5 text-yellow-500" />;
      case 2: return <Medal className="h-5 w-5 text-gray-400" />;
      case 3: return <Medal className="h-5 w-5 text-orange-600" />;
      default: return <span className="text-lg font-bold text-muted-foreground">{r}</span>;
    }
  };
  
  const getMemberRankBadge = (memberRank: number) => {
    switch (memberRank) {
      case 1:
        return <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 border-yellow-500/30 text-xs">Top Earner</Badge>;
      case 2:
        return <Badge variant="secondary" className="bg-gray-400/20 text-gray-600 dark:text-gray-300 border-gray-400/30 text-xs">2nd</Badge>;
      case 3:
        return <Badge variant="secondary" className="bg-orange-600/20 text-orange-700 dark:text-orange-300 border-orange-600/30 text-xs">3rd</Badge>;
      default:
        return null;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: rank * 0.1 }}
    >
      <Card className={`overflow-hidden transition-all duration-200 ${isExpanded ? 'ring-2 ring-primary/50' : ''}`}>
        <div className={`bg-gradient-to-br ${colorClass} border-b`}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-background/80">
                  {getRankIcon(rank)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className={`font-bold text-lg ${textColorClass}`}>{entry.house.name}</h3>
                    <HouseColorDot color={entry.house.color} />
                  </div>
                  <p className="text-sm text-muted-foreground flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {entry.memberCount} members
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className={`text-3xl font-bold ${textColorClass}`}>{entry.totalPoints.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">House Points</p>
              </div>
            </div>
          </CardContent>
        </div>
        
        <CardContent className="p-4">
          <Button 
            variant="ghost" 
            size="sm" 
            className="w-full justify-between" 
            onClick={onToggle}
            data-testid={`button-toggle-house-${entry.house.id}`}
          >
            <span className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              View Details
            </span>
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
          
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 space-y-4"
            >
              {/* Head of House */}
              <div>
                <h4 className="font-semibold text-sm flex items-center gap-2 mb-3">
                  <Crown className="h-4 w-4 text-amber-500" />
                  Head of House
                </h4>
                {headOfHouse ? (
                  <Link href={`/profile/${headOfHouse.id}`}>
                    <div className="flex items-center gap-3 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 cursor-pointer hover-elevate">
                      <Avatar className="h-8 w-8 ring-2 ring-amber-500/50">
                        <AvatarImage src={headOfHouse.avatar || undefined} />
                        <AvatarFallback className="bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs">
                          {headOfHouse.displayName?.charAt(0) || "H"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="text-sm font-medium">{headOfHouse.displayName}</p>
                        <p className="text-xs text-muted-foreground">Head of House</p>
                      </div>
                      <Badge variant="secondary" className="bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30 text-xs">
                        Head
                      </Badge>
                    </div>
                  </Link>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-2">No head of house assigned</p>
                )}
              </div>
              
              <Separator />
              
              <div>
                <h4 className="font-semibold text-sm flex items-center gap-2 mb-3">
                  <Star className="h-4 w-4 text-yellow-500" />
                  Top Point Earners
                </h4>
                {topMembers.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-2">No members yet</p>
                ) : (
                  <div className="space-y-2">
                    {topMembers.map((member, idx) => {
                      const initials = member.displayName
                        .split(" ")
                        .map(n => n[0])
                        .join("")
                        .toUpperCase()
                        .slice(0, 2);
                      
                      return (
                        <Link key={member.userId} href={`/profile/${member.userId}`}>
                          <div className="flex items-center justify-between p-2 rounded-lg bg-muted/50 cursor-pointer hover-elevate">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-8 w-8">
                                {member.avatar && <AvatarImage src={member.avatar} alt={member.displayName} />}
                                <AvatarFallback className="bg-primary/10 text-primary text-xs">
                                  {initials}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="text-sm font-medium">{member.displayName}</p>
                                {getMemberRankBadge(idx + 1)}
                              </div>
                            </div>
                            <div className="text-right">
                              <p className={`font-bold ${textColorClass}`}>{member.lifetimePoints.toLocaleString()}</p>
                              <p className="text-xs text-muted-foreground">points</p>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
              
              <Separator />
              
              <div>
                <h4 className="font-semibold text-sm flex items-center gap-2 mb-3">
                  <Zap className="h-4 w-4 text-primary" />
                  Recent Activity
                </h4>
                {activity.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-2">No activity yet</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {activity.map((item) => {
                      const initials = item.userDisplayName
                        .split(" ")
                        .map(n => n[0])
                        .join("")
                        .toUpperCase()
                        .slice(0, 2);
                      
                      return (
                        <Link key={item.id} href={`/profile/${item.userId}`}>
                          <div className="flex items-start gap-3 p-2 rounded-lg bg-muted/30 cursor-pointer hover-elevate">
                            <Avatar className="h-6 w-6">
                              {item.userAvatar && <AvatarImage src={item.userAvatar} alt={item.userDisplayName} />}
                              <AvatarFallback className="bg-primary/10 text-primary text-[10px]">
                                {initials}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm">
                                <span className="font-medium">{item.userDisplayName}</span>
                                <span className="text-muted-foreground"> earned </span>
                                <span className={`font-bold ${item.amount > 0 ? 'text-green-500' : 'text-red-500'}`}>
                                  {item.amount > 0 ? '+' : ''}{item.amount}
                                </span>
                                <span className="text-muted-foreground"> points</span>
                              </p>
                              <p className="text-xs text-muted-foreground truncate">{item.reason}</p>
                              {item.createdAt && (
                                <p className="text-xs text-muted-foreground">
                                  {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                                </p>
                              )}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function HousesDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const houseIdFromUrl = searchParams.get("house");
  
  const [expandedHouseId, setExpandedHouseId] = useState<string | null>(houseIdFromUrl);
  const [editDeadlineOpen, setEditDeadlineOpen] = useState(false);
  const [newDeadline, setNewDeadline] = useState("");
  const [awardDialogOpen, setAwardDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<User | null>(null);
  const [awardAmount, setAwardAmount] = useState("");
  const [awardReason, setAwardReason] = useState("");
  
  useEffect(() => {
    if (houseIdFromUrl) {
      setExpandedHouseId(houseIdFromUrl);
    }
  }, [houseIdFromUrl]);
  
  const canEditDeadline = user?.role === "manager" || user?.role === "owner";
  const canAwardPoints = user?.role === "manager" || user?.role === "owner";
  
  // Fetch all employees for the award dialog (excludes owners)
  const { data: allEmployees = [] } = useQuery<User[]>({
    queryKey: ['/api/users', 'awardable'],
    queryFn: async () => {
      const response = await fetch('/api/users');
      if (!response.ok) throw new Error('Failed to fetch employees');
      const users = await response.json();
      return users.filter((u: User) => u.role !== 'owner' && u.id !== user?.id);
    },
    enabled: !!user && canAwardPoints,
  });
  
  // Fetch Head Master (user with titleLabel "Head Master")
  const { data: headMaster } = useQuery<User | null>({
    queryKey: ["/api/users", "headMaster"],
    queryFn: async () => {
      const res = await fetch("/api/users");
      if (!res.ok) return null;
      const users: User[] = await res.json();
      return users.find(u => u.titleLabel === "Head Master") || null;
    },
  });
  
  const { data: leaderboard = [], isLoading: isLoadingLeaderboard } = useQuery<HouseLeaderboardEntry[]>({
    queryKey: ["/api/houses/leaderboard", "employee"],
    queryFn: async () => {
      const res = await fetch("/api/houses/leaderboard?roleScope=employee");
      return res.json();
    },
  });
  
  const { data: deadline, isLoading: isLoadingDeadline } = useQuery<HouseCupDeadline>({
    queryKey: ["/api/houses/cup-deadline"],
  });
  
  const { data: topMembersMap = {} } = useQuery<Record<string, TopMember[]>>({
    queryKey: ["/api/houses/top-members", leaderboard.map(e => e.house.id)],
    queryFn: async () => {
      const results: Record<string, TopMember[]> = {};
      await Promise.all(
        leaderboard.map(async (entry) => {
          const res = await fetch(`/api/houses/${entry.house.id}/top-members?limit=3`);
          if (res.ok) {
            results[entry.house.id] = await res.json();
          }
        })
      );
      return results;
    },
    enabled: leaderboard.length > 0,
  });
  
  const { data: activityMap = {} } = useQuery<Record<string, HouseActivityItem[]>>({
    queryKey: ["/api/houses/activity", leaderboard.map(e => e.house.id)],
    queryFn: async () => {
      const results: Record<string, HouseActivityItem[]> = {};
      await Promise.all(
        leaderboard.map(async (entry) => {
          const res = await fetch(`/api/houses/${entry.house.id}/activity?limit=5`);
          if (res.ok) {
            results[entry.house.id] = await res.json();
          }
        })
      );
      return results;
    },
    enabled: leaderboard.length > 0,
  });
  
  const updateDeadlineMutation = useMutation({
    mutationFn: async (deadline: string) => {
      const res = await apiRequest("PATCH", "/api/houses/cup-deadline", { deadline });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses/cup-deadline"] });
      setEditDeadlineOpen(false);
      setNewDeadline("");
      toast({
        title: "Deadline Updated",
        description: "The House Cup deadline has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update the deadline. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  const handleEditDeadlineClick = () => {
    if (deadline) {
      setNewDeadline(format(new Date(deadline.deadline), "yyyy-MM-dd"));
    }
    setEditDeadlineOpen(true);
  };
  
  const handleSaveDeadline = () => {
    if (!newDeadline) {
      toast({
        title: "Error",
        description: "Please select a date.",
        variant: "destructive",
      });
      return;
    }
    updateDeadlineMutation.mutate(new Date(newDeadline).toISOString());
  };
  
  const awardPointsMutation = useMutation({
    mutationFn: async ({ userId, amount, reason }: { userId: string; amount: number; reason: string }) => {
      const response = await apiRequest("POST", `/api/users/${userId}/award-points`, {
        amount,
        reason,
        managerId: user?.id,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/houses/leaderboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      setAwardDialogOpen(false);
      setAwardAmount("");
      setAwardReason("");
      setSelectedEmployee(null);
      
      toast({
        title: "House Points Awarded",
        description: `${awardAmount} House Points awarded to ${selectedEmployee?.displayName}`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to award House Points. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  const handleAwardPoints = () => {
    if (!selectedEmployee || !awardAmount || !awardReason) return;
    const amount = parseInt(awardAmount);
    if (isNaN(amount) || amount <= 0) return;
    
    awardPointsMutation.mutate({
      userId: selectedEmployee.id,
      amount,
      reason: awardReason,
    });
  };
  
  const toggleHouseExpanded = (houseId: string) => {
    setExpandedHouseId(prev => prev === houseId ? null : houseId);
  };
  
  if (isLoadingLeaderboard || isLoadingDeadline) {
    return (
      <div className="p-6 space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-32 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-64" />)}
        </div>
      </div>
    );
  }
  
  const leadingHouse = leaderboard[0];
  
  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Home className="h-6 w-6 text-primary" />
              Houses
            </h1>
            <p className="text-muted-foreground">
              House competition standings and activity
            </p>
          </div>
          <div className="flex items-center gap-3">
            {canAwardPoints && (
              <Button 
                onClick={() => setAwardDialogOpen(true)}
                className="gap-2"
                data-testid="button-award-house-points"
              >
                <Zap className="h-4 w-4" />
                Award House Points
              </Button>
            )}
            {leadingHouse && (
              <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 border-yellow-500/30">
                <Crown className="h-3 w-3 mr-1" />
                Leading: {leadingHouse.house.name}
              </Badge>
            )}
          </div>
        </div>
      </motion.div>
      
      {/* Head Master Display */}
      {headMaster && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Link href={`/profile/${headMaster.id}`}>
            <Card className="overflow-hidden border-amber-500/30 bg-gradient-to-r from-amber-500/10 to-yellow-500/5 cursor-pointer hover-elevate">
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <div className="p-2 rounded-full bg-amber-500/20">
                    <Crown className="h-6 w-6 text-amber-500" />
                  </div>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 ring-2 ring-amber-500/50">
                      <AvatarImage src={headMaster.avatar || undefined} />
                      <AvatarFallback className="bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        {headMaster.displayName?.charAt(0) || "H"}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-semibold text-amber-700 dark:text-amber-300">
                        {headMaster.displayName}
                      </p>
                      <p className="text-sm text-muted-foreground">Head Master</p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="ml-auto bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30">
                    <Crown className="h-3 w-3 mr-1" />
                    Head Master
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </Link>
        </motion.div>
      )}
      
      {deadline && (
        <HouseCupCountdown 
          deadline={deadline.deadline} 
          daysRemaining={deadline.daysRemaining}
          canEdit={canEditDeadline}
          onEditClick={handleEditDeadlineClick}
        />
      )}
      
      {leaderboard.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Home className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-medium mb-2">No Houses Yet</h3>
            <p className="text-muted-foreground">
              Houses will appear here once they are created by management.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {leaderboard.map((entry, index) => (
            <HouseCard
              key={entry.house.id}
              entry={entry}
              rank={index + 1}
              topMembers={topMembersMap[entry.house.id] || []}
              activity={activityMap[entry.house.id] || []}
              isExpanded={expandedHouseId === entry.house.id}
              onToggle={() => toggleHouseExpanded(entry.house.id)}
            />
          ))}
        </div>
      )}
      
      <Dialog open={editDeadlineOpen} onOpenChange={setEditDeadlineOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit House Cup Deadline</DialogTitle>
            <DialogDescription>
              Set the date when the House Cup will be awarded.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="deadline">Award Date</Label>
              <Input
                id="deadline"
                type="date"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                data-testid="input-deadline"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDeadlineOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveDeadline} 
              disabled={updateDeadlineMutation.isPending}
              data-testid="button-save-deadline"
            >
              {updateDeadlineMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Award House Points Dialog */}
      <Dialog open={awardDialogOpen} onOpenChange={setAwardDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-500" />
              Award House Points
            </DialogTitle>
            <DialogDescription>
              Award House Points to {selectedEmployee?.displayName || "a team member"} for their achievements
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="employee">Select Employee</Label>
              <Select 
                value={selectedEmployee?.id || ""} 
                onValueChange={(value) => {
                  const employee = allEmployees.find(m => m.id === value);
                  if (employee) setSelectedEmployee(employee);
                }}
              >
                <SelectTrigger data-testid="select-award-employee">
                  <SelectValue placeholder="Choose an employee..." />
                </SelectTrigger>
                <SelectContent>
                  {allEmployees.length === 0 ? (
                    <div className="px-2 py-4 text-sm text-muted-foreground text-center">
                      No employees available
                    </div>
                  ) : (
                    allEmployees.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.displayName} - {member.currentRank} L{member.currentLevel}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount">House Points Amount</Label>
              <Input
                id="amount"
                type="number"
                min="1"
                placeholder="Enter points (e.g., 50)"
                value={awardAmount}
                onChange={(e) => setAwardAmount(e.target.value)}
                data-testid="input-award-amount"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reason">Reason</Label>
              <Textarea
                id="reason"
                placeholder="What is this award for? (e.g., Completed project ahead of schedule)"
                value={awardReason}
                onChange={(e) => setAwardReason(e.target.value)}
                className="min-h-[100px]"
                data-testid="input-award-reason"
              />
            </div>
            {selectedEmployee && (
              <div className="p-3 rounded-lg bg-muted/50 text-sm">
                <p className="text-muted-foreground">
                  Current XP: <span className="font-medium text-foreground">{selectedEmployee.totalXpLifetime || 0} XP</span>
                </p>
                <p className="text-muted-foreground">
                  {selectedEmployee.currentRank} Level {selectedEmployee.currentLevel}
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAwardDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleAwardPoints}
              disabled={!selectedEmployee || !awardAmount || !awardReason || awardPointsMutation.isPending}
              data-testid="button-confirm-award"
            >
              {awardPointsMutation.isPending ? "Awarding..." : "Award House Points"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
