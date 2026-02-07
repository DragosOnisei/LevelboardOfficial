import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Gift, CheckCircle, XCircle, Clock, ChevronRight,
  User, TrendingUp, Award
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import confetti from "canvas-confetti";
import type { RewardRequest, User as UserType } from "@shared/schema";

interface RewardCardProps {
  request: RewardRequest;
  users: UserType[];
  onApprove: () => void;
  onDeny: () => void;
  isPending: boolean;
}

function RewardCard({ request, users, onApprove, onDeny, isPending }: RewardCardProps) {
  const user = users.find(u => u.id === request.userId);
  const requestDetails = request.rewardDetails as Record<string, any> | null;

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "level_up":
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "rank_up":
        return <Award className="h-4 w-4 text-purple-500" />;
      case "badge_unlock":
        return <Gift className="h-4 w-4 text-amber-500" />;
      default:
        return <Gift className="h-4 w-4 text-blue-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">Approved</Badge>;
      case "denied":
        return <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">Denied</Badge>;
      default:
        return <Badge variant="secondary">Pending</Badge>;
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
    >
      <Card>
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            <Avatar className="h-10 w-10">
              {user?.avatar && <AvatarImage src={user.avatar} alt={user.displayName} />}
              <AvatarFallback>
                {user?.displayName?.split(" ").map(n => n[0]).join("") || "?"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{user?.displayName || request.userId}</h3>
                    {getStatusBadge(request.status)}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                    {getTypeIcon(request.type)}
                    <span className="capitalize">{request.type.replace(/_/g, " ")} Request</span>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">
                  {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : "Recently"}
                </span>
              </div>
              
              {requestDetails && (
                <div className="mt-2 p-2 rounded bg-muted/50 text-sm">
                  {requestDetails.reward && (
                    <p><strong>Reward:</strong> {requestDetails.reward}</p>
                  )}
                  {requestDetails.level && (
                    <p><strong>Level:</strong> {requestDetails.level}</p>
                  )}
                  {requestDetails.xp && (
                    <p><strong>XP:</strong> {requestDetails.xp}</p>
                  )}
                  {requestDetails.description && (
                    <p><strong>Details:</strong> {requestDetails.description}</p>
                  )}
                </div>
              )}

              {request.status === "pending" && (
                <div className="flex items-center gap-2 mt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={onDeny}
                    disabled={isPending}
                    data-testid={`button-deny-${request.id}`}
                  >
                    <XCircle className="h-4 w-4 mr-1" />
                    Deny
                  </Button>
                  <Button
                    size="sm"
                    onClick={onApprove}
                    disabled={isPending}
                    data-testid={`button-approve-${request.id}`}
                  >
                    <CheckCircle className="h-4 w-4 mr-1" />
                    Approve
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function RewardsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [denyDialogOpen, setDenyDialogOpen] = useState(false);
  const [requestToDeny, setRequestToDeny] = useState<RewardRequest | null>(null);
  const [denyReason, setDenyReason] = useState("");

  const { data: requests = [], isLoading } = useQuery<RewardRequest[]>({
    queryKey: ["/api/reward-requests"],
    enabled: !!user,
  });

  const { data: users = [] } = useQuery<UserType[]>({
    queryKey: ["/api/users"],
    enabled: !!user,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, status, denialReason }: { id: string; status: "approved" | "denied"; denialReason?: string }) => {
      const res = await apiRequest("PATCH", `/api/reward-requests/${id}`, {
        status,
        approvedBy: user?.id,
        denialReason,
      });
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/reward-requests"] });
      
      if (variables.status === "approved") {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
        toast({
          title: "Reward Approved!",
          description: "The reward has been approved and the user has been notified.",
        });
      } else {
        toast({
          title: "Request Denied",
          description: "The request has been denied.",
        });
        setDenyDialogOpen(false);
        setRequestToDeny(null);
        setDenyReason("");
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update request. Please try again.",
        variant: "destructive",
      });
    },
  });

  const pendingRequests = requests.filter(r => r.status === "pending");
  const processedRequests = requests.filter(r => r.status !== "pending");

  const isManager = user?.role === "manager" || user?.role === "owner";

  if (!isManager) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[calc(100vh-80px)]">
        <Card className="max-w-md text-center">
          <CardContent className="pt-8 pb-6 px-8">
            <Gift className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h2 className="text-xl font-semibold mb-2">Access Restricted</h2>
            <p className="text-muted-foreground">
              Only managers and owners can manage reward approvals.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-12 w-64" />
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-2xl font-bold">Reward Approvals</h1>
        <p className="text-muted-foreground">
          Review and approve pending reward requests from your team
        </p>
      </motion.div>

      {/* Tabs */}
      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending" data-testid="tab-pending">
            Pending
            {pendingRequests.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {pendingRequests.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="processed" data-testid="tab-processed">
            Processed
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-6 space-y-4">
          <AnimatePresence mode="popLayout">
            {pendingRequests.length > 0 ? pendingRequests.map((request) => (
              <RewardCard
                key={request.id}
                request={request}
                users={users}
                onApprove={() => updateMutation.mutate({ id: request.id, status: "approved" })}
                onDeny={() => { setRequestToDeny(request); setDenyReason(""); setDenyDialogOpen(true); }}
                isPending={updateMutation.isPending}
              />
            )) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <Card className="text-center py-12">
                  <CardContent>
                    <CheckCircle className="h-12 w-12 mx-auto text-green-500/50 mb-4" />
                    <h3 className="text-lg font-semibold mb-2">All caught up!</h3>
                    <p className="text-muted-foreground">
                      There are no pending reward requests to review.
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </TabsContent>

        <TabsContent value="processed" className="mt-6 space-y-4">
          <AnimatePresence mode="popLayout">
            {processedRequests.length > 0 ? processedRequests.map((request) => (
              <RewardCard
                key={request.id}
                request={request}
                users={users}
                onApprove={() => {}}
                onDeny={() => {}}
                isPending={false}
              />
            )) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <Card className="text-center py-12">
                  <CardContent>
                    <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No processed requests</h3>
                    <p className="text-muted-foreground">
                      Processed requests will appear here.
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </TabsContent>
      </Tabs>

      <Dialog open={denyDialogOpen} onOpenChange={(open) => { setDenyDialogOpen(open); if (!open) { setRequestToDeny(null); setDenyReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deny Reward Request</DialogTitle>
            <DialogDescription>
              {requestToDeny && (
                <>
                  Denying point request for{" "}
                  <span className="font-medium">
                    {users.find(u => u.id === requestToDeny.userId)?.displayName || "Unknown"}
                  </span>
                  {" "}&mdash; {requestToDeny.type.replace(/_/g, " ")}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="deny-reward-reason">Reason for Denial *</Label>
              <Textarea
                id="deny-reward-reason"
                placeholder="Provide a reason for denying this request..."
                value={denyReason}
                onChange={(e) => setDenyReason(e.target.value)}
                rows={3}
                data-testid="input-deny-reward-reason"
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
                if (requestToDeny && denyReason.trim()) {
                  updateMutation.mutate({
                    id: requestToDeny.id,
                    status: "denied",
                    denialReason: denyReason.trim(),
                  });
                }
              }}
              disabled={updateMutation.isPending || !denyReason.trim()}
              data-testid="button-confirm-deny-reward"
            >
              {updateMutation.isPending ? "Denying..." : "Deny Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
