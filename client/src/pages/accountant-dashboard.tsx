import { useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { format } from "date-fns";
import {
  Calculator, DollarSign, ShoppingCart, Calendar,
  Users, Search, CheckCircle, X, Building2, Clock, Coins, TrendingUp, Wallet
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { StatCard } from "@/components/game/stat-card";
import { useAuth } from "@/lib/auth-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { User, Department, TimeOffRequestWithDays } from "@shared/schema";

interface MarketplaceOrder {
  id: string;
  userId: string;
  userName?: string;
  itemName: string;
  coinCost: number;
  status: string;
  createdAt: string;
}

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

interface OwnerDashboardStats {
  totalEmployees: number;
  totalDepartments: number;
  totalTeams: number;
  totalXpGenerated: number;
}

export default function AccountantDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [denyDialogOpen, setDenyDialogOpen] = useState(false);
  const [selectedRequestToDeny, setSelectedRequestToDeny] = useState<TimeOffRequestWithDays | null>(null);
  const [denyReason, setDenyReason] = useState("");

  const { data: ownerStats, isLoading: statsLoading } = useQuery<OwnerDashboardStats>({
    queryKey: ["/api/dashboard/stats?role=owner"],
    enabled: !!user,
  });

  // MARKETPLACE_HIDDEN: Marketplace queries disabled until marketplace is re-enabled
  // const { data: pendingOrders = [], isLoading: ordersLoading } = useQuery<MarketplaceOrder[]>({
  //   queryKey: ["/api/marketplace/orders?status=pending"],
  //   enabled: !!user,
  // });
  const pendingOrders: MarketplaceOrder[] = [];
  const ordersLoading = false;

  const { data: pendingTimeOffRequests = [], isLoading: timeOffLoading } = useQuery<TimeOffRequestWithDays[]>({
    queryKey: ["/api/time-off/requests/pending-all"],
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

  // MARKETPLACE_HIDDEN: Order mutations disabled until marketplace is re-enabled
  // const approveOrderMutation = useMutation({ ... });
  // const denyOrderMutation = useMutation({ ... });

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
      setDenyDialogOpen(false);
      setSelectedRequestToDeny(null);
      setDenyReason("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to deny request.", variant: "destructive" });
    },
  });

  if (!user) return null;

  const isLoading = statsLoading || ordersLoading || timeOffLoading;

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

  const totalCoins = allUsers.reduce((sum, u) => sum + (u.currentPoints || 0), 0);
  const totalCoinBalance = allUsers.reduce((sum, u) => sum + (u.coins || 0), 0);
  const employeesWithCoins = allUsers.filter((u) => (u.coins || 0) > 0);
  const topCoinHolders = [...allUsers]
    .sort((a, b) => (b.coins || 0) - (a.coins || 0))
    .filter((u) => (u.coins || 0) > 0)
    .slice(0, 5);
  const avgCoins = allUsers.length > 0 ? Math.round(totalCoinBalance / allUsers.length) : 0;

  const filteredUsers = allUsers
    .filter((u) =>
      (u.displayName || u.username || "").toLowerCase().includes(searchQuery.toLowerCase())
    )
    .slice(0, 20);

  const departmentUserCounts = departments.map((dept) => ({
    ...dept,
    employeeCount: allUsers.filter((u) => u.departmentId === dept.id).length,
  }));

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto" data-testid="accountant-dashboard">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold" data-testid="text-accountant-title">Accountant Portal</h1>
        <p className="text-muted-foreground" data-testid="text-accountant-welcome">Welcome back, {user.displayName || user.username}</p>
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
          title="Coin Balance"
          value={totalCoinBalance}
          icon={Wallet}
          color="warning"
        />
        <StatCard
          title="Total House Points"
          value={totalCoins}
          icon={Coins}
          color="info"
        />
        <StatCard
          title="Pending Time Off"
          value={pendingTimeOffRequests.length}
          icon={Calendar}
          color="success"
        />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* MARKETPLACE_HIDDEN: Marketplace Orders section hidden until marketplace is re-enabled */}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          data-testid="accountant-coin-distribution-section"
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5" />
                Coin Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg border">
                    <p className="text-xs text-muted-foreground">Total Balance</p>
                    <p className="text-lg font-semibold flex items-center gap-1" data-testid="text-total-coin-balance">
                      <Coins className="h-4 w-4 text-amber-500" />
                      {totalCoinBalance}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg border">
                    <p className="text-xs text-muted-foreground">Avg per Employee</p>
                    <p className="text-lg font-semibold flex items-center gap-1" data-testid="text-avg-coins">
                      <TrendingUp className="h-4 w-4 text-emerald-500" />
                      {avgCoins}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    Top Coin Holders
                  </p>
                  {topCoinHolders.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-coin-holders">
                      No employees have earned coins yet
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {topCoinHolders.map((holder, index) => (
                        <div
                          key={holder.id}
                          className="flex items-center justify-between gap-3 p-2 rounded-lg border"
                          data-testid={`coin-holder-${holder.id}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-medium text-muted-foreground w-4 shrink-0">{index + 1}.</span>
                            <Avatar className="h-7 w-7">
                              {holder.avatarUrl && <AvatarImage src={holder.avatarUrl} alt={holder.displayName || holder.username} />}
                              <AvatarFallback className="text-xs">
                                {(holder.displayName || holder.username || "?").split(" ").map((n) => n[0]).join("").slice(0, 2)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-sm truncate">{holder.displayName || holder.username}</span>
                          </div>
                          <Badge variant="secondary">
                            <Coins className="h-3 w-3 mr-1" />
                            {holder.coins || 0}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t">
                  <p className="text-xs text-muted-foreground">
                    {employeesWithCoins.length} of {allUsers.length} employees hold coins
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          data-testid="accountant-timeoff-section"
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
                            onClick={() => { setSelectedRequestToDeny(request); setDenyReason(""); setDenyDialogOpen(true); }}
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
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        data-testid="accountant-employees-section"
      >
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Employee Directory
            </CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search employees..."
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
                        </p>
                      </div>
                      <Badge variant="secondary">
                        <Coins className="h-3 w-3 mr-1" />
                        {emp.currentPoints || 0}
                      </Badge>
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
        transition={{ delay: 0.5 }}
        data-testid="accountant-departments-section"
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Department Overview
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
              <div className="space-y-1">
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
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate" data-testid={`text-dept-name-${dept.id}`}>
                          {dept.name}
                        </p>
                        {dept.description && (
                          <p className="text-xs text-muted-foreground truncate">
                            {dept.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge variant="secondary">
                      <Users className="h-3 w-3 mr-1" />
                      {dept.employeeCount}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Deny Time-Off Dialog */}
      <Dialog open={denyDialogOpen} onOpenChange={(open) => { setDenyDialogOpen(open); if (!open) { setSelectedRequestToDeny(null); setDenyReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deny Time-Off Request</DialogTitle>
            <DialogDescription>
              {selectedRequestToDeny && (
                <>
                  Denying {selectedRequestToDeny.type.toUpperCase()} request from{" "}
                  <span className="font-medium">{selectedRequestToDeny.userName}</span> for{" "}
                  {formatDateRange(selectedRequestToDeny.days || [])}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="accountant-deny-reason">Reason for Denial *</Label>
              <Textarea
                id="accountant-deny-reason"
                placeholder="Provide a reason for denying this request..."
                value={denyReason}
                onChange={(e) => setDenyReason(e.target.value)}
                rows={3}
                data-testid="input-deny-reason"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDenyDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (selectedRequestToDeny && denyReason.trim()) {
                  denyTimeOffMutation.mutate({
                    requestId: selectedRequestToDeny.id,
                    managerNotes: denyReason.trim(),
                  });
                }
              }}
              disabled={denyTimeOffMutation.isPending || !denyReason.trim()}
              data-testid="button-confirm-deny"
            >
              {denyTimeOffMutation.isPending ? "Denying..." : "Deny Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
