import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { 
  Building2, Users, TrendingUp, TrendingDown, Activity, ChevronRight,
  Shield, Link2, FileText, CheckCircle, AlertTriangle,
  BarChart3, PieChart, Settings, Home, Search, Briefcase, History
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StatCard } from "@/components/game/stat-card";
import { useAuth } from "@/lib/auth-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPie,
  Pie,
  Cell,
} from "recharts";
import { HouseBadge } from "@/components/game/house-badge";
import { ManageHousesList, AssignHouseDialog } from "@/components/game/house-management";
import { HouseLeaderboard } from "@/components/game/house-leaderboard";
import type { Department, Team, User, House, CareerPathState, CareerPathTransition, CareerTemplate, TimeOffRequestWithDays } from "@shared/schema";
import { CORPORATE_TITLES, ROLE_TIERS, type RoleTier, getTierFromTitle, legacyRoleToTier } from "@shared/schema";
import { format } from "date-fns";
import { Check, X, Calendar, Clock } from "lucide-react";
import { OwnerShiftOverview } from "@/components/shift/shift-overview";

// Helper to determine a user's tier
function getUserTier(user: User): RoleTier {
  // Try to get tier from current rank/title first
  const rankBasedTier = getTierFromTitle(user.currentRank?.toLowerCase().replace(/\s+/g, "_") || "");
  if (rankBasedTier) return rankBasedTier;
  
  // Fall back to role-based tier
  return legacyRoleToTier(user.role);
}

interface OwnerDashboardStats {
  user: any;
  totalDepartments: number;
  totalTeams: number;
  totalEmployees: number;
  totalXpGenerated: number;
  systemHealth: string;
}

// Modern gradient-inspired colors for rank distribution
const TIER_COLORS: Record<string, string> = {
  "Entry": "#64748b",
  "Junior": "#06b6d4",
  "Mid": "#8b5cf6",
  "Senior": "#f472b6",
  "Lead": "#fbbf24",
  "Assistant Manager": "#fb923c",
  "Supervisor": "#a78bfa",
  "Junior Manager": "#34d399",
  "Manager": "#2dd4bf",
  "Senior Manager": "#818cf8",
  "Lead Manager": "#c084fc",
  "CEO": "#f43f5e",
  "COO": "#fb7185",
  "CFO": "#4ade80",
  "CTO": "#22d3ee",
  "Chairman": "#f97316",
  "Board Member": "#facc15",
};

// Real audit log entries (empty by default - populated from API when implemented)
const auditLogEntries: { id: string; action: string; user: string; details: string; timestamp: Date }[] = [];


function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));

  if (minutes < 60) return `${minutes}m ago`;
  return `${hours}h ago`;
}

interface CompanyDeletionSchedule {
  id: string;
  tenantId: string;
  scheduledBy: string;
  scheduledAt: string;
  deletionDate: string;
  status: string;
  cancelledAt: string | null;
  cancelledBy: string | null;
}

