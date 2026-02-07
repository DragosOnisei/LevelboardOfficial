import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { format, parseISO } from "date-fns";
import { 
  Users, TrendingUp, Clock, CheckCircle, ChevronRight,
  BarChart3, Award, Gift, AlertCircle, Plus, Zap,
  Calendar, AlertTriangle, X, FileVideo, Download, BookOpen, Timer, Shield
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { StatCard } from "@/components/game/stat-card";
import { useAuth } from "@/lib/auth-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { User, RewardRequest, Rank, TimeOffRequestWithDays } from "@shared/schema";
import { RANK_POINT_THRESHOLDS } from "@shared/schema";
import { ManagerShiftOverview } from "@/components/shift/shift-overview";

// Demo data for charts - different datasets for different time ranges
const xpActivityData7Days = [
  { label: "Mon", xp: 450 },
  { label: "Tue", xp: 680 },
  { label: "Wed", xp: 520 },
  { label: "Thu", xp: 890 },
  { label: "Fri", xp: 750 },
  { label: "Sat", xp: 320 },
  { label: "Sun", xp: 180 },
];

const xpActivityData30Days = [
  { label: "Week 1", xp: 2850 },
  { label: "Week 2", xp: 3420 },
  { label: "Week 3", xp: 2980 },
  { label: "Week 4", xp: 3650 },
];

const xpActivityData90Days = [
  { label: "Oct", xp: 8500 },
  { label: "Nov", xp: 9200 },
  { label: "Dec", xp: 10800 },
];

// House Points activity data
const pointsActivityData7Days = [
  { label: "Mon", points: 120 },
  { label: "Tue", points: 85 },
  { label: "Wed", points: 200 },
  { label: "Thu", points: 150 },
  { label: "Fri", points: 95 },
  { label: "Sat", points: 40 },
  { label: "Sun", points: 25 },
];

const pointsActivityData30Days = [
  { label: "Week 1", points: 580 },
  { label: "Week 2", points: 720 },
  { label: "Week 3", points: 450 },
  { label: "Week 4", points: 890 },
];

const pointsActivityData90Days = [
  { label: "Oct", points: 2100 },
  { label: "Nov", points: 2850 },
  { label: "Dec", points: 3200 },
];

const timeRangeLabels: Record<string, string> = {
  "7days": "Last 7 Days",
  "30days": "Last 30 Days",
  "90days": "Last 90 Days",
};

const getChartData = (range: string) => {
  switch (range) {
    case "7days": return xpActivityData7Days;
    case "30days": return xpActivityData30Days;
    case "90days": return xpActivityData90Days;
    default: return xpActivityData7Days;
  }
};

const getPointsChartData = (range: string) => {
  switch (range) {
    case "7days": return pointsActivityData7Days;
    case "30days": return pointsActivityData30Days;
    case "90days": return pointsActivityData90Days;
    default: return pointsActivityData7Days;
  }
};

interface ManagerDashboardStats {
  user: User;
  teamMembers: number;
  activeMembers: number;
  teamXpThisMonth: number;
  pendingApprovals: number;
  leaderboard: User[];
  avgQualityScore: number;
}

// Helper function to format date range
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
    return `${format(firstDate, "MMM d")}-${format(lastDate, "d, yyyy")} (${days.length} day${days.length > 1 ? 's' : ''})`;
  }
  
  return `${format(firstDate, "MMM d")} - ${format(lastDate, "MMM d, yyyy")} (${days.length} day${days.length > 1 ? 's' : ''})`;
}

