import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { useParams } from "wouter";
import { 
  User, Calendar as CalendarIcon, Award, TrendingUp,
  Camera, Zap, Clock, Target, Home, Building2, Users,
  Briefcase, FileText, Bell, Shield, Sun, Moon,
  Check, AlertCircle, ChevronRight, ChevronDown, LogOut,
  Download, Upload, Send, Eye, X, Plus, Inbox, Send as SendIcon,
  CloudUpload, Trash2, Laptop, Palmtree, Thermometer, CalendarDays, Info,
  FolderOpen, Pencil, MapPin, Coins
} from "lucide-react";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import Cropper from "react-easy-crop";
import type { Area, Point } from "react-easy-crop";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { TimeOffCalendar } from "@/components/time-off/time-off-calendar";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-provider";
import { RankBadge } from "@/components/game/rank-badge";
import { HouseBadge } from "@/components/game/house-badge";
import { ShiftControls } from "@/components/shift/shift-controls";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { 
  Rank, User as UserType, House, Department, 
  Badge as BadgeType, UserBadge, UserSettings, TimeOffRequestWithDays 
} from "@shared/schema";
import { RANK_XP_THRESHOLDS } from "@shared/schema";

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
  
  const diffTime = now.getTime() - start.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  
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
  return `${yearText}, ${monthText}`;
}

const RARITY_COLORS: Record<string, string> = {
  normal: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600",
  rare: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-300 dark:border-blue-700",
  legendary: "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-700",
  special: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-300 dark:border-green-700",
};

const COUNTRIES_CITIES: Record<string, string[]> = {
  "Romania": ["Bucharest", "Cluj-Napoca", "Timisoara"],
  "United States": ["New York", "Los Angeles", "Chicago", "San Francisco"],
  "United Kingdom": ["London", "Manchester", "Birmingham"],
  "Germany": ["Berlin", "Munich", "Frankfurt"],
  "France": ["Paris", "Lyon", "Marseille"],
};

const CITY_TIMEZONES: Record<string, string> = {
  "Bucharest": "Europe/Bucharest",
  "Cluj-Napoca": "Europe/Bucharest",
  "Timisoara": "Europe/Bucharest",
  "New York": "America/New_York",
  "Los Angeles": "America/Los_Angeles",
  "Chicago": "America/Chicago",
  "San Francisco": "America/Los_Angeles",
  "London": "Europe/London",
  "Manchester": "Europe/London",
  "Birmingham": "Europe/London",
  "Berlin": "Europe/Berlin",
  "Munich": "Europe/Berlin",
  "Frankfurt": "Europe/Berlin",
  "Paris": "Europe/Paris",
  "Lyon": "Europe/Paris",
  "Marseille": "Europe/Paris",
};

interface DocumentItem {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  fileUrl: string | null;
  signedFileUrl: string | null;
  status: "pending" | "submitted" | "approved" | "rejected";
  dueDate: string | null;
  downloadedAt: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  assignedBy: string;
  assignedByUser?: { displayName: string };
  assignedToUser?: { displayName: string };
  createdAt: string;
}

interface AssignableUser {
  id: string;
  displayName: string;
  email: string;
  role: string;
}

interface CareerTemplate {
  id: string;
  name: string;
  description: string | null;
}

interface DocumentTemplate {
  id: string;
  title: string;
  description: string | null;
  fileUrl: string;
  fileName: string;
  fileSize: number | null;
  createdBy: string;
  departmentId: string | null;
  createdAt: string;
  updatedAt: string;
}

