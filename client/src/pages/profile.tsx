import { useState, useRef, useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import { useParams } from "wouter";
import { 
  User, Mail, Calendar, Award, TrendingUp, Edit2,
  Camera, Save, Trophy, Zap, Star, Clock, Target, ZoomIn, ZoomOut, Home,
  Building2, Users, Shield, Crown
} from "lucide-react";
import Cropper from "react-easy-crop";
import type { Area, Point } from "react-easy-crop";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { RankBadge } from "@/components/game/rank-badge";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { Rank, User as UserType, House, Department, Team, Badge as BadgeType, UserBadge } from "@shared/schema";
import { RANK_XP_THRESHOLDS } from "@shared/schema";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HouseBadge } from "@/components/game/house-badge";
import { XpDeadlineBar } from "@/components/game/xp-deadline-bar";

async function getCroppedImg(imageSrc: string, pixelCrop: Area): Promise<string> {
  const image = new Image();
  image.src = imageSrc;
  await new Promise((resolve) => { image.onload = resolve; });
  
  const canvas = document.createElement("canvas");
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;
  const ctx = canvas.getContext("2d");
  
  if (!ctx) throw new Error("No 2d context");
  
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );
  
  return canvas.toDataURL("image/jpeg", 0.9);
}


function getTenure(startDate: Date | string | null | undefined): string {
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
  
  // Calculate months and years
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
}

// No mock data - achievements and activity come from API