function DeletionScheduleSection({ userId, tenantId }: { userId: string; tenantId: string }) {
  const { toast } = useToast();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const { data: deletionSchedule, refetch } = useQuery<CompanyDeletionSchedule | null>({
    queryKey: ["/api/company/deletion-schedule", tenantId],
    queryFn: async () => {
      const res = await fetch(`/api/company/deletion-schedule?tenantId=${tenantId}`);
      const data = await res.json();
      return data.schedule || null;
    },
  });

  const scheduleMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/company/schedule-deletion", {
        tenantId,
        scheduledBy: userId,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Company Deletion Scheduled",
        description: "Your company will be permanently deleted in 30 days unless cancelled.",
      });
      refetch();
      setConfirmDeleteOpen(false);
      setConfirmText("");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to schedule deletion",
        variant: "destructive",
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (scheduleId: string) => {
      const response = await apiRequest("POST", "/api/company/cancel-deletion", {
        scheduleId,
        cancelledBy: userId,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Deletion Cancelled",
        description: "Company deletion has been cancelled.",
      });
      refetch();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel deletion",
        variant: "destructive",
      });
    },
  });

  const getDaysRemaining = (deletionDate: string) => {
    const now = new Date();
    const deletion = new Date(deletionDate);
    const diff = deletion.getTime() - now.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  if (deletionSchedule && deletionSchedule.status === "pending") {
    const daysRemaining = getDaysRemaining(deletionSchedule.deletionDate);
    return (
      <div className="space-y-4">
        <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-md">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive mt-0.5" />
            <div className="flex-1">
              <p className="font-medium text-destructive">Deletion Scheduled</p>
              <p className="text-sm text-muted-foreground mt-1">
                Your company and all its data will be permanently deleted in{" "}
                <span className="font-bold text-destructive">{daysRemaining} days</span>{" "}
                ({new Date(deletionSchedule.deletionDate).toLocaleDateString()}).
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                This action cannot be undone once the 30-day period expires.
              </p>
            </div>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => cancelMutation.mutate(deletionSchedule.id)}
          disabled={cancelMutation.isPending}
          data-testid="button-cancel-deletion"
        >
          {cancelMutation.isPending ? "Cancelling..." : "Cancel Deletion"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">
          Delete this company and all associated data including employees, departments, houses, 
          badges, and progression data. This action has a 30-day cooldown period before permanent deletion.
        </p>
      </div>
      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <Button
          variant="destructive"
          onClick={() => setConfirmDeleteOpen(true)}
          data-testid="button-delete-company"
        >
          Delete Company
        </Button>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Company</DialogTitle>
            <DialogDescription>
              This will schedule your company for permanent deletion. All data will be 
              permanently removed after a 30-day cooldown period. You can cancel the deletion 
              at any time during this period.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md text-sm">
              <p className="font-medium text-destructive">Warning:</p>
              <ul className="list-disc list-inside mt-2 space-y-1 text-muted-foreground">
                <li>All employees will lose access</li>
                <li>All progression data will be deleted</li>
                <li>All badges and XP history will be removed</li>
                <li>This cannot be undone after 30 days</li>
              </ul>
            </div>
            <div className="space-y-2">
              <Label>Type "DELETE" to confirm</Label>
              <Input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                data-testid="input-confirm-delete"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => scheduleMutation.mutate()}
              disabled={confirmText !== "DELETE" || scheduleMutation.isPending}
              data-testid="button-confirm-delete-company"
            >
              {scheduleMutation.isPending ? "Scheduling..." : "Schedule Deletion"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function OwnerDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [assignHouseDialogOpen, setAssignHouseDialogOpen] = useState(false);
  const [managerForHouse, setManagerForHouse] = useState<User | null>(null);
  const [addManagerDialogOpen, setAddManagerDialogOpen] = useState(false);
  const [managerEmail, setManagerEmail] = useState("");
  const [managerName, setManagerName] = useState("");
  const [managerTeam, setManagerTeam] = useState("");
  const [promoteDialogOpen, setPromoteDialogOpen] = useState(false);
  const [demoteDialogOpen, setDemoteDialogOpen] = useState(false);
  const [selectedEmployeeToDemote, setSelectedEmployeeToDemote] = useState("");
  const [demoteEmployeeSearchQuery, setDemoteEmployeeSearchQuery] = useState("");
  const [demoteRank, setDemoteRank] = useState("Entry");
  const [demoteLevel, setDemoteLevel] = useState(1);
  const [demoteReason, setDemoteReason] = useState("");
  const [selectedEmployeeToPromote, setSelectedEmployeeToPromote] = useState("");
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [selectedTier, setSelectedTier] = useState<"staff" | "management" | "executive" | "governance">("staff");
  const [selectedTitleKey, setSelectedTitleKey] = useState("junior");
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [changeReason, setChangeReason] = useState("");
  const [selectedCareerPath, setSelectedCareerPath] = useState("");
  const [selectedHouse, setSelectedHouse] = useState("");
  const [selectedLeadershipTitle, setSelectedLeadershipTitle] = useState("");
  const [selectedHeadOfHouseId, setSelectedHeadOfHouseId] = useState("");
  const [employeeInitialized, setEmployeeInitialized] = useState(false);
  
  // Department management state
  const [manageDepartmentsOpen, setManageDepartmentsOpen] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState("");
  const [newDepartmentDescription, setNewDepartmentDescription] = useState("");
  const [editingDepartmentId, setEditingDepartmentId] = useState<string | null>(null);
  const [editDraftName, setEditDraftName] = useState("");
  const [editDraftDescription, setEditDraftDescription] = useState("");

  // Career management state
  const [careerChangeDialogOpen, setCareerChangeDialogOpen] = useState(false);
  const [careerHistoryDialogOpen, setCareerHistoryDialogOpen] = useState(false);
  const [selectedEmployeeForCareer, setSelectedEmployeeForCareer] = useState<User | null>(null);
  const [careerChangeDeptId, setCareerChangeDeptId] = useState("");
  const [careerChangeReason, setCareerChangeReason] = useState("");
  
  // Deletion schedule state
  const [isCancellingDeletion, setIsCancellingDeletion] = useState(false);

  // Pending time-off approvals state
  const [denyDialogOpen, setDenyDialogOpen] = useState(false);
  const [selectedRequestToDeny, setSelectedRequestToDeny] = useState<TimeOffRequestWithDays | null>(null);
  const [denyNotes, setDenyNotes] = useState("");

  // Scroll to pending approvals section if URL has hash
  useEffect(() => {
    if (window.location.hash === '#pending-approvals') {
      const timer = setTimeout(() => {
        const element = document.getElementById('pending-approvals');
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, []);

  const { data: stats, isLoading } = useQuery<OwnerDashboardStats>({
    queryKey: [`/api/dashboard/stats?role=owner`],
    enabled: !!user,
  });

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
    enabled: !!user,
  });

  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ["/api/teams"],
    enabled: !!user,
  });

  const { data: managers = [] } = useQuery<User[]>({
    queryKey: ["/api/users", "managers"],
    queryFn: async () => {
      const res = await fetch("/api/users?role=manager");
      return res.json();
    },
  });

  const { data: employees = [] } = useQuery<User[]>({
    queryKey: ["/api/users", "employees"],
    queryFn: async () => {
      const res = await fetch("/api/users?role=employee");
      return res.json();
    },
  });

  // Fetch all users for rank distribution chart
  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  // Fetch career templates for staff position changes
  const { data: careerTemplates = [] } = useQuery<CareerTemplate[]>({
    queryKey: ["/api/career-templates"],
    enabled: !!user,
  });

  // Fetch houses for staff position changes
  const { data: houses = [] } = useQuery<House[]>({
    queryKey: ["/api/houses"],
    enabled: !!user,
  });
  
  // Fetch deletion schedule
  const { data: deletionSchedule, refetch: refetchDeletionSchedule } = useQuery<{
    id: string;
    deletionDate: string;
    scheduledAt: string;
    status: string;
  } | null>({
    queryKey: ['/api/company/deletion-schedule'],
    enabled: user?.role === "owner",
  });

  // Fetch all pending time-off requests (owner only)
  const { data: pendingTimeOffRequests = [], isLoading: isLoadingPendingRequests } = useQuery<TimeOffRequestWithDays[]>({
    queryKey: ["/api/time-off/requests/pending-all"],
    enabled: user?.role === "owner",
  });

  // Approve time-off request mutation
  const approveTimeOffMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const response = await apiRequest("PATCH", `/api/time-off/requests/${requestId}`, {
        status: "approved",
        reviewedBy: user?.id,
      });
      if (!response.ok) throw new Error("Failed to approve request");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Request Approved",
        description: "The time-off request has been approved.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests/pending-all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/calendar"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to approve request",
        variant: "destructive",
      });
    },
  });

  // Deny time-off request mutation
  const denyTimeOffMutation = useMutation({
    mutationFn: async ({ requestId, notes }: { requestId: string; notes?: string }) => {
      const response = await apiRequest("PATCH", `/api/time-off/requests/${requestId}`, {
        status: "denied",
        reviewedBy: user?.id,
        managerNotes: notes,
      });
      if (!response.ok) throw new Error("Failed to deny request");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Request Denied",
        description: "The time-off request has been denied.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests/pending-all"] });
      setDenyDialogOpen(false);
      setSelectedRequestToDeny(null);
      setDenyNotes("");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to deny request",
        variant: "destructive",
      });
    },
  });
  
  // Calculate days remaining until deletion
  const getDaysRemaining = () => {
    if (!deletionSchedule?.deletionDate) return 0;
    const deletionDate = new Date(deletionSchedule.deletionDate);
    const now = new Date();
    const diff = deletionDate.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };
  
  const handleCancelDeletion = async () => {
    if (!deletionSchedule?.id) return;
    
    setIsCancellingDeletion(true);
    try {
      const res = await apiRequest("POST", "/api/company/cancel-deletion", {
        scheduleId: deletionSchedule.id,
        cancelledBy: user?.id,
      });
      
      if (!res.ok) {
        throw new Error("Failed to cancel deletion");
      }
      
      toast({
        title: "Deletion cancelled",
        description: "Your company deletion has been cancelled successfully.",
      });
      refetchDeletionSchedule();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel deletion.",
        variant: "destructive",
      });
    } finally {
      setIsCancellingDeletion(false);
    }
  };

  const { data: managerHouses = {}, isLoading: isLoadingHouses } = useQuery<Record<string, House>>({
    queryKey: ["/api/houses", "manager-houses", managers],
    queryFn: async () => {
      if (managers.length === 0) return {};
      const res = await fetch("/api/houses/batch-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userIds: managers.map(m => m.id),
          roleScope: "manager",
        }),
      });
      return res.json();
    },
    enabled: managers.length > 0,
  });

  // Fetch employee houses for the dialog
  const { data: employeeHouses = {} } = useQuery<Record<string, House>>({
    queryKey: ["/api/houses", "employee-houses", employees],
    queryFn: async () => {
      if (employees.length === 0) return {};
      const res = await fetch("/api/houses/batch-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userIds: employees.map(e => e.id),
          roleScope: "employee",
        }),
      });
      return res.json();
    },
    enabled: employees.length > 0,
  });

  // Initialize form fields when an employee is selected for promotion
  useEffect(() => {
    // Only initialize when employee changes, not when other dependencies update
    if (selectedEmployeeToPromote && !employeeInitialized) {
      const employee = [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote);
      if (employee) {
        setSelectedDepartment(employee.departmentId || "");
        // Initialize career path with employee's current career path
        if (employee.careerPathId) {
          setSelectedCareerPath(employee.careerPathId);
          // Set the current rank based on their career path
          const template = careerTemplates.find(t => t.id === employee.careerPathId);
          if (template) {
            const ranks = Array.isArray(template.ranks) ? template.ranks as Array<{ name: string }> : [];
            // Check if employee's current rank matches a rank in the template
            const matchingRank = ranks.find(r => r.name === employee.currentRank);
            if (matchingRank) {
              setSelectedTitleKey(matchingRank.name);
            } else if (ranks.length > 0) {
              // Default to first rank if current rank doesn't match (e.g., "Entry")
              setSelectedTitleKey(ranks[0].name);
            }
          }
        } else if (careerTemplates.length > 0) {
          // Employee has no career path - default to first available template
          const template = careerTemplates[0];
          setSelectedCareerPath(template.id);
          const ranks = Array.isArray(template.ranks) ? template.ranks as Array<{ name: string }> : [];
          if (ranks.length > 0) {
            setSelectedTitleKey(ranks[0].name);
          }
        }
        // Initialize level
        if (employee.currentLevel) {
          setSelectedLevel(employee.currentLevel);
        }
        // Initialize house from the employee's house data
        const empHouse = employeeHouses[employee.id] || managerHouses[employee.id];
        if (empHouse) {
          setSelectedHouse(empHouse.id);
        } else {
          setSelectedHouse("");
        }
        // Initialize leadership title
        if (employee.titleLabel) {
          setSelectedLeadershipTitle(employee.titleLabel);
        } else {
          setSelectedLeadershipTitle("");
        }
        // Mark as initialized
        setEmployeeInitialized(true);
      }
    }
  }, [selectedEmployeeToPromote, employees, managers, careerTemplates, employeeHouses, managerHouses, employeeInitialized]);

  // Reset initialization flag when employee selection changes
  useEffect(() => {
    if (!selectedEmployeeToPromote) {
      setEmployeeInitialized(false);
    }
  }, [selectedEmployeeToPromote]);

  const addManagerMutation = useMutation({
    mutationFn: async (data: { email: string; displayName: string; teamId: string }) => {
      const response = await apiRequest("POST", "/api/users/invite", {
        email: data.email,
        displayName: data.displayName,
        role: "manager",
        teamId: data.teamId,
        currentRank: "Manager",
        currentLevel: 1,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setAddManagerDialogOpen(false);
      setManagerEmail("");
      setManagerName("");
      setManagerTeam("");
      toast({
        title: "Manager Added",
        description: "New manager account has been created successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add manager",
        variant: "destructive",
      });
    },
  });

  const handleAddManager = () => {
    if (!managerEmail || !managerName || !managerTeam) {
      toast({
        title: "Missing Information",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }
    addManagerMutation.mutate({
      email: managerEmail,
      displayName: managerName,
      teamId: managerTeam,
    });
  };

  const promoteMutation = useMutation({
    mutationFn: async ({ 
      userId, tier, titleKey, level, careerPathId, houseId, departmentId, leadershipTitle, headOfHouseId 
    }: { 
      userId: string; tier: RoleTier; titleKey: string; level: number; 
      careerPathId?: string; houseId?: string; departmentId?: string; leadershipTitle?: string; headOfHouseId?: string;
    }) => {
      const titleInfo = CORPORATE_TITLES[tier].find(t => t.key === titleKey);
      const legacyRole = tier === "governance" || tier === "executive" ? "owner" 
        : tier === "management" ? "manager" : "employee";
      const response = await apiRequest("POST", `/api/users/${userId}/promote`, {
        role: legacyRole,
        currentRank: tier === "staff" && careerPathId ? titleKey : (titleInfo?.label || titleKey),
        currentLevel: level,
        promotedBy: user?.id,
        tier,
        titleKey,
        careerPathId,
        houseId,
        departmentId,
        titleLabel: leadershipTitle || undefined,
        headOfHouseId: headOfHouseId || undefined,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/xp-events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/houses"] });
      setPromoteDialogOpen(false);
      setSelectedEmployeeToPromote("");
      setEmployeeSearchQuery("");
      setSelectedTier("staff");
      setSelectedTitleKey("junior");
      setSelectedLevel(1);
      setSelectedLeadershipTitle("");
      setSelectedHeadOfHouseId("");
      const titleInfo = CORPORATE_TITLES[selectedTier].find(t => t.key === selectedTitleKey);
      toast({
        title: "Position Updated",
        description: `Employee position has been updated to ${titleInfo?.label || selectedTitleKey}${selectedTier === "staff" ? ` Level ${selectedLevel}` : ""}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to promote employee",
        variant: "destructive",
      });
    },
  });

  const handlePromote = () => {
    if (!selectedEmployeeToPromote) {
      toast({
        title: "No Employee Selected",
        description: "Please select an employee to promote",
        variant: "destructive",
      });
      return;
    }
    const selectedEmployee = [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote);
    promoteMutation.mutate({
      userId: selectedEmployeeToPromote,
      tier: selectedTier,
      titleKey: selectedTitleKey,
      level: selectedLevel,
      careerPathId: selectedTier === "staff" ? (selectedCareerPath || undefined) : undefined,
      houseId: selectedTier === "staff" ? (selectedHouse || undefined) : undefined,
      departmentId: selectedDepartment || selectedEmployee?.departmentId || undefined,
      leadershipTitle: selectedLeadershipTitle || undefined,
      headOfHouseId: selectedLeadershipTitle === "Head of House" ? (selectedHeadOfHouseId || undefined) : undefined,
    });
  };

  // Department CRUD mutations
  const createDepartmentMutation = useMutation({
    mutationFn: async (data: { name: string; description?: string }) => {
      const response = await apiRequest("POST", "/api/departments", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/departments"] });
      setNewDepartmentName("");
      setNewDepartmentDescription("");
      toast({
        title: "Department Created",
        description: "New department has been created successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create department",
        variant: "destructive",
      });
    },
  });

  const updateDepartmentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name: string; description?: string } }) => {
      const response = await apiRequest("PATCH", `/api/departments/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/departments"] });
      setEditingDepartmentId(null);
      setEditDraftName("");
      setEditDraftDescription("");
      toast({
        title: "Department Updated",
        description: "Department has been updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update department",
        variant: "destructive",
      });
    },
  });

  const deleteDepartmentMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/departments/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/departments"] });
      toast({
        title: "Department Deleted",
        description: "Department has been deleted successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete department",
        variant: "destructive",
      });
    },
  });

  // Career path states query (for history dialog)
  const { data: careerStates = [], refetch: refetchCareerStates } = useQuery<CareerPathState[]>({
    queryKey: ["/api/users", selectedEmployeeForCareer?.id, "career-states"],
    queryFn: async () => {
      if (!selectedEmployeeForCareer) return [];
      const res = await fetch(`/api/users/${selectedEmployeeForCareer.id}/career-states`);
      return res.json();
    },
    enabled: !!selectedEmployeeForCareer && careerHistoryDialogOpen,
  });

  // Career change mutation
  const careerChangeMutation = useMutation({
    mutationFn: async ({ userId, toDepartmentId, reason }: { userId: string; toDepartmentId: string; reason?: string }) => {
      const response = await apiRequest("POST", `/api/users/${userId}/career-change`, {
        toDepartmentId,
        performedBy: "own-1",
        reason: reason || undefined,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setCareerChangeDialogOpen(false);
      setSelectedEmployeeForCareer(null);
      setCareerChangeDeptId("");
      setCareerChangeReason("");
      toast({
        title: "Career Path Changed",
        description: "Employee's career path has been updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to change career path",
        variant: "destructive",
      });
    },
  });

  const tierLabels: Record<RoleTier, string> = {
    governance: "Governance",
    executive: "Executive",
    management: "Management",
    staff: "Staff",
  };

  // Calculate role distribution from all users by job title (must be before early returns)
  const roleDistribution = useMemo(() => {
    const roleCounts: Record<string, number> = {};
    
    allUsers.forEach(u => {
      // Use titleLabel if available, otherwise fall back to role
      const title = u.titleLabel || u.role || "Unknown";
      roleCounts[title] = (roleCounts[title] || 0) + 1;
    });

    // Sort by count descending
    const sorted = Object.entries(roleCounts).sort((a, b) => b[1] - a[1]);
    
    // Modern color palette for roles
    const roleColors = [
      "#06b6d4", "#8b5cf6", "#f472b6", "#34d399", "#fbbf24", 
      "#fb923c", "#a78bfa", "#22d3ee", "#f43f5e", "#4ade80",
      "#818cf8", "#2dd4bf", "#e879f9", "#facc15", "#fb7185"
    ];

    return sorted.map(([name, value], index) => ({
      name,
      value,
      color: roleColors[index % roleColors.length],
    }));
  }, [allUsers]);

  if (!user) return null;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <div className="flex justify-between">
          <Skeleton className="h-10 w-64" />
          <div className="flex gap-3">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Deletion Countdown Banner */}
      {deletionSchedule && deletionSchedule.status === "pending" && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-destructive text-destructive-foreground rounded-lg p-4 flex flex-col sm:flex-row items-center justify-between gap-4"
        >
          <div>
            <p className="font-semibold">Company Deletion Scheduled</p>
            <p className="text-sm opacity-90">
              {getDaysRemaining()} days remaining until permanent deletion on {new Date(deletionSchedule.deletionDate).toLocaleDateString()}
            </p>
          </div>
          <Button 
            variant="outline" 
            onClick={handleCancelDeletion}
            disabled={isCancellingDeletion}
            className="bg-white/10 border-white/30 text-white hover:bg-white/20"
            data-testid="button-cancel-deletion-banner"
          >
            {isCancellingDeletion ? "Cancelling..." : "Cancel Deletion"}
          </Button>
        </motion.div>
      )}

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold">Organization Overview</h1>
          <p className="text-muted-foreground">Enterprise command center for your entire organization</p>
        </div>
        <Button 
          className="gap-2" 
          data-testid="button-change-position"
          onClick={() => setPromoteDialogOpen(true)}
        >
          <Users className="h-4 w-4" />
          Change Employee's Position
        </Button>
      </motion.div>

      {/* Change Employee Position Dialog */}
      <Dialog open={promoteDialogOpen} onOpenChange={(open) => {
        setPromoteDialogOpen(open);
        if (!open) {
          setSelectedEmployeeToPromote("");
          setEmployeeSearchQuery("");
          setSelectedDepartment("");
          setSelectedTier("staff");
          setSelectedTitleKey("junior");
          setSelectedLevel(1);
          setChangeReason("");
          setSelectedCareerPath("");
          setSelectedHouse("");
          setSelectedLeadershipTitle("");
          setEmployeeInitialized(false);
        }
      }}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Change Employee's Position</DialogTitle>
            <DialogDescription>
              Select an employee and update their department, position, rank, and level
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Show search and list only when no employee is selected */}
            {!selectedEmployeeToPromote ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="promote-employee-search">Search Employee</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="promote-employee-search"
                      placeholder="Type to search..."
                      value={employeeSearchQuery}
                      onChange={(e) => {
                        setEmployeeSearchQuery(e.target.value);
                      }}
                      className="pl-9"
                      data-testid="input-promote-employee-search"
                    />
                  </div>
                </div>
                <div className="max-h-40 overflow-y-auto border rounded-md">
                  {[...employees, ...managers]
                    .filter((emp) => {
                      if (!employeeSearchQuery) return true;
                      const query = employeeSearchQuery.toLowerCase();
                      return (
                        emp.displayName.toLowerCase().includes(query) ||
                        emp.email.toLowerCase().includes(query) ||
                        (emp.currentRank?.toLowerCase().includes(query) ?? false)
                      );
                    })
                    .map((emp) => {
                      const dept = departments.find(d => d.id === emp.departmentId);
                      return (
                        <div
                          key={emp.id}
                          onClick={() => setSelectedEmployeeToPromote(emp.id)}
                          className="p-3 cursor-pointer border-b last:border-b-0 hover-elevate"
                          data-testid={`employee-option-${emp.id}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-medium">{emp.displayName}</p>
                              <p className="text-xs text-muted-foreground">{emp.email}</p>
                            </div>
                            <div className="text-right">
                              <Badge variant="outline" className="text-xs">
                                {emp.currentRank && emp.currentRank !== "Entry" ? `${emp.currentRank} L${emp.currentLevel || 1}` : `Level ${emp.currentLevel || 1}`}
                              </Badge>
                              {dept && (
                                <p className="text-xs text-muted-foreground mt-1">{dept.name}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  {[...employees, ...managers].filter((emp) => {
                    if (!employeeSearchQuery) return true;
                    const query = employeeSearchQuery.toLowerCase();
                    return (
                      emp.displayName.toLowerCase().includes(query) ||
                      emp.email.toLowerCase().includes(query) ||
                      (emp.currentRank?.toLowerCase().includes(query) ?? false)
                    );
                  }).length === 0 && (
                    <div className="p-4 text-center text-muted-foreground text-sm">
                      No employees found
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Show selected employee with option to change */
              (() => {
                const selectedEmp = [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote);
                const dept = departments.find(d => d.id === selectedEmp?.departmentId);
                if (!selectedEmp) return null;
                return (
                  <div className="space-y-2">
                    <Label>Selected Employee</Label>
                    <div className="flex items-center justify-between gap-2 p-3 border rounded-md bg-primary/5">
                      <div>
                        <p className="font-medium">{selectedEmp.displayName}</p>
                        <p className="text-xs text-muted-foreground">{selectedEmp.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <Badge variant="outline" className="text-xs">
                            {selectedEmp.currentRank && selectedEmp.currentRank !== "Entry" ? `${selectedEmp.currentRank} L${selectedEmp.currentLevel || 1}` : `Level ${selectedEmp.currentLevel || 1}`}
                          </Badge>
                          {dept && (
                            <p className="text-xs text-muted-foreground mt-1">{dept.name}</p>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedEmployeeToPromote("");
                            setEmployeeSearchQuery("");
                          }}
                          data-testid="button-change-employee"
                        >
                          Change
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })()
            )}

            {selectedEmployeeToPromote && (
              <>
                {/* Position Tier Selection */}
                <div className="space-y-2">
                  <Label htmlFor="change-tier">Position Type</Label>
                  <Select 
                    value={selectedTier} 
                    onValueChange={(v: RoleTier) => {
                      setSelectedTier(v);
                      const firstTitle = CORPORATE_TITLES[v][0];
                      setSelectedTitleKey(firstTitle?.key || "");
                      setSelectedLevel(1);
                      setSelectedCareerPath("");
                    }}
                  >
                    <SelectTrigger id="change-tier" data-testid="select-change-tier">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_TIERS.map((tier) => (
                        <SelectItem key={tier} value={tier}>
                          {tierLabels[tier]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Staff-specific fields: Department, Career Path, Rank, Level, House */}
                {selectedTier === "staff" && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="change-department">Department</Label>
                        <Select 
                          value={selectedDepartment || [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.departmentId || ""} 
                          onValueChange={(v) => {
                            setSelectedDepartment(v);
                            setSelectedCareerPath("");
                            setSelectedTitleKey("");
                          }}
                        >
                          <SelectTrigger id="change-department" data-testid="select-change-department">
                            <SelectValue placeholder="Select department" />
                          </SelectTrigger>
                          <SelectContent>
                            {departments.map((dept) => (
                              <SelectItem key={dept.id} value={dept.id}>
                                {dept.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="change-career-path">Career Path</Label>
                        <Select 
                          value={selectedCareerPath} 
                          onValueChange={(v) => {
                            setSelectedCareerPath(v);
                            const template = careerTemplates.find(t => t.id === v);
                            if (template) {
                              const ranks = template.ranks as Array<{ name: string }>;
                              setSelectedTitleKey(ranks[0]?.name || "");
                            }
                          }}
                        >
                          <SelectTrigger id="change-career-path" data-testid="select-change-career-path">
                            <SelectValue placeholder="Select career path" />
                          </SelectTrigger>
                          <SelectContent>
                            {careerTemplates
                              .filter(t => t.status === "active" || t.status === "draft")
                              .map((template) => (
                                <SelectItem key={template.id} value={template.id}>
                                  {template.name}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="change-title">Rank</Label>
                        <Select value={selectedTitleKey} onValueChange={setSelectedTitleKey}>
                          <SelectTrigger id="change-title" data-testid="select-change-title">
                            <SelectValue placeholder="Select rank" />
                          </SelectTrigger>
                          <SelectContent>
                            {selectedCareerPath ? (
                              (careerTemplates.find(t => t.id === selectedCareerPath)?.ranks as Array<{ name: string }> || [])
                                .map((rank, idx) => (
                                  <SelectItem key={idx} value={rank.name}>
                                    {rank.name}
                                  </SelectItem>
                                ))
                            ) : (
                              CORPORATE_TITLES.staff.map((title) => (
                                <SelectItem key={title.key} value={title.label}>
                                  {title.label}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="change-level">Level</Label>
                        <Select value={String(selectedLevel)} onValueChange={(v) => setSelectedLevel(Number(v))}>
                          <SelectTrigger id="change-level" data-testid="select-change-level">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[1, 2, 3, 4, 5].map((level) => (
                              <SelectItem key={level} value={String(level)}>
                                Level {level}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="change-house">House</Label>
                        <Select 
                          value={selectedHouse} 
                          onValueChange={setSelectedHouse}
                        >
                          <SelectTrigger id="change-house" data-testid="select-change-house">
                            <SelectValue placeholder="Select house" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No house</SelectItem>
                            {houses.map((house) => (
                              <SelectItem key={house.id} value={house.id}>
                                {house.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="change-leadership-title">Title (Optional)</Label>
                      <Select 
                        value={selectedLeadershipTitle || "none"} 
                        onValueChange={(v) => {
                          setSelectedLeadershipTitle(v === "none" ? "" : v);
                          if (v !== "Head of House") {
                            setSelectedHeadOfHouseId("");
                          }
                        }}
                      >
                        <SelectTrigger id="change-leadership-title" data-testid="select-leadership-title">
                          <SelectValue placeholder="Select title" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No Title</SelectItem>
                          <SelectItem value="Minister">Minister</SelectItem>
                          <SelectItem value="Head Master">Head Master</SelectItem>
                          <SelectItem value="Head of House">Head of House</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Leadership titles are displayed as special badges
                      </p>
                    </div>

                    {selectedLeadershipTitle === "Head of House" && (
                      <div className="space-y-2">
                        <Label htmlFor="select-head-of-house">Head of Which House?</Label>
                        <Select 
                          value={selectedHeadOfHouseId || "none"} 
                          onValueChange={(v) => setSelectedHeadOfHouseId(v === "none" ? "" : v)}
                        >
                          <SelectTrigger id="select-head-of-house" data-testid="select-head-of-house">
                            <SelectValue placeholder="Select house" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Select a house</SelectItem>
                            {houses.map((house) => (
                              <SelectItem key={house.id} value={house.id}>
                                {house.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          This person will be assigned as the head of the selected house
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* Non-staff fields: Department, Rank, Level */}
                {selectedTier !== "staff" && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="change-department">Department</Label>
                      <Select 
                        value={selectedDepartment || [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.departmentId || ""} 
                        onValueChange={setSelectedDepartment}
                      >
                        <SelectTrigger id="change-department" data-testid="select-change-department">
                          <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent>
                          {departments.map((dept) => (
                            <SelectItem key={dept.id} value={dept.id}>
                              {dept.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="change-title">Rank</Label>
                        <Select value={selectedTitleKey} onValueChange={(v) => {
                          setSelectedTitleKey(v);
                          if (v === "owner" || v === "board_member") {
                            setSelectedLevel(1);
                          }
                        }}>
                          <SelectTrigger id="change-title" data-testid="select-change-title">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CORPORATE_TITLES[selectedTier].map((title) => (
                              <SelectItem key={title.key} value={title.key}>
                                {title.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="change-level">Level</Label>
                        <Select value={String(selectedLevel)} onValueChange={(v) => setSelectedLevel(Number(v))}>
                          <SelectTrigger id="change-level" data-testid="select-change-level">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(selectedTitleKey === "owner" || selectedTitleKey === "board_member" 
                              ? [1] 
                              : [1, 2, 3, 4, 5]
                            ).map((level) => (
                              <SelectItem key={level} value={String(level)}>
                                Level {level}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Leadership Title for Management tier */}
                    {selectedTier === "management" && (
                      <>
                        <div className="space-y-2">
                          <Label htmlFor="change-leadership-title-mgmt">Title (Optional)</Label>
                          <Select 
                            value={selectedLeadershipTitle || "none"} 
                            onValueChange={(v) => {
                              setSelectedLeadershipTitle(v === "none" ? "" : v);
                              if (v !== "Head of House") {
                                setSelectedHeadOfHouseId("");
                              }
                            }}
                          >
                            <SelectTrigger id="change-leadership-title-mgmt" data-testid="select-leadership-title-mgmt">
                              <SelectValue placeholder="Select title" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No Title</SelectItem>
                              <SelectItem value="Minister">Minister</SelectItem>
                              <SelectItem value="Head Master">Head Master</SelectItem>
                              <SelectItem value="Head of House">Head of House</SelectItem>
                            </SelectContent>
                          </Select>
                          <p className="text-xs text-muted-foreground">
                            Leadership titles are displayed as special badges
                          </p>
                        </div>

                        {selectedLeadershipTitle === "Head of House" && (
                          <div className="space-y-2">
                            <Label htmlFor="select-head-of-house-mgmt">Head of Which House?</Label>
                            <Select 
                              value={selectedHeadOfHouseId || "none"} 
                              onValueChange={(v) => setSelectedHeadOfHouseId(v === "none" ? "" : v)}
                            >
                              <SelectTrigger id="select-head-of-house-mgmt" data-testid="select-head-of-house-mgmt">
                                <SelectValue placeholder="Select house" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">Select a house</SelectItem>
                                {houses.map((house) => (
                                  <SelectItem key={house.id} value={house.id}>
                                    {house.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                              This person will be assigned as the head of the selected house
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor="change-reason">Reason for Change (optional)</Label>
                  <Textarea
                    id="change-reason"
                    placeholder="Provide a reason for this position change..."
                    value={changeReason}
                    onChange={(e) => setChangeReason(e.target.value)}
                    className="min-h-[80px]"
                    data-testid="input-change-reason"
                  />
                </div>

                <div className="bg-muted/50 rounded-md p-3 text-sm">
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {[...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.displayName}
                    </span>{" "}
                    will be moved to{" "}
                    <span className="font-medium text-foreground">
                      {selectedTier === "staff" && selectedCareerPath 
                        ? `${selectedTitleKey} Level ${selectedLevel}`
                        : `${CORPORATE_TITLES[selectedTier].find(t => t.key === selectedTitleKey)?.label || selectedTitleKey} Level ${selectedLevel}`
                      }
                    </span>
                    {(selectedDepartment || [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.departmentId) && (
                      <>
                        {" in "}
                        <span className="font-medium text-foreground">
                          {departments.find(d => d.id === (selectedDepartment || [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.departmentId))?.name}
                        </span>
                      </>
                    )}
                    {selectedTier === "staff" && selectedCareerPath && (
                      <>
                        {" on the "}
                        <span className="font-medium text-foreground">
                          {careerTemplates.find(t => t.id === selectedCareerPath)?.name}
                        </span>
                        {" career path"}
                      </>
                    )}
                    {selectedTier === "staff" && selectedHouse && selectedHouse !== "none" && (
                      <>
                        {" in "}
                        <span className="font-medium text-foreground">
                          {houses.find(h => h.id === selectedHouse)?.name}
                        </span>
                        {" house"}
                      </>
                    )}.
                  </p>
                </div>
              </>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button 
                variant="outline" 
                onClick={() => setPromoteDialogOpen(false)}
                data-testid="button-cancel-change"
              >
                Cancel
              </Button>
              <Button 
                onClick={handlePromote}
                disabled={promoteMutation.isPending || !selectedEmployeeToPromote}
                data-testid="button-submit-change"
              >
                {promoteMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Tenant Stats Banner */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <StatCard
          title="Departments"
          value={stats?.totalDepartments || departments.length}
          subtitle="Across organization"
          icon={Building2}
          color="primary"
        />
        <StatCard
          title="Total Teams"
          value={stats?.totalTeams || teams.length}
          subtitle={`${departments.length} departments`}
          icon={Users}
          color="info"
        />
        <StatCard
          title="Total Employees"
          value={stats?.totalEmployees || 0}
          subtitle="Active users"
          icon={Users}
          color="success"
        />
        <StatCard
          title="Total XP Generated"
          value={stats?.totalXpGenerated?.toLocaleString() || "0"}
          subtitle="This month"
          icon={TrendingUp}
          color="warning"
        />
      </motion.div>

      {/* Pending Approvals Section */}
      <motion.div
        id="pending-approvals"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
      >
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-500" />
              Pending Approvals
              {pendingTimeOffRequests.length > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {pendingTimeOffRequests.length}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingPendingRequests ? (
              <div className="space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : pendingTimeOffRequests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No pending approvals</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingTimeOffRequests.map((request) => {
                  const sortedDays = [...request.days].sort((a, b) => 
                    new Date(a.date).getTime() - new Date(b.date).getTime()
                  );
                  const startDate = sortedDays[0]?.date ? new Date(sortedDays[0].date) : null;
                  const endDate = sortedDays[sortedDays.length - 1]?.date ? new Date(sortedDays[sortedDays.length - 1].date) : null;
                  const dateRangeText = startDate && endDate
                    ? startDate.getTime() === endDate.getTime()
                      ? format(startDate, "MMM d, yyyy")
                      : `${format(startDate, "MMM d")}-${format(endDate, "d, yyyy")}`
                    : "No dates";

                  const typeColors: Record<string, string> = {
                    pto: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
                    sick: "bg-red-500/10 text-red-600 dark:text-red-400",
                    remote: "bg-green-500/10 text-green-600 dark:text-green-400",
                    removal: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                  };
                  
                  // For removal requests, extract the original type from notes to display "PTO REMOVAL" etc.
                  const getTypeDisplayText = () => {
                    if (request.type === "removal") {
                      const match = request.notes?.match(/Original type: (\w+)/i);
                      const originalType = match?.[1]?.toUpperCase() || "";
                      return `${originalType} REMOVAL`;
                    }
                    return request.type.toUpperCase();
                  };

                  const roleColors: Record<string, string> = {
                    manager: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
                    employee: "bg-gray-500/10 text-gray-600 dark:text-gray-400",
                    owner: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                  };

                  return (
                    <div
                      key={request.id}
                      className="p-4 border rounded-lg space-y-3"
                      data-testid={`timeoff-request-${request.id}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={request.userAvatar} />
                            <AvatarFallback>
                              {request.userName?.charAt(0)?.toUpperCase() || "?"}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium" data-testid={`text-requester-name-${request.id}`}>
                              {request.userName || "Unknown User"}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap mt-1">
                              <Badge 
                                variant="outline" 
                                className={typeColors[request.type] || ""}
                                data-testid={`badge-type-${request.id}`}
                              >
                                {getTypeDisplayText()}
                              </Badge>
                              {request.userRole && (
                                <Badge 
                                  variant="outline" 
                                  className={roleColors[request.userRole] || ""}
                                  data-testid={`badge-role-${request.id}`}
                                >
                                  {request.userRole.charAt(0).toUpperCase() + request.userRole.slice(1)}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1 text-sm">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          <span data-testid={`text-dates-${request.id}`}>
                            {dateRangeText} ({request.days.length} {request.days.length === 1 ? "day" : "days"})
                          </span>
                        </div>
                        {request.employeeNotes && (
                          <p className="text-muted-foreground italic" data-testid={`text-notes-${request.id}`}>
                            "{request.employeeNotes}"
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-2">
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => approveTimeOffMutation.mutate(request.id)}
                          disabled={approveTimeOffMutation.isPending}
                          data-testid={`button-approve-${request.id}`}
                        >
                          <Check className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedRequestToDeny(request);
                            setDenyDialogOpen(true);
                          }}
                          disabled={denyTimeOffMutation.isPending}
                          data-testid={`button-deny-${request.id}`}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Deny
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Deny Time-Off Request Dialog */}
      <Dialog open={denyDialogOpen} onOpenChange={setDenyDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deny Time-Off Request</DialogTitle>
            <DialogDescription>
              You are about to deny {selectedRequestToDeny?.userName}'s {selectedRequestToDeny?.type.toUpperCase()} request.
              You can optionally provide a reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="deny-notes">Reason for Denial (Optional)</Label>
              <Textarea
                id="deny-notes"
                placeholder="Enter a reason for denying this request..."
                value={denyNotes}
                onChange={(e) => setDenyNotes(e.target.value)}
                data-testid="input-deny-notes"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={() => {
                setDenyDialogOpen(false);
                setSelectedRequestToDeny(null);
                setDenyNotes("");
              }}
              data-testid="button-cancel-deny"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (selectedRequestToDeny) {
                  denyTimeOffMutation.mutate({
                    requestId: selectedRequestToDeny.id,
                    notes: denyNotes || undefined,
                  });
                }
              }}
              disabled={denyTimeOffMutation.isPending}
              data-testid="button-confirm-deny"
            >
              {denyTimeOffMutation.isPending ? "Denying..." : "Deny Request"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 3-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Department/Team Tree */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Departments
              </CardTitle>
              <Sheet open={manageDepartmentsOpen} onOpenChange={setManageDepartmentsOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-1" data-testid="button-manage-departments">
                    Manage <ChevronRight className="h-4 w-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-[400px] sm:w-[540px] flex flex-col">
                  <SheetHeader>
                    <SheetTitle>Manage Departments</SheetTitle>
                  </SheetHeader>
                  <div className="mt-6 space-y-6 flex-1 overflow-y-auto">
                    {/* Add New Department Form */}
                    <div className="space-y-4 p-4 border rounded-lg">
                      <h4 className="font-medium">Add New Department</h4>
                      <div className="space-y-3">
                        <div className="space-y-2">
                          <Label htmlFor="dept-name">Department Name</Label>
                          <Input
                            id="dept-name"
                            placeholder="e.g., Engineering, Marketing"
                            value={newDepartmentName}
                            onChange={(e) => setNewDepartmentName(e.target.value)}
                            data-testid="input-department-name"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="dept-description">Description (optional)</Label>
                          <Input
                            id="dept-description"
                            placeholder="Brief description of the department"
                            value={newDepartmentDescription}
                            onChange={(e) => setNewDepartmentDescription(e.target.value)}
                            data-testid="input-department-description"
                          />
                        </div>
                        <Button
                          onClick={() => {
                            if (newDepartmentName.trim()) {
                              createDepartmentMutation.mutate({
                                name: newDepartmentName.trim(),
                                description: newDepartmentDescription.trim() || undefined,
                              });
                            }
                          }}
                          disabled={!newDepartmentName.trim() || createDepartmentMutation.isPending}
                          className="w-full"
                          data-testid="button-create-department"
                        >
                          {createDepartmentMutation.isPending ? "Creating..." : "Create Department"}
                        </Button>
                      </div>
                    </div>

                    {/* Existing Departments List */}
                    <div className="space-y-3">
                      <h4 className="font-medium">Existing Departments</h4>
                      {departments.length > 0 ? (
                        <div className="space-y-2">
                          {departments.map((dept) => {
                            const deptTeams = teams.filter(t => t.departmentId === dept.id);
                            const isEditing = editingDepartmentId === dept.id;
                            
                            return (
                              <div
                                key={dept.id}
                                className="p-3 border rounded-lg space-y-2"
                                data-testid={`manage-department-${dept.id}`}
                              >
                                {isEditing ? (
                                  <div className="space-y-3">
                                    <div className="space-y-2">
                                      <Label htmlFor="edit-dept-name">Name</Label>
                                      <Input
                                        id="edit-dept-name"
                                        value={editDraftName}
                                        onChange={(e) => setEditDraftName(e.target.value)}
                                        data-testid="input-edit-department-name"
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="edit-dept-desc">Description (optional)</Label>
                                      <Input
                                        id="edit-dept-desc"
                                        value={editDraftDescription}
                                        onChange={(e) => setEditDraftDescription(e.target.value)}
                                        placeholder="Brief description"
                                        data-testid="input-edit-department-description"
                                      />
                                    </div>
                                    <div className="flex gap-2">
                                      <Button
                                        size="sm"
                                        onClick={() => {
                                          if (editDraftName.trim()) {
                                            updateDepartmentMutation.mutate({
                                              id: dept.id,
                                              data: {
                                                name: editDraftName.trim(),
                                                description: editDraftDescription.trim() || undefined,
                                              },
                                            });
                                          }
                                        }}
                                        disabled={!editDraftName.trim() || updateDepartmentMutation.isPending}
                                        data-testid="button-save-department"
                                      >
                                        {updateDepartmentMutation.isPending ? "Saving..." : "Save"}
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          setEditingDepartmentId(null);
                                          setEditDraftName("");
                                          setEditDraftDescription("");
                                        }}
                                        data-testid="button-cancel-edit-department"
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="font-medium">{dept.name}</p>
                                      {dept.description && (
                                        <p className="text-xs text-muted-foreground">{dept.description}</p>
                                      )}
                                      <p className="text-xs text-muted-foreground">{deptTeams.length} teams</p>
                                    </div>
                                    <div className="flex gap-1">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                          setEditingDepartmentId(dept.id);
                                          setEditDraftName(dept.name);
                                          setEditDraftDescription(dept.description || "");
                                        }}
                                        data-testid={`button-edit-department-${dept.id}`}
                                      >
                                        Edit
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="text-destructive"
                                        onClick={() => {
                                          if (confirm(`Delete "${dept.name}"? This cannot be undone.`)) {
                                            deleteDepartmentMutation.mutate(dept.id);
                                          }
                                        }}
                                        disabled={deleteDepartmentMutation.isPending}
                                        data-testid={`button-delete-department-${dept.id}`}
                                      >
                                        Delete
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          No departments yet. Create one above.
                        </p>
                      )}
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </CardHeader>
            <CardContent className="space-y-4">
              {departments.length > 0 ? departments.map((dept) => {
                return (
                  <div
                    key={dept.id}
                    className="p-4 rounded-lg border space-y-3"
                    data-testid={`department-${dept.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">{dept.name}</h4>
                      <Badge variant="secondary" className="text-green-600 border-green-600/20 bg-green-500/10">Active</Badge>
                    </div>
                  </div>
                );
              }) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No departments configured
                </p>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* House Points Leaderboard */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="col-span-1 lg:col-span-2"
        >
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
              <CardTitle className="flex items-center gap-2">
                <Home className="h-5 w-5 text-purple-500" />
                House Points
              </CardTitle>
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-1" data-testid="button-manage-houses">
                    Manage <ChevronRight className="h-4 w-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent>
                  <SheetHeader>
                    <SheetTitle>Houses</SheetTitle>
                  </SheetHeader>
                  <div className="mt-6">
                    <p className="text-sm text-muted-foreground mb-4">
                      Houses are for employees. Managers are assigned as Head of House to govern a house. 
                      Those managing all houses in a department become Head Master.
                    </p>
                    <ManageHousesList roleScope="employee" createdBy={user?.id || ""} />
                  </div>
                </SheetContent>
              </Sheet>
            </CardHeader>
            <CardContent>
              <HouseLeaderboard roleScope="employee" embedded />
            </CardContent>
          </Card>
        </motion.div>

      </div>

      {/* Tabs for Org Chart and Analytics */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <Tabs defaultValue="org-chart" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="org-chart" data-testid="tab-org-chart">
              <Users className="h-4 w-4 mr-2" />
              Organization Chart
            </TabsTrigger>
            <TabsTrigger value="analytics" data-testid="tab-analytics">
              <BarChart3 className="h-4 w-4 mr-2" />
              All Analytics
            </TabsTrigger>
          </TabsList>

          {/* Organization Chart Tab */}
          <TabsContent value="org-chart">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-cyan-500" />
                  Company Organization Chart
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Hierarchy showing who reports to whom ({allUsers.length} total employees)
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Owner Level 2 (Founding Owner) - Always at the top */}
                  {user && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="bg-gradient-to-r from-purple-500/20 to-indigo-500/20 text-purple-600 border-purple-500/50 dark:text-purple-300">
                          Founding Owner
                        </Badge>
                      </div>
                      <div className="flex flex-wrap justify-center gap-4">
                        <Link href={`/profile/${user.id}`}>
                          <div
                            className="flex flex-col items-center p-5 rounded-lg border-2 border-purple-500/50 bg-gradient-to-br from-purple-500/10 to-indigo-500/10 min-w-[160px] shadow-lg cursor-pointer hover-elevate"
                            data-testid="org-person-owner"
                          >
                            <Avatar className="h-14 w-14 mb-2 ring-2 ring-purple-500">
                              {user.avatar && <AvatarImage src={user.avatar} alt={user.displayName} />}
                              <AvatarFallback className="bg-gradient-to-br from-purple-500 to-indigo-600 text-white font-bold">
                                {user.displayName
                                  .split(" ")
                                  .map(n => n[0])
                                  .join("")
                                  .toUpperCase()
                                  .slice(0, 2)}
                              </AvatarFallback>
                            </Avatar>
                            <p className="font-bold text-sm text-center">{user.displayName}</p>
                            <p className="text-xs font-medium text-purple-600 dark:text-purple-400">{user.titleLabel || "Owner Level 2"}</p>
                          </div>
                        </Link>
                      </div>
                      <div className="flex justify-center">
                        <div className="w-px h-6 bg-border" />
                      </div>
                    </div>
                  )}

                  {/* Governance Tier (CEO, Chairman, Board) - exclude the founding owner since they're shown above */}
                  {(() => {
                    const governanceTier = allUsers.filter(u => getUserTier(u) === "governance" && u.id !== user?.id);
                    if (governanceTier.length === 0) return null;
                    return (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30">
                            Governance
                          </Badge>
                        </div>
                        <div className="flex flex-wrap justify-center gap-4">
                          {governanceTier.map((person) => {
                            const dept = departments.find(d => d.id === person.departmentId);
                            const initials = person.displayName
                              .split(" ")
                              .map(n => n[0])
                              .join("")
                              .toUpperCase()
                              .slice(0, 2);
                            return (
                              <Link key={person.id} href={`/profile/${person.id}`}>
                                <div
                                  className="flex flex-col items-center p-4 rounded-lg border-2 border-amber-500/30 bg-amber-500/5 min-w-[140px] cursor-pointer hover-elevate"
                                  data-testid={`org-person-${person.id}`}
                                >
                                  <Avatar className="h-12 w-12 mb-2 ring-2 ring-amber-500/50">
                                    {person.avatar && <AvatarImage src={person.avatar} alt={person.displayName} />}
                                    <AvatarFallback className="bg-amber-500/20 text-amber-700 dark:text-amber-300">
                                      {initials}
                                    </AvatarFallback>
                                  </Avatar>
                                  <p className="font-semibold text-sm text-center">{person.displayName}</p>
                                  <p className="text-xs text-amber-600 dark:text-amber-400">{person.titleLabel || person.currentRank}</p>
                                  {dept && <p className="text-xs text-muted-foreground">{dept.name}</p>}
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                        <div className="flex justify-center">
                          <div className="w-px h-6 bg-border" />
                        </div>
                      </div>
                    );
                  })()}

                  {/* Executive Tier (VP, Directors) */}
                  {(() => {
                    const execTier = allUsers.filter(u => getUserTier(u) === "executive");
                    if (execTier.length === 0) return null;
                    return (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/30">
                            Executive
                          </Badge>
                        </div>
                        <div className="flex flex-wrap justify-center gap-4">
                          {execTier.map((person) => {
                            const dept = departments.find(d => d.id === person.departmentId);
                            const initials = person.displayName
                              .split(" ")
                              .map(n => n[0])
                              .join("")
                              .toUpperCase()
                              .slice(0, 2);
                            return (
                              <Link key={person.id} href={`/profile/${person.id}`}>
                                <div
                                  className="flex flex-col items-center p-4 rounded-lg border-2 border-purple-500/30 bg-purple-500/5 min-w-[140px] cursor-pointer hover-elevate"
                                  data-testid={`org-person-${person.id}`}
                                >
                                  <Avatar className="h-10 w-10 mb-2 ring-2 ring-purple-500/50">
                                    {person.avatar && <AvatarImage src={person.avatar} alt={person.displayName} />}
                                    <AvatarFallback className="bg-purple-500/20 text-purple-700 dark:text-purple-300">
                                      {initials}
                                    </AvatarFallback>
                                  </Avatar>
                                  <p className="font-medium text-sm text-center">{person.displayName}</p>
                                  <p className="text-xs text-purple-600 dark:text-purple-400">{person.titleLabel || person.currentRank}</p>
                                  {dept && <p className="text-xs text-muted-foreground">{dept.name}</p>}
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                        <div className="flex justify-center">
                          <div className="w-px h-6 bg-border" />
                        </div>
                      </div>
                    );
                  })()}

                  {/* Departments with Managers above Staff */}
                  {(() => {
                    const mgmtTier = allUsers.filter(u => getUserTier(u) === "management");
                    const staffTier = allUsers.filter(u => getUserTier(u) === "staff");
                    
                    // Get all unique department IDs from both management and staff
                    const allDeptIds = new Set<string>();
                    mgmtTier.forEach(p => p.departmentId && allDeptIds.add(p.departmentId));
                    staffTier.forEach(p => p.departmentId && allDeptIds.add(p.departmentId));
                    
                    // Add unassigned if there are people without departments
                    if (mgmtTier.some(p => !p.departmentId) || staffTier.some(p => !p.departmentId)) {
                      allDeptIds.add("unassigned");
                    }
                    
                    if (allDeptIds.size === 0) return null;
                    
                    // Sort departments by name
                    const sortedDeptIds = Array.from(allDeptIds).sort((a, b) => {
                      if (a === "unassigned") return 1;
                      if (b === "unassigned") return -1;
                      const deptA = departments.find(d => d.id === a);
                      const deptB = departments.find(d => d.id === b);
                      return (deptA?.name || "").localeCompare(deptB?.name || "");
                    });

                    return (
                      <div className="space-y-6">
                        {sortedDeptIds.map(deptId => {
                          const dept = departments.find(d => d.id === deptId);
                          const deptManagers = mgmtTier.filter(p => (p.departmentId || "unassigned") === deptId);
                          const deptStaff = staffTier.filter(p => (p.departmentId || "unassigned") === deptId);
                          
                          if (deptManagers.length === 0 && deptStaff.length === 0) return null;
                          
                          return (
                            <div key={deptId} className="space-y-3">
                              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                {dept?.name || "Unassigned"}
                              </p>
                              
                              {/* Department Managers */}
                              {deptManagers.length > 0 && (
                                <div className="flex flex-wrap gap-3">
                                  {deptManagers.map((person) => {
                                    const initials = person.displayName
                                      .split(" ")
                                      .map(n => n[0])
                                      .join("")
                                      .toUpperCase()
                                      .slice(0, 2);
                                    return (
                                      <Link key={person.id} href={`/profile/${person.id}`}>
                                        <div
                                          className="flex flex-col items-center p-3 rounded-lg border border-green-500/30 bg-green-500/5 min-w-[130px] cursor-pointer hover-elevate"
                                          data-testid={`org-person-${person.id}`}
                                        >
                                          <Avatar className="h-9 w-9 mb-2 ring-2 ring-green-500/50">
                                            {person.avatar && <AvatarImage src={person.avatar} alt={person.displayName} />}
                                            <AvatarFallback className="bg-green-500/20 text-green-700 dark:text-green-300 text-xs">
                                              {initials}
                                            </AvatarFallback>
                                          </Avatar>
                                          <p className="font-medium text-sm text-center">{person.displayName}</p>
                                          <p className="text-xs text-green-600 dark:text-green-400">{person.titleLabel || "Manager"}</p>
                                        </div>
                                      </Link>
                                    );
                                  })}
                                </div>
                              )}
                              
                              {/* Connector line between manager and staff */}
                              {deptManagers.length > 0 && deptStaff.length > 0 && (
                                <div className="flex justify-start pl-16">
                                  <div className="w-px h-4 bg-border" />
                                </div>
                              )}
                              
                              {/* Department Staff */}
                              {deptStaff.length > 0 && (
                                <div className="flex flex-wrap gap-3">
                                  {deptStaff.map((person) => {
                                    const initials = person.displayName
                                      .split(" ")
                                      .map(n => n[0])
                                      .join("")
                                      .toUpperCase()
                                      .slice(0, 2);
                                    return (
                                      <Link key={person.id} href={`/profile/${person.id}`}>
                                        <div
                                          className="flex items-center gap-2 p-2 rounded-lg border bg-muted/30 cursor-pointer hover-elevate"
                                          data-testid={`org-person-${person.id}`}
                                        >
                                          <Avatar className="h-7 w-7">
                                            {person.avatar && <AvatarImage src={person.avatar} alt={person.displayName} />}
                                            <AvatarFallback className="bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-xs">
                                              {initials}
                                            </AvatarFallback>
                                          </Avatar>
                                          <div className="min-w-0">
                                            <p className="text-sm font-medium truncate">{person.displayName}</p>
                                            <p className="text-xs text-muted-foreground">{person.titleLabel || person.currentRank}</p>
                                          </div>
                                        </div>
                                      </Link>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics">
            <Card className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <PieChart className="h-5 w-5 text-cyan-500" />
                  Company Role Distribution
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Team composition by job title ({allUsers.length} total employees)
                </p>
              </CardHeader>
              <CardContent>
                <div className="h-[320px] flex flex-col lg:flex-row items-center gap-6">
                  <ResponsiveContainer width="100%" height="100%" className="lg:max-w-[320px]">
                    <RechartsPie>
                      <Pie
                        data={roleDistribution}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={120}
                        innerRadius={70}
                        paddingAngle={2}
                        cornerRadius={4}
                      >
                        {roleDistribution.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={entry.color}
                            stroke="transparent"
                          />
                        ))}
                      </Pie>
                    </RechartsPie>
                  </ResponsiveContainer>
                  <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-3 w-full">
                    {roleDistribution.map((role) => (
                      <div 
                        key={role.name} 
                        className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 hover-elevate"
                      >
                        <div
                          className="h-4 w-4 rounded-full shrink-0"
                          style={{ backgroundColor: role.color, boxShadow: `0 0 8px ${role.color}40` }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{role.name}</p>
                          <p className="text-xs text-muted-foreground">{role.value} {role.value === 1 ? 'person' : 'people'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Company Shift Overview */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        data-testid="owner-shift-overview-section"
      >
        <OwnerShiftOverview />
      </motion.div>

      {managerForHouse && (
        <AssignHouseDialog
          open={assignHouseDialogOpen}
          onOpenChange={(open) => {
            setAssignHouseDialogOpen(open);
            if (!open) setManagerForHouse(null);
          }}
          user={managerForHouse}
          roleScope="manager"
          assignedBy={user?.id || ""}
        />
      )}

      {/* Career Change Dialog */}
      <Dialog 
        open={careerChangeDialogOpen} 
        onOpenChange={(open) => {
          setCareerChangeDialogOpen(open);
          if (!open) {
            setSelectedEmployeeForCareer(null);
            setCareerChangeDeptId("");
            setCareerChangeReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Career Path</DialogTitle>
            <DialogDescription>
              Move {selectedEmployeeForCareer?.displayName} to a different department
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Current Department</Label>
              <p className="text-sm text-muted-foreground p-2 bg-muted rounded-md" data-testid="text-current-department">
                {departments.find(d => d.id === selectedEmployeeForCareer?.departmentId)?.name || "No Department"}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-department">New Department</Label>
              <Select
                value={careerChangeDeptId}
                onValueChange={setCareerChangeDeptId}
              >
                <SelectTrigger data-testid="select-new-department">
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((dept) => (
                    <SelectItem 
                      key={dept.id} 
                      value={dept.id}
                      data-testid={`option-department-${dept.id}`}
                    >
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="career-change-reason">Reason (optional)</Label>
              <Textarea
                id="career-change-reason"
                value={careerChangeReason}
                onChange={(e) => setCareerChangeReason(e.target.value)}
                placeholder="Enter reason for career change..."
                data-testid="input-career-change-reason"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button 
              variant="outline" 
              onClick={() => setCareerChangeDialogOpen(false)}
              data-testid="button-cancel-career-change"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedEmployeeForCareer && careerChangeDeptId) {
                  careerChangeMutation.mutate({
                    userId: selectedEmployeeForCareer.id,
                    toDepartmentId: careerChangeDeptId,
                    reason: careerChangeReason || undefined,
                  });
                }
              }}
              disabled={!careerChangeDeptId || careerChangeMutation.isPending}
              data-testid="button-confirm-career-change"
            >
              {careerChangeMutation.isPending ? "Changing..." : "Change Career"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Career History Dialog */}
      <Dialog 
        open={careerHistoryDialogOpen} 
        onOpenChange={(open) => {
          setCareerHistoryDialogOpen(open);
          if (!open) {
            setSelectedEmployeeForCareer(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Career History</DialogTitle>
            <DialogDescription>
              Previous career states for {selectedEmployeeForCareer?.displayName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4 max-h-[400px] overflow-y-auto">
            {careerStates.length > 0 ? (
              careerStates.map((state) => {
                const dept = departments.find(d => d.id === state.departmentId);
                return (
                  <div 
                    key={state.id} 
                    className={`p-3 rounded-lg border ${state.isActive ? 'border-primary bg-primary/5' : ''}`}
                    data-testid={`career-state-${state.id}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">{dept?.name || "Unknown Department"}</p>
                      {state.isActive && (
                        <Badge data-testid="badge-active-career">Active</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {state.currentRank} Level {state.currentLevel}
                    </p>
                    <div className="flex gap-4 text-xs text-muted-foreground mt-1">
                      <span>Points: {state.currentPoints}</span>
                      <span>Lifetime: {state.lifetimePoints}</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-career-history">
                No career history found
              </p>
            )}
          </div>
          <div className="flex justify-end">
            <Button 
              variant="outline" 
              onClick={() => setCareerHistoryDialogOpen(false)}
              data-testid="button-close-career-history"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