function StatCard({ 
  icon: Icon, 
  label, 
  value, 
  color,
  testId 
}: { 
  icon: typeof Zap; 
  label: string; 
  value: string | number; 
  color: string;
  testId: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card data-testid={testId}>
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold">{value}</p>
              <p className="text-sm text-muted-foreground">{label}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function EditableStatCard({ 
  icon: Icon, 
  label, 
  value, 
  secondaryValue,
  color,
  testId,
  onClick,
  disabled
}: { 
  icon: typeof Zap; 
  label?: string; 
  value: string | number; 
  secondaryValue?: string;
  color: string;
  testId: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card 
        data-testid={testId}
        className={onClick && !disabled ? "cursor-pointer hover-elevate" : ""}
        onClick={onClick && !disabled ? onClick : undefined}
      >
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-2xl font-bold truncate">{value}</p>
              {label && <p className="text-sm text-muted-foreground">{label}</p>}
              {secondaryValue && (
                <p className="text-xs text-muted-foreground mt-1">{secondaryValue}</p>
              )}
            </div>
            {onClick && !disabled && (
              <Pencil className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function LocationDialog({
  open,
  onOpenChange,
  currentCountry,
  currentCity,
  onSave,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentCountry: string | null;
  currentCity: string | null;
  onSave: (country: string, city: string, timezone: string) => void;
  isPending: boolean;
}) {
  const [country, setCountry] = useState(currentCountry || "");
  const [city, setCity] = useState(currentCity || "");
  
  useEffect(() => {
    if (open) {
      setCountry(currentCountry || "");
      setCity(currentCity || "");
    }
  }, [open, currentCountry, currentCity]);
  
  const availableCities = country ? COUNTRIES_CITIES[country] || [] : [];
  
  const handleSave = () => {
    if (!country || !city) return;
    const timezone = CITY_TIMEZONES[city] || "";
    onSave(country, city, timezone);
  };
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Edit Location
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="country">Country</Label>
            <Select value={country} onValueChange={(val) => { setCountry(val); setCity(""); }}>
              <SelectTrigger id="country" data-testid="select-country">
                <SelectValue placeholder="Select country" />
              </SelectTrigger>
              <SelectContent>
                {Object.keys(COUNTRIES_CITIES).map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Select value={city} onValueChange={setCity} disabled={!country}>
              <SelectTrigger id="city" data-testid="select-city">
                <SelectValue placeholder={country ? "Select city" : "Select country first"} />
              </SelectTrigger>
              <SelectContent>
                {availableCities.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {city && CITY_TIMEZONES[city] && (
            <div className="p-3 rounded-lg bg-muted">
              <p className="text-sm text-muted-foreground">Timezone will be set to:</p>
              <p className="font-medium">{CITY_TIMEZONES[city]}</p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={!country || !city || isPending}
            data-testid="button-save-location"
          >
            {isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function WorkingHoursDialog({
  open,
  onOpenChange,
  currentStart,
  currentEnd,
  onSave,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentStart: string | null;
  currentEnd: string | null;
  onSave: (start: string, end: string) => void;
  isPending: boolean;
}) {
  const [startTime, setStartTime] = useState(currentStart || "09:00");
  
  const calculateEndTime = (start: string): string => {
    const [hours, minutes] = start.split(":").map(Number);
    const totalMinutes = hours * 60 + minutes + 540;
    const endHours = Math.floor(totalMinutes / 60) % 24;
    const endMinutes = totalMinutes % 60;
    return `${endHours.toString().padStart(2, "0")}:${endMinutes.toString().padStart(2, "0")}`;
  };
  
  const endTime = calculateEndTime(startTime);
  
  useEffect(() => {
    if (open) {
      setStartTime(currentStart || "09:00");
    }
  }, [open, currentStart]);
  
  const handleSave = () => {
    onSave(startTime, endTime);
  };
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Edit Working Hours
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <p className="text-sm text-muted-foreground">
            Set your start time. End time is automatically calculated (9 hours total: 8-hour shift + 1-hour break).
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start-time">Start Time</Label>
              <Input
                id="start-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                data-testid="input-start-time"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end-time">End Time (auto-calculated)</Label>
              <Input
                id="end-time"
                type="time"
                value={endTime}
                disabled
                className="bg-muted cursor-not-allowed"
                data-testid="input-end-time"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={isPending}
            data-testid="button-save-hours"
          >
            {isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OverviewTab({ 
  user, 
  departmentName, 
  currentHouse, 
  careerTemplate,
  totalEmployees,
  totalDepartments,
  isViewingOther,
  targetUserId,
  viewerRole,
}: { 
  user: UserType | null; 
  departmentName: string | null;
  currentHouse: House | null;
  careerTemplate: CareerTemplate | null;
  totalEmployees?: number;
  totalDepartments?: number;
  isViewingOther?: boolean;
  targetUserId?: string;
  viewerRole?: "employee" | "manager" | "owner";
}) {
  const { toast } = useToast();
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);
  const [workingHoursDialogOpen, setWorkingHoursDialogOpen] = useState(false);
  
  const updateUserMutation = useMutation({
    mutationFn: async (data: { country?: string; city?: string; timezone?: string; workingHoursStart?: string; workingHoursEnd?: string }) => {
      if (!user) throw new Error("No user");
      const res = await apiRequest("PATCH", `/api/users/${user.id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/me"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats?role=employee"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats?role=manager"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats?role=owner"] });
      if (user?.id) {
        queryClient.invalidateQueries({ queryKey: ["/api/users", user.id] });
      }
      toast({
        title: "Profile Updated",
        description: "Your profile has been updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update profile.",
        variant: "destructive",
      });
    },
  });
  
  const handleSaveLocation = (country: string, city: string, timezone: string) => {
    updateUserMutation.mutate({ country, city, timezone }, {
      onSuccess: () => setLocationDialogOpen(false),
    });
  };
  
  const handleSaveWorkingHours = (start: string, end: string) => {
    updateUserMutation.mutate({ workingHoursStart: start, workingHoursEnd: end }, {
      onSuccess: () => setWorkingHoursDialogOpen(false),
    });
  };
  
  if (!user) return null;
  
  const ptoRemaining = (user.ptoDaysTotal || 21) - (user.ptoDaysUsed || 0);
  const isOwner = user.role === "owner";
  
  const locationValue = user.city && user.country 
    ? `${user.city}, ${user.country}` 
    : "Not set";
  
  const workingHoursValue = user.workingHoursStart && user.workingHoursEnd
    ? `${user.workingHoursStart} - ${user.workingHoursEnd}`
    : "Not set";
  
  const timezoneValue = user.timezone || "Not set";
  
  const canEdit = !isViewingOther;
  
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <EditableStatCard
          icon={MapPin}
          label={locationValue === "Not set" ? "Location" : undefined}
          value={locationValue}
          secondaryValue={timezoneValue !== "Not set" ? `Timezone: ${timezoneValue}` : undefined}
          color="bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400"
          testId="stat-location"
          onClick={canEdit ? () => setLocationDialogOpen(true) : undefined}
          disabled={!canEdit}
        />
        <EditableStatCard
          icon={Clock}
          label="Working Hours"
          value={workingHoursValue}
          color="bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400"
          testId="stat-working-hours"
          onClick={canEdit ? () => setWorkingHoursDialogOpen(true) : undefined}
          disabled={!canEdit}
        />
      </div>
      
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {isOwner ? (
          <>
            <StatCard
              icon={Users}
              label="Total Employees"
              value={(totalEmployees || 0).toLocaleString()}
              color="bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
              testId="stat-total-employees"
            />
            <StatCard
              icon={Building2}
              label="Departments"
              value={(totalDepartments || 0).toLocaleString()}
              color="bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400"
              testId="stat-total-departments"
            />
          </>
        ) : (
          <>
            <StatCard
              icon={Zap}
              label="Career XP"
              value={(user.totalXpLifetime || 0).toLocaleString()}
              color="bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
              testId="stat-career-xp"
            />
            <StatCard
              icon={Home}
              label="House Points"
              value={(user.lifetimePoints || 0).toLocaleString()}
              color="bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400"
              testId="stat-house-points"
            />
            <StatCard
              icon={Coins}
              label="Coin Balance"
              value={(user.coins || 0).toLocaleString()}
              color="bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400"
              testId="stat-coins"
            />
          </>
        )}
        <StatCard
          icon={CalendarIcon}
          label="PTO Available"
          value={`${ptoRemaining} days`}
          color="bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
          testId="stat-pto-available"
        />
        <StatCard
          icon={Clock}
          label="Tenure"
          value={getTenure(user.employmentStartDate || user.createdAt)}
          color="bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
          testId="stat-tenure"
        />
      </div>

      <Card data-testid="card-career-info">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="h-5 w-5" />
            Career Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">
                {user.role === "owner" ? "Role" : "Department"}
              </p>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium" data-testid="text-department">
                  {user.role === "owner" ? "Company Owner" : (departmentName || "Not assigned")}
                </span>
              </div>
            </div>
            
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">House</p>
              <div data-testid="text-house">
                {user.role === "owner" ? (
                  <span className="text-muted-foreground">Owners oversee all houses</span>
                ) : currentHouse ? (
                  <HouseBadge house={currentHouse} />
                ) : (
                  <span className="text-muted-foreground">Not assigned</span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">
                {user.role === "owner" ? "Position" : "Career Path"}
              </p>
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium" data-testid="text-career-path">
                  {user.role === "owner" 
                    ? (user.titleLabel || "Owner") 
                    : (careerTemplate?.name || user.titleLabel || "Not assigned")}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Current Position</p>
              <div data-testid="text-position">
                <RankBadge 
                  rank={(user.currentRank || "Team Member") as Rank} 
                  level={user.currentLevel || 1}
                  size="sm"
                />
              </div>
            </div>
          </div>

        </CardContent>
      </Card>

      <ShiftControls 
        userRole={user.role as "employee" | "manager" | "owner"} 
        viewOnly={isViewingOther}
        targetUserId={targetUserId}
        viewerRole={viewerRole}
      />
      
      <LocationDialog
        open={locationDialogOpen}
        onOpenChange={setLocationDialogOpen}
        currentCountry={user.country || null}
        currentCity={user.city || null}
        onSave={handleSaveLocation}
        isPending={updateUserMutation.isPending}
      />
      
      <WorkingHoursDialog
        open={workingHoursDialogOpen}
        onOpenChange={setWorkingHoursDialogOpen}
        currentStart={user.workingHoursStart || null}
        currentEnd={user.workingHoursEnd || null}
        onSave={handleSaveWorkingHours}
        isPending={updateUserMutation.isPending}
      />
    </div>
  );
}

function BadgesTab({ userId, titleLabel }: { userId: string; titleLabel?: string }) {
  const { data: userBadges = [], isLoading } = useQuery<(UserBadge & { badge: BadgeType })[]>({
    queryKey: ["/api/users", userId, "badges"],
    enabled: !!userId,
  });

  // Create title badge if user has a leadership title
  const titleBadge = titleLabel && ["Minister", "Head Master", "Head of House"].includes(titleLabel) ? {
    id: `title-${titleLabel.toLowerCase().replace(/\s+/g, '-')}`,
    name: titleLabel,
    rarity: "legendary" as const,
    description: titleLabel === "Minister" 
      ? "The highest leadership position" 
      : titleLabel === "Head Master" 
      ? "Oversees all houses and departments" 
      : "Leads a house in the organization",
  } : null;

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <Skeleton key={i} className="h-32 rounded-lg" />
        ))}
      </div>
    );
  }

  const hasBadges = userBadges.length > 0 || titleBadge;

  if (!hasBadges) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Award className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Badges Yet</h3>
          <p className="text-muted-foreground">
            Complete tutorials and assignments to earn badges!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {/* Title badge first if present */}
      {titleBadge && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          data-testid={`badge-card-${titleBadge.id}`}
        >
          <Card className="overflow-visible border-amber-400 dark:border-amber-500">
            <CardContent className="pt-6 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full mb-3 bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-100 dark:from-amber-900/40 dark:via-yellow-900/30 dark:to-amber-900/40 shadow-amber-500/50 shadow-lg">
                <Award className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
              <h4 className="font-medium text-sm mb-1">{titleBadge.name}</h4>
              <Badge 
                variant="outline" 
                className="text-xs bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-100 dark:from-amber-900/40 dark:via-yellow-900/30 dark:to-amber-900/40 border-amber-400 dark:border-amber-500 text-amber-700 dark:text-amber-300"
              >
                Leadership
              </Badge>
            </CardContent>
          </Card>
        </motion.div>
      )}
      {userBadges.map((ub) => (
        <motion.div
          key={ub.id}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          data-testid={`badge-card-${ub.badge.id}`}
        >
          <Card className="overflow-visible">
            <CardContent className="pt-6 text-center">
              <div className={`inline-flex items-center justify-center w-12 h-12 rounded-full mb-3 ${RARITY_COLORS[ub.badge.rarity || "normal"]}`}>
                <Award className="h-6 w-6" />
              </div>
              <h4 className="font-medium text-sm mb-1">{ub.badge.name}</h4>
              <Badge 
                variant="outline" 
                className={`text-xs ${RARITY_COLORS[ub.badge.rarity || "normal"]}`}
              >
                {ub.badge.rarity || "normal"}
              </Badge>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}

function DocumentsTab({ userId, userRole }: { userId: string; userRole: "employee" | "manager" | "owner" }) {
  const { toast } = useToast();
  const [activeSubTab, setActiveSubTab] = useState<"inbox" | "outbox" | "signed" | "templates">("inbox");
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"send" | "assign">("send");
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [reviewingDoc, setReviewingDoc] = useState<DocumentItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const [downloadingDocs, setDownloadingDocs] = useState<Set<string>>(new Set());
  
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<DocumentTemplate | null>(null);
  const [templateForm, setTemplateForm] = useState({ title: "", description: "", fileUrl: "", fileName: "" });
  const [templateUploadedFile, setTemplateUploadedFile] = useState<{ name: string; objectPath: string } | null>(null);
  const [isUploadingTemplateFile, setIsUploadingTemplateFile] = useState(false);
  const templateDropzoneRef = useRef<HTMLDivElement>(null);
  
  const downloadMutation = useMutation({
    mutationFn: async (docId: string) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/download`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents/inbox"] });
    },
  });
  
  const handleDownload = (docId: string) => {
    setDownloadingDocs(prev => new Set(prev).add(docId));
    setTimeout(() => {
      setDownloadingDocs(prev => {
        const next = new Set(prev);
        next.delete(docId);
        return next;
      });
      // Persist to database
      downloadMutation.mutate(docId);
    }, 2000);
  };
  
  // Helper to check if a document has been downloaded (from server data)
  const isDocumentDownloaded = (doc: DocumentItem) => {
    return !!doc.downloadedAt;
  };
  
  // Helper to get the download filename with SEMNAT_ prefix
  const getSignedDownloadFilename = (doc: DocumentItem) => {
    if (!doc.fileUrl) return "SEMNAT_document";
    // Extract filename from URL
    const urlParts = doc.fileUrl.split("/");
    const originalFilename = urlParts[urlParts.length - 1] || doc.title;
    // Decode any URL encoding
    const decodedFilename = decodeURIComponent(originalFilename);
    return `SEMNAT_${decodedFilename}`;
  };
  
  const [assignForm, setAssignForm] = useState({
    title: "",
    description: "",
    fileUrl: "",
    dueDate: "",
    recipientId: "",
  });
  const [uploadedFile, setUploadedFile] = useState<{ name: string; objectPath: string } | null>(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const dropzoneRef = useRef<HTMLDivElement>(null);

  const canManageDocuments = userRole === "manager" || userRole === "owner";

  const { data: inboxDocs = [], isLoading: isLoadingInbox } = useQuery<DocumentItem[]>({
    queryKey: ["/api/documents/inbox"],
    enabled: !!userId,
  });

  const { data: outboxDocs = [], isLoading: isLoadingOutbox } = useQuery<DocumentItem[]>({
    queryKey: ["/api/documents/outbox"],
    enabled: !!userId,
  });

  const { data: approvedDocs = [], isLoading: isLoadingApproved } = useQuery<DocumentItem[]>({
    queryKey: ["/api/documents/approved"],
    enabled: !!userId,
  });

  const { data: assignableUsers = [] } = useQuery<AssignableUser[]>({
    queryKey: ["/api/users"],
    enabled: assignDialogOpen,
  });

  const { data: templates = [], isLoading: isLoadingTemplates } = useQuery<DocumentTemplate[]>({
    queryKey: ["/api/document-templates"],
    enabled: !!userId,
  });

  // For employees: show managers and owners (upper management they can send docs to)
  // For "assign" mode: managers/owners assign to employees
  // For "send" mode: anyone can send to anyone above or below them
  const filteredAssignableUsers = assignableUsers.filter(u => {
    if (dialogMode === "assign") {
      // Assign mode: managers assign to employees, owners to everyone
      if (userRole === "owner") return u.role !== "owner";
      if (userRole === "manager") return u.role === "employee";
      return false;
    } else {
      // Send mode: can send to anyone except yourself
      if (userRole === "owner") return u.role !== "owner";
      if (userRole === "manager") return u.role === "employee" || u.role === "owner";
      if (userRole === "employee") return u.role === "manager" || u.role === "owner";
      return false;
    }
  });
  
  // State for upper management confirmation dialog
  const [confirmUpperMgmtOpen, setConfirmUpperMgmtOpen] = useState(false);
  const [pendingRecipient, setPendingRecipient] = useState<{ id: string; name: string; role: string } | null>(null);
  
  // Check if recipient is upper management (owner) vs regular manager
  const isUpperManagement = (recipientId: string) => {
    const recipient = assignableUsers.find(u => u.id === recipientId);
    return recipient?.role === "owner";
  };

  const submitMutation = useMutation({
    mutationFn: async ({ docId, signedFileUrl }: { docId: string; signedFileUrl: string }) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/submit`, { signedFileUrl });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents/inbox"] });
      toast({
        title: "Document Submitted",
        description: "Your signed document has been submitted for review.",
      });
      setUploadingDocId(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit document. Please try again.",
        variant: "destructive",
      });
      setUploadingDocId(null);
    },
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ docId, action, rejectionReason }: { docId: string; action: "approve" | "reject"; rejectionReason?: string }) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/review`, { action, rejectionReason });
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents/outbox"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents/inbox"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents/approved"] });
      toast({
        title: variables.action === "approve" ? "Document Approved" : "Document Rejected",
        description: variables.action === "approve" 
          ? "The document has been approved."
          : "The document has been rejected.",
      });
      setReviewDialogOpen(false);
      setReviewingDoc(null);
      setRejectionReason("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to review document. Please try again.",
        variant: "destructive",
      });
    },
  });

  const assignMutation = useMutation({
    mutationFn: async (data: typeof assignForm) => {
      console.log("Assigning document with data:", data);
      const res = await apiRequest("POST", "/api/documents", {
        userId: data.recipientId,
        title: data.title,
        description: data.description || null,
        fileUrl: data.fileUrl || null,
        dueDate: data.dueDate || null,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents/outbox"] });
      toast({
        title: "Document Assigned",
        description: "The document has been assigned successfully.",
      });
      setAssignDialogOpen(false);
      setAssignForm({ title: "", description: "", fileUrl: "", dueDate: "", recipientId: "" });
      setUploadedFile(null);
    },
    onError: (error: Error) => {
      console.error("Assignment error:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to assign document. Please try again.",
        variant: "destructive",
      });
    },
  });

  const reminderMutation = useMutation({
    mutationFn: async (docId: string) => {
      const res = await apiRequest("POST", `/api/documents/${docId}/remind`);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Reminder Sent",
        description: "A reminder notification has been sent to the employee.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send reminder. Please try again.",
        variant: "destructive",
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (docId: string) => {
      const res = await apiRequest("DELETE", `/api/documents/${docId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents/outbox"] });
      toast({
        title: "Document Cancelled",
        description: "The document has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to cancel document. Please try again.",
        variant: "destructive",
      });
    },
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (data: { title: string; description: string; fileUrl: string; fileName: string }) => {
      const res = await apiRequest("POST", "/api/document-templates", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({
        title: "Template Created",
        description: "The document template has been created successfully.",
      });
      setTemplateDialogOpen(false);
      resetTemplateForm();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create template. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateTemplateMutation = useMutation({
    mutationFn: async ({ id, ...data }: { id: string; title?: string; description?: string; fileUrl?: string; fileName?: string }) => {
      const res = await apiRequest("PATCH", `/api/document-templates/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({
        title: "Template Updated",
        description: "The document template has been updated successfully.",
      });
      setTemplateDialogOpen(false);
      setEditingTemplate(null);
      resetTemplateForm();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update template. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/document-templates/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({
        title: "Template Deleted",
        description: "The document template has been deleted.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete template. Please try again.",
        variant: "destructive",
      });
    },
  });

  const resetTemplateForm = () => {
    setTemplateForm({ title: "", description: "", fileUrl: "", fileName: "" });
    setTemplateUploadedFile(null);
  };

  const openAddTemplateDialog = () => {
    setEditingTemplate(null);
    resetTemplateForm();
    setTemplateDialogOpen(true);
  };

  const openEditTemplateDialog = (template: DocumentTemplate) => {
    setEditingTemplate(template);
    setTemplateForm({
      title: template.title,
      description: template.description || "",
      fileUrl: template.fileUrl,
      fileName: template.fileName,
    });
    setTemplateUploadedFile({ name: template.fileName, objectPath: template.fileUrl });
    setTemplateDialogOpen(true);
  };

  const handleTemplateSubmit = () => {
    if (editingTemplate) {
      updateTemplateMutation.mutate({
        id: editingTemplate.id,
        title: templateForm.title,
        description: templateForm.description || undefined,
        fileUrl: templateForm.fileUrl,
        fileName: templateForm.fileName,
      });
    } else {
      createTemplateMutation.mutate({
        title: templateForm.title,
        description: templateForm.description,
        fileUrl: templateForm.fileUrl,
        fileName: templateForm.fileName,
      });
    }
  };

  const handleTemplateFileUpload = async (file: File) => {
    setIsUploadingTemplateFile(true);
    try {
      const urlRes = await fetch("/api/documents/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || "application/octet-stream",
          size: file.size,
        }),
      });
      
      if (!urlRes.ok) {
        const err = await urlRes.json();
        throw new Error(err.error || "Failed to get upload URL");
      }
      
      const { uploadURL, objectPath } = await urlRes.json();
      
      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      });
      
      if (!uploadRes.ok) {
        throw new Error("Failed to upload file");
      }
      
      setTemplateUploadedFile({ name: file.name, objectPath });
      setTemplateForm(f => ({ ...f, fileUrl: objectPath, fileName: file.name }));
      
      toast({
        title: "File Uploaded",
        description: `${file.name} uploaded successfully.`,
      });
    } catch (error: any) {
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload file. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploadingTemplateFile(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>, docId: string) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingDocId(docId);
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      submitMutation.mutate({ docId, signedFileUrl: base64 });
    };
    reader.onerror = () => {
      toast({
        title: "Error",
        description: "Failed to read file. Please try again.",
        variant: "destructive",
      });
      setUploadingDocId(null);
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDocumentFileUpload = async (file: File) => {
    setIsUploadingFile(true);
    try {
      const urlRes = await fetch("/api/documents/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || "application/octet-stream",
          size: file.size,
        }),
      });
      
      if (!urlRes.ok) {
        const err = await urlRes.json();
        throw new Error(err.error || "Failed to get upload URL");
      }
      
      const { uploadURL, objectPath } = await urlRes.json();
      
      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      });
      
      if (!uploadRes.ok) {
        throw new Error("Failed to upload file");
      }
      
      setUploadedFile({ name: file.name, objectPath });
      setAssignForm(f => ({ ...f, fileUrl: objectPath }));
      
      toast({
        title: "File Uploaded",
        description: `${file.name} uploaded successfully.`,
      });
    } catch (error: any) {
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload file. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploadingFile(false);
    }
  };

  const getStatusBadge = (status: DocumentItem["status"]) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">Needs Review</Badge>;
      case "submitted":
        return <Badge variant="outline" className="bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">Awaiting Approval</Badge>;
      case "approved":
        return <Badge variant="outline" className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">Approved</Badge>;
      case "rejected":
        return <Badge variant="outline" className="bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400">Rejected</Badge>;
      default:
        return null;
    }
  };

  // Loading state depends on which tab is active
  const isLoading = activeSubTab === "inbox" 
    ? isLoadingInbox 
    : activeSubTab === "signed" 
      ? isLoadingApproved
      : activeSubTab === "templates"
        ? isLoadingTemplates
        : isLoadingOutbox;
  
  // For "signed" tab, filter inbox to show only submitted/approved documents
  const signedDocs = inboxDocs.filter(doc => doc.status === "submitted" || doc.status === "approved");
  // For "outbox" (Sent) tab, filter out approved documents - they should only appear in Approved tab
  const sentDocs = outboxDocs.filter(doc => doc.status !== "approved");
  const documents = activeSubTab === "inbox" 
    ? inboxDocs 
    : activeSubTab === "signed" 
      ? signedDocs 
      : sentDocs;

  // Group approved documents by Year → Month → Employee
  // Uses the dedicated approved endpoint which returns all approved documents
  const groupedApprovedDocs = useMemo(() => {
    const grouped: Record<string, Record<string, Record<string, DocumentItem[]>>> = {};
    
    approvedDocs.forEach(doc => {
      // Use reviewedAt, then submittedAt, then dueDate, then createdAt for grouping
      const dateStr = doc.reviewedAt || doc.submittedAt || doc.dueDate || doc.createdAt;
      const date = new Date(dateStr);
      const year = date.getFullYear().toString();
      const month = format(date, "MMMM"); // e.g., "January"
      // For managers: group by the employee they assigned to
      // For employees: group by who assigned the document
      const employeeName = canManageDocuments 
        ? (doc.assignedToUser?.displayName || "Unknown Employee")
        : (doc.assignedByUser?.displayName || "Unknown Sender");
      
      if (!grouped[year]) grouped[year] = {};
      if (!grouped[year][month]) grouped[year][month] = {};
      if (!grouped[year][month][employeeName]) grouped[year][month][employeeName] = [];
      
      grouped[year][month][employeeName].push(doc);
    });
    
    return grouped;
  }, [approvedDocs, canManageDocuments]);

  // Track expanded state for collapsibles
  const [expandedYears, setExpandedYears] = useState<Record<string, boolean>>({});
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});
  const [expandedEmployees, setExpandedEmployees] = useState<Record<string, boolean>>({});

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <Skeleton key={i} className="h-24 rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Tabs value={activeSubTab} onValueChange={(v) => setActiveSubTab(v as "inbox" | "outbox" | "signed" | "templates")} className="w-full sm:w-auto">
          <TabsList className="grid w-full grid-cols-2 gap-1 h-auto sm:inline-flex sm:w-auto">
            <TabsTrigger value="inbox" data-testid="subtab-inbox" className="gap-1.5 px-2 py-2 text-xs sm:text-sm sm:px-3">
              <Inbox className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              Inbox
            </TabsTrigger>
            <TabsTrigger value="outbox" data-testid="subtab-sent" className="gap-1.5 px-2 py-2 text-xs sm:text-sm sm:px-3">
              <SendIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              Sent
            </TabsTrigger>
            <TabsTrigger value="signed" data-testid="subtab-approved" className="gap-1.5 px-2 py-2 text-xs sm:text-sm sm:px-3">
              <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              Approved
            </TabsTrigger>
            <TabsTrigger value="templates" data-testid="subtab-templates" className="gap-1.5 px-2 py-2 text-xs sm:text-sm sm:px-3">
              <FolderOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              Templates
            </TabsTrigger>
          </TabsList>
        </Tabs>
        
        {canManageDocuments && activeSubTab !== "templates" && activeSubTab !== "outbox" && (
          <Button onClick={() => { setDialogMode("assign"); setAssignDialogOpen(true); }} data-testid="button-assign-document">
            <Plus className="h-4 w-4 mr-2" />
            Assign Document
          </Button>
        )}
        {activeSubTab === "outbox" && (
          <Button onClick={() => { setDialogMode("send"); setAssignDialogOpen(true); }} data-testid="button-send-document">
            <SendIcon className="h-4 w-4 mr-2" />
            Send Document
          </Button>
        )}
        {canManageDocuments && activeSubTab === "templates" && (
          <Button onClick={openAddTemplateDialog} data-testid="button-add-template">
            <Plus className="h-4 w-4 mr-2" />
            Add Template
          </Button>
        )}
      </div>

      {activeSubTab === "templates" ? (
        // Templates tab content
        templates.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FolderOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Templates</h3>
              <p className="text-muted-foreground">
                {canManageDocuments 
                  ? "Create reusable document templates for your team."
                  : "No templates have been uploaded yet."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {templates.map((template) => (
              <Card key={template.id} className="overflow-visible" data-testid={`template-card-${template.id}`}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
                        <h4 className="font-medium">{template.title}</h4>
                      </div>
                      {template.description && (
                        <p className="text-sm text-muted-foreground mt-1">{template.description}</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-2">{template.fileName}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={template.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={template.fileName}
                      >
                        <Button 
                          className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                          data-testid={`button-download-template-${template.id}`}
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Download
                        </Button>
                      </a>
                      {canManageDocuments && (
                        <>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => openEditTemplateDialog(template)}
                            data-testid={`button-edit-template-${template.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => deleteTemplateMutation.mutate(template.id)}
                            data-testid={`button-delete-template-${template.id}`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : activeSubTab === "signed" ? (
        // Hierarchical collapsible view for Approved tab
        Object.keys(groupedApprovedDocs).length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Approved Documents</h3>
              <p className="text-muted-foreground">No approved documents yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {Object.entries(groupedApprovedDocs)
              .sort(([a], [b]) => parseInt(b) - parseInt(a)) // Sort years descending
              .map(([year, months]) => (
                <Collapsible
                  key={year}
                  open={expandedYears[year] ?? true}
                  onOpenChange={(open) => setExpandedYears(prev => ({ ...prev, [year]: open }))}
                >
                  <CollapsibleTrigger asChild>
                    <Button 
                      variant="ghost" 
                      className="w-full justify-between p-4 h-auto"
                      data-testid={`collapse-year-${year}`}
                    >
                      <span className="text-lg font-semibold">{year}</span>
                      <ChevronDown className={`h-5 w-5 transition-transform ${expandedYears[year] ?? true ? "rotate-180" : ""}`} />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pl-4 space-y-2">
                    {Object.entries(months)
                      .sort(([a], [b]) => {
                        const monthOrder = ["December", "November", "October", "September", "August", "July", "June", "May", "April", "March", "February", "January"];
                        return monthOrder.indexOf(a) - monthOrder.indexOf(b);
                      })
                      .map(([month, employees]) => (
                        <Collapsible
                          key={`${year}-${month}`}
                          open={expandedMonths[`${year}-${month}`] ?? true}
                          onOpenChange={(open) => setExpandedMonths(prev => ({ ...prev, [`${year}-${month}`]: open }))}
                        >
                          <CollapsibleTrigger asChild>
                            <Button 
                              variant="ghost" 
                              className="w-full justify-between p-3 h-auto"
                              data-testid={`collapse-month-${year}-${month}`}
                            >
                              <span className="font-medium">{month}</span>
                              <ChevronDown className={`h-4 w-4 transition-transform ${expandedMonths[`${year}-${month}`] ?? true ? "rotate-180" : ""}`} />
                            </Button>
                          </CollapsibleTrigger>
                          <CollapsibleContent className="pl-4 space-y-2">
                            {Object.entries(employees)
                              .sort(([a], [b]) => a.localeCompare(b)) // Sort employees alphabetically
                              .map(([employeeName, docs]) => (
                                <Collapsible
                                  key={`${year}-${month}-${employeeName}`}
                                  open={expandedEmployees[`${year}-${month}-${employeeName}`] ?? false}
                                  onOpenChange={(open) => setExpandedEmployees(prev => ({ ...prev, [`${year}-${month}-${employeeName}`]: open }))}
                                >
                                  <CollapsibleTrigger asChild>
                                    <Button 
                                      variant="outline" 
                                      className="w-full justify-between p-3 h-auto"
                                      data-testid={`collapse-employee-${year}-${month}-${employeeName}`}
                                    >
                                      <div className="flex items-center gap-2">
                                        <User className="h-4 w-4" />
                                        <span>{employeeName}</span>
                                        <Badge variant="secondary" className="ml-2">{docs.length}</Badge>
                                      </div>
                                      <ChevronDown className={`h-4 w-4 transition-transform ${expandedEmployees[`${year}-${month}-${employeeName}`] ? "rotate-180" : ""}`} />
                                    </Button>
                                  </CollapsibleTrigger>
                                  <CollapsibleContent className="pl-4 pt-2 space-y-2">
                                    {docs.map((doc) => (
                                      <Card key={doc.id} data-testid={`doc-approved-${doc.id}`}>
                                        <CardContent className="py-3">
                                          <div className="flex items-start justify-between gap-4 flex-wrap">
                                            <div className="flex-1 min-w-0">
                                              <div className="flex items-center gap-2 flex-wrap">
                                                <h4 className="font-medium">{doc.title}</h4>
                                                {getStatusBadge(doc.status)}
                                              </div>
                                              {doc.description && (
                                                <p className="text-sm text-muted-foreground mt-1">{doc.description}</p>
                                              )}
                                              {doc.dueDate && (
                                                <p className="text-sm text-muted-foreground mt-1">
                                                  Due: {new Date(doc.dueDate).toLocaleDateString()}
                                                </p>
                                              )}
                                            </div>
                                            {doc.signedFileUrl && (
                                              <Button 
                                                asChild
                                                className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                                                data-testid={`button-download-signed-${doc.id}`}
                                              >
                                                <a href={doc.signedFileUrl} download target="_blank" rel="noopener noreferrer">
                                                  <Download className="h-4 w-4 mr-2" />
                                                  Download
                                                </a>
                                              </Button>
                                            )}
                                          </div>
                                        </CardContent>
                                      </Card>
                                    ))}
                                  </CollapsibleContent>
                                </Collapsible>
                              ))}
                          </CollapsibleContent>
                        </Collapsible>
                      ))}
                  </CollapsibleContent>
                </Collapsible>
              ))}
          </div>
        )
      ) : documents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              {activeSubTab === "inbox" ? "No Documents" : "No Sent Documents"}
            </h3>
            <p className="text-muted-foreground">
              {activeSubTab === "inbox" 
                ? "You don't have any documents assigned to you." 
                : "You haven't sent any documents yet."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {documents.map((doc) => (
            <Card key={doc.id} data-testid={`doc-${activeSubTab}-${doc.id}`}>
              <CardContent className="py-4">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-medium">{doc.title}</h4>
                      {getStatusBadge(doc.status)}
                    </div>
                    {doc.description && (
                      <p className="text-sm text-muted-foreground mt-1">{doc.description}</p>
                    )}
                    <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
                      {doc.dueDate && (
                        <span className={doc.status === "pending" ? "text-amber-600 dark:text-amber-400" : ""}>
                          Due: {new Date(doc.dueDate).toLocaleDateString()}
                        </span>
                      )}
                      {/* Inbox: show sender for docs assigned to me, show recipient for submitted docs I need to review */}
                      {activeSubTab === "inbox" && doc.status === "submitted" && doc.assignedToUser && (
                        <span>From: {doc.assignedToUser.displayName}</span>
                      )}
                      {activeSubTab === "inbox" && doc.status !== "submitted" && doc.assignedByUser && (
                        <span>From: {doc.assignedByUser.displayName}</span>
                      )}
                      {activeSubTab === "outbox" && doc.assignedToUser && (
                        <span>To: {doc.assignedToUser.displayName}</span>
                      )}
                    </div>
                    {doc.status === "rejected" && doc.rejectionReason && (
                      <p className="text-sm text-red-600 dark:text-red-400 mt-2">
                        Rejection reason: {doc.rejectionReason}
                      </p>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Download button for inbox only - hide once document is submitted */}
                    {activeSubTab === "inbox" && doc.fileUrl && (doc.status === "pending" || doc.status === "rejected") && (
                      <Button 
                        asChild
                        className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                        data-testid={`button-download-${doc.id}`}
                        disabled={downloadingDocs.has(doc.id)}
                      >
                        <a 
                          href={doc.fileUrl} 
                          download={getSignedDownloadFilename(doc)}
                          target="_blank" 
                          rel="noopener noreferrer"
                          onClick={() => handleDownload(doc.id)}
                        >
                          <Download className="h-4 w-4 mr-2" />
                          {downloadingDocs.has(doc.id) 
                            ? "Downloading..." 
                            : isDocumentDownloaded(doc) 
                              ? "Re-Download" 
                              : "Download"}
                        </a>
                      </Button>
                    )}
                    
                    {/* Upload Signed button - only show after download, hide once submitted */}
                    {activeSubTab === "inbox" && (doc.status === "pending" || doc.status === "rejected") && isDocumentDownloaded(doc) && (
                      <>
                        <input
                          type="file"
                          ref={fileInputRef}
                          onChange={(e) => handleFileUpload(e, doc.id)}
                          className="hidden"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          data-testid={`input-upload-${doc.id}`}
                        />
                        <Button
                          onClick={() => {
                            setUploadingDocId(doc.id);
                            fileInputRef.current?.click();
                          }}
                          disabled={uploadingDocId === doc.id}
                          data-testid={`button-upload-signed-${doc.id}`}
                        >
                          <Upload className="h-4 w-4 mr-2" />
                          {uploadingDocId === doc.id ? "Uploading..." : "Upload Signed"}
                        </Button>
                      </>
                    )}
                    
                    {/* Manager/Owner: Review button for submitted documents in inbox */}
                    {activeSubTab === "inbox" && doc.status === "submitted" && canManageDocuments && (
                      <Button
                        onClick={() => {
                          setReviewingDoc(doc);
                          setReviewDialogOpen(true);
                        }}
                        data-testid={`button-review-${doc.id}`}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        Review
                      </Button>
                    )}
                    
                    {/* Outbox (Sent) tab actions */}
                    {activeSubTab === "outbox" && doc.status === "pending" && (
                      <>
                        <Button
                          className="bg-amber-500 hover:bg-amber-600 text-white border-amber-500"
                          onClick={() => reminderMutation.mutate(doc.id)}
                          disabled={reminderMutation.isPending}
                          data-testid={`button-remind-${doc.id}`}
                        >
                          <Bell className="h-4 w-4 mr-2" />
                          {reminderMutation.isPending ? "Sending..." : "Reminder"}
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() => cancelMutation.mutate(doc.id)}
                          disabled={cancelMutation.isPending}
                          data-testid={`button-cancel-${doc.id}`}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          {cancelMutation.isPending ? "Cancelling..." : "Cancel"}
                        </Button>
                      </>
                    )}
                    
                    {activeSubTab === "outbox" && doc.status === "submitted" && (
                      <Button
                        onClick={() => {
                          setReviewingDoc(doc);
                          setReviewDialogOpen(true);
                        }}
                        data-testid={`button-review-${doc.id}`}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        Review
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={assignDialogOpen} onOpenChange={(open) => {
        setAssignDialogOpen(open);
        if (!open) setUploadedFile(null);
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dialogMode === "assign" ? "Assign Document" : "Send Document"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="doc-title">Title</Label>
              <Input
                id="doc-title"
                value={assignForm.title}
                onChange={(e) => setAssignForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Document title"
                data-testid="input-doc-title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-description">Description</Label>
              <Textarea
                id="doc-description"
                value={assignForm.description}
                onChange={(e) => setAssignForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Optional description"
                data-testid="input-doc-description"
              />
            </div>
            <div className="space-y-2">
              <Label>Document File</Label>
              <div
                ref={dropzoneRef}
                className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                  isUploadingFile ? "opacity-50 cursor-not-allowed" : "hover-elevate"
                } ${uploadedFile ? "border-green-500 bg-green-50 dark:bg-green-900/20" : "border-muted-foreground/25"}`}
                onClick={() => {
                  if (!isUploadingFile) {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = ".pdf,.doc,.docx,.jpg,.jpeg,.png";
                    input.onchange = (e) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      if (file) handleDocumentFileUpload(file);
                    };
                    input.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (dropzoneRef.current) {
                    dropzoneRef.current.classList.add("border-primary", "bg-primary/5");
                  }
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (dropzoneRef.current) {
                    dropzoneRef.current.classList.remove("border-primary", "bg-primary/5");
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (dropzoneRef.current) {
                    dropzoneRef.current.classList.remove("border-primary", "bg-primary/5");
                  }
                  const file = e.dataTransfer.files?.[0];
                  if (file && !isUploadingFile) {
                    handleDocumentFileUpload(file);
                  }
                }}
                data-testid="dropzone-document-file"
              >
                {isUploadingFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
                    <p className="text-sm text-muted-foreground">Uploading...</p>
                  </div>
                ) : uploadedFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="h-8 w-8 text-green-600 dark:text-green-400" />
                    <p className="font-medium">{uploadedFile.name}</p>
                    <p className="text-sm text-muted-foreground">Click to replace</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <CloudUpload className="h-8 w-8 text-muted-foreground" />
                    <p className="font-medium">Drop file here or click to upload</p>
                    <p className="text-sm text-muted-foreground">PDF, DOC, DOCX, JPG, PNG (max 10MB)</p>
                  </div>
                )}
              </div>
            </div>
            {dialogMode === "assign" && (
              <div className="space-y-2">
                <Label>Due Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={`w-full justify-start text-left font-normal ${!assignForm.dueDate && "text-muted-foreground"}`}
                      data-testid="input-doc-due-date"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {assignForm.dueDate ? format(new Date(assignForm.dueDate), "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={assignForm.dueDate ? new Date(assignForm.dueDate) : undefined}
                      onSelect={(date) => setAssignForm(f => ({ ...f, dueDate: date ? format(date, "yyyy-MM-dd") : "" }))}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="doc-recipient">Recipient</Label>
              <Select 
                value={assignForm.recipientId} 
                onValueChange={(v) => setAssignForm(f => ({ ...f, recipientId: v }))}
              >
                <SelectTrigger data-testid="select-doc-recipient">
                  <SelectValue placeholder="Select a user" />
                </SelectTrigger>
                <SelectContent>
                  {/* Upper Management Section */}
                  {filteredAssignableUsers.some(u => u.role === "owner") && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400">Upper Management</div>
                      {filteredAssignableUsers.filter(u => u.role === "owner").map((u) => (
                        <SelectItem 
                          key={u.id} 
                          value={u.id}
                          className="bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 focus:bg-red-100 dark:focus:bg-red-900/40"
                        >
                          {u.displayName} (Owner)
                        </SelectItem>
                      ))}
                      {filteredAssignableUsers.some(u => u.role !== "owner") && (
                        <div className="my-1 border-t border-border" />
                      )}
                    </>
                  )}
                  {/* Staff Section */}
                  {filteredAssignableUsers.some(u => u.role !== "owner") && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Staff</div>
                      {filteredAssignableUsers.filter(u => u.role !== "owner").map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.displayName} ({u.role === "manager" ? "Manager" : u.currentRank || "Employee"})
                        </SelectItem>
                      ))}
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAssignDialogOpen(false)} data-testid="button-cancel-assign">
              Cancel
            </Button>
            <Button 
              onClick={() => {
                // For employees sending to owner, show confirmation dialog
                if (userRole === "employee" && isUpperManagement(assignForm.recipientId)) {
                  const recipient = assignableUsers.find(u => u.id === assignForm.recipientId);
                  setPendingRecipient({
                    id: assignForm.recipientId,
                    name: recipient?.displayName || "Unknown",
                    role: recipient?.role || "owner"
                  });
                  setConfirmUpperMgmtOpen(true);
                } else {
                  assignMutation.mutate(assignForm);
                }
              }}
              disabled={!assignForm.title || !assignForm.recipientId || assignMutation.isPending}
              data-testid="button-confirm-assign"
            >
              {assignMutation.isPending ? "Sending..." : "Send"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Confirmation dialog for sending to upper management */}
      <AlertDialog open={confirmUpperMgmtOpen} onOpenChange={setConfirmUpperMgmtOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send to Upper Management?</AlertDialogTitle>
            <AlertDialogDescription>
              This document will be sent to <strong>{pendingRecipient?.name}</strong> ({pendingRecipient?.role === "owner" ? "Company Owner" : "Executive"}).
              <br /><br />
              Are you sure you want to send this document to upper management?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-upper-mgmt">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => {
                assignMutation.mutate(assignForm);
                setConfirmUpperMgmtOpen(false);
                setPendingRecipient(null);
              }}
              data-testid="button-confirm-upper-mgmt"
            >
              Yes, Send Document
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Review Document</DialogTitle>
          </DialogHeader>
          {reviewingDoc && (
            <div className="space-y-4">
              <div>
                <h4 className="font-medium">{reviewingDoc.title}</h4>
                {reviewingDoc.description && (
                  <p className="text-sm text-muted-foreground mt-1">{reviewingDoc.description}</p>
                )}
                {reviewingDoc.assignedToUser && (
                  <p className="text-sm text-muted-foreground mt-2">
                    Submitted by: {reviewingDoc.assignedToUser.displayName}
                    {reviewingDoc.submittedAt && (
                      <> on {format(new Date(reviewingDoc.submittedAt), "MMM d, yyyy 'at' h:mm a")}</>
                    )}
                  </p>
                )}
              </div>
              
              {reviewingDoc.signedFileUrl && (
                <Button variant="outline" asChild className="w-full">
                  <a href={reviewingDoc.signedFileUrl} download target="_blank" rel="noopener noreferrer">
                    <Download className="h-4 w-4 mr-2" />
                    Download Signed Document
                  </a>
                </Button>
              )}
              
              <div className="space-y-2">
                <Label htmlFor="rejection-reason">Rejection Reason (if rejecting)</Label>
                <Textarea
                  id="rejection-reason"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain why the document is being rejected..."
                  data-testid="input-rejection-reason"
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)} data-testid="button-cancel-review">
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={() => reviewingDoc && reviewMutation.mutate({ 
                docId: reviewingDoc.id, 
                action: "reject", 
                rejectionReason 
              })}
              disabled={!rejectionReason || reviewMutation.isPending}
              data-testid="button-reject-document"
            >
              <X className="h-4 w-4 mr-2" />
              Reject
            </Button>
            <Button 
              onClick={() => reviewingDoc && reviewMutation.mutate({ 
                docId: reviewingDoc.id, 
                action: "approve" 
              })}
              disabled={reviewMutation.isPending}
              data-testid="button-approve-document"
            >
              <Check className="h-4 w-4 mr-2" />
              Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={templateDialogOpen} onOpenChange={(open) => {
        setTemplateDialogOpen(open);
        if (!open) {
          resetTemplateForm();
          setEditingTemplate(null);
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Edit Template" : "Add Template"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="template-title">Title</Label>
              <Input
                id="template-title"
                value={templateForm.title}
                onChange={(e) => setTemplateForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Template title"
                data-testid="input-template-title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="template-description">Description</Label>
              <Textarea
                id="template-description"
                value={templateForm.description}
                onChange={(e) => setTemplateForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Optional description"
                data-testid="input-template-description"
              />
            </div>
            <div className="space-y-2">
              <Label>Template File</Label>
              <div
                ref={templateDropzoneRef}
                className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                  isUploadingTemplateFile ? "opacity-50 cursor-not-allowed" : "hover-elevate"
                } ${templateUploadedFile ? "border-green-500 bg-green-50 dark:bg-green-900/20" : "border-muted-foreground/25"}`}
                onClick={() => {
                  if (!isUploadingTemplateFile) {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = ".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png";
                    input.onchange = (e) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      if (file) handleTemplateFileUpload(file);
                    };
                    input.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (templateDropzoneRef.current) {
                    templateDropzoneRef.current.classList.add("border-primary", "bg-primary/5");
                  }
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (templateDropzoneRef.current) {
                    templateDropzoneRef.current.classList.remove("border-primary", "bg-primary/5");
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (templateDropzoneRef.current) {
                    templateDropzoneRef.current.classList.remove("border-primary", "bg-primary/5");
                  }
                  const file = e.dataTransfer.files?.[0];
                  if (file && !isUploadingTemplateFile) {
                    handleTemplateFileUpload(file);
                  }
                }}
                data-testid="dropzone-template-file"
              >
                {isUploadingTemplateFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
                    <p className="text-sm text-muted-foreground">Uploading...</p>
                  </div>
                ) : templateUploadedFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="h-8 w-8 text-green-600 dark:text-green-400" />
                    <p className="font-medium">{templateUploadedFile.name}</p>
                    <p className="text-sm text-muted-foreground">Click to replace</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <CloudUpload className="h-8 w-8 text-muted-foreground" />
                    <p className="font-medium">Drop file here or click to upload</p>
                    <p className="text-sm text-muted-foreground">PDF, DOC, DOCX, XLS, XLSX, JPG, PNG</p>
                  </div>
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setTemplateDialogOpen(false)} data-testid="button-cancel-template">
              Cancel
            </Button>
            <Button 
              onClick={handleTemplateSubmit}
              disabled={!templateForm.title || !templateForm.fileUrl || createTemplateMutation.isPending || updateTemplateMutation.isPending}
              data-testid="button-confirm-template"
            >
              {createTemplateMutation.isPending || updateTemplateMutation.isPending 
                ? "Saving..." 
                : editingTemplate ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SettingsTab({ userId }: { userId: string }) {
  const { toast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const { logout } = useAuth();
  const { 
    permission: pushPermission, 
    isSubscribed: isPushSubscribed,
    subscribe: subscribeToPush,
    unsubscribe: unsubscribeFromPush
  } = usePushNotifications();
  
  const { data: settings, isLoading } = useQuery<UserSettings>({
    queryKey: [`/api/users/${userId}/settings`],
    enabled: !!userId,
  });

  const [pushNotifications, setPushNotifications] = useState(true);
  const [showInLeaderboard, setShowInLeaderboard] = useState(true);
  const [dailyGoal, setDailyGoal] = useState(100);

  useEffect(() => {
    if (settings) {
      setPushNotifications(settings.pushNotifications ?? true);
      setShowInLeaderboard(settings.showXpInLeaderboard ?? true);
      setDailyGoal(settings.dailyGoalXp ?? 100);
    }
  }, [settings]);
  
  // Sync browser push subscription with settings
  useEffect(() => {
    if (settings?.pushNotifications && !isPushSubscribed && pushPermission !== 'denied' && pushPermission !== 'unsupported') {
      // Settings say push is enabled but we're not subscribed - try to subscribe
      subscribeToPush().catch(console.error);
    }
  }, [settings?.pushNotifications, isPushSubscribed, pushPermission, subscribeToPush]);

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<UserSettings>) => {
      const res = await apiRequest("PATCH", `/api/users/${userId}/settings`, updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/users/${userId}/settings`] });
      toast({
        title: "Settings saved",
        description: "Your preferences have been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleUpdate = (updates: Partial<UserSettings>) => {
    updateMutation.mutate(updates);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 rounded-lg" />
        <Skeleton className="h-32 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notifications
          </CardTitle>
          <CardDescription>
            Configure how you receive notifications about your progress
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="push-notif">Push Notifications</Label>
              <p className="text-sm text-muted-foreground">
                {pushPermission === 'denied' 
                  ? 'Notifications blocked - enable in browser settings'
                  : pushPermission === 'unsupported'
                  ? 'Push notifications not supported in this browser'
                  : 'Get instant notifications in your browser'}
              </p>
            </div>
            <Switch
              id="push-notif"
              checked={pushNotifications && isPushSubscribed}
              disabled={pushPermission === 'denied' || pushPermission === 'unsupported'}
              onCheckedChange={async (checked) => {
                if (checked) {
                  const success = await subscribeToPush();
                  if (success) {
                    setPushNotifications(true);
                    handleUpdate({ pushNotifications: true });
                    toast({
                      title: "Push notifications enabled",
                      description: "You'll now receive notifications in your browser.",
                    });
                  } else if (pushPermission === 'denied') {
                    toast({
                      title: "Notifications blocked",
                      description: "Please enable notifications in your browser settings.",
                      variant: "destructive",
                    });
                  }
                } else {
                  await unsubscribeFromPush();
                  setPushNotifications(false);
                  handleUpdate({ pushNotifications: false });
                }
              }}
              data-testid="switch-push-notifications"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {theme === "light" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            Appearance
          </CardTitle>
          <CardDescription>
            Customize how Levelboard looks
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Theme</Label>
              <p className="text-sm text-muted-foreground">
                Switch between light and dark mode
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              className="gap-2"
              data-testid="button-toggle-theme"
            >
              {theme === "light" ? (
                <>
                  <Moon className="h-4 w-4" />
                  Dark Mode
                </>
              ) : (
                <>
                  <Sun className="h-4 w-4" />
                  Light Mode
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LogOut className="h-5 w-5" />
            Account
          </CardTitle>
          <CardDescription>
            Sign out of your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="destructive"
            onClick={logout}
            className="gap-2"
            data-testid="button-sign-out"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

interface TimeOffRequest {
  id: string;
  userId: string;
  departmentId: string | null;
  type: "PTO" | "Sick" | "Remote" | "UTO";
  notes: string | null;
  dates: string[];
  status: "pending" | "approved" | "denied" | "cancelled";
  managerNotes: string | null;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  coinCost?: number | null;
  coinsHeld?: boolean;
}

interface CompanySettings {
  coinRewardsEnabled?: boolean;
}

interface TimeOffHoliday {
  name: string;
  date: Date;
  country: string;
}

function TimeOffTab({ 
  userId, 
  departmentId, 
  ptoAvailable,
  userCoins,
}: { 
  userId: string; 
  departmentId: string | null;
  ptoAvailable: number;
  userCoins: number;
}) {
  const { toast } = useToast();
  const [selectedDates, setSelectedDates] = useState<Date[]>([]);
  const [requestType, setRequestType] = useState<"PTO" | "Sick" | "Remote" | "UTO">("PTO");
  const [notes, setNotes] = useState("");
  const [useCoinBased, setUseCoinBased] = useState(false);
  
  const currentYear = new Date().getFullYear();
  
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  
  // Fetch company settings to check if coin rewards are enabled
  const { data: companySettings } = useQuery<CompanySettings>({
    queryKey: ["/api/company"],
    staleTime: 60000,
  });
  const coinRewardsEnabled = companySettings?.coinRewardsEnabled ?? false;
  
  // Fetch coin cost when dates are selected and using coins
  const { data: coinCostData } = useQuery<{ coinCost: number; days: number }>({
    queryKey: ["/api/time-off/coin-cost", selectedDates.map(d => format(d, "yyyy-MM-dd")).sort()],
    queryFn: async () => {
      if (selectedDates.length === 0) return { coinCost: 0, days: 0 };
      const sortedDates = selectedDates.map(d => format(d, "yyyy-MM-dd")).sort();
      const startDate = sortedDates[0];
      const endDate = sortedDates[sortedDates.length - 1];
      const response = await fetch(`/api/time-off/coin-cost?startDate=${startDate}&endDate=${endDate}`);
      if (!response.ok) return { coinCost: selectedDates.length * 8, days: selectedDates.length };
      return response.json();
    },
    enabled: useCoinBased && selectedDates.length > 0,
  });
  
  const coinCost = coinCostData?.coinCost ?? selectedDates.length * 8;
  const hasInsufficientCoins = useCoinBased && coinCost > userCoins;
  
  // Fetch both US and RO holidays
  const { data: usHolidays = [] } = useQuery<TimeOffHoliday[]>({
    queryKey: ["/api/time-off/holidays", { country: "US", year: currentYear }],
    queryFn: async () => {
      const response = await fetch(`/api/time-off/holidays?country=US&year=${currentYear}`);
      if (!response.ok) return [];
      return response.json();
    },
  });
  
  const { data: roHolidays = [] } = useQuery<TimeOffHoliday[]>({
    queryKey: ["/api/time-off/holidays", { country: "RO", year: currentYear }],
    queryFn: async () => {
      const response = await fetch(`/api/time-off/holidays?country=RO&year=${currentYear}`);
      if (!response.ok) return [];
      return response.json();
    },
  });
  
  const holidays = [...usHolidays, ...roHolidays];
  
  // Fetch department-wide calendar data (all approved time-off in the department)
  const { data: departmentCalendarData = [] } = useQuery<{ date: Date; userId: string; userName: string; type: string; status: string }[]>({
    queryKey: ["/api/time-off/calendar", { departmentId, year: calendarMonth.getFullYear(), month: calendarMonth.getMonth() + 1 }],
    queryFn: async () => {
      if (!departmentId) return [];
      const response = await fetch(`/api/time-off/calendar?departmentId=${departmentId}&year=${calendarMonth.getFullYear()}&month=${calendarMonth.getMonth() + 1}`);
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!departmentId,
  });
  
  const { data: requests = [], isLoading: isLoadingRequests } = useQuery<TimeOffRequestWithDays[]>({
    queryKey: ["/api/time-off/requests", { userId }],
    queryFn: async () => {
      const response = await fetch(`/api/time-off/requests?userId=${userId}`);
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!userId,
  });
  
  const submitMutation = useMutation({
    mutationFn: async (data: { userId: string; departmentId: string | null; type: string; notes: string; dates: string[]; isCoinBased?: boolean }) => {
      const res = await apiRequest("POST", "/api/time-off/requests", data);
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/calendar"] });
      queryClient.invalidateQueries({ queryKey: ["/api/coins/balance"] });
      toast({
        title: "Request Submitted",
        description: variables.isCoinBased 
          ? `Your time off request has been submitted. ${coinCost} coins have been deducted.`
          : "Your time off request has been submitted for approval.",
      });
      setSelectedDates([]);
      setNotes("");
      setUseCoinBased(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit request. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  const cancelMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const res = await apiRequest("DELETE", `/api/time-off/requests/${requestId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/calendar"] });
      toast({
        title: "Request Cancelled",
        description: "Your time off request has been cancelled.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel request. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  const handleSubmit = () => {
    if (selectedDates.length === 0) return;
    if (useCoinBased && hasInsufficientCoins) return;
    
    submitMutation.mutate({
      userId,
      departmentId,
      type: requestType.toLowerCase(),
      notes: notes.trim() || "",
      dates: selectedDates.map(d => format(d, "yyyy-MM-dd")),
      isCoinBased: useCoinBased,
    });
  };
  
  // Use department-wide calendar data for showing all team members' approved time-off
  const approvedTimeOffData = useMemo(() => {
    // Convert department calendar data to the format expected by TimeOffCalendar
    return departmentCalendarData.map(entry => ({
      date: new Date(entry.date),
      userId: entry.userId,
      userName: entry.userName,
      type: entry.type.toUpperCase(),
      status: entry.status,
    }));
  }, [departmentCalendarData]);
  
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-700">Pending</Badge>;
      case "approved":
        return <Badge className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-300 dark:border-green-700">Approved</Badge>;
      case "denied":
        return <Badge className="bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-300 dark:border-red-700">Denied</Badge>;
      case "cancelled":
        return <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };
  
  const getTypeBadge = (type: string) => {
    const normalizedType = type.toLowerCase();
    switch (normalizedType) {
      case "pto":
        return <Badge variant="outline" className="text-blue-600 dark:text-blue-400 border-blue-300 dark:border-blue-600">PTO</Badge>;
      case "sick":
        return <Badge variant="outline" className="text-red-600 dark:text-red-400 border-red-300 dark:border-red-600">Sick</Badge>;
      case "remote":
        return <Badge variant="outline" className="text-green-600 dark:text-green-400 border-green-300 dark:border-green-600">Remote</Badge>;
      case "uto":
        return <Badge variant="outline" className="text-orange-600 dark:text-orange-400 border-orange-300 dark:border-orange-600">UTO</Badge>;
      case "removal":
        return <Badge variant="outline" className="text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-600">Removal</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };
  
  const wouldExceedBalance = requestType === "PTO" && !useCoinBased && selectedDates.length > ptoAvailable;
  
  // Check if selected dates are the user's own approved time-off days (for removal mode)
  const selectedApprovedDays = useMemo(() => {
    return selectedDates.filter(selectedDate => 
      approvedTimeOffData.some(entry => 
        entry.userId === userId &&
        entry.status === 'approved' &&
        format(new Date(entry.date), 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd')
      )
    );
  }, [selectedDates, approvedTimeOffData, userId]);
  
  const isRemovalMode = selectedApprovedDays.length > 0 && selectedApprovedDays.length === selectedDates.length;
  
  // Get the type of time-off being removed (for display)
  const removalType = useMemo(() => {
    if (!isRemovalMode || selectedApprovedDays.length === 0) return null;
    const firstApprovedEntry = approvedTimeOffData.find(entry =>
      entry.userId === userId &&
      entry.status === 'approved' &&
      format(new Date(entry.date), 'yyyy-MM-dd') === format(selectedApprovedDays[0], 'yyyy-MM-dd')
    );
    return firstApprovedEntry?.type || null;
  }, [isRemovalMode, selectedApprovedDays, approvedTimeOffData, userId]);
  
  // Mutation for requesting removal
  const removalMutation = useMutation({
    mutationFn: async (data: { userId: string; dates: string[]; notes: string }) => {
      const res = await apiRequest("POST", "/api/time-off/removal-request", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/calendar"] });
      toast({
        title: "Removal Request Submitted",
        description: "Your request to remove these time-off days has been submitted for approval.",
      });
      setSelectedDates([]);
      setNotes("");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit removal request. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  const handleRemovalSubmit = () => {
    if (selectedApprovedDays.length === 0) return;
    removalMutation.mutate({
      userId,
      dates: selectedApprovedDays.map(d => format(d, "yyyy-MM-dd")),
      notes: notes.trim() || "",
    });
  };
  
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TimeOffCalendar
          mode="select"
          currentUserId={userId}
          selectedDates={selectedDates}
          onDatesChange={setSelectedDates}
          onMonthChange={setCalendarMonth}
          holidays={holidays}
          timeOffData={approvedTimeOffData}
        />
        
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" />
              {isRemovalMode ? "Request Removal" : "Request Time Off"}
            </CardTitle>
            <CardDescription>
              {isRemovalMode 
                ? "Request to cancel your approved time off days"
                : "Select dates on the calendar and fill in the details below"
              }
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {!isRemovalMode ? (
              <>
                <div className="space-y-3">
                  <Label>Request Type</Label>
                  <RadioGroup
                    value={requestType}
                    onValueChange={(value) => setRequestType(value as "PTO" | "Sick" | "Remote" | "UTO")}
                    className="flex flex-wrap gap-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="PTO" id="type-pto" data-testid="radio-pto" />
                      <Label htmlFor="type-pto" className="cursor-pointer flex items-center gap-1">
                        PTO
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Paid Time Off</p>
                          </TooltipContent>
                        </Tooltip>
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="UTO" id="type-uto" data-testid="radio-uto" />
                      <Label htmlFor="type-uto" className="cursor-pointer flex items-center gap-1">
                        UTO
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Unpaid Time Off</p>
                          </TooltipContent>
                        </Tooltip>
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Sick" id="type-sick" data-testid="radio-sick" />
                      <Label htmlFor="type-sick" className="cursor-pointer">Sick</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Remote" id="type-remote" data-testid="radio-remote" />
                      <Label htmlFor="type-remote" className="cursor-pointer">Remote</Label>
                    </div>
                  </RadioGroup>
                </div>
                
                {coinRewardsEnabled && requestType === "PTO" && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50/50 dark:bg-amber-900/10 border border-amber-200/50 dark:border-amber-800/50">
                    <div className="flex items-center gap-2">
                      <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <div className="space-y-0.5">
                        <Label htmlFor="use-coins" className="cursor-pointer">Use Coins Instead of PTO</Label>
                        <p className="text-xs text-muted-foreground">Your balance: {userCoins} coins</p>
                      </div>
                    </div>
                    <Switch
                      id="use-coins"
                      checked={useCoinBased}
                      onCheckedChange={setUseCoinBased}
                      data-testid="switch-use-coins"
                    />
                  </div>
                )}
                
                <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Selected Days</span>
                    <span className="font-semibold" data-testid="text-selected-days">{selectedDates.length}</span>
                  </div>
                  {requestType === "PTO" && !useCoinBased && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">PTO Available</span>
                      <span className="font-semibold text-green-600 dark:text-green-400" data-testid="text-pto-available">{ptoAvailable} days</span>
                    </div>
                  )}
                  {useCoinBased && selectedDates.length > 0 && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <Coins className="h-3.5 w-3.5" />
                          Coin Cost
                        </span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400" data-testid="text-coin-cost">
                          {coinCost} coins for {selectedDates.length} day{selectedDates.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Your Coin Balance</span>
                        <span className={`font-semibold ${hasInsufficientCoins ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`} data-testid="text-coin-balance">
                          {userCoins} coins
                        </span>
                      </div>
                    </>
                  )}
                </div>
                
                {wouldExceedBalance && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                    <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                    <p className="text-sm text-amber-700 dark:text-amber-300" data-testid="text-pto-warning">
                      This request exceeds your available PTO balance ({ptoAvailable} days available, {selectedDates.length} days requested)
                    </p>
                  </div>
                )}
                
                {hasInsufficientCoins && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                    <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" />
                    <p className="text-sm text-red-700 dark:text-red-300" data-testid="text-coin-warning">
                      Insufficient coins! You need {coinCost} coins but only have {userCoins}.
                    </p>
                  </div>
                )}
                
                <div className="space-y-2">
                  <Label htmlFor="notes">Notes (Optional)</Label>
                  <Textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add any additional notes for your manager..."
                    rows={3}
                    data-testid="input-time-off-notes"
                  />
                </div>
                
                <Button
                  className="w-full"
                  onClick={handleSubmit}
                  disabled={selectedDates.length === 0 || submitMutation.isPending || hasInsufficientCoins}
                  data-testid="button-submit-time-off"
                >
                  {submitMutation.isPending ? "Submitting..." : useCoinBased ? `Submit (${coinCost} coins)` : "Submit Request"}
                </Button>
              </>
            ) : (
              <>
                <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Days to Remove</span>
                    <span className="font-semibold text-red-600 dark:text-red-400" data-testid="text-removal-days">{selectedApprovedDays.length}</span>
                  </div>
                  {removalType && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Type</span>
                      <Badge variant="outline">{removalType}</Badge>
                    </div>
                  )}
                  {removalType?.toUpperCase() === "PTO" && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">PTO to Refund</span>
                      <span className="font-semibold text-green-600 dark:text-green-400">{selectedApprovedDays.length} days</span>
                    </div>
                  )}
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="removal-notes">Reason for Removal (Optional)</Label>
                  <Textarea
                    id="removal-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Why do you need to cancel this time off?"
                    rows={3}
                    data-testid="input-removal-notes"
                  />
                </div>
                
                <Button
                  className="w-full"
                  variant="destructive"
                  onClick={handleRemovalSubmit}
                  disabled={selectedApprovedDays.length === 0 || removalMutation.isPending}
                  data-testid="button-request-removal"
                >
                  {removalMutation.isPending ? "Submitting..." : "Request Remove"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
      
      <Card id="request-history">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Request History
          </CardTitle>
          <CardDescription>
            Your past and pending time off requests
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingRequests ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          ) : requests.length === 0 ? (
            <div className="text-center py-8">
              <CalendarDays className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No time off requests yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((request) => (
                <Card key={request.id} data-testid={`request-card-${request.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {getTypeBadge(request.type)}
                          {getStatusBadge(request.status)}
                          {request.coinCost && request.coinCost > 0 && (
                            <Badge variant="outline" className="text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-600 flex items-center gap-1">
                              <Coins className="h-3 w-3" />
                              {request.coinCost} coins
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm font-medium">
                          {request.days && request.days.length > 0 ? (
                            <>
                              {request.days.length === 1 
                                ? format(new Date(request.days[0].date), "MMM d, yyyy")
                                : `${format(new Date(request.days[0].date), "MMM d")} - ${format(new Date(request.days[request.days.length - 1].date), "MMM d, yyyy")}`
                              }
                              <span className="text-muted-foreground ml-2">
                                {request.coinCost && request.coinCost > 0 
                                  ? `(${request.coinCost} coins)`
                                  : `(${request.days.length} day${request.days.length !== 1 ? 's' : ''})`
                                }
                              </span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">No dates specified</span>
                          )}
                        </p>
                        {request.notes && (() => {
                          // Clean up notes by removing internal metadata
                          let cleanNotes = request.notes
                            .replace(/\nOriginal type: \w+/gi, '')
                            .replace(/Original type: \w+/gi, '')
                            .replace(/\nOriginal request IDs:.*$/gi, '')
                            .replace(/Original request IDs:.*$/gi, '')
                            .replace(/^Removal request: /i, '')
                            .replace(/^Removal request for \w+ days\. $/gi, '')
                            .trim();
                          return cleanNotes ? (
                            <p className="text-sm text-muted-foreground">{cleanNotes}</p>
                          ) : null;
                        })()}
                        {request.managerNotes && (
                          <p className="text-sm text-muted-foreground italic">
                            Manager: {request.managerNotes}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Submitted {format(new Date(request.createdAt), "MMM d, yyyy 'at' h:mm a")}
                        </p>
                      </div>
                      
                      {request.status === "pending" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => cancelMutation.mutate(request.id)}
                          disabled={cancelMutation.isPending}
                          data-testid={`button-cancel-request-${request.id}`}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Cancel
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface DashboardStats {
  user: UserType & { houseName?: string | null; departmentName?: string | null };
}

export default function ProfilePage() {
  const { toast } = useToast();
  const { user: authContextUser, updateUser } = useAuth();
  const params = useParams<{ userId?: string }>();
  const viewingUserId = params.userId;
  const isViewingOther = viewingUserId && viewingUserId !== authContextUser?.id;
  
  // Read tab from URL query parameter using window.location.search
  // (wouter's useLocation doesn't include query params)
  const getTabFromUrl = () => {
    const urlParams = new URLSearchParams(window.location.search);
    const tab = urlParams.get('tab');
    // Support both 'timeoff' and 'time-off' formats
    if (tab === 'time-off') return 'timeoff';
    const validTabs = ['overview', 'badges', 'documents', 'timeoff', 'settings'];
    return tab && validTabs.includes(tab) ? tab : 'overview';
  };
  
  const [activeTab, setActiveTab] = useState(getTabFromUrl);
  
  // Update tab when URL changes (for navigation from notifications)
  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getTabFromUrl());
    };
    
    // Check on mount and when search params change
    const newTab = getTabFromUrl();
    setActiveTab(newTab);
    
    // Handle hash scrolling after tab change
    const hash = window.location.hash.replace('#', '');
    if (hash) {
      setTimeout(() => {
        const element = document.getElementById(hash);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          element.classList.add('highlight-flash');
          setTimeout(() => {
            element.classList.remove('highlight-flash');
          }, 2000);
        }
      }, 300);
    }
    
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Use dashboard stats as the single source of truth (same as employee dashboard)
  // This ensures profile page shows the same data as the dashboard
  const { data: dashboardStats, isLoading: isLoadingStats } = useQuery<DashboardStats>({
    queryKey: ['/api/dashboard/stats?role=employee'],
    enabled: !isViewingOther && !!authContextUser,
  });

  const { data: otherUser } = useQuery<UserType>({
    queryKey: ['/api/users', viewingUserId],
    queryFn: async () => {
      const response = await fetch(`/api/users/${viewingUserId}`);
      if (!response.ok) throw new Error('Failed to fetch user');
      return response.json();
    },
    enabled: !!isViewingOther,
  });

  // Use dashboard stats user (correct data) instead of authContext user
  const user = isViewingOther ? otherUser : (dashboardStats?.user || authContextUser);
  // IMPORTANT: Only use dashboardStats.user.id for the profile user ID
  // authContextUser.id is the Google OAuth ID which doesn't match the users table ID
  const profileUserId = isViewingOther ? viewingUserId : dashboardStats?.user?.id;
  // Track if we have the correct user ID (from users table, not from auth)
  const hasCorrectUserId = isViewingOther ? !!viewingUserId : !!dashboardStats?.user?.id;

  const { data: currentHouse } = useQuery<House | null>({
    queryKey: ["/api/users", profileUserId, "house"],
    queryFn: async () => {
      const response = await fetch(`/api/users/${profileUserId}/house?roleScope=employee`);
      if (!response.ok) throw new Error("Failed to fetch user house");
      return response.json();
    },
    enabled: !!profileUserId,
  });

  const { data: department } = useQuery<Department>({
    queryKey: ["/api/departments", user?.departmentId],
    queryFn: async () => {
      const response = await fetch(`/api/departments/${user?.departmentId}`);
      if (!response.ok) throw new Error("Failed to fetch department");
      return response.json();
    },
    enabled: !!user?.departmentId,
  });

  const { data: careerTemplate } = useQuery<CareerTemplate>({
    queryKey: ["/api/career-templates", user?.careerPathId],
    queryFn: async () => {
      const response = await fetch(`/api/career-templates/${user?.careerPathId}`);
      if (!response.ok) throw new Error("Failed to fetch career template");
      return response.json();
    },
    enabled: !!user?.careerPathId,
  });

  // Owner-specific queries for total employees and departments
  const { data: allUsers = [] } = useQuery<UserType[]>({
    queryKey: ["/api/users"],
    enabled: user?.role === "owner",
  });

  const { data: allDepartments = [] } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
    enabled: user?.role === "owner",
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (workStatus: string) => {
      console.log("[Status Update] Updating status to:", workStatus);
      const res = await apiRequest("POST", "/api/me/status", { workStatus });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        console.error("[Status Update] Failed:", errorData);
        throw new Error(errorData.error || "Failed to update status");
      }
      return res.json();
    },
    onSuccess: () => {
      // Invalidate all relevant queries to refresh the UI with the new status
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats?role=employee'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats?role=manager'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats?role=owner'] });
      // Also invalidate the user profile query if we have the ID
      if (profileUserId) {
        queryClient.invalidateQueries({ queryKey: ['/api/users', profileUserId] });
      }
      toast({
        title: "Status Updated",
        description: "Your work status has been updated.",
      });
    },
    onError: (error: Error) => {
      console.error("[Status Update] Error:", error.message);
      toast({
        title: "Error",
        description: error.message || "Failed to update status. Please try again.",
        variant: "destructive",
      });
    },
  });

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [statusPopoverOpen, setStatusPopoverOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  useEffect(() => {
    if (user?.avatar) {
      setAvatarUrl(user.avatar);
    }
  }, [user?.avatar]);

  const onCropComplete = useCallback((_: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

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
    
    // Use profileUserId which is the correct users table ID
    const userIdToUpdate = profileUserId || user.id;
    
    setIsSavingAvatar(true);
    try {
      const croppedImage = await getCroppedImg(imageToCrop, croppedAreaPixels);
      
      const response = await fetch(`/api/users/${userIdToUpdate}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar: croppedImage }),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.details || "Failed to save avatar");
      }
      
      setAvatarUrl(croppedImage);
      updateUser({ avatar: croppedImage });
      setCropDialogOpen(false);
      URL.revokeObjectURL(imageToCrop);
      setImageToCrop(null);
      toast({
        title: "Avatar Updated",
        description: "Your profile picture has been saved.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "Failed to save avatar. Please try again.",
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

  const rank = (user?.currentRank || "Team Member") as Rank;
  const level = user?.currentLevel || 1;
  const currentXp = user?.totalXpLifetime || 0;
  const thresholds = RANK_XP_THRESHOLDS[rank] || RANK_XP_THRESHOLDS.Junior;
  const xpForNextLevel = thresholds[level] || thresholds[level - 1] || 100;
  const xpProgress = Math.min((currentXp / xpForNextLevel) * 100, 100);
  const xpToNext = Math.max(xpForNextLevel - currentXp, 0);

  if (!user) {
    return (
      <div className="p-6 space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-32 rounded-lg" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card data-testid="card-profile-header">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
              <div className="flex flex-col items-center gap-2">
                <div 
                  className={`relative group ${!isViewingOther ? 'cursor-pointer' : ''}`}
                  onClick={() => !isViewingOther && fileInputRef.current?.click()}
                  data-testid="button-change-avatar"
                >
                  <Avatar className="h-24 w-24">
                    {avatarUrl && <AvatarImage src={avatarUrl} alt="Profile" />}
                    <AvatarFallback className="bg-primary/10 text-primary text-2xl">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  {!isViewingOther && (
                    <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera className="h-6 w-6 text-white" />
                    </div>
                  )}
                </div>
                {!isViewingOther && (
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleAvatarChange}
                    accept="image/*"
                    className="hidden"
                    data-testid="input-avatar-upload"
                  />
                )}
              </div>
              
              <div className="flex-1 text-center sm:text-left">
                <div className="flex items-center gap-3 justify-center sm:justify-start flex-wrap">
                  <h1 className="text-2xl font-bold" data-testid="text-display-name">
                    {user.displayName || "User"}
                  </h1>
                  <RankBadge 
                    rank={rank} 
                    level={level}
                    size="sm"
                  />
                </div>
                <p className="text-muted-foreground mt-1" data-testid="text-email">{user.email}</p>
                
                {user.bio && (
                  <p className="text-sm mt-2" data-testid="text-bio">{user.bio}</p>
                )}
              </div>

              <div className="flex items-start">
                {isViewingOther ? (
                  /* Read-only status display for viewing other users' profiles */
                  <div 
                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-white ${
                      user.workStatus === "vacation" 
                        ? "bg-amber-600 border border-amber-500" 
                        : user.workStatus === "sick" 
                        ? "bg-red-600 border border-red-500" 
                        : user.workStatus === "remote" 
                        ? "bg-blue-600 border border-blue-500" 
                        : "bg-[#1a4b2c] border border-[#315d41]"
                    }`}
                    data-testid="display-status-readonly"
                  >
                    {(user.workStatus === "vacation") && <Palmtree className="h-5 w-5 text-amber-200" />}
                    {(user.workStatus === "sick") && <Thermometer className="h-5 w-5 text-red-200" />}
                    {(user.workStatus === "remote") && <Laptop className="h-5 w-5 text-blue-200" />}
                    {(!user.workStatus || user.workStatus === "home") && <Home className="h-5 w-5 text-green-300" />}
                    <span>
                      {user.workStatus === "vacation" ? "Vacation" :
                       user.workStatus === "sick" ? "Sick" :
                       user.workStatus === "remote" ? "Remote" : "Home"}
                    </span>
                  </div>
                ) : (
                  /* Interactive status selector for own profile */
                  <Popover open={statusPopoverOpen} onOpenChange={setStatusPopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button 
                        variant="outline" 
                        className={`gap-2 px-4 text-white ${
                          user.workStatus === "vacation" 
                            ? "bg-amber-600 hover:bg-amber-700 border-amber-500" 
                            : user.workStatus === "sick" 
                            ? "bg-red-600 hover:bg-red-700 border-red-500" 
                            : user.workStatus === "remote" 
                            ? "bg-blue-600 hover:bg-blue-700 border-blue-500" 
                            : "bg-[#1a4b2c] hover:bg-[#153d24] border-[#315d41]"
                        }`}
                        disabled={!hasCorrectUserId || isLoadingStats}
                        data-testid="button-set-status"
                      >
                        {(user.workStatus === "vacation") && <Palmtree className="h-5 w-5 text-amber-200" />}
                        {(user.workStatus === "sick") && <Thermometer className="h-5 w-5 text-red-200" />}
                        {(user.workStatus === "remote") && <Laptop className="h-5 w-5 text-blue-200" />}
                        {(!user.workStatus || user.workStatus === "home") && <Home className="h-5 w-5 text-green-300" />}
                        <span>
                          {user.workStatus === "vacation" ? "Vacation" :
                           user.workStatus === "sick" ? "Sick" :
                           user.workStatus === "remote" ? "Remote" : "Home"}
                        </span>
                        <ChevronDown className="h-4 w-4 opacity-70" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-52 p-2" align="end">
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground px-2 py-1.5">Set Status</p>
                        {[
                          { value: "home", label: "Home", icon: Home, color: "text-green-500", selectedBg: "bg-[#1a4b2c]", selectedIcon: "text-green-300" },
                          { value: "vacation", label: "Vacation", icon: Palmtree, color: "text-amber-500", selectedBg: "bg-amber-600", selectedIcon: "text-amber-200" },
                          { value: "sick", label: "Sick", icon: Thermometer, color: "text-red-500", selectedBg: "bg-red-600", selectedIcon: "text-red-200" },
                          { value: "remote", label: "Remote", icon: Laptop, color: "text-blue-500", selectedBg: "bg-blue-600", selectedIcon: "text-blue-200" },
                        ].map((status) => (
                          <Button
                            key={status.value}
                            variant="ghost"
                            className={`w-full justify-start gap-3 ${user.workStatus === status.value ? `${status.selectedBg} text-white` : ''}`}
                            onClick={() => {
                              updateStatusMutation.mutate(status.value);
                              setStatusPopoverOpen(false);
                            }}
                            disabled={updateStatusMutation.isPending}
                            data-testid={`button-status-${status.value}`}
                          >
                            <status.icon className={`h-5 w-5 ${user.workStatus === status.value ? status.selectedIcon : status.color}`} />
                            {status.label}
                            {user.workStatus === status.value && (
                              <Check className="h-4 w-4 ml-auto text-white" />
                            )}
                          </Button>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                )}
              </div>

            </div>
          </CardContent>
        </Card>
      </motion.div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 gap-1 h-auto sm:grid-cols-5">
            <TabsTrigger value="overview" data-testid="tab-overview" className="px-2 py-2 text-xs sm:text-sm">Overview</TabsTrigger>
            <TabsTrigger value="badges" data-testid="tab-badges" className="px-2 py-2 text-xs sm:text-sm">Badges</TabsTrigger>
            <TabsTrigger value="documents" data-testid="tab-documents" className="px-2 py-2 text-xs sm:text-sm">Documents</TabsTrigger>
            <TabsTrigger value="timeoff" data-testid="tab-timeoff" className="px-2 py-2 text-xs sm:text-sm">Time Off</TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings" className="px-2 py-2 text-xs sm:text-sm">Settings</TabsTrigger>
          </TabsList>

        <TabsContent value="overview">
          <OverviewTab 
            user={user}
            departmentName={isViewingOther ? (department?.name || null) : (dashboardStats?.user?.departmentName || null)}
            currentHouse={currentHouse || null}
            careerTemplate={careerTemplate || null}
            totalEmployees={allUsers.filter(u => u.role !== "owner").length}
            totalDepartments={allDepartments.length}
            isViewingOther={!!isViewingOther}
            targetUserId={viewingUserId}
            viewerRole={authContextUser?.role as "employee" | "manager" | "owner"}
          />
        </TabsContent>

        <TabsContent value="badges">
          <BadgesTab userId={profileUserId || ""} titleLabel={user?.titleLabel || undefined} />
        </TabsContent>

        <TabsContent value="documents">
          {!isViewingOther && profileUserId ? (
            <DocumentsTab 
              userId={profileUserId} 
              userRole={(user?.role as "employee" | "manager" | "owner") || "employee"} 
            />
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  You can only view documents for your own profile.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="timeoff">
          {!isViewingOther && profileUserId ? (
            <TimeOffTab 
              userId={profileUserId} 
              departmentId={user?.departmentId || null}
              ptoAvailable={(user?.ptoDaysTotal || 21) - (user?.ptoDaysUsed || 0)}
              userCoins={user?.coins || 0}
            />
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <CalendarDays className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  You can only manage time off for your own profile.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="settings">
          {!isViewingOther && profileUserId ? (
            <SettingsTab userId={profileUserId} />
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <Shield className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  You can only view settings for your own profile.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={cropDialogOpen} onOpenChange={setCropDialogOpen}>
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
                onCropChange={setCrop}
                onCropComplete={onCropComplete}
                onZoomChange={setZoom}
              />
            )}
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">Zoom</span>
            <Slider
              value={[zoom]}
              onValueChange={(values) => setZoom(values[0])}
              min={1}
              max={3}
              step={0.1}
              className="flex-1"
              data-testid="slider-zoom"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleCropCancel} data-testid="button-cancel-crop">
              Cancel
            </Button>
            <Button 
              onClick={handleCropConfirm} 
              disabled={isSavingAvatar}
              data-testid="button-confirm-crop"
            >
              {isSavingAvatar ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
