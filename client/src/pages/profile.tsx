import { useState, useRef, useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import { useParams } from "wouter";
import { 
  User, Mail, Calendar, Award, TrendingUp, Edit2,
  Camera, Save, Trophy, Zap, Star, Clock, Target, ZoomIn, ZoomOut, Home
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
import type { Rank, User as UserType, House } from "@shared/schema";
import { RANK_POINT_THRESHOLDS } from "@shared/schema";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HouseBadge } from "@/components/game/house-badge";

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

interface Achievement {
  id: string;
  name: string;
  description: string;
  earnedAt: Date;
  xpReward: number;
  icon: string;
}

function getTenure(startDate: Date | string | null | undefined): string {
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
}

const achievements: Achievement[] = [
  { id: "1", name: "First Steps", description: "Complete your first tutorial", earnedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30), xpReward: 50, icon: "star" },
  { id: "2", name: "Quick Learner", description: "Complete 5 tutorials in one week", earnedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20), xpReward: 100, icon: "zap" },
  { id: "3", name: "Team Player", description: "Help a colleague complete a task", earnedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 15), xpReward: 75, icon: "users" },
  { id: "4", name: "Consistent Learner", description: "Completed tutorials for 7 consecutive days", earnedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5), xpReward: 150, icon: "flame" },
];

const recentActivity = [
  { id: "1", action: "Completed tutorial", target: "Color Grading Basics", xp: 50, time: "2 hours ago" },
  { id: "2", action: "Earned badge", target: "Consistent Learner", xp: 150, time: "1 day ago" },
  { id: "3", action: "Passed assignment", target: "Video Editing Fundamentals", xp: 200, time: "3 days ago" },
  { id: "4", action: "Completed tutorial", target: "Audio Mixing 101", xp: 75, time: "5 days ago" },
];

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
  
  // Fetch the user's current house assignment
  const { data: userHouses = [] } = useQuery<House[]>({
    queryKey: ["/api/users", viewingUserId, "houses"],
    queryFn: async () => {
      const response = await fetch(`/api/users/${viewingUserId}/houses?roleScope=employee`);
      if (!response.ok) throw new Error("Failed to fetch user houses");
      return response.json();
    },
    enabled: !!viewingUserId,
  });
  
  const currentHouse = userHouses[0];
  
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
  const currentPoints = user?.currentPoints || 0;
  const thresholds = RANK_POINT_THRESHOLDS[rank] || RANK_POINT_THRESHOLDS.Entry;
  const pointsForNextLevel = thresholds[level - 1] || 500;
  const pointsProgress = Math.min((currentPoints / pointsForNextLevel) * 100, 100);
  const pointsToNext = Math.max(pointsForNextLevel - currentPoints, 0);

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
    { label: "Total XP", value: (user?.totalXpLifetime || 0).toLocaleString(), icon: Zap, color: "text-amber-500" },
    { label: "Current Level", value: user?.currentLevel || 1, icon: TrendingUp, color: "text-blue-500" },
    { label: "Badges Earned", value: achievements.length, icon: Award, color: "text-purple-500" },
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

              <div className="text-center p-4 rounded-lg bg-muted/30">
                <div className="text-3xl font-bold text-primary">{currentPoints}</div>
                <div className="text-sm text-muted-foreground">Current Points</div>
                <div className="mt-2 w-32">
                  <Progress value={pointsProgress} className="h-2" />
                  <p className="text-xs text-muted-foreground mt-1">{pointsToNext} points to next level</p>
                </div>
              </div>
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

      <Tabs defaultValue="achievements" className="space-y-6">
        <TabsList>
          <TabsTrigger value="achievements" data-testid="tab-achievements">
            Achievements ({achievements.length})
          </TabsTrigger>
          <TabsTrigger value="activity" data-testid="tab-activity">
            Recent Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value="achievements" className="space-y-4">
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
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardContent className="p-0">
              {recentActivity.map((activity, index) => (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <div 
                    className="flex items-center justify-between p-4"
                    data-testid={`activity-${activity.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-muted">
                        <Star className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{activity.action}</p>
                        <p className="text-sm text-muted-foreground">{activity.target}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge variant="secondary" className="gap-1">
                        +{activity.xp} XP
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1 justify-end">
                        <Clock className="h-3 w-3" />
                        {activity.time}
                      </p>
                    </div>
                  </div>
                  {index < recentActivity.length - 1 && <Separator />}
                </motion.div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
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