// Get badge variant and class based on time-off type
function getTimeOffBadgeStyles(type: string): { variant: "default" | "destructive" | "outline" | "secondary"; className: string } {
  switch (type.toLowerCase()) {
    case "pto":
      return { variant: "default", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" };
    case "sick":
      return { variant: "destructive", className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" };
    case "remote":
      return { variant: "default", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" };
    case "uto":
      return { variant: "default", className: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" };
    case "removal":
      return { variant: "destructive", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" };
    default:
      return { variant: "secondary", className: "" };
  }
}

// Time-Off Request Card Component with Overlap Detection
function TimeOffRequestCard({ 
  request, 
  departmentId,
  onApprove, 
  onDeny,
  isApproving 
}: { 
  request: TimeOffRequestWithDays;
  departmentId?: string;
  onApprove: (requestId: string) => void;
  onDeny: (request: TimeOffRequestWithDays) => void;
  isApproving: boolean;
}) {
  // Fetch overlapping requests
  const datesParam = request.days?.map(d => new Date(d.date).toISOString().split('T')[0]).join(',') || '';
  
  const { data: overlaps = [] } = useQuery<Array<{ userName: string; type: string; dates: string[] }>>({
    queryKey: ['/api/time-off/overlaps', departmentId, datesParam],
    queryFn: async () => {
      if (!departmentId || !datesParam) return [];
      const response = await fetch(`/api/time-off/overlaps?departmentId=${departmentId}&dates=${datesParam}`);
      if (!response.ok) return [];
      const data = await response.json();
      // Filter out the current user's request
      return data.filter((o: { userId?: string }) => o.userId !== request.userId);
    },
    enabled: !!departmentId && !!datesParam,
  });

  const badgeStyles = getTimeOffBadgeStyles(request.type);

  return (
    <div
      className="flex flex-col gap-3 p-4 rounded-lg border"
      data-testid={`timeoff-request-${request.id}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            {request.userAvatar && <AvatarImage src={request.userAvatar} alt={request.userName || "Employee"} />}
            <AvatarFallback>
              {request.userName?.split(" ").map(n => n[0]).join("") || "?"}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-medium">{request.userName || "Unknown Employee"}</p>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className={badgeStyles.className}>
                {request.type === "removal" 
                  ? (() => {
                      const match = request.notes?.match(/Original type: (\w+)/i);
                      const originalType = match?.[1]?.toUpperCase() || "";
                      return `${originalType} REMOVAL`;
                    })()
                  : request.type.toUpperCase()}
              </Badge>
              <span className="text-sm text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatDateRange(request.days || [])}
              </span>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2">
          <Button 
            size="sm" 
            variant="destructive"
            onClick={() => onDeny(request)}
            data-testid={`button-deny-timeoff-${request.id}`}
          >
            <X className="h-4 w-4 mr-1" />
            Deny
          </Button>
          <Button 
            size="sm" 
            onClick={() => onApprove(request.id)}
            disabled={isApproving}
            data-testid={`button-approve-timeoff-${request.id}`}
          >
            <CheckCircle className="h-4 w-4 mr-1" />
            Approve
          </Button>
        </div>
      </div>
      
      {/* Employee notes */}
      {request.notes && (
        <p className="text-sm text-muted-foreground pl-13 ml-13">
          <span className="font-medium">Note:</span> {request.notes}
        </p>
      )}
      
      {/* Overlap warning */}
      {overlaps.length > 0 && (
        <div className="flex items-start gap-2 p-2 rounded-md bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 text-sm">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>
            {overlaps.map((overlap, idx) => (
              <p key={idx}>
                <span className="font-medium">{overlap.userName}</span> also has {overlap.type.toUpperCase()} on overlapping dates
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Project Submission type with user and skill info
interface ProjectSubmission {
  id: string;
  companyId: string;
  userId: string;
  skillId: string;
  objectKey: string;
  fileName: string;
  fileSize: number;
  status: string;
  feedback?: string | null;
  submittedAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  userName?: string;
  userAvatar?: string | null;
  skillName?: string;
  quizDurationSeconds?: number | null;
  workDurationSeconds?: number | null;
  downloadStartedAt?: string | null;
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m ${secs}s`;
  }
  return `${mins}m ${secs}s`;
}

// Project Submission Card Component
function ProjectSubmissionCard({ 
  submission, 
  onApprove, 
  onReject,
  onViewFile,
  isProcessing 
}: { 
  submission: ProjectSubmission;
  onApprove: (submissionId: string) => void;
  onReject: (submission: ProjectSubmission) => void;
  onViewFile: (submission: ProjectSubmission) => void;
  isProcessing: boolean;
}) {
  return (
    <Card
      className="p-4"
      data-testid={`card-submission-${submission.id}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            {submission.userAvatar && <AvatarImage src={submission.userAvatar} alt={submission.userName || "Employee"} />}
            <AvatarFallback>
              {submission.userName?.split(" ").map(n => n[0]).join("") || "?"}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-medium">{submission.userName || "Unknown Employee"}</p>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                <BookOpen className="h-3 w-3 mr-1" />
                {submission.skillName || submission.skillId}
              </Badge>
              <span className="text-sm text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {format(new Date(submission.submittedAt), "MMM d, yyyy")}
              </span>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2 items-center">
          <Button 
            size="sm" 
            className="bg-green-600 hover:bg-green-700 text-white border-green-600 focus-visible:ring-green-500"
            onClick={() => onViewFile(submission)}
            data-testid={`button-view-submission-${submission.id}`}
          >
            <Download className="h-4 w-4 mr-1" />
            Download Project
          </Button>
          <Button 
            size="sm" 
            variant="destructive"
            onClick={() => onReject(submission)}
            disabled={isProcessing}
            data-testid={`button-reject-${submission.id}`}
          >
            <X className="h-4 w-4 mr-1" />
            Reject
          </Button>
          <Button 
            size="sm" 
            onClick={() => onApprove(submission.id)}
            disabled={isProcessing}
            data-testid={`button-approve-${submission.id}`}
          >
            <CheckCircle className="h-4 w-4 mr-1" />
            Approve
          </Button>
        </div>
      </div>
      
      <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
        <FileVideo className="h-4 w-4" />
        <span className="truncate max-w-xs">{submission.fileName}</span>
        <span className="text-xs">({(submission.fileSize / 1024 / 1024).toFixed(2)} MB)</span>
      </div>
      
      {(submission.quizDurationSeconds || submission.workDurationSeconds) && (
        <div className="mt-3 flex flex-wrap gap-4 p-2 bg-muted rounded-md text-sm">
          {submission.quizDurationSeconds && (
            <div className="flex items-center gap-1" data-testid={`text-quiz-time-${submission.id}`}>
              <Timer className="h-3.5 w-3.5 text-primary" />
              <span className="text-muted-foreground">Quiz Time:</span>
              <span className="font-medium">{formatDuration(submission.quizDurationSeconds)}</span>
            </div>
          )}
          {submission.workDurationSeconds && (
            <div className="flex items-center gap-1" data-testid={`text-work-time-${submission.id}`}>
              <Clock className="h-3.5 w-3.5 text-primary" />
              <span className="text-muted-foreground">Project Work:</span>
              <span className="font-medium">{formatDuration(submission.workDurationSeconds)}</span>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

export default function ManagerDashboard() {
  const { user } = useAuth();
  const [timeRange, setTimeRange] = useState("7days");
  const [selectedTeam, setSelectedTeam] = useState("team-1");
  const [denyDialogOpen, setDenyDialogOpen] = useState(false);
  const [requestToDeny, setRequestToDeny] = useState<TimeOffRequestWithDays | null>(null);
  const [denyNotes, setDenyNotes] = useState("");
  const [rejectSubmissionDialogOpen, setRejectSubmissionDialogOpen] = useState(false);
  const [submissionToReject, setSubmissionToReject] = useState<ProjectSubmission | null>(null);
  const [rejectionFeedback, setRejectionFeedback] = useState("");
  const [rejectPromoDialogOpen, setRejectPromoDialogOpen] = useState(false);
  const [promotionToReject, setPromotionToReject] = useState<any>(null);
  const [rejectPromoReason, setRejectPromoReason] = useState("");
  
  // Scroll to pending approvals section if URL has hash
  useEffect(() => {
    if (window.location.hash === '#pending-approvals') {
      // Small delay to allow the page to render
      const timer = setTimeout(() => {
        const element = document.getElementById('pending-approvals');
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, []);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: stats, isLoading } = useQuery<ManagerDashboardStats>({
    queryKey: ['/api/dashboard/stats', 'manager', selectedTeam],
    queryFn: async () => {
      const response = await fetch(`/api/dashboard/stats?role=manager&teamId=${selectedTeam}`);
      if (!response.ok) throw new Error('Failed to fetch stats');
      return response.json();
    },
    enabled: !!user,
  });

  const { data: rewardRequests = [] } = useQuery<RewardRequest[]>({
    queryKey: [`/api/reward-requests?status=pending&teamId=${user?.teamId}`],
    enabled: !!user?.teamId,
  });

  const { data: teamMembers = [] } = useQuery<User[]>({
    queryKey: ['/api/users', 'team', selectedTeam],
    queryFn: async () => {
      const response = await fetch(`/api/users?teamId=${selectedTeam}`);
      if (!response.ok) throw new Error('Failed to fetch team members');
      return response.json();
    },
    enabled: !!selectedTeam,
  });

  // Fetch pending time-off requests for the manager's department
  const { data: pendingTimeOffRequests = [] } = useQuery<TimeOffRequestWithDays[]>({
    queryKey: ['/api/time-off/requests', 'pending', user?.departmentId],
    queryFn: async () => {
      const response = await fetch(`/api/time-off/requests?departmentId=${user?.departmentId}&status=pending`);
      if (!response.ok) throw new Error('Failed to fetch time-off requests');
      return response.json();
    },
    enabled: !!user?.departmentId,
  });

  const { data: pendingRankPromotions = [] } = useQuery<any[]>({
    queryKey: ["/api/rank-promotions", { status: "pending" }],
    queryFn: async () => {
      const res = await fetch("/api/rank-promotions?status=pending");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user && (user.role === "manager" || user.role === "owner"),
  });

  // Fetch pending project submissions for the company
  const { data: pendingProjectSubmissions = [] } = useQuery<ProjectSubmission[]>({
    queryKey: ['/api/project-submissions/pending'],
    queryFn: async () => {
      const response = await fetch('/api/project-submissions/pending');
      if (!response.ok) throw new Error('Failed to fetch project submissions');
      return response.json();
    },
    enabled: !!user,
  });

  // Mutation to approve time-off request
  const approveTimeOffMutation = useMutation({
    mutationFn: async ({ requestId }: { requestId: string }) => {
      const response = await apiRequest("PATCH", `/api/time-off/requests/${requestId}`, {
        status: "approved",
        reviewedBy: user?.id,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/time-off/requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/time-off/calendar'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
      toast({
        title: "Request Approved",
        description: "The time-off request has been approved.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to approve request. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Mutation to deny time-off request
  const denyTimeOffMutation = useMutation({
    mutationFn: async ({ requestId, managerNotes }: { requestId: string; managerNotes?: string }) => {
      const response = await apiRequest("PATCH", `/api/time-off/requests/${requestId}`, {
        status: "denied",
        reviewedBy: user?.id,
        managerNotes,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/time-off/requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
      setDenyDialogOpen(false);
      setRequestToDeny(null);
      setDenyNotes("");
      toast({
        title: "Request Denied",
        description: "The time-off request has been denied.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to deny request. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleApproveTimeOff = (requestId: string) => {
    approveTimeOffMutation.mutate({ requestId });
  };

  const handleOpenDenyDialog = (request: TimeOffRequestWithDays) => {
    setRequestToDeny(request);
    setDenyNotes("");
    setDenyDialogOpen(true);
  };

  const handleDenyTimeOff = () => {
    if (!requestToDeny) return;
    denyTimeOffMutation.mutate({
      requestId: requestToDeny.id,
      managerNotes: denyNotes.trim(),
    });
  };

  // Mutation to review project submission (approve/reject)
  const reviewSubmissionMutation = useMutation({
    mutationFn: async ({ submissionId, action, feedback }: { submissionId: string; action: "approve" | "reject"; feedback?: string }) => {
      const response = await apiRequest("POST", `/api/project-submissions/${submissionId}/review`, {
        action,
        feedback,
        reviewerId: user?.id,
      });
      return response.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/project-submissions/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
      setRejectSubmissionDialogOpen(false);
      setSubmissionToReject(null);
      setRejectionFeedback("");
      toast({
        title: variables.action === "approve" ? "Submission Approved" : "Submission Rejected",
        description: variables.action === "approve" 
          ? "The project submission has been approved and XP awarded." 
          : "The project submission has been rejected.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to review submission. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleApproveSubmission = (submissionId: string) => {
    reviewSubmissionMutation.mutate({ submissionId, action: "approve" });
  };

  const handleOpenRejectDialog = (submission: ProjectSubmission) => {
    setSubmissionToReject(submission);
    setRejectionFeedback("");
    setRejectSubmissionDialogOpen(true);
  };

  const handleRejectSubmission = () => {
    if (!submissionToReject) return;
    reviewSubmissionMutation.mutate({
      submissionId: submissionToReject.id,
      action: "reject",
      feedback: rejectionFeedback.trim(),
    });
  };

  const handleViewSubmissionFile = async (submission: ProjectSubmission) => {
    try {
      const response = await fetch(`/api/project-submissions/${submission.id}/download`);
      if (!response.ok) {
        throw new Error('Failed to get download link');
      }
      const { downloadUrl } = await response.json();
      window.open(downloadUrl, '_blank');
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download Failed",
        description: "Unable to download the file. Please try again.",
        variant: "destructive",
      });
    }
  };

  const approveRankPromotionMutation = useMutation({
    mutationFn: async (promotionId: string) => {
      const res = await apiRequest("POST", `/api/rank-promotions/${promotionId}/approve`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rank-promotions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Promotion Approved", description: "The employee has been promoted to the new rank." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to approve promotion.", variant: "destructive" });
    },
  });

  const rejectRankPromotionMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await apiRequest("POST", `/api/rank-promotions/${id}/reject`, { reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rank-promotions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Promotion Declined", description: "The rank promotion has been declined." });
      setRejectPromoDialogOpen(false);
      setPromotionToReject(null);
      setRejectPromoReason("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to decline promotion.", variant: "destructive" });
    },
  });

  if (!user) return null;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <div className="flex justify-between">
          <Skeleton className="h-10 w-48" />
          <div className="flex gap-3">
            <Skeleton className="h-10 w-36" />
            <Skeleton className="h-10 w-40" />
          </div>
        </div>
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

  const leaderboard = stats?.leaderboard || [];
  const pendingRewardApprovals = rewardRequests.filter(r => r.status === "pending");
  const totalPendingCount = pendingRewardApprovals.length + pendingTimeOffRequests.length + pendingRankPromotions.length;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header with Filters */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold">Team Dashboard</h1>
          <p className="text-muted-foreground">Manage your team's performance and progress</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-36" data-testid="select-date-range">
              <SelectValue placeholder="Date range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7days">Last 7 days</SelectItem>
              <SelectItem value="30days">Last 30 days</SelectItem>
              <SelectItem value="90days">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Select value={selectedTeam} onValueChange={setSelectedTeam}>
            <SelectTrigger className="w-40" data-testid="select-team">
              <SelectValue placeholder="Select team" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="team-1">Video Editors</SelectItem>
              <SelectItem value="team-2">Motion Graphics</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      {/* KPI Cards Row */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        data-testid="manager-stats-section"
      >
        <StatCard
          title="Team XP This Month"
          value={stats?.teamXpThisMonth?.toLocaleString() || "0"}
          icon={TrendingUp}
          trend={{ value: 18, positive: true }}
          color="primary"
        />
        <StatCard
          title="Pending Approvals"
          value={stats?.pendingApprovals || 0}
          subtitle="Requires action"
          icon={Clock}
          color="warning"
        />
        <StatCard
          title="Active Members"
          value={stats?.activeMembers || 0}
          subtitle={`Out of ${stats?.teamMembers || 0} total`}
          icon={Users}
          color="info"
        />
        <StatCard
          title="Avg Quality Score"
          value={stats?.avgQualityScore?.toFixed(1) || "0.0"}
          subtitle="Out of 5.0"
          icon={Award}
          color="success"
        />
      </motion.div>

      {/* Main Content - 2 Column Layout for Leaderboards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* House Points Leaderboard */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          data-testid="manager-leaderboard-section"
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-amber-500" />
                House Points Leaderboard
              </CardTitle>
              <Link href="/house-points-leaderboard">
                <Button variant="ghost" size="sm" className="gap-1" data-testid="button-view-all-points">
                  View All <ChevronRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {leaderboard.length > 0 ? leaderboard.slice(0, 3).map((member, index) => (
                  <Link
                    key={member.id}
                    href={`/profile/${member.id}`}
                    className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 hover-elevate cursor-pointer"
                    data-testid={`leaderboard-row-${member.id}`}
                  >
                    <span className={`flex items-center justify-center h-7 w-7 rounded-full text-sm font-bold ${
                      index === 0 ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" :
                      index === 1 ? "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300" :
                      index === 2 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" :
                      "bg-muted text-muted-foreground"
                    }`}>
                      {index + 1}
                    </span>
                    <Avatar className="h-8 w-8">
                      {member.avatar && <AvatarImage src={member.avatar} alt={member.displayName} />}
                      <AvatarFallback className="text-xs">
                        {member.displayName?.split(" ").map(n => n[0]).join("") || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{member.displayName}</p>
                      <p className="text-xs text-muted-foreground">
                        {member.currentRank && member.currentRank !== "Entry" ? `${member.currentRank} L${member.currentLevel}` : `Level ${member.currentLevel}`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">{member.lifetimePoints?.toLocaleString() || 0} Points</p>
                    </div>
                  </Link>
                )) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No team members found
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* XP Leaderboard */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          data-testid="manager-xp-leaderboard-section"
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-500" />
                XP Leaderboard
              </CardTitle>
              <Link href="/xp-leaderboard">
                <Button variant="ghost" size="sm" className="gap-1" data-testid="button-view-all-xp">
                  View All <ChevronRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {(() => {
                  const xpLeaderboard = [...leaderboard].sort((a, b) => (b.totalXpLifetime || 0) - (a.totalXpLifetime || 0)).slice(0, 3);
                  return xpLeaderboard.length > 0 ? xpLeaderboard.map((member, index) => (
                    <Link
                      key={member.id}
                      href={`/profile/${member.id}`}
                      className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 hover-elevate cursor-pointer"
                      data-testid={`xp-leaderboard-row-${member.id}`}
                    >
                      <span className={`flex items-center justify-center h-7 w-7 rounded-full text-sm font-bold ${
                        index === 0 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                        index === 1 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" :
                        index === 2 ? "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400" :
                        "bg-muted text-muted-foreground"
                      }`}>
                        {index + 1}
                      </span>
                      <Avatar className="h-8 w-8">
                        {member.avatar && <AvatarImage src={member.avatar} alt={member.displayName} />}
                        <AvatarFallback className="text-xs">
                          {member.displayName?.split(" ").map(n => n[0]).join("") || "?"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{member.displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          {member.currentRank && member.currentRank !== "Entry" ? `${member.currentRank} L${member.currentLevel}` : `Level ${member.currentLevel}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-green-600 dark:text-green-400">{member.totalXpLifetime?.toLocaleString() || 0} XP</p>
                      </div>
                    </Link>
                  )) : (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No team members found
                    </p>
                  );
                })()}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Activity Charts - Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* XP Activity Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-500" />
                XP Activity ({timeRangeLabels[timeRange]})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={getChartData(timeRange)}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="label" 
                      className="text-xs fill-muted-foreground"
                      tick={{ fontSize: 12 }}
                    />
                    <YAxis 
                      className="text-xs fill-muted-foreground"
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="xp"
                      stroke="hsl(142 76% 36%)"
                      strokeWidth={2}
                      dot={{ fill: "hsl(142 76% 36%)", strokeWidth: 2 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* House Points Activity Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-amber-500" />
                House Points Activity ({timeRangeLabels[timeRange]})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={getPointsChartData(timeRange)}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="label" 
                      className="text-xs fill-muted-foreground"
                      tick={{ fontSize: 12 }}
                    />
                    <YAxis 
                      className="text-xs fill-muted-foreground"
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="points"
                      stroke="hsl(38 92% 50%)"
                      strokeWidth={2}
                      dot={{ fill: "hsl(38 92% 50%)", strokeWidth: 2 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Pending Actions */}
      <motion.div
        id="pending-approvals"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        data-testid="manager-approvals-section"
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              Pending Approvals
              <Badge variant="secondary">{totalPendingCount}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {/* Time-Off Requests */}
              {pendingTimeOffRequests.map((request) => (
                <TimeOffRequestCard
                  key={request.id}
                  request={request}
                  departmentId={user?.departmentId ?? undefined}
                  onApprove={handleApproveTimeOff}
                  onDeny={handleOpenDenyDialog}
                  isApproving={approveTimeOffMutation.isPending}
                />
              ))}
              
              {/* Reward/Point Requests */}
              {pendingRewardApprovals.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 p-4 rounded-lg border"
                  data-testid={`approval-item-${item.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded-lg ${
                      item.type === "level_up" ? "bg-purple-100 dark:bg-purple-900/30" : "bg-blue-100 dark:bg-blue-900/30"
                    }`}>
                      {item.type === "level_up" ? (
                        <Gift className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                      ) : (
                        <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        {teamMembers.find(m => m.id === item.userId)?.displayName || item.userId}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {item.type === "level_up" ? "Level Up Request" : 
                         item.type === "points" ? "Points Request" : 
                         `${item.type.charAt(0).toUpperCase() + item.type.slice(1).replace(/_/g, ' ')} Request`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">
                      {item.type === "level_up" ? "Level Up" : 
                       item.type.charAt(0).toUpperCase() + item.type.slice(1).replace(/_/g, ' ')}
                    </Badge>
                    <div className="flex gap-2">
                      <Button size="sm" variant="destructive" data-testid={`button-deny-${item.id}`}>
                        <X className="h-4 w-4 mr-1" />
                        Deny
                      </Button>
                      <Button size="sm" data-testid={`button-approve-${item.id}`}>
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Approve
                      </Button>
                    </div>
                  </div>
                </div>
              ))}

              {pendingRankPromotions.map((promotion: any) => (
                <div
                  key={promotion.id}
                  className="flex items-center justify-between gap-4 p-4 rounded-lg border"
                  data-testid={`rank-promotion-item-${promotion.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                      <Shield className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        {teamMembers.find(m => m.id === promotion.userId)?.displayName || promotion.userId}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Eligible for rank promotion: {promotion.currentRank} &rarr; {promotion.requestedRank}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">Rank Promotion</Badge>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => { setPromotionToReject(promotion); setRejectPromoReason(""); setRejectPromoDialogOpen(true); }}
                        disabled={rejectRankPromotionMutation.isPending}
                        data-testid={`button-deny-rank-promotion-${promotion.id}`}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Deny
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => approveRankPromotionMutation.mutate(promotion.id)}
                        disabled={approveRankPromotionMutation.isPending}
                        data-testid={`button-approve-rank-promotion-${promotion.id}`}
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Approve
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              
              {/* Empty state */}
              {totalPendingCount === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No pending approvals
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Project Submissions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
        data-testid="manager-project-submissions-section"
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileVideo className="h-5 w-5 text-purple-500" />
              Project Submissions
              <Badge variant="secondary">{pendingProjectSubmissions.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingProjectSubmissions.map((submission) => (
                <ProjectSubmissionCard
                  key={submission.id}
                  submission={submission}
                  onApprove={handleApproveSubmission}
                  onReject={handleOpenRejectDialog}
                  onViewFile={handleViewSubmissionFile}
                  isProcessing={reviewSubmissionMutation.isPending}
                />
              ))}
              
              {pendingProjectSubmissions.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No pending project submissions
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Shift Overview */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        data-testid="manager-shift-overview-section"
      >
        <ManagerShiftOverview />
      </motion.div>

      {/* Deny Time-Off Request Dialog */}
      <Dialog open={denyDialogOpen} onOpenChange={setDenyDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <X className="h-5 w-5 text-red-500" />
              Deny Time-Off Request
            </DialogTitle>
            <DialogDescription>
              {requestToDeny && (
                <>
                  Denying {requestToDeny.type.toUpperCase()} request from{" "}
                  <span className="font-medium">{requestToDeny.userName}</span> for{" "}
                  {formatDateRange(requestToDeny.days || [])}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="deny-notes">Reason for Denial *</Label>
              <Textarea
                id="deny-notes"
                placeholder="Provide a reason for denying this request..."
                value={denyNotes}
                onChange={(e) => setDenyNotes(e.target.value)}
                className="min-h-[100px]"
                data-testid="input-deny-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDenyDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={handleDenyTimeOff}
              disabled={denyTimeOffMutation.isPending || !denyNotes.trim()}
              data-testid="button-confirm-deny"
            >
              {denyTimeOffMutation.isPending ? "Denying..." : "Deny Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Project Submission Dialog */}
      <Dialog open={rejectSubmissionDialogOpen} onOpenChange={setRejectSubmissionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <X className="h-5 w-5 text-red-500" />
              Reject Project Submission
            </DialogTitle>
            <DialogDescription>
              {submissionToReject && (
                <>
                  Rejecting submission from{" "}
                  <span className="font-medium">{submissionToReject.userName}</span> for skill{" "}
                  <span className="font-medium">{submissionToReject.skillName || submissionToReject.skillId}</span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="rejection-feedback">Feedback *</Label>
              <Textarea
                id="rejection-feedback"
                placeholder="Provide feedback on why the submission was rejected..."
                value={rejectionFeedback}
                onChange={(e) => setRejectionFeedback(e.target.value)}
                className="min-h-[100px]"
                data-testid="input-rejection-feedback"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectSubmissionDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={handleRejectSubmission}
              disabled={reviewSubmissionMutation.isPending || !rejectionFeedback.trim()}
              data-testid="button-confirm-reject-submission"
            >
              {reviewSubmissionMutation.isPending ? "Rejecting..." : "Reject Submission"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Rank Promotion Dialog */}
      <Dialog open={rejectPromoDialogOpen} onOpenChange={(open) => { setRejectPromoDialogOpen(open); if (!open) { setPromotionToReject(null); setRejectPromoReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <X className="h-5 w-5 text-red-500" />
              Deny Rank Promotion
            </DialogTitle>
            <DialogDescription>
              {promotionToReject && (
                <>
                  Denying promotion for{" "}
                  <span className="font-medium">
                    {teamMembers.find((m: any) => m.id === promotionToReject.userId)?.displayName || promotionToReject.userId}
                  </span>{" "}
                  from {promotionToReject.currentRank} to {promotionToReject.requestedRank}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reject-promo-reason">Reason for Denial *</Label>
              <Textarea
                id="reject-promo-reason"
                placeholder="Provide a reason for denying this promotion..."
                value={rejectPromoReason}
                onChange={(e) => setRejectPromoReason(e.target.value)}
                className="min-h-[100px]"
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
                if (promotionToReject && rejectPromoReason.trim()) {
                  rejectRankPromotionMutation.mutate({
                    id: promotionToReject.id,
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
