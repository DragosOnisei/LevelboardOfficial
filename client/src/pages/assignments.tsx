import { useState } from "react";
import { motion } from "framer-motion";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { 
  ClipboardCheck, Clock, CheckCircle, XCircle, Play,
  Award, TrendingUp, Calendar, ChevronRight, Star, Lock, Plus, Loader2,
  Eye, Pencil, Users, FileText
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Assignment as SchemaAssignment, AssignmentAssignee } from "@shared/schema";

interface UserAssignmentWithDetails extends AssignmentAssignee {
  assignment: SchemaAssignment | null;
}

interface UIAssignment {
  id: string;
  assignmentId: string;
  assigneeId?: string;
  title: string;
  description: string;
  category: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  duration: number;
  xpReward: number;
  questionsCount: number;
  passingScore: number;
  status: "available" | "completed" | "locked" | "in-progress";
  score?: number;
  completedAt?: Date;
  prerequisite?: string;
  assignedBy?: string;
}

const difficultyColors = {
  beginner: "bg-green-500/10 text-green-600",
  intermediate: "bg-amber-500/10 text-amber-600",
  advanced: "bg-red-500/10 text-red-600",
};

function mapAssigneeStatusToUIStatus(status: string): UIAssignment["status"] {
  switch (status) {
    case "pending":
      return "available";
    case "in_progress":
      return "in-progress";
    case "completed":
    case "failed":
      return "completed";
    default:
      return "available";
  }
}

function transformEmployeeAssignment(ua: UserAssignmentWithDetails): UIAssignment | null {
  if (!ua.assignment) return null;
  
  return {
    id: ua.assignment.id,
    assignmentId: ua.assignmentId,
    assigneeId: ua.id,
    title: ua.assignment.title,
    description: ua.assignment.description,
    category: ua.assignment.category,
    difficulty: (ua.assignment.difficulty as UIAssignment["difficulty"]) || "beginner",
    duration: ua.assignment.duration,
    xpReward: ua.assignment.xpReward,
    questionsCount: 0,
    passingScore: ua.assignment.passingScore,
    status: mapAssigneeStatusToUIStatus(ua.status),
    score: ua.score ?? undefined,
    completedAt: ua.completedAt ? new Date(ua.completedAt) : undefined,
    assignedBy: ua.assignedBy,
  };
}

function transformManagerAssignment(assignment: SchemaAssignment): UIAssignment {
  return {
    id: assignment.id,
    assignmentId: assignment.id,
    title: assignment.title,
    description: assignment.description,
    category: assignment.category,
    difficulty: (assignment.difficulty as UIAssignment["difficulty"]) || "beginner",
    duration: assignment.duration,
    xpReward: assignment.xpReward,
    questionsCount: 0,
    passingScore: assignment.passingScore,
    status: assignment.status === "draft" ? "locked" : "available",
    assignedBy: assignment.createdBy,
  };
}

