import { useState, useEffect, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { 
  ArrowLeft, Save, User as UserIcon, Mail, Calendar as CalendarIcon, Trophy, Star, 
  Home, Building, Briefcase, Upload, X, Loader2, Image
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import type { User, Department, House, CareerTemplate } from "@shared/schema";
import { MANAGER_RANKS } from "@shared/schema";
import { cn } from "@/lib/utils";

export default function EditEmployeePage() {
  const { userId } = useParams<{ userId: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user: authUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    displayName: "",
    email: "",
    bio: "",
    avatar: null as string | null,
    role: "employee",
    departmentId: "",
    houseId: "",
    careerPathId: "",
    currentRank: "",
    currentLevel: 1,
    totalXpLifetime: 0,
    lifetimePoints: 0,
    currentPoints: 0,
    ptoDaysTotal: 21,
    ptoDaysUsed: 0,
    employmentStartDate: "",
    titleLabel: "",
  });

  const [isUploading, setIsUploading] = useState(false);

  const { data: employee, isLoading: employeeLoading } = useQuery<User>({
    queryKey: [`/api/users/${userId}`],
    enabled: !!userId,
  });

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  const { data: houses = [] } = useQuery<House[]>({
    queryKey: ["/api/houses"],
  });

  const { data: careerTemplates = [] } = useQuery<CareerTemplate[]>({
    queryKey: ["/api/career-templates"],
  });

  useEffect(() => {
    if (employee) {
      setFormData({
        displayName: employee.displayName || "",
        email: employee.email || "",
        bio: employee.bio || "",
        avatar: employee.avatar || null,
        role: employee.role || "employee",
        departmentId: employee.departmentId || "",
        houseId: "",
        careerPathId: employee.careerPathId || "",
        currentRank: employee.currentRank || "Team Member",
        currentLevel: employee.currentLevel || 1,
        totalXpLifetime: employee.totalXpLifetime || 0,
        lifetimePoints: employee.lifetimePoints || 0,
        currentPoints: employee.currentPoints || 0,
        ptoDaysTotal: employee.ptoDaysTotal || 21,
        ptoDaysUsed: employee.ptoDaysUsed || 0,
        employmentStartDate: employee.employmentStartDate 
          ? new Date(employee.employmentStartDate).toISOString().split('T')[0] 
          : "",
        titleLabel: employee.titleLabel || "",
      });
    }
  }, [employee]);

  const { data: userHouse } = useQuery<House | null>({
    queryKey: [`/api/users/${userId}/house`],
    enabled: !!userId,
  });

  useEffect(() => {
    if (userHouse?.id) {
      setFormData(prev => ({ ...prev, houseId: userHouse.id }));
    }
  }, [userHouse]);

  const updateMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await fetch(`/api/users/${userId}/full-update`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update employee");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Employee Updated",
        description: "All changes have been saved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${userId}`] });
      setLocation("/users");
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update employee.",
        variant: "destructive",
      });
    },
  });

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Please select an image under 5MB.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setFormData(prev => ({ ...prev, avatar: base64 }));
        setIsUploading(false);
      };
      reader.onerror = () => {
        toast({
          title: "Upload Failed",
          description: "Failed to read the image file.",
          variant: "destructive",
        });
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      setIsUploading(false);
      toast({
        title: "Upload Failed",
        description: "Failed to process the image.",
        variant: "destructive",
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  const getRanksForCareerPath = (careerPathId: string): string[] => {
    const template = careerTemplates.find(t => t.id === careerPathId);
    if (!template || !template.ranks) return [];
    const ranks = template.ranks as Array<{ name: string; levels?: number; xpPerLevel?: number }>;
    return ranks.map(r => r.name);
  };

  // Get the actual rank value - use employee data directly since it's loaded
  const actualCurrentRank = employee?.currentRank || formData.currentRank || "";
  
  // Get the actual start date - use employmentStartDate, fallback to createdAt
  const actualStartDate = (() => {
    // Priority: employmentStartDate > formData > createdAt (account creation date)
    const dateValue = employee?.employmentStartDate || formData.employmentStartDate || employee?.createdAt;
    if (!dateValue) return "";
    try {
      return new Date(dateValue).toISOString().split('T')[0];
    } catch {
      return "";
    }
  })();
  
  // Compute available ranks from career template
  const computeAvailableRanks = (): string[] => {
    // Managers have a fixed career path - always use MANAGER_RANKS
    if (formData.role === "manager") {
      return [...MANAGER_RANKS];
    }
    
    const defaultRanks = ["Team Member", "Junior", "Mid", "Senior", "Lead"];
    const careerPathId = employee?.careerPathId || formData.careerPathId;
    
    // Get ranks from career template if available
    let ranks: string[] = careerPathId 
      ? getRanksForCareerPath(careerPathId) 
      : [];
    
    // If no ranks from template, use defaults
    if (ranks.length === 0) {
      ranks = [...defaultRanks];
    }
    
    // Always ensure the current rank is in the list
    if (actualCurrentRank && !ranks.includes(actualCurrentRank)) {
      ranks = [actualCurrentRank, ...ranks];
    }
    
    return ranks;
  };

  const availableRanks = computeAvailableRanks();

  if (authUser?.role !== "owner") {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Only owners can edit employee profiles.</p>
            <Button variant="outline" className="mt-4" onClick={() => setLocation("/users")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Employee Management
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show loading state until employee data and career templates are loaded
  const isDataLoading = employeeLoading || !employee || careerTemplates.length === 0;
  
  if (isDataLoading) {
    return (
      <div className="p-6 space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[600px]" />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Employee not found.</p>
            <Button variant="outline" className="mt-4" onClick={() => setLocation("/users")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Employee Management
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const initials = formData.displayName
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/users")} data-testid="button-back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Edit Employee</h1>
            <p className="text-muted-foreground">Update all profile information</p>
          </div>
        </div>
      </motion.div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserIcon className="h-5 w-5" />
              Basic Information
            </CardTitle>
            <CardDescription>Name, email, and profile picture</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-6 items-start">
              <div className="flex flex-col items-center gap-3">
                <Avatar className="h-24 w-24">
                  {formData.avatar && <AvatarImage src={formData.avatar} alt={formData.displayName} />}
                  <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                    {initials || "?"}
                  </AvatarFallback>
                </Avatar>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    data-testid="button-upload-avatar"
                  >
                    {isUploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Upload className="h-4 w-4 mr-2" />
                        Upload
                      </>
                    )}
                  </Button>
                  {formData.avatar && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFormData(prev => ({ ...prev, avatar: null }))}
                      data-testid="button-remove-avatar"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex-1 space-y-4 w-full">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="displayName">Full Name</Label>
                    <Input
                      id="displayName"
                      value={formData.displayName}
                      onChange={(e) => setFormData(prev => ({ ...prev, displayName: e.target.value }))}
                      placeholder="John Doe"
                      data-testid="input-display-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="john@example.com"
                      data-testid="input-email"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bio">Bio</Label>
                  <Textarea
                    id="bio"
                    value={formData.bio}
                    onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                    placeholder="A short bio about the employee..."
                    className="resize-none"
                    rows={3}
                    data-testid="input-bio"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building className="h-5 w-5" />
              Organization
            </CardTitle>
            <CardDescription>Department, house, and career path</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Role</Label>
                <Select
                  value={formData.role}
                  onValueChange={(value) => setFormData(prev => ({ 
                    ...prev, 
                    role: value,
                    // When switching to manager, set default manager rank and clear career path
                    ...(value === "manager" ? { 
                      currentRank: MANAGER_RANKS[0], 
                      careerPathId: "" 
                    } : {}),
                    // When switching from manager to employee, reset rank to first available
                    ...(value === "employee" && prev.role === "manager" ? { 
                      currentRank: "" 
                    } : {})
                  }))}
                >
                  <SelectTrigger data-testid="select-role">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="employee">Employee</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="owner">Owner</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Department</Label>
                <Select
                  value={formData.departmentId || "none"}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, departmentId: value === "none" ? "" : value }))}
                >
                  <SelectTrigger data-testid="select-department">
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Department</SelectItem>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>House</Label>
                <Select
                  value={formData.houseId || "none"}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, houseId: value === "none" ? "" : value }))}
                >
                  <SelectTrigger data-testid="select-house">
                    <SelectValue placeholder="Select house" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No House</SelectItem>
                    {houses.map((house) => (
                      <SelectItem key={house.id} value={house.id}>{house.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {formData.role !== "manager" && (
                <div className="space-y-2">
                  <Label>Career Path</Label>
                  <Select
                    value={formData.careerPathId || "none"}
                    onValueChange={(value) => setFormData(prev => ({ 
                      ...prev, 
                      careerPathId: value === "none" ? "" : value,
                      currentRank: value === "none" ? "Team Member" : prev.currentRank
                    }))}
                  >
                    <SelectTrigger data-testid="select-career-path">
                      <SelectValue placeholder="Select career path" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Career Path</SelectItem>
                      {careerTemplates.map((template) => (
                        <SelectItem key={template.id} value={template.id}>{template.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label>Title</Label>
              <Select
                value={formData.titleLabel || "none"}
                onValueChange={(value) => setFormData(prev => ({ 
                  ...prev, 
                  titleLabel: value === "none" ? "" : value 
                }))}
              >
                <SelectTrigger data-testid="select-title">
                  <SelectValue placeholder="Select title" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Title</SelectItem>
                  <SelectItem value="Minister">Minister</SelectItem>
                  <SelectItem value="Head Master">Head Master</SelectItem>
                  <SelectItem value="Head of House">Head of House</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Progression
            </CardTitle>
            <CardDescription>Rank, level, XP, and points</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Current Rank</Label>
                <Select
                  value={actualCurrentRank}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, currentRank: value }))}
                >
                  <SelectTrigger data-testid="select-rank">
                    <SelectValue placeholder="Select rank" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableRanks.map((rank: string) => (
                      <SelectItem key={rank} value={rank}>{rank}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="currentLevel">Current Level</Label>
                <Input
                  id="currentLevel"
                  type="number"
                  min={1}
                  max={99}
                  value={formData.currentLevel}
                  onChange={(e) => setFormData(prev => ({ ...prev, currentLevel: parseInt(e.target.value) || 1 }))}
                  data-testid="input-level"
                />
              </div>
            </div>
            <Separator />
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="totalXpLifetime" className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-500" />
                  Total XP (Lifetime)
                </Label>
                <Input
                  id="totalXpLifetime"
                  type="number"
                  min={0}
                  value={formData.totalXpLifetime}
                  onChange={(e) => setFormData(prev => ({ ...prev, totalXpLifetime: parseInt(e.target.value) || 0 }))}
                  data-testid="input-total-xp"
                />
                <p className="text-xs text-muted-foreground">XP from skills &amp; tutorials</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="lifetimePoints" className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-purple-500" />
                  House Points (Lifetime)
                </Label>
                <Input
                  id="lifetimePoints"
                  type="number"
                  min={0}
                  value={formData.lifetimePoints}
                  onChange={(e) => setFormData(prev => ({ ...prev, lifetimePoints: parseInt(e.target.value) || 0 }))}
                  data-testid="input-lifetime-points"
                />
                <p className="text-xs text-muted-foreground">Manager-awarded points</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="currentPoints">Current Points</Label>
                <Input
                  id="currentPoints"
                  type="number"
                  min={0}
                  value={formData.currentPoints}
                  onChange={(e) => setFormData(prev => ({ ...prev, currentPoints: parseInt(e.target.value) || 0 }))}
                  data-testid="input-current-points"
                />
                <p className="text-xs text-muted-foreground">Points this period</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5" />
              Employment
            </CardTitle>
            <CardDescription>Start date and PTO balance</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !actualStartDate && "text-muted-foreground"
                      )}
                      data-testid="input-start-date"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {actualStartDate ? format(new Date(actualStartDate + "T12:00:00"), "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={actualStartDate ? new Date(actualStartDate + "T12:00:00") : undefined}
                      onSelect={(date) => {
                        if (date) {
                          // Use local date formatting to avoid timezone issues
                          const year = date.getFullYear();
                          const month = String(date.getMonth() + 1).padStart(2, '0');
                          const day = String(date.getDate()).padStart(2, '0');
                          setFormData(prev => ({ 
                            ...prev, 
                            employmentStartDate: `${year}-${month}-${day}`
                          }));
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ptoDaysTotal">PTO Days Total</Label>
                <Input
                  id="ptoDaysTotal"
                  type="number"
                  min={0}
                  max={365}
                  value={formData.ptoDaysTotal}
                  onChange={(e) => setFormData(prev => ({ ...prev, ptoDaysTotal: parseInt(e.target.value) || 0 }))}
                  data-testid="input-pto-total"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ptoDaysUsed">PTO Days Used</Label>
                <Input
                  id="ptoDaysUsed"
                  type="number"
                  min={0}
                  max={formData.ptoDaysTotal}
                  value={formData.ptoDaysUsed}
                  onChange={(e) => setFormData(prev => ({ ...prev, ptoDaysUsed: parseInt(e.target.value) || 0 }))}
                  data-testid="input-pto-used"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button 
            type="button" 
            variant="outline" 
            onClick={() => setLocation("/users")}
            data-testid="button-cancel"
          >
            Cancel
          </Button>
          <Button 
            type="submit" 
            disabled={updateMutation.isPending}
            data-testid="button-save"
          >
            {updateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
