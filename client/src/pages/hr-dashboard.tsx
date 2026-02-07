import { useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { format } from "date-fns";
import {
  Users, Calendar, TrendingUp, Search,
  CheckCircle, X, Shield, ClipboardList, Building2, Clock, FileText
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatCard } from "@/components/game/stat-card";
import { useAuth } from "@/lib/auth-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { User, Department, AssessmentCycle, RankPromotion, TimeOffRequestWithDays } from "@shared/schema";

function formatDateRange(days: { date: Date | string }[]): string {
  if (!days || days.length === 0) return "No dates";
  const sortedDays = [...days].sort((a, b) =>
    new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  const firstDate = new Date(sortedDays[0].date);
  const lastDate = new Date(sortedDays[sortedDays.length - 1].date);
  if (days.length === 1) {
    return format(firstDate, "MMM d, yyyy");
  }
  if (firstDate.getMonth() === lastDate.getMonth() && firstDate.getFullYear() === lastDate.getFullYear()) {
    return `${format(firstDate, "MMM d")}-${format(lastDate, "d, yyyy")} (${days.length} day${days.length > 1 ? "s" : ""})`;
  }
  return `${format(firstDate, "MMM d")} - ${format(lastDate, "MMM d, yyyy")} (${days.length} day${days.length > 1 ? "s" : ""})`;
}

function getTimeOffBadgeClass(type: string): string {
  switch (type.toLowerCase()) {
    case "pto":
      return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
    case "sick":
      return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
    case "remote":
      return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
    case "uto":
      return "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400";
    case "removal":
      return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
    default:
      return "";
  }
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "active":
      return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
    case "draft":
      return "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400";
    case "closed":
      return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
    default:
      return "";
  }
}

interface OwnerDashboardStats {
  totalEmployees: number;
  totalDepartments: number;
  totalTeams: number;
  totalXpGenerated: number;
}

export default function HRDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [denyTimeOffDialogOpen, setDenyTimeOffDialogOpen] = useState(false);
  const [selectedTimeOffRequest, setSelectedTimeOffRequest] = useState<TimeOffRequestWithDays | null>(null);
  const [denyTimeOffReason, setDenyTimeOffReason] = useState("");
  const [rejectPromoDialogOpen, setRejectPromoDialogOpen] = useState(false);
  const [selectedPromotion, setSelectedPromotion] = useState<any>(null);
  const [rejectPromoReason, setRejectPromoReason] = useState("");

  const { data: ownerStats, isLoading: statsLoading } = useQuery<OwnerDashboardStats>({
    queryKey: ["/api/dashboard/stats?role=owner"],
    enabled: !!user,
  });

  const { data: pendingTimeOffRequests = [], isLoading: timeOffLoading } = useQuery<TimeOffRequestWithDays[]>({
    queryKey: ["/api/time-off/requests/pending-all"],
    enabled: !!user,
  });

  const { data: assessmentCycles = [], isLoading: assessmentsLoading } = useQuery<AssessmentCycle[]>({
    queryKey: ["/api/assessments/cycles"],
    enabled: !!user,
  });

  const { data: pendingRankPromotions = [], isLoading: promotionsLoading } = useQuery<RankPromotion[]>({
    queryKey: ["/api/rank-promotions", { status: "pending" }],
    queryFn: async () => {
      const res = await fetch("/api/rank-promotions?status=pending");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const { data: allUsers = [], isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
    enabled: !!user,
  });

  const { data: departments = [], isLoading: departmentsLoading } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
    enabled: !!user,
  });

  interface CompanyDocument {
    id: string;
    userId: string;
    title: string;
    description?: string;
    status: string;
    assignedToName: string;
    assignedByName: string;
    dueDate?: string;
    createdAt?: string;
  }

  const { data: companyDocuments = [], isLoading: documentsLoading } = useQuery<CompanyDocument[]>({
    queryKey: ["/api/documents/company"],
    enabled: !!user,
  });

  const approveTimeOffMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const response = await apiRequest("PATCH", `/api/time-off/requests/${requestId}`, {
        status: "approved",
        reviewedBy: user?.id,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests/pending-all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Request Approved", description: "The time-off request has been approved." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to approve request.", variant: "destructive" });
    },
  });

  const denyTimeOffMutation = useMutation({
    mutationFn: async ({ requestId, managerNotes }: { requestId: string; managerNotes: string }) => {
      const response = await apiRequest("PATCH", `/api/time-off/requests/${requestId}`, {
        status: "denied",
        reviewedBy: user?.id,
        managerNotes,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests/pending-all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-off/requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Request Denied", description: "The time-off request has been denied." });
      setDenyTimeOffDialogOpen(false);
      setSelectedTimeOffRequest(null);
      setDenyTimeOffReason("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to deny request.", variant: "destructive" });
    },
  });

  const approveRankPromotionMutation = useMutation({
    mutationFn: async (promotionId: string) => {
      const res = await apiRequest("POST", `/api/rank-promotions/${promotionId}/approve`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rank-promotions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Promotion Approved", description: "The employee has been promoted." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to approve promotion.", variant: "destructive" });
    },
  });

  const rejectRankPromotionMutation = useMutation({
    mutationFn: async ({ promotionId, reason }: { promotionId: string; reason: string }) => {
      const res = await apiRequest("POST", `/api/rank-promotions/${promotionId}/reject`, { reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rank-promotions"] });
      toast({ title: "Promotion Declined", description: "The rank promotion has been declined." });
      setRejectPromoDialogOpen(false);
      setSelectedPromotion(null);
      setRejectPromoReason("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to decline promotion.", variant: "destructive" });
    },
  });

  if (!user) return null;

  const isLoading = statsLoading || timeOffLoading || assessmentsLoading || promotionsLoading;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-5 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-96 rounded-lg" />
          <Skeleton className="h-96 rounded-lg" />
        </div>
      </div>
    );
  }

  const filteredUsers = allUsers
    .filter((u) =>
      (u.displayName || u.username || "").toLowerCase().includes(searchQuery.toLowerCase())
    )
    .slice(0, 20);

  const activeCycles = assessmentCycles.filter((c) => c.status === "active");

  const departmentUserCounts = departments.map((dept) => ({
    ...dept,
    employeeCount: allUsers.filter((u) => u.departmentId === dept.id).length,
  }));

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto" data-testid="hr-dashboard">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold" data-testid="text-hr-title">Human Resources</h1>
        <p className="text-muted-foreground" data-testid="text-hr-welcome">Welcome back, {user.displayName || user.username}</p>
      </motion.div>

      <motion.div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <StatCard
          title="Total Employees"
          value={ownerStats?.totalEmployees ?? allUsers.length}
          icon={Users}
          color="primary"
        />
        <StatCard
          title="Pending Time Off"
          value={pendingTimeOffRequests.length}
          icon={Calendar}
          color="warning"
        />
        <StatCard
          title="Active Assessments"
          value={activeCycles.length}
          icon={ClipboardList}
          color="info"
        />
        <StatCard
          title="Pending Promotions"
          value={pendingRankPromotions.length}
          icon={TrendingUp}
          color="success"
        />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4">
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Employee Directory
              </CardTitle>
              <div className="relative w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-employees"
                />
              </div>
            </CardHeader>
            <CardContent>
              {usersLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-14 rounded-lg" />
                  ))}
                </div>
              ) : filteredUsers.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-employees">
                  {searchQuery ? "No employees match your search" : "No employees found"}
                </p>
              ) : (
                <div className="space-y-1">
                  {filteredUsers.map((emp) => (
                    <Link key={emp.id} href={`/profile/${emp.id}`}>
                      <div
                        className="flex items-center gap-3 p-3 rounded-lg hover-elevate cursor-pointer"
                        data-testid={`row-employee-${emp.id}`}
                      >
                        <Avatar className="h-9 w-9">
                          {emp.avatar && <AvatarImage src={emp.avatar} alt={emp.displayName || emp.username} />}
                          <AvatarFallback>
                            {(emp.displayName || emp.username || "?").split(" ").map((n) => n[0]).join("").slice(0, 2)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate" data-testid={`text-employee-name-${emp.id}`}>
                            {emp.displayName || emp.username}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {emp.role ? emp.role.charAt(0).toUpperCase() + emp.role.slice(1) : "Employee"}
                            {emp.currentRank ? ` \u00B7 ${emp.currentRank}` : ""}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          data-testid="hr-documents-section"
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Employee Documents
                {companyDocuments.filter(d => d.status === "pending" || d.status === "submitted").length > 0 && (
                  <Badge>{companyDocuments.filter(d => d.status === "pending" || d.status === "submitted").length}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {documentsLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-16 rounded-lg" />
                  ))}
                </div>
              ) : companyDocuments.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-documents">
                  No documents assigned yet
                </p>
              ) : (
                <div className="space-y-2">
                  {companyDocuments.slice(0, 10).map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-start justify-between gap-3 p-3 rounded-lg border"
                      data-testid={`doc-${doc.id}`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{doc.title}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          Assigned to {doc.assignedToName}
                        </p>
                        {doc.dueDate && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                            <Calendar className="h-3 w-3" />
                            Due {format(new Date(doc.dueDate), "MMM d, yyyy")}
                          </p>
                        )}
                      </div>
                      <Badge
                        variant={
                          doc.status === "approved" ? "default" :
                          doc.status === "submitted" ? "secondary" :
                          doc.status === "rejected" ? "destructive" :
                          "outline"
                        }
                      >
                        {doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}
                      </Badge>
                    </div>
                  ))}
                  {companyDocuments.length > 10 && (
                    <p className="text-xs text-muted-foreground text-center pt-2">
                      +{companyDocuments.length - 10} more documents
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Pending Time Off
                {pendingTimeOffRequests.length > 0 && (
                  <Badge>{pendingTimeOffRequests.length}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {timeOffLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-20 rounded-lg" />
                  ))}
                </div>
              ) : pendingTimeOffRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-timeoff">
                  No pending time-off requests
                </p>
              ) : (
                <div className="space-y-3">
                  {pendingTimeOffRequests.map((request) => (
                    <div
                      key={request.id}
                      className="flex flex-col gap-2 p-3 rounded-lg border"
                      data-testid={`timeoff-request-${request.id}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-9 w-9">
                            {request.userAvatar && <AvatarImage src={request.userAvatar} alt={request.userName || "Employee"} />}
                            <AvatarFallback>
                              {(request.userName || "?").split(" ").map((n) => n[0]).join("").slice(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate" data-testid={`text-timeoff-name-${request.id}`}>
                              {request.userName || "Unknown Employee"}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge className={getTimeOffBadgeClass(request.type)}>
                                {request.type === "removal"
                                  ? (() => {
                                      const match = request.notes?.match(/Original type: (\w+)/i);
                                      return `${(match?.[1] || "").toUpperCase()} REMOVAL`;
                                    })()
                                  : request.type.toUpperCase()}
                              </Badge>
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {formatDateRange(request.days || [])}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => { setSelectedTimeOffRequest(request); setDenyTimeOffReason(""); setDenyTimeOffDialogOpen(true); }}
                            disabled={denyTimeOffMutation.isPending}
                            data-testid={`button-deny-timeoff-${request.id}`}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Deny
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => approveTimeOffMutation.mutate(request.id)}
                            disabled={approveTimeOffMutation.isPending}
                            data-testid={`button-approve-timeoff-${request.id}`}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                        </div>
                      </div>
                      {request.notes && (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium">Note:</span> {request.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Pending Promotions
                {pendingRankPromotions.length > 0 && (
                  <Badge>{pendingRankPromotions.length}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {promotionsLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-16 rounded-lg" />
                  ))}
                </div>
              ) : pendingRankPromotions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-promotions">
                  No pending rank promotions
                </p>
              ) : (
                <div className="space-y-3">
                  {pendingRankPromotions.map((promo: any) => (
                    <div
                      key={promo.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border"
                      data-testid={`promotion-${promo.id}`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate" data-testid={`text-promo-user-${promo.id}`}>
                          {promo.userName || `User ${promo.userId}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {promo.currentRank} L{promo.currentLevel} → {promo.requestedRank} L{promo.requestedLevel}
                        </p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => { setSelectedPromotion(promo); setRejectPromoReason(""); setRejectPromoDialogOpen(true); }}
                          disabled={rejectRankPromotionMutation.isPending}
                          data-testid={`button-reject-promo-${promo.id}`}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Deny
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => approveRankPromotionMutation.mutate(promo.id)}
                          disabled={approveRankPromotionMutation.isPending}
                          data-testid={`button-approve-promo-${promo.id}`}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                Assessment Cycles
              </CardTitle>
            </CardHeader>
            <CardContent>
              {assessmentsLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-16 rounded-lg" />
                  ))}
                </div>
              ) : assessmentCycles.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-assessments">
                  No assessment cycles found
                </p>
              ) : (
                <div className="space-y-3">
                  {assessmentCycles.map((cycle) => (
                    <div
                      key={cycle.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border"
                      data-testid={`assessment-cycle-${cycle.id}`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate" data-testid={`text-cycle-name-${cycle.id}`}>
                          {cycle.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {cycle.cycleType === "mid_year" ? "Mid Year" : "End of Year"} {cycle.year}
                        </p>
                      </div>
                      <Badge className={getStatusBadgeClass(cycle.status)}>
                        {cycle.status.charAt(0).toUpperCase() + cycle.status.slice(1)}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Departments
              </CardTitle>
            </CardHeader>
            <CardContent>
              {departmentsLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-14 rounded-lg" />
                  ))}
                </div>
              ) : departmentUserCounts.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-departments">
                  No departments found
                </p>
              ) : (
                <div className="space-y-2">
                  {departmentUserCounts.map((dept) => (
                    <div
                      key={dept.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border"
                      data-testid={`department-${dept.id}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-muted/50">
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <p className="text-sm font-medium truncate" data-testid={`text-dept-name-${dept.id}`}>
                          {dept.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Users className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground" data-testid={`text-dept-count-${dept.id}`}>
                          {dept.employeeCount} {dept.employeeCount === 1 ? "employee" : "employees"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <Dialog open={denyTimeOffDialogOpen} onOpenChange={(open) => { setDenyTimeOffDialogOpen(open); if (!open) { setSelectedTimeOffRequest(null); setDenyTimeOffReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deny Time-Off Request</DialogTitle>
            <DialogDescription>
              {selectedTimeOffRequest && (
                <>
                  Denying {selectedTimeOffRequest.type.toUpperCase()} request from{" "}
                  <span className="font-medium">{selectedTimeOffRequest.userName}</span> for{" "}
                  {formatDateRange(selectedTimeOffRequest.days || [])}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="hr-deny-timeoff-reason">Reason for Denial *</Label>
              <Textarea
                id="hr-deny-timeoff-reason"
                placeholder="Provide a reason for denying this request..."
                value={denyTimeOffReason}
                onChange={(e) => setDenyTimeOffReason(e.target.value)}
                rows={3}
                data-testid="input-deny-timeoff-reason"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDenyTimeOffDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (selectedTimeOffRequest && denyTimeOffReason.trim()) {
                  denyTimeOffMutation.mutate({
                    requestId: selectedTimeOffRequest.id,
                    managerNotes: denyTimeOffReason.trim(),
                  });
                }
              }}
              disabled={denyTimeOffMutation.isPending || !denyTimeOffReason.trim()}
              data-testid="button-confirm-deny-timeoff"
            >
              {denyTimeOffMutation.isPending ? "Denying..." : "Deny Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectPromoDialogOpen} onOpenChange={(open) => { setRejectPromoDialogOpen(open); if (!open) { setSelectedPromotion(null); setRejectPromoReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deny Rank Promotion</DialogTitle>
            <DialogDescription>
              {selectedPromotion && (
                <>
                  Denying promotion for{" "}
                  <span className="font-medium">{selectedPromotion.userName || `User ${selectedPromotion.userId}`}</span>{" "}
                  from {selectedPromotion.currentRank} L{selectedPromotion.currentLevel} to {selectedPromotion.requestedRank} L{selectedPromotion.requestedLevel}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="hr-reject-promo-reason">Reason for Denial *</Label>
              <Textarea
                id="hr-reject-promo-reason"
                placeholder="Provide a reason for denying this promotion..."
                value={rejectPromoReason}
                onChange={(e) => setRejectPromoReason(e.target.value)}
                rows={3}
                data-testid="input-reject-promo-reason"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectPromoDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (selectedPromotion && rejectPromoReason.trim()) {
                  rejectRankPromotionMutation.mutate({
                    promotionId: selectedPromotion.id,
                    reason: rejectPromoReason.trim(),
                  });
                }
              }}
              disabled={rejectRankPromotionMutation.isPending || !rejectPromoReason.trim()}
              data-testid="button-confirm-reject-promo"
            >
              {rejectRankPromotionMutation.isPending ? "Denying..." : "Deny Promotion"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