export default function ProfilePage() {
  const { toast } = useToast();
  const { user: currentUser, updateUser, refreshUser } = useAuth();
  const params = useParams<{ userId?: string }>();
  const viewingUserId = params.userId;
  const isViewingOther = viewingUserId && viewingUserId !== currentUser?.id;

  // Fetch the other user's data if viewing someone else's profile
  const { data: otherUser } = useQuery<UserType>({
    queryKey: ['/api/users', viewingUserId],
    queryFn: async () => {
      const response = await fetch(`/api/users/${viewingUserId}`);
      if (!response.ok) throw new Error('Failed to fetch user');
      return response.json();
    },
    enabled: !!isViewingOther,
  });

  // Use the appropriate user data based on whether viewing own or other profile
  const user = isViewingOther ? otherUser : currentUser;
  
  // Fetch houses for assigning (only for managers viewing employees)
  const { data: houses = [] } = useQuery<House[]>({
    queryKey: ["/api/houses", { roleScope: "employee" }],
    queryFn: async () => {
      const response = await fetch("/api/houses?roleScope=employee");
      if (!response.ok) throw new Error("Failed to fetch houses");
      return response.json();
    },
    enabled: currentUser?.role === "manager" && !!isViewingOther,
  });
  
  // Fetch the user's current house assignment (for both own profile and viewing others)
  const houseUserId = isViewingOther ? viewingUserId : currentUser?.id;
  const { data: currentHouse } = useQuery<House | null>({
    queryKey: ["/api/users", houseUserId, "house"],
    queryFn: async () => {
      const response = await fetch(`/api/users/${houseUserId}/house?roleScope=employee`);
      if (!response.ok) throw new Error("Failed to fetch user house");
      return response.json();
    },
    enabled: !!houseUserId,
  });
  
  // Fetch house leaderboard to get stats (totalPoints, memberCount)
  type HouseWithStats = { house: House; totalPoints: number; memberCount: number };
  const { data: houseLeaderboard = [] } = useQuery<HouseWithStats[]>({
    queryKey: ["/api/houses/leaderboard", { roleScope: "employee" }],
    queryFn: async () => {
      const response = await fetch("/api/houses/leaderboard?roleScope=employee");
      if (!response.ok) throw new Error("Failed to fetch house leaderboard");
      return response.json();
    },
    enabled: !!currentHouse,
  });
  
  // Find the current house's stats from the leaderboard
  const currentHouseStats = currentHouse 
    ? houseLeaderboard.find(h => h.house.id === currentHouse.id) 
    : null;
  
  // Fetch department info
  const { data: department } = useQuery<Department>({
    queryKey: ["/api/departments", user?.departmentId],
    queryFn: async () => {
      const response = await fetch(`/api/departments/${user?.departmentId}`);
      if (!response.ok) throw new Error("Failed to fetch department");
      return response.json();
    },
    enabled: !!user?.departmentId,
  });
  
  // Fetch team info (includes managerId)
  const { data: team } = useQuery<Team>({
    queryKey: ["/api/teams", user?.teamId],
    queryFn: async () => {
      const response = await fetch(`/api/teams/${user?.teamId}`);
      if (!response.ok) throw new Error("Failed to fetch team");
      return response.json();
    },
    enabled: !!user?.teamId,
  });
  
  // Fetch manager info (the team manager) - only if not the user themselves
  const { data: manager } = useQuery<UserType>({
    queryKey: ["/api/users", team?.managerId],
    queryFn: async () => {
      const response = await fetch(`/api/users/${team?.managerId}`);
      if (!response.ok) throw new Error("Failed to fetch manager");
      return response.json();
    },
    enabled: !!team?.managerId && team?.managerId !== user?.id,
  });
  
  // Fetch owners (for "reports to" display and org chart)
  const { data: owners = [] } = useQuery<UserType[]>({
    queryKey: ["/api/users", { role: "owner" }],
    queryFn: async () => {
      const response = await fetch("/api/users?role=owner");
      if (!response.ok) throw new Error("Failed to fetch owners");
      return response.json();
    },
    enabled: user?.role === "manager" || !!user?.departmentId,
  });
  
  // Determine who this user reports to
  const reportsTo = user?.role === "manager" ? owners[0] : manager;
  
  // Fetch department employees (for org chart) - works for both own and other user profiles
  const { data: departmentEmployees = [] } = useQuery<UserType[]>({
    queryKey: ["/api/users", { departmentId: user?.departmentId }],
    queryFn: async () => {
      const response = await fetch(`/api/users?departmentId=${user?.departmentId}`);
      if (!response.ok) throw new Error("Failed to fetch department employees");
      return response.json();
    },
    enabled: !!user?.departmentId,
  });
  
  // Fetch all teams (for org chart to get team names)
  const { data: allTeams = [] } = useQuery<Team[]>({
    queryKey: ["/api/teams"],
    queryFn: async () => {
      const response = await fetch("/api/teams");
      if (!response.ok) throw new Error("Failed to fetch teams");
      return response.json();
    },
    enabled: !!user?.departmentId,
  });
  
  // Fetch user badges
  const profileUserId = isViewingOther ? viewingUserId : currentUser?.id;
  const { data: userBadges = [] } = useQuery<(UserBadge & { badge: BadgeType })[]>({
    queryKey: ["/api/users", profileUserId, "badges"],
    enabled: !!profileUserId,
  });
  
  // Fetch level progress (time-based XP deadlines) - only for employees
  interface LevelProgress {
    id: string;
    userId: string;
    rank: string;
    level: number;
    startedAt: string;
    deadlineAt: string;
    graceEndsAt: string;
    xpAtStart: number;
    xpRequired: number;
    status: string;
    timePercent: number;
    xpPercent: number;
    currentXpInLevel: number;
    remainingDays: number;
    remainingWeeks: number;
    warningLevel: "none" | "warning" | "urgent" | "overdue";
  }
  
  const { data: levelProgress } = useQuery<LevelProgress | null>({
    queryKey: ["/api/users", profileUserId, "level-progress"],
    queryFn: async () => {
      const response = await fetch(`/api/users/${profileUserId}/level-progress`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!profileUserId && user?.role !== "owner",
  });
  
  // Transform badges into achievement-like objects for display
  const achievements = userBadges.map(ub => ({
    id: ub.badge.id,
    name: ub.badge.name,
    description: ub.badge.description,
    earnedAt: ub.earnedAt ? new Date(ub.earnedAt) : new Date(),
    xpReward: 50, // Default XP reward for badges
    icon: ub.badge.icon || "award",
  }));
  
  const assignHouseMutation = useMutation({
    mutationFn: async ({ userId, houseId }: { userId: string; houseId: string }) => {
      const res = await apiRequest("POST", `/api/houses/${houseId}/assign`, { userId, assignedBy: currentUser?.id });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users", viewingUserId, "houses"] });
      setAssignHouseDialogOpen(false);
      setSelectedHouseId("");
      toast({
        title: "House Assigned",
        description: "Employee has been assigned to the house.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to assign house. Please try again.",
        variant: "destructive",
      });
    },
  });

  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(currentUser?.displayName || "");
  const [editedBio, setEditedBio] = useState(currentUser?.bio || "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(currentUser?.avatar || null);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  
  const [assignHouseDialogOpen, setAssignHouseDialogOpen] = useState(false);
  const [selectedHouseId, setSelectedHouseId] = useState<string>("");

  const onCropComplete = useCallback((_: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  // Sync edited values when user data changes
  useEffect(() => {
    if (isViewingOther && otherUser) {
      setAvatarUrl(otherUser.avatar || null);
    } else if (!isViewingOther) {
      setEditedName(currentUser?.displayName || "");
      setEditedBio(currentUser?.bio || "");
      setAvatarUrl(currentUser?.avatar || null);
    }
  }, [currentUser?.displayName, currentUser?.bio, currentUser?.avatar, isViewingOther, otherUser]);

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        toast({
          title: "Invalid file type",
          description: "Please select an image file.",
          variant: "destructive",
        });
        return;
      }
      const url = URL.createObjectURL(file);
      setImageToCrop(url);
      setCropDialogOpen(true);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    }
  };

  const handleCropConfirm = async () => {
    if (!imageToCrop || !croppedAreaPixels || !user) return;
    
    setIsSavingAvatar(true);
    try {
      const croppedImage = await getCroppedImg(imageToCrop, croppedAreaPixels);
      
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar: croppedImage }),
      });
      
      if (!response.ok) {
        throw new Error("Failed to save avatar");
      }
      
      await response.json();
      setAvatarUrl(croppedImage);
      updateUser({ avatar: croppedImage });
      setCropDialogOpen(false);
      URL.revokeObjectURL(imageToCrop);
      setImageToCrop(null);
      toast({
        title: "Avatar Updated",
        description: "Your profile picture has been saved.",
      });
    } catch (e) {
      toast({
        title: "Error",
        description: "Failed to save avatar. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const handleCropCancel = () => {
    setCropDialogOpen(false);
    if (imageToCrop) {
      URL.revokeObjectURL(imageToCrop);
      setImageToCrop(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const initials = user?.displayName
    ?.split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "U";

  const rank = (user?.currentRank || "Entry") as Rank;
  const level = user?.currentLevel || 1;
  const currentXp = user?.totalXpLifetime || 0;
  const thresholds = RANK_XP_THRESHOLDS[rank] || RANK_XP_THRESHOLDS.Entry;
  const xpForNextLevel = thresholds[level] || thresholds[level - 1] || 100;
  const xpProgress = Math.min((currentXp / xpForNextLevel) * 100, 100);
  const xpToNext = Math.max(xpForNextLevel - currentXp, 0);

  const updateProfileMutation = useMutation({
    mutationFn: async (data: { displayName: string; bio: string }) => {
      const res = await apiRequest("PATCH", `/api/users/${user?.id}`, data);
      return res.json();
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users/me"] });
      await refreshUser();
      setIsEditing(false);
      toast({
        title: "Profile Updated",
        description: "Your changes have been saved successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateProfileMutation.mutate({
      displayName: editedName,
      bio: editedBio,
    });
  };

  const stats = [
    // Owners don't participate in point/XP/badge system
    ...(user?.role !== "owner" ? [{ label: "Total XP", value: (user?.totalXpLifetime || 0).toLocaleString(), icon: Zap, color: "text-amber-500" }] : []),
    { label: "Current Level", value: user?.currentLevel || 1, icon: TrendingUp, color: "text-blue-500" },
    ...(user?.role !== "owner" ? [{ label: "Badges Earned", value: achievements.length, icon: Award, color: "text-purple-500" }] : []),
    { label: "Tenure", value: getTenure(user?.createdAt), icon: Calendar, color: "text-green-500" },
  ];

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
              <div className="flex flex-col items-center gap-2">
                <Avatar className="h-24 w-24">
                  {avatarUrl && <AvatarImage src={avatarUrl} alt="Profile" />}
                  <AvatarFallback className="bg-primary/10 text-primary text-2xl">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                {!isViewingOther && (
                  <>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleAvatarChange}
                      accept="image/*"
                      className="hidden"
                      data-testid="input-avatar-upload"
                    />
                    <Button
                      size="icon"
                      variant="secondary"
                      className="h-8 w-8 rounded-full"
                      onClick={() => fileInputRef.current?.click()}
                      data-testid="button-change-avatar"
                    >
                      <Camera className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
              
              <div className="flex-1 text-center sm:text-left">
                <div className="flex items-center gap-3 justify-center sm:justify-start">
                  <h1 className="text-2xl font-bold">{user?.displayName || "User"}</h1>
                  <RankBadge 
                    rank={(user?.currentRank || "Entry") as Rank} 
                    level={user?.currentLevel || 1}
                    size="sm"
                  />
                </div>
                <p className="text-muted-foreground mt-1">{user?.email}</p>
                
                {(department || reportsTo || currentHouse) && (
                  <div className="flex items-center gap-4 mt-2 flex-wrap justify-center sm:justify-start">
                    {department && (
                      <Badge variant="outline" className="gap-1" data-testid="badge-department">
                        <Building2 className="h-3 w-3" />
                        {department.name}
                      </Badge>
                    )}
                    {currentHouse && !isViewingOther && (
                      <HouseBadge house={currentHouse} size="sm" />
                    )}
                    {reportsTo && (
                      <span className="text-sm text-muted-foreground flex items-center gap-1" data-testid="text-reports-to">
                        <Users className="h-3 w-3" />
                        Reports to: {reportsTo.displayName}
                      </span>
                    )}
                  </div>
                )}
                
                {currentUser?.role === "manager" && isViewingOther && (
                  <div className="mt-2 flex items-center gap-2 justify-center sm:justify-start flex-wrap">
                    {currentHouse ? (
                      <HouseBadge house={currentHouse} size="sm" />
                    ) : null}
                    <Button 
                      size="sm" 
                      variant="secondary"
                      className="gap-1 bg-cyan-600 hover:bg-cyan-700 text-white dark:bg-cyan-700 dark:hover:bg-cyan-600"
                      onClick={() => setAssignHouseDialogOpen(true)}
                      data-testid="button-assign-house"
                    >
                      <Home className="h-3 w-3" />
                      {currentHouse ? "Change House" : "Assign to a House"}
                    </Button>
                  </div>
                )}
                
                <p className="text-sm mt-2">{user?.bio || ""}</p>
              </div>

              {user?.role !== "owner" && (
                <div className="text-center p-4 rounded-lg bg-muted/30">
                  <div className="text-3xl font-bold text-primary">{currentXp}</div>
                  <div className="text-sm text-muted-foreground">Career XP</div>
                  <div className="mt-2 w-32">
                    <Progress value={xpProgress} className="h-2" />
                    <p className="text-xs text-muted-foreground mt-1">{xpToNext} XP to next level</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card data-testid={`stat-${stat.label.toLowerCase().replace(" ", "-")}`}>
              <CardContent className="pt-6 text-center">
                <stat.icon className={`h-6 w-6 mx-auto mb-2 ${stat.color}`} />
                <p className="text-2xl font-bold">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Level Progress Deadline Section - Time vs XP Racing Bar */}
      {levelProgress && user?.role !== "owner" && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          data-testid="section-level-deadline"
        >
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Target className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Level Progress Deadline</CardTitle>
                </div>
                <Badge 
                  variant={
                    levelProgress.warningLevel === "overdue" ? "destructive" :
                    levelProgress.warningLevel === "urgent" ? "destructive" :
                    levelProgress.warningLevel === "warning" ? "secondary" : "outline"
                  }
                  className={
                    levelProgress.warningLevel === "warning" ? "bg-amber-500/10 text-amber-600 border-amber-500/30" : ""
                  }
                >
                  {levelProgress.warningLevel === "none" && "On Track"}
                  {levelProgress.warningLevel === "warning" && "Behind Schedule"}
                  {levelProgress.warningLevel === "urgent" && "Urgent"}
                  {levelProgress.warningLevel === "overdue" && "Overdue"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <XpDeadlineBar
                timePercent={levelProgress.timePercent}
                xpPercent={levelProgress.xpPercent}
                currentXpInLevel={levelProgress.currentXpInLevel}
                xpRequired={levelProgress.xpRequired}
                remainingDays={levelProgress.remainingDays}
                remainingWeeks={levelProgress.remainingWeeks}
                warningLevel={levelProgress.warningLevel}
                rank={levelProgress.rank}
                level={levelProgress.level}
              />
              <p className="text-sm text-muted-foreground mt-4 text-center">
                {levelProgress.xpRequired - levelProgress.currentXpInLevel > 0 ? (
                  <>
                    Earn {levelProgress.xpRequired - levelProgress.currentXpInLevel} more XP to advance from{" "}
                    <span className="font-medium">{levelProgress.rank} Level {levelProgress.level}</span> to{" "}
                    <span className="font-medium">Level {levelProgress.level + 1}</span>
                  </>
                ) : (
                  <>
                    <span className="text-green-600 dark:text-green-400 font-medium">
                      Ready to advance to Level {levelProgress.level + 1}!
                    </span>
                  </>
                )}
              </p>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* House Pride Section */}
      {currentHouse && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          data-testid="section-house"
        >
          <Card className="overflow-hidden">
            <div 
              className={`h-2 ${
                currentHouse.color === 'blue' ? 'bg-blue-500' :
                currentHouse.color === 'green' ? 'bg-green-500' :
                currentHouse.color === 'red' ? 'bg-red-500' :
                currentHouse.color === 'purple' ? 'bg-purple-500' :
                currentHouse.color === 'orange' ? 'bg-orange-500' :
                currentHouse.color === 'yellow' ? 'bg-yellow-500' : 'bg-primary'
              }`}
            />
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div 
                  className={`p-4 rounded-xl ${
                    currentHouse.color === 'blue' ? 'bg-blue-500/10' :
                    currentHouse.color === 'green' ? 'bg-green-500/10' :
                    currentHouse.color === 'red' ? 'bg-red-500/10' :
                    currentHouse.color === 'purple' ? 'bg-purple-500/10' :
                    currentHouse.color === 'orange' ? 'bg-orange-500/10' :
                    currentHouse.color === 'yellow' ? 'bg-yellow-500/10' : 'bg-primary/10'
                  }`}
                >
                  <Shield 
                    className={`h-12 w-12 ${
                      currentHouse.color === 'blue' ? 'text-blue-500' :
                      currentHouse.color === 'green' ? 'text-green-500' :
                      currentHouse.color === 'red' ? 'text-red-500' :
                      currentHouse.color === 'purple' ? 'text-purple-500' :
                      currentHouse.color === 'orange' ? 'text-orange-500' :
                      currentHouse.color === 'yellow' ? 'text-yellow-500' : 'text-primary'
                    }`}
                  />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <p className="text-sm text-muted-foreground mb-1">Proud Member of</p>
                  <h2 
                    className={`text-2xl font-bold ${
                      currentHouse.color === 'blue' ? 'text-blue-600 dark:text-blue-400' :
                      currentHouse.color === 'green' ? 'text-green-600 dark:text-green-400' :
                      currentHouse.color === 'red' ? 'text-red-600 dark:text-red-400' :
                      currentHouse.color === 'purple' ? 'text-purple-600 dark:text-purple-400' :
                      currentHouse.color === 'orange' ? 'text-orange-600 dark:text-orange-400' :
                      currentHouse.color === 'yellow' ? 'text-yellow-600 dark:text-yellow-400' : 'text-primary'
                    }`}
                    data-testid="text-house-name"
                  >
                    {currentHouse.name}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-2">
                    Compete with your house members to earn points and climb the leaderboard!
                  </p>
                </div>
                <div className="flex gap-4">
                  <div className="text-center p-3 rounded-lg bg-muted/30">
                    <Trophy className="h-5 w-5 mx-auto mb-1 text-amber-500" />
                    <p className="text-lg font-bold">{currentHouseStats?.totalPoints || 0}</p>
                    <p className="text-xs text-muted-foreground">House Points</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/30">
                    <Users className="h-5 w-5 mx-auto mb-1 text-blue-500" />
                    <p className="text-lg font-bold">{currentHouseStats?.memberCount || 1}</p>
                    <p className="text-xs text-muted-foreground">Members</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      <Tabs defaultValue={user?.role === "owner" ? "activity" : "achievements"} className="space-y-6">
        <TabsList>
          {user?.role !== "owner" && (
            <TabsTrigger value="achievements" data-testid="tab-achievements">
              Achievements ({achievements.length})
            </TabsTrigger>
          )}
          <TabsTrigger value="activity" data-testid="tab-activity">
            Recent Activity
          </TabsTrigger>
          {user?.departmentId && (
            <TabsTrigger value="department" data-testid="tab-department">
              {isViewingOther ? "Department" : "My Department"}
            </TabsTrigger>
          )}
        </TabsList>

        {user?.role !== "owner" && (
          <TabsContent value="achievements" className="space-y-4">
            {achievements.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {achievements.map((achievement, index) => (
                  <motion.div
                    key={achievement.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <Card data-testid={`achievement-${achievement.id}`}>
                      <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                          <div className="p-3 rounded-lg bg-primary/10">
                            <Award className="h-6 w-6 text-primary" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold">{achievement.name}</h3>
                              <Badge variant="secondary" className="gap-1">
                                <Zap className="h-3 w-3" />
                                +{achievement.xpReward}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                              {achievement.description}
                            </p>
                            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              Earned {achievement.earnedAt.toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-8 text-center">
                  <Award className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                  <p className="text-muted-foreground">No badges earned yet.</p>
                  <p className="text-sm text-muted-foreground mt-1">Complete tutorials and quests to earn badges!</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}

        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardContent className="py-8 text-center">
              <TrendingUp className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
              <p className="text-muted-foreground">No recent activity.</p>
              <p className="text-sm text-muted-foreground mt-1">Complete tutorials and earn badges to see your progress here!</p>
            </CardContent>
          </Card>
        </TabsContent>

        {!isViewingOther && user?.departmentId && (
          <TabsContent value="department" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  {department?.name || "Department"} Organization
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Department Head / Managers */}
                  {(() => {
                    const managers = departmentEmployees.filter(emp => emp.role === "manager");
                    const teamMembersByTeam = new Map<string, UserType[]>();
                    const departmentTeams = allTeams.filter(t => t.departmentId === user?.departmentId);
                    
                    departmentTeams.forEach(t => {
                      const members = departmentEmployees.filter(emp => emp.teamId === t.id && emp.role === "employee");
                      teamMembersByTeam.set(t.id, members);
                    });
                    
                    return (
                      <>
                        {/* Owner/Executive Section - who managers report to */}
                        {owners.length > 0 && (
                          <div className="text-center">
                            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-3">Reports To</p>
                            <div className="flex justify-center gap-4 flex-wrap">
                              {owners.slice(0, 1).map((owner) => (
                                <motion.div
                                  key={owner.id}
                                  initial={{ opacity: 0, y: -10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="flex flex-col items-center gap-2 p-3 rounded-lg bg-primary/10 border border-primary/20"
                                  data-testid={`org-owner-${owner.id}`}
                                >
                                  <Avatar className="h-12 w-12">
                                    {owner.avatar && <AvatarImage src={owner.avatar} alt={owner.displayName} />}
                                    <AvatarFallback className="bg-primary/20 text-primary">
                                      {owner.displayName?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "O"}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="text-center">
                                    <p className="font-medium text-sm">{owner.displayName}</p>
                                    <p className="text-xs text-muted-foreground">{owner.titleLabel || "Owner"}</p>
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                            <div className="mt-4 border-l-2 border-muted-foreground/20 h-8 mx-auto w-0" />
                          </div>
                        )}
                        
                        {/* Managers Section */}
                        {managers.length > 0 && (
                          <div className="text-center">
                            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-3">Department Leadership</p>
                            <div className="flex justify-center gap-4 flex-wrap">
                              {managers.map((mgr) => (
                                <motion.div
                                  key={mgr.id}
                                  initial={{ opacity: 0, y: -10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="flex flex-col items-center gap-2 p-3 rounded-lg bg-muted/50"
                                  data-testid={`org-manager-${mgr.id}`}
                                >
                                  <Avatar className="h-12 w-12">
                                    {mgr.avatar && <AvatarImage src={mgr.avatar} alt={mgr.displayName} />}
                                    <AvatarFallback className="bg-primary/10 text-primary">
                                      {mgr.displayName?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "M"}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="text-center">
                                    <p className="font-medium text-sm">{mgr.displayName}</p>
                                    <p className="text-xs text-muted-foreground">{mgr.titleLabel || "Manager"}</p>
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                            <div className="mt-4 border-l-2 border-muted-foreground/20 h-8 mx-auto w-0" />
                          </div>
                        )}
                        
                        {/* Teams Section */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {departmentTeams.map((teamItem) => {
                            const teamMembers = teamMembersByTeam.get(teamItem.id) || [];
                            const teamManager = managers.find(m => m.id === teamItem.managerId);
                            
                            return (
                              <Card key={teamItem.id} className="bg-muted/30" data-testid={`org-team-${teamItem.id}`}>
                                <CardHeader className="pb-2">
                                  <CardTitle className="text-sm flex items-center gap-2">
                                    <Users className="h-4 w-4" />
                                    {teamItem.name}
                                    {teamManager && (
                                      <span className="text-xs text-muted-foreground font-normal">
                                        (Led by {teamManager.displayName})
                                      </span>
                                    )}
                                  </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-0">
                                  {teamMembers.length > 0 ? (
                                    <div className="space-y-2">
                                      {teamMembers.map((member) => (
                                        <motion.div
                                          key={member.id}
                                          initial={{ opacity: 0, x: -10 }}
                                          animate={{ opacity: 1, x: 0 }}
                                          className={`flex items-center gap-3 p-2 rounded-md ${
                                            member.id === user?.id 
                                              ? "bg-primary/10 ring-1 ring-primary/20" 
                                              : ""
                                          }`}
                                          data-testid={`org-member-${member.id}`}
                                        >
                                          <Avatar className="h-8 w-8">
                                            {member.avatar && <AvatarImage src={member.avatar} alt={member.displayName} />}
                                            <AvatarFallback className="bg-muted text-muted-foreground text-xs">
                                              {member.displayName?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "U"}
                                            </AvatarFallback>
                                          </Avatar>
                                          <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium truncate">
                                              {member.displayName}
                                              {member.id === user?.id && (
                                                <span className="ml-2 text-xs text-primary">(You)</span>
                                              )}
                                            </p>
                                            <p className="text-xs text-muted-foreground truncate">{member.titleLabel}</p>
                                          </div>
                                          <RankBadge 
                                            rank={(member.currentRank || "Entry") as Rank} 
                                            level={member.currentLevel || 1}
                                            size="sm"
                                          />
                                        </motion.div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-sm text-muted-foreground text-center py-2">No team members</p>
                                  )}
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>
                        
                        {departmentTeams.length === 0 && managers.length === 0 && (
                          <div className="text-center py-8 text-muted-foreground">
                            <Building2 className="h-12 w-12 mx-auto mb-2 opacity-50" />
                            <p>No department structure available</p>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      <Dialog open={assignHouseDialogOpen} onOpenChange={setAssignHouseDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign to House</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              Select a house for {user?.displayName}
            </p>
            <Select value={selectedHouseId} onValueChange={setSelectedHouseId}>
              <SelectTrigger data-testid="select-house">
                <SelectValue placeholder="Select a house" />
              </SelectTrigger>
              <SelectContent>
                {houses.map((house) => (
                  <SelectItem key={house.id} value={house.id}>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: house.color }}
                      />
                      {house.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setAssignHouseDialogOpen(false)}
              data-testid="button-cancel-house"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedHouseId && viewingUserId) {
                  assignHouseMutation.mutate({ userId: viewingUserId, houseId: selectedHouseId });
                }
              }}
              disabled={!selectedHouseId || assignHouseMutation.isPending}
              data-testid="button-confirm-house"
            >
              {assignHouseMutation.isPending ? "Assigning..." : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={cropDialogOpen} onOpenChange={(open) => !open && handleCropCancel()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Crop Profile Picture</DialogTitle>
          </DialogHeader>
          <div className="relative w-full h-64 bg-muted rounded-lg overflow-hidden">
            {imageToCrop && (
              <Cropper
                image={imageToCrop}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onCropComplete={onCropComplete}
                onZoomChange={setZoom}
              />
            )}
          </div>
          <div className="flex items-center gap-3 px-2">
            <ZoomOut className="h-4 w-4 text-muted-foreground" />
            <Slider
              value={[zoom]}
              min={1}
              max={3}
              step={0.1}
              onValueChange={(value) => setZoom(value[0])}
              className="flex-1"
              data-testid="slider-zoom"
            />
            <ZoomIn className="h-4 w-4 text-muted-foreground" />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={handleCropCancel} data-testid="button-crop-cancel">
              Cancel
            </Button>
            <Button onClick={handleCropConfirm} disabled={isSavingAvatar} data-testid="button-crop-confirm">
              {isSavingAvatar ? "Saving..." : "Apply"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
