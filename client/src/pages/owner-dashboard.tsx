import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Building2, Users, TrendingUp, Activity, ChevronRight,
  Shield, Link2, FileText, CheckCircle, AlertTriangle,
  BarChart3, PieChart, Settings, Home, Search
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
import type { Department, Team, User, House } from "@shared/schema";
import { CORPORATE_TITLES, ROLE_TIERS, type RoleTier } from "@shared/schema";

interface OwnerDashboardStats {
  user: any;
  totalDepartments: number;
  totalTeams: number;
  totalEmployees: number;
  totalXpGenerated: number;
  systemHealth: string;
}

// Demo rank distribution (would come from analytics endpoint)
const rankDistribution = [
  { name: "Entry", value: 8, color: "#94a3b8" },
  { name: "Junior", value: 12, color: "#22c55e" },
  { name: "Mid", value: 8, color: "#3b82f6" },
  { name: "Senior", value: 4, color: "#a855f7" },
  { name: "Lead", value: 2, color: "#f59e0b" },
];

// Demo audit log entries
const auditLogEntries = [
  { id: "1", action: "User Promoted", user: "Alex Chen", details: "Junior L3 to Junior L4", timestamp: new Date(Date.now() - 1000 * 60 * 30) },
  { id: "2", action: "Reward Approved", user: "Sarah Wilson", details: "Gift card reward for Jordan Lee", timestamp: new Date(Date.now() - 1000 * 60 * 120) },
  { id: "3", action: "Integration Sync", user: "System", details: "Notion sync completed - 24 events", timestamp: new Date(Date.now() - 1000 * 60 * 180) },
  { id: "4", action: "New Manager Added", user: "James Founder", details: "Created manager account for Mike Ross", timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5) },
];