export default function AssignmentsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [selectedTab, setSelectedTab] = useState(user?.role === "manager" || user?.role === "owner" ? "created" : "available");

  const isManagerOrOwner = user?.role === "manager" || user?.role === "owner";
  const isEmployee = user?.role === "employee";

  const employeeAssignmentsQuery = useQuery<UserAssignmentWithDetails[]>({
    queryKey: ['/api/users', user?.id, 'assignments'],
    enabled: isEmployee && !!user?.id,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const managerCreatedAssignmentsQuery = useQuery<SchemaAssignment[]>({
    queryKey: [`/api/assignments?creatorId=${user?.id}`],
    enabled: isManagerOrOwner && !!user?.id,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const managerOwnAssignmentsQuery = useQuery<UserAssignmentWithDetails[]>({
    queryKey: ['/api/users', user?.id, 'assignments'],
    enabled: isManagerOrOwner && !!user?.id,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const startAssignmentMutation = useMutation({
    mutationFn: async ({ userId, assignmentId }: { userId: string; assignmentId: string }) => {
      const response = await apiRequest("POST", `/api/users/${userId}/assignments/${assignmentId}/start`);
      return response.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/users', user?.id, 'assignments'] });
      navigate(`/assignments/${variables.assignmentId}/take`);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Start",
        description: error.message || "Could not start the assignment. Please try again.",
        variant: "destructive",
      });
    },
  });

  const isLoading = isEmployee 
    ? employeeAssignmentsQuery.isLoading 
    : (managerCreatedAssignmentsQuery.isLoading || managerOwnAssignmentsQuery.isLoading);

  const createdAssignments: UIAssignment[] = (() => {
    if (isManagerOrOwner) {
      const data = managerCreatedAssignmentsQuery.data || [];
      return data.map(transformManagerAssignment);
    }
    return [];
  })();

  const managerOwnAssignments: UIAssignment[] = (() => {
    if (isManagerOrOwner) {
      const data = managerOwnAssignmentsQuery.data || [];
      return data.map(transformEmployeeAssignment).filter((a): a is UIAssignment => a !== null);
    }
    return [];
  })();

  const assignments: UIAssignment[] = (() => {
    if (isEmployee) {
      const data = employeeAssignmentsQuery.data || [];
      return data.map(transformEmployeeAssignment).filter((a): a is UIAssignment => a !== null);
    } else {
      return createdAssignments;
    }
  })();

  const completedAssignments = assignments.filter(a => a.status === "completed");
  const availableAssignments = assignments.filter(a => a.status === "available" || a.status === "in-progress");
  const lockedAssignments = assignments.filter(a => a.status === "locked");
  
  // For managers: published = available, drafts = locked
  const publishedAssignments = availableAssignments;
  const draftAssignments = lockedAssignments;

  // Manager's own assignments (assigned to them)
  const myAvailableAssignments = managerOwnAssignments.filter(a => a.status === "available" || a.status === "in-progress");
  const myCompletedAssignments = managerOwnAssignments.filter(a => a.status === "completed");

  // Calculate stats based on user role
  // For managers: stats are from their personal assignments (assigned TO them)
  // For employees: stats are from their completed assignments
  const personalCompletedAssignments = isManagerOrOwner ? myCompletedAssignments : completedAssignments;
  const totalXpEarned = personalCompletedAssignments.reduce((sum, a) => sum + a.xpReward, 0);
  const avgScore = personalCompletedAssignments.length > 0
    ? Math.round(personalCompletedAssignments.reduce((sum, a) => sum + (a.score || 0), 0) / personalCompletedAssignments.length)
    : 0;

  const handleStartAssignment = (assignment: UIAssignment) => {
    if (!user?.id) return;
    
    startAssignmentMutation.mutate({
      userId: user.id,
      assignmentId: assignment.assignmentId,
    });
  };

  const handleContinueAssignment = (assignment: UIAssignment) => {
    navigate(`/assignments/${assignment.assignmentId}/take`);
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Skeleton className="h-8 w-48 mb-2" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="pt-6">
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6 text-primary" />
            Assignments
          </h1>
          <p className="text-muted-foreground">
            {isManagerOrOwner ? "Manage assignments you've created" : "Test your skills and earn XP rewards"}
          </p>
        </div>
        
        {isManagerOrOwner && (
          <Link href="/assignments/create">
            <Button data-testid="button-create-assignment">
              <Plus className="h-4 w-4 mr-2" />
              Create Assignment
            </Button>
          </Link>
        )}
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card data-testid="stat-completed">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-green-500/10">
                <CheckCircle className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{isManagerOrOwner ? createdAssignments.length : completedAssignments.length}</p>
                <p className="text-sm text-muted-foreground">{isManagerOrOwner ? "Created" : "Completed"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="stat-available">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-blue-500/10">
                <ClipboardCheck className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{isManagerOrOwner ? myCompletedAssignments.length : availableAssignments.length}</p>
                <p className="text-sm text-muted-foreground">{isManagerOrOwner ? "My Completed" : "Available"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="stat-avg-score">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-purple-500/10">
                <TrendingUp className="h-5 w-5 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{avgScore}%</p>
                <p className="text-sm text-muted-foreground">{isManagerOrOwner ? "My Avg Score" : "Avg Score"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="stat-xp-earned">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-amber-500/10">
                <Award className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalXpEarned}</p>
                <p className="text-sm text-muted-foreground">{isManagerOrOwner ? "My XP Earned" : "XP Earned"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-6">
        <TabsList className="grid w-full h-auto gap-1 grid-cols-2 sm:grid-cols-3 md:inline-flex md:w-auto">
          {isManagerOrOwner ? (
            <>
              <TabsTrigger value="created" data-testid="tab-created" className="px-2 py-2 text-xs sm:text-sm">
                Created ({createdAssignments.length})
              </TabsTrigger>
              <TabsTrigger value="my-assignments" data-testid="tab-my-assignments" className="px-2 py-2 text-xs sm:text-sm">
                My Tasks ({myAvailableAssignments.length})
              </TabsTrigger>
              <TabsTrigger value="my-completed" data-testid="tab-my-completed" className="px-2 py-2 text-xs sm:text-sm">
                Completed ({myCompletedAssignments.length})
              </TabsTrigger>
            </>
          ) : (
            <>
              <TabsTrigger value="available" data-testid="tab-available" className="px-2 py-2 text-xs sm:text-sm">
                Available ({availableAssignments.length})
              </TabsTrigger>
              <TabsTrigger value="completed" data-testid="tab-completed" className="px-2 py-2 text-xs sm:text-sm">
                Completed ({completedAssignments.length})
              </TabsTrigger>
              <TabsTrigger value="locked" data-testid="tab-locked" className="px-2 py-2 text-xs sm:text-sm">
                Locked ({lockedAssignments.length})
              </TabsTrigger>
            </>
          )}
        </TabsList>

        {/* Manager: Created Assignments Tab */}
        <TabsContent value="created" className="space-y-4">
          {createdAssignments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <ClipboardCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No created assignments yet</p>
              </CardContent>
            </Card>
          ) : (
            createdAssignments.map((assignment, index) => (
              <motion.div
                key={assignment.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card data-testid={`assignment-created-${assignment.id}`}>
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <h3 className="font-semibold text-lg">{assignment.title}</h3>
                          <Badge variant="secondary" className={difficultyColors[assignment.difficulty]}>
                            {assignment.difficulty}
                          </Badge>
                          <Badge variant={assignment.status === "locked" ? "outline" : "default"}>
                            {assignment.status === "locked" ? "Draft" : "Published"}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          {assignment.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {assignment.duration} min
                          </span>
                          <span>Pass: {assignment.passingScore}%</span>
                          <Badge variant="secondary">{assignment.category}</Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-lg font-bold text-primary">+{assignment.xpReward} XP</p>
                          <p className="text-xs text-muted-foreground">reward</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link href={`/assignments/${assignment.assignmentId}/edit`}>
                            <Button variant="outline" size="icon" data-testid={`button-edit-${assignment.id}`}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Link href={`/assignments/${assignment.assignmentId}/details`}>
                            <Button data-testid={`button-view-${assignment.id}`}>
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </TabsContent>

        {/* Manager: My Assignments Tab (assigned to them) */}
        <TabsContent value="my-assignments" className="space-y-4">
          {myAvailableAssignments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <ClipboardCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No assignments assigned to you</p>
              </CardContent>
            </Card>
          ) : (
            myAvailableAssignments.map((assignment, index) => (
              <motion.div
                key={assignment.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card data-testid={`assignment-my-${assignment.id}`}>
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <h3 className="font-semibold text-lg">{assignment.title}</h3>
                          <Badge variant="secondary" className={difficultyColors[assignment.difficulty]}>
                            {assignment.difficulty}
                          </Badge>
                          {assignment.status === "in-progress" && (
                            <Badge variant="outline" className="gap-1">
                              <Clock className="h-3 w-3" />
                              In Progress
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          {assignment.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {assignment.duration} min
                          </span>
                          <span>Pass: {assignment.passingScore}%</span>
                          <Badge variant="secondary">{assignment.category}</Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-lg font-bold text-primary">+{assignment.xpReward} XP</p>
                          <p className="text-xs text-muted-foreground">reward</p>
                        </div>
                        {assignment.status === "in-progress" ? (
                          <Button 
                            onClick={() => handleContinueAssignment(assignment)} 
                            data-testid={`button-continue-my-${assignment.id}`}
                          >
                            Continue
                            <ChevronRight className="h-4 w-4 ml-1" />
                          </Button>
                        ) : (
                          <Button 
                            onClick={() => handleStartAssignment(assignment)} 
                            data-testid={`button-start-my-${assignment.id}`}
                            disabled={startAssignmentMutation.isPending}
                          >
                            {startAssignmentMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Play className="h-4 w-4 mr-2" />
                            )}
                            Start
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </TabsContent>

        {/* Manager: My Completed Assignments Tab */}
        <TabsContent value="my-completed" className="space-y-4">
          {myCompletedAssignments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <CheckCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No completed assignments yet</p>
              </CardContent>
            </Card>
          ) : (
            myCompletedAssignments.map((assignment, index) => (
              <motion.div
                key={assignment.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card data-testid={`assignment-my-completed-${assignment.id}`}>
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <CheckCircle className="h-5 w-5 text-green-500" />
                          <h3 className="font-semibold text-lg">{assignment.title}</h3>
                          <Badge variant="secondary" className={difficultyColors[assignment.difficulty]}>
                            {assignment.difficulty}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          {assignment.description}
                        </p>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            Completed {assignment.completedAt?.toLocaleDateString()}
                          </span>
                          <Badge variant="secondary">{assignment.category}</Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-center">
                          <p className="text-3xl font-bold text-green-500">{assignment.score ?? 0}%</p>
                          <p className="text-xs text-muted-foreground">Score</p>
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-bold text-primary">+{assignment.xpReward}</p>
                          <p className="text-xs text-muted-foreground">XP earned</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </TabsContent>

        {/* Employee: Available Assignments Tab */}
        <TabsContent value="available" className="space-y-4">
          {availableAssignments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <ClipboardCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No available assignments</p>
              </CardContent>
            </Card>
          ) : (
            availableAssignments.map((assignment, index) => (
              <motion.div
                key={assignment.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card data-testid={`assignment-card-${assignment.id}`}>
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <h3 className="font-semibold text-lg">{assignment.title}</h3>
                          <Badge variant="secondary" className={difficultyColors[assignment.difficulty]}>
                            {assignment.difficulty}
                          </Badge>
                          {assignment.status === "in-progress" && (
                            <Badge variant="outline" className="gap-1">
                              <Clock className="h-3 w-3" />
                              In Progress
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          {assignment.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {assignment.duration} min
                          </span>
                          {assignment.questionsCount > 0 && (
                            <span>{assignment.questionsCount} questions</span>
                          )}
                          <span>Pass: {assignment.passingScore}%</span>
                          <Badge variant="secondary">{assignment.category}</Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-lg font-bold text-primary">+{assignment.xpReward} XP</p>
                          <p className="text-xs text-muted-foreground">reward</p>
                        </div>
                        {assignment.status === "in-progress" ? (
                          <Button 
                            onClick={() => handleContinueAssignment(assignment)} 
                            data-testid={`button-continue-${assignment.id}`}
                          >
                            Continue
                            <ChevronRight className="h-4 w-4 ml-1" />
                          </Button>
                        ) : (
                          <Button 
                            onClick={() => handleStartAssignment(assignment)} 
                            data-testid={`button-start-${assignment.id}`}
                            disabled={startAssignmentMutation.isPending}
                          >
                            {startAssignmentMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Play className="h-4 w-4 mr-2" />
                            )}
                            Start
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </TabsContent>

        <TabsContent value="completed" className="space-y-4">
          {completedAssignments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <CheckCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No completed assignments yet</p>
              </CardContent>
            </Card>
          ) : (
            completedAssignments.map((assignment, index) => (
              <motion.div
                key={assignment.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card data-testid={`assignment-completed-${assignment.id}`}>
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <CheckCircle className="h-5 w-5 text-green-500" />
                          <h3 className="font-semibold text-lg">{assignment.title}</h3>
                          <Badge variant="secondary" className={difficultyColors[assignment.difficulty]}>
                            {assignment.difficulty}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          {assignment.description}
                        </p>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            Completed {assignment.completedAt?.toLocaleDateString()}
                          </span>
                          <Badge variant="secondary">{assignment.category}</Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-center">
                          <p className="text-3xl font-bold text-green-500">{assignment.score ?? 0}%</p>
                          <p className="text-xs text-muted-foreground">Score</p>
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-bold text-primary">+{assignment.xpReward}</p>
                          <p className="text-xs text-muted-foreground">XP earned</p>
                        </div>
                        <Button variant="outline" data-testid={`button-retake-${assignment.id}`}>
                          Retake
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </TabsContent>

        <TabsContent value="locked" className="space-y-4">
          {lockedAssignments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Lock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No locked assignments</p>
              </CardContent>
            </Card>
          ) : (
            lockedAssignments.map((assignment, index) => (
              <motion.div
                key={assignment.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="opacity-60" data-testid={`assignment-locked-${assignment.id}`}>
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <Lock className="h-5 w-5 text-muted-foreground" />
                          <h3 className="font-semibold text-lg">{assignment.title}</h3>
                          <Badge variant="secondary" className={difficultyColors[assignment.difficulty]}>
                            {assignment.difficulty}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          {assignment.description}
                        </p>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {assignment.duration} min
                          </span>
                          {assignment.questionsCount > 0 && (
                            <span>{assignment.questionsCount} questions</span>
                          )}
                          <Badge variant="secondary">{assignment.category}</Badge>
                        </div>
                        {assignment.prerequisite && (
                          <p className="text-sm text-amber-600 mt-2 flex items-center gap-1">
                            <Lock className="h-3 w-3" />
                            Requires: {assignment.prerequisite}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-lg font-bold text-muted-foreground">+{assignment.xpReward} XP</p>
                          <p className="text-xs text-muted-foreground">reward</p>
                        </div>
                        <Button disabled data-testid={`button-locked-${assignment.id}`}>
                          <Lock className="h-4 w-4 mr-2" />
                          Locked
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