// Demo integration status
const integrations = [
  { name: "Notion", status: "connected", lastSync: "5 min ago", events: 156 },
  { name: "Google SSO", status: "connected", lastSync: "Active", events: null },
  { name: "Slack", status: "disconnected", lastSync: null, events: null },
];

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));

  if (minutes < 60) return `${minutes}m ago`;
  return `${hours}h ago`;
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
  const [selectedEmployeeToPromote, setSelectedEmployeeToPromote] = useState("");
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState("");
  const [selectedTier, setSelectedTier] = useState<"staff" | "management" | "executive" | "governance">("staff");
  const [selectedTitleKey, setSelectedTitleKey] = useState("junior");
  const [selectedLevel, setSelectedLevel] = useState(1);
  
  // Department management state
  const [manageDepartmentsOpen, setManageDepartmentsOpen] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState("");
  const [newDepartmentDescription, setNewDepartmentDescription] = useState("");
  const [editingDepartmentId, setEditingDepartmentId] = useState<string | null>(null);
  const [editDraftName, setEditDraftName] = useState("");
  const [editDraftDescription, setEditDraftDescription] = useState("");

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
    mutationFn: async ({ userId, tier, titleKey, level }: { userId: string; tier: RoleTier; titleKey: string; level: number }) => {
      const titleInfo = CORPORATE_TITLES[tier].find(t => t.key === titleKey);
      const legacyRole = tier === "governance" || tier === "executive" ? "owner" 
        : tier === "management" ? "manager" : "employee";
      const response = await apiRequest("POST", `/api/users/${userId}/promote`, {
        role: legacyRole,
        currentRank: titleInfo?.label || titleKey,
        currentLevel: level,
        promotedBy: user?.id,
        tier,
        titleKey,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      setPromoteDialogOpen(false);
      setSelectedEmployeeToPromote("");
      setEmployeeSearchQuery("");
      setSelectedTier("staff");
      setSelectedTitleKey("junior");
      setSelectedLevel(1);
      const titleInfo = CORPORATE_TITLES[selectedTier].find(t => t.key === selectedTitleKey);
      toast({
        title: "Employee Promoted",
        description: `Employee has been promoted to ${titleInfo?.label || selectedTitleKey}${selectedTier === "staff" ? ` Level ${selectedLevel}` : ""}.`,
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
    promoteMutation.mutate({
      userId: selectedEmployeeToPromote,
      tier: selectedTier,
      titleKey: selectedTitleKey,
      level: selectedLevel,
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

  const tierLabels: Record<RoleTier, string> = {
    governance: "Governance",
    executive: "Executive",
    management: "Management",
    staff: "Staff",
  };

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

  // Calculate XP by team for chart
  const xpByTeamData = teams.map(t => ({
    team: t.name,
    xp: Math.floor(Math.random() * 20000) + 10000, // Demo data
  }));

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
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
        <div className="flex items-center gap-3">
          <Button variant="outline" className="gap-2">
            <FileText className="h-4 w-4" />
            Export Report
          </Button>
          <Button 
            className="gap-2" 
            data-testid="button-promote-employee"
            onClick={() => setPromoteDialogOpen(true)}
          >
            <TrendingUp className="h-4 w-4" />
            Promote Employee
          </Button>
        </div>
      </motion.div>

      {/* Promote Employee Dialog */}
      <Dialog open={promoteDialogOpen} onOpenChange={(open) => {
        setPromoteDialogOpen(open);
        if (!open) {
          setSelectedEmployeeToPromote("");
          setEmployeeSearchQuery("");
          setSelectedTier("staff");
          setSelectedTitleKey("junior");
          setSelectedLevel(1);
        }
      }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Promote Employee</DialogTitle>
            <DialogDescription>
              Select an employee and their new role, rank, and level
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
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
                    setSelectedEmployeeToPromote("");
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
                  const isSelected = selectedEmployeeToPromote === emp.id;
                  return (
                    <div
                      key={emp.id}
                      onClick={() => setSelectedEmployeeToPromote(emp.id)}
                      className={`p-3 cursor-pointer border-b last:border-b-0 hover-elevate ${
                        isSelected ? "bg-primary/10" : ""
                      }`}
                      data-testid={`employee-option-${emp.id}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-medium">{emp.displayName}</p>
                          <p className="text-xs text-muted-foreground">{emp.email}</p>
                        </div>
                        <div className="text-right">
                          <Badge variant="outline" className="text-xs">
                            {emp.currentRank || "Entry"} L{emp.currentLevel || 1}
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

            {selectedEmployeeToPromote && (
              <>
                <div className={`grid ${selectedTier === "staff" || selectedTier === "management" ? "grid-cols-3" : "grid-cols-2"} gap-3`}>
                  <div className="space-y-2">
                    <Label htmlFor="promote-tier">Tier</Label>
                    <Select 
                      value={selectedTier} 
                      onValueChange={(v: RoleTier) => {
                        setSelectedTier(v);
                        const firstTitle = CORPORATE_TITLES[v][0];
                        setSelectedTitleKey(firstTitle?.key || "");
                        setSelectedLevel(1);
                      }}
                    >
                      <SelectTrigger id="promote-tier" data-testid="select-promote-tier">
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
                  <div className="space-y-2">
                    <Label htmlFor="promote-title">Title</Label>
                    <Select value={selectedTitleKey} onValueChange={setSelectedTitleKey}>
                      <SelectTrigger id="promote-title" data-testid="select-promote-title">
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
                  {(selectedTier === "staff" || selectedTier === "management") && (
                    <div className="space-y-2">
                      <Label htmlFor="promote-level">Level</Label>
                      <Select value={String(selectedLevel)} onValueChange={(v) => setSelectedLevel(Number(v))}>
                        <SelectTrigger id="promote-level" data-testid="select-promote-level">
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
                  )}
                </div>
                <div className="bg-muted/50 rounded-md p-3 text-sm">
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {[...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.displayName}
                    </span>{" "}
                    will be promoted to{" "}
                    <span className="font-medium text-foreground">
                      {CORPORATE_TITLES[selectedTier].find(t => t.key === selectedTitleKey)?.label || selectedTitleKey}
                      {(selectedTier === "staff" || selectedTier === "management") ? ` Level ${selectedLevel}` : ""}
                    </span>
                    {(selectedTier === "management" || selectedTier === "executive" || selectedTier === "governance") && " with elevated privileges"}.
                  </p>
                </div>
              </>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button 
                variant="outline" 
                onClick={() => setPromoteDialogOpen(false)}
                data-testid="button-cancel-promote"
              >
                Cancel
              </Button>
              <Button 
                onClick={handlePromote}
                disabled={promoteMutation.isPending || !selectedEmployeeToPromote}
                data-testid="button-submit-promote"
              >
                {promoteMutation.isPending ? "Promoting..." : "Promote"}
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
          trend={{ value: 24, positive: true }}
          color="warning"
        />
      </motion.div>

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
                <SheetContent className="w-[400px] sm:w-[540px]">
                  <SheetHeader>
                    <SheetTitle>Manage Departments</SheetTitle>
                  </SheetHeader>
                  <div className="mt-6 space-y-6">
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
                const deptTeams = teams.filter(t => t.departmentId === dept.id);
                return (
                  <div
                    key={dept.id}
                    className="p-4 rounded-lg border space-y-3"
                    data-testid={`department-${dept.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">{dept.name}</h4>
                      <Badge variant="secondary">{deptTeams.length} teams</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Teams</span>
                        <p className="font-medium">{deptTeams.length}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Status</span>
                        <p className="font-medium text-green-600">Active</p>
                      </div>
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

        {/* Manager Houses */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <Home className="h-5 w-5 text-purple-500" />
                Manager Houses
              </CardTitle>
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-1" data-testid="button-manage-manager-houses">
                    Manage <ChevronRight className="h-4 w-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent>
                  <SheetHeader>
                    <SheetTitle>Manager House Management</SheetTitle>
                  </SheetHeader>
                  <div className="mt-6">
                    <ManageHousesList roleScope="manager" createdBy={user?.id || ""} />
                  </div>
                </SheetContent>
              </Sheet>
            </CardHeader>
            <CardContent className="space-y-3">
              {managers.length > 0 ? managers.map((manager) => {
                const managerHouse = managerHouses[manager.id];
                const initials = manager.displayName
                  .split(" ")
                  .map(n => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2);
                return (
                  <div
                    key={manager.id}
                    className="flex items-center justify-between p-3 rounded-lg border"
                    data-testid={`manager-house-${manager.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        {manager.avatar && <AvatarImage src={manager.avatar} alt={manager.displayName} />}
                        <AvatarFallback className="bg-primary/10 text-primary text-xs">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{manager.displayName}</p>
                        <p className="text-xs text-muted-foreground">{manager.currentRank}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {managerHouse ? (
                        <HouseBadge house={managerHouse} size="sm" />
                      ) : (
                        <Badge variant="outline" className="text-xs text-muted-foreground">
                          No House
                        </Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setManagerForHouse(manager);
                          setAssignHouseDialogOpen(true);
                        }}
                        data-testid={`button-assign-manager-house-${manager.id}`}
                      >
                        <Home className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              }) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No managers configured
                </p>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* System Activity Feed */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-green-500" />
                System Activity
              </CardTitle>
              <Button variant="ghost" size="sm" className="gap-1">
                Audit Logs <ChevronRight className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {auditLogEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-3 p-3 rounded-lg bg-muted/30"
                >
                  <div className="p-1.5 rounded-full bg-primary/10">
                    <Activity className="h-3 w-3 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{entry.action}</p>
                      <span className="text-xs text-muted-foreground">
                        {formatTimeAgo(entry.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{entry.details}</p>
                    <p className="text-xs text-muted-foreground/70">by {entry.user}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>

        {/* Quick Actions + Integrations */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="space-y-6"
        >
          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-muted-foreground" />
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-auto py-3 flex-col gap-1" data-testid="button-create-manager">
                <Users className="h-4 w-4" />
                <span className="text-xs">Create Manager</span>
              </Button>
              <Button variant="outline" className="h-auto py-3 flex-col gap-1" data-testid="button-configure-templates">
                <Shield className="h-4 w-4" />
                <span className="text-xs">Templates</span>
              </Button>
              <Button variant="outline" className="h-auto py-3 flex-col gap-1" data-testid="button-view-analytics">
                <BarChart3 className="h-4 w-4" />
                <span className="text-xs">Analytics</span>
              </Button>
              <Button variant="outline" className="h-auto py-3 flex-col gap-1" data-testid="button-integrations">
                <Link2 className="h-4 w-4" />
                <span className="text-xs">Integrations</span>
              </Button>
            </CardContent>
          </Card>

          {/* Integrations Status */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <Link2 className="h-5 w-5 text-blue-500" />
                Integrations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {integrations.map((integration) => (
                <div
                  key={integration.name}
                  className="flex items-center justify-between p-3 rounded-lg border"
                >
                  <div className="flex items-center gap-3">
                    <div className={`h-2 w-2 rounded-full ${
                      integration.status === "connected" ? "bg-green-500" : "bg-slate-400"
                    }`} />
                    <span className="text-sm font-medium">{integration.name}</span>
                  </div>
                  {integration.status === "connected" ? (
                    <Badge variant="secondary" className="text-xs">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      {integration.lastSync}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs">
                      <AlertTriangle className="h-3 w-3 mr-1" />
                      Setup
                    </Badge>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Bottom Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* XP Distribution by Team */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                XP Distribution by Team
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={xpByTeamData.length > 0 ? xpByTeamData : [{ team: "No teams", xp: 0 }]} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" horizontal={false} />
                    <XAxis type="number" className="text-xs fill-muted-foreground" />
                    <YAxis 
                      type="category" 
                      dataKey="team" 
                      className="text-xs fill-muted-foreground"
                      width={100}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                    />
                    <Bar dataKey="xp" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Rank Progression Funnel */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PieChart className="h-5 w-5 text-purple-500" />
                Rank Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px] flex items-center">
                <ResponsiveContainer width="50%" height="100%">
                  <RechartsPie>
                    <Pie
                      data={rankDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      innerRadius={50}
                    >
                      {rankDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                    />
                  </RechartsPie>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2">
                  {rankDistribution.map((rank) => (
                    <div key={rank.name} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: rank.color }}
                        />
                        <span>{rank.name}</span>
                      </div>
                      <span className="font-medium">{rank.value} users</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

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
    </div>
  );
}
