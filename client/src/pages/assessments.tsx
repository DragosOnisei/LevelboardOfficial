import { useState } from "react";
import { motion } from "framer-motion";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { 
  ClipboardList, Calendar, Users, Settings, CheckCircle, 
  Clock, MessageSquare, ChevronRight, Plus, FileText, Building2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/lib/auth-context";
import { format, isPast, isFuture, differenceInDays } from "date-fns";
import type { 
  AssessmentCycle, 
  AssessmentAssignment, 
  AssessmentCycleWithStats,
  User
} from "@shared/schema";

const statusColors = {
  pending: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  in_progress: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  submitted: "bg-green-500/10 text-green-600 dark:text-green-400",
  discussed: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
};

const statusLabels = {
  pending: "Pending",
  in_progress: "In Progress",
  submitted: "Submitted",
  discussed: "Discussed",
};

const cycleStatusColors = {
  draft: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
  active: "bg-green-500/10 text-green-600 dark:text-green-400",
  closed: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
};

interface AssessmentAssignmentWithDetails extends AssessmentAssignment {
  assesseeName: string;
  assesseeAvatar?: string;
  assessorName: string;
  cycleName: string;
}

function AssessmentCard({ 
  assignment, 
  cycle,
  showAssessee = true 
}: { 
  assignment: AssessmentAssignmentWithDetails; 
  cycle?: AssessmentCycle;
  showAssessee?: boolean;
}) {
  const [, navigate] = useLocation();
  
  const dueDate = assignment.isSelfAssessment 
    ? cycle?.selfAssessmentDeadline 
    : cycle?.managerAssessmentDeadline;
  
  const isOverdue = dueDate && isPast(new Date(dueDate)) && assignment.status === "pending";
  const daysUntilDue = dueDate ? differenceInDays(new Date(dueDate), new Date()) : null;
  
  return (
    <Card 
      className="hover-elevate cursor-pointer transition-all"
      onClick={() => navigate(`/assessments/${assignment.id}`)}
      data-testid={`assessment-card-${assignment.id}`}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {showAssessee && (
              <Avatar className="h-10 w-10 shrink-0">
                {assignment.assesseeAvatar && (
                  <AvatarImage src={assignment.assesseeAvatar} alt={assignment.assesseeName} />
                )}
                <AvatarFallback>
                  {assignment.assesseeName?.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() || "?"}
                </AvatarFallback>
              </Avatar>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium truncate">
                {showAssessee ? assignment.assesseeName : "Self Assessment"}
              </p>
              <p className="text-sm text-muted-foreground truncate">
                {assignment.cycleName}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            <Badge className={statusColors[assignment.status as keyof typeof statusColors] || statusColors.pending}>
              {statusLabels[assignment.status as keyof typeof statusLabels] || "Pending"}
            </Badge>
            {dueDate && assignment.status !== "submitted" && assignment.status !== "discussed" && (
              <span className={`text-xs ${isOverdue ? "text-red-500" : "text-muted-foreground"}`}>
                {isOverdue 
                  ? "Overdue" 
                  : daysUntilDue !== null && daysUntilDue <= 7 
                    ? `${daysUntilDue} day${daysUntilDue === 1 ? "" : "s"} left`
                    : format(new Date(dueDate), "MMM d")
                }
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
          {assignment.isSelfAssessment ? (
            <FileText className="h-4 w-4" />
          ) : (
            <Users className="h-4 w-4" />
          )}
          <span>{assignment.isSelfAssessment ? "Self Assessment" : "Manager Assessment"}</span>
          <ChevronRight className="h-4 w-4 ml-auto" />
        </div>
      </CardContent>
    </Card>
  );
}

function CycleCard({ cycle }: { cycle: AssessmentCycleWithStats }) {
  const now = new Date();
  const selfDeadline = new Date(cycle.selfAssessmentDeadline);
  const managerDeadline = new Date(cycle.managerAssessmentDeadline);
  
  const progress = cycle.totalAssignments > 0 
    ? Math.round((cycle.completedAssignments / cycle.totalAssignments) * 100)
    : 0;
  
  return (
    <Card data-testid={`cycle-card-${cycle.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-medium truncate">{cycle.name}</h3>
              <Badge className={cycleStatusColors[cycle.status as keyof typeof cycleStatusColors]}>
                {cycle.status.charAt(0).toUpperCase() + cycle.status.slice(1)}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              {cycle.cycleType === "mid_year" ? "Mid-Year Review" : "End-of-Year Review"} {cycle.year}
            </p>
          </div>
        </div>
        
        <div className="space-y-2 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <span>Self-Assessment Deadline</span>
            <span className={isPast(selfDeadline) ? "text-red-500" : ""}>
              {format(selfDeadline, "MMM d, yyyy")}
            </span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Manager Assessment Deadline</span>
            <span className={isPast(managerDeadline) ? "text-red-500" : ""}>
              {format(managerDeadline, "MMM d, yyyy")}
            </span>
          </div>
        </div>
        
        {cycle.status === "active" && (
          <div className="mt-4">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-muted-foreground">Progress</span>
              <span>{cycle.completedAssignments} / {cycle.totalAssignments}</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <Card key={i}>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-5 w-16" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EmptyState({ 
  title, 
  description, 
  icon: Icon = ClipboardList 
}: { 
  title: string; 
  description: string; 
  icon?: typeof ClipboardList;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="rounded-full bg-muted p-4 mb-4">
        <Icon className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="font-medium mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm">{description}</p>
    </div>
  );
}

function EmployeeView({ userId }: { userId: string }) {
  const { data: selfAssignments, isLoading: loadingSelf } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments', { assesseeId: userId, isSelfAssessment: true }],
  });

  const { data: receivedAssignments, isLoading: loadingReceived } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments', { assesseeId: userId, isSelfAssessment: false }],
  });

  const { data: cycles } = useQuery<AssessmentCycle[]>({
    queryKey: ['/api/assessments/cycles'],
  });

  const getCycle = (cycleId: string) => cycles?.find(c => c.id === cycleId);

  const pendingSelf = selfAssignments?.filter(a => a.status === "pending" || a.status === "in_progress") || [];
  const completedSelf = selfAssignments?.filter(a => a.status === "submitted" || a.status === "discussed") || [];
  const submittedReceived = receivedAssignments?.filter(a => a.status === "submitted" || a.status === "discussed") || [];

  return (
    <Tabs defaultValue="self" className="w-full">
      <TabsList className="mb-6">
        <TabsTrigger value="self" data-testid="tab-self-assessments">
          My Self-Assessments
          {pendingSelf.length > 0 && (
            <Badge variant="secondary" className="ml-2 text-xs">{pendingSelf.length}</Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="received" data-testid="tab-received-assessments">
          Received Assessments
        </TabsTrigger>
      </TabsList>

      <TabsContent value="self" className="space-y-6">
        {loadingSelf ? (
          <LoadingSkeleton />
        ) : (
          <>
            {pendingSelf.length > 0 && (
              <div>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  Pending
                </h3>
                <div className="grid gap-3">
                  {pendingSelf.map(assignment => (
                    <AssessmentCard 
                      key={assignment.id} 
                      assignment={assignment} 
                      cycle={getCycle(assignment.cycleId)}
                      showAssessee={false}
                    />
                  ))}
                </div>
              </div>
            )}
            
            {completedSelf.length > 0 && (
              <div>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Completed
                </h3>
                <div className="grid gap-3">
                  {completedSelf.map(assignment => (
                    <AssessmentCard 
                      key={assignment.id} 
                      assignment={assignment} 
                      cycle={getCycle(assignment.cycleId)}
                      showAssessee={false}
                    />
                  ))}
                </div>
              </div>
            )}
            
            {pendingSelf.length === 0 && completedSelf.length === 0 && (
              <EmptyState 
                title="No Self-Assessments"
                description="You don't have any self-assessments assigned yet. Check back when a new assessment cycle begins."
                icon={FileText}
              />
            )}
          </>
        )}
      </TabsContent>

      <TabsContent value="received" className="space-y-6">
        {loadingReceived ? (
          <LoadingSkeleton />
        ) : submittedReceived.length > 0 ? (
          <div className="grid gap-3">
            {submittedReceived.map(assignment => (
              <AssessmentCard 
                key={assignment.id} 
                assignment={assignment} 
                cycle={getCycle(assignment.cycleId)}
                showAssessee={false}
              />
            ))}
          </div>
        ) : (
          <EmptyState 
            title="No Received Assessments"
            description="Assessments from your manager will appear here after they submit their review."
            icon={MessageSquare}
          />
        )}
      </TabsContent>
    </Tabs>
  );
}

function ManagerView({ userId, departmentId }: { userId: string; departmentId?: string }) {
  const [, navigate] = useLocation();

  const { data: selfAssignments, isLoading: loadingSelf } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments', { assesseeId: userId, isSelfAssessment: true }],
  });

  const { data: teamAssignments, isLoading: loadingTeam } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments', { assessorId: userId }],
  });

  const { data: receivedAssignments, isLoading: loadingReceived } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments', { assesseeId: userId, isSelfAssessment: false }],
  });

  const { data: questionGroups } = useQuery({
    queryKey: ['/api/assessments/question-groups', { departmentId }],
    enabled: !!departmentId,
  });

  const { data: cycles } = useQuery<AssessmentCycle[]>({
    queryKey: ['/api/assessments/cycles'],
  });

  const getCycle = (cycleId: string) => cycles?.find(c => c.id === cycleId);

  const pendingSelf = selfAssignments?.filter(a => a.status === "pending" || a.status === "in_progress") || [];
  const pendingTeam = teamAssignments?.filter(a => a.status === "pending" || a.status === "in_progress") || [];
  const completedTeam = teamAssignments?.filter(a => a.status === "submitted" || a.status === "discussed") || [];
  const submittedReceived = receivedAssignments?.filter(a => a.status === "submitted" || a.status === "discussed") || [];

  return (
    <Tabs defaultValue="self" className="w-full">
      <TabsList className="mb-6 flex-wrap">
        <TabsTrigger value="self" data-testid="tab-self-assessments">
          My Self-Assessments
          {pendingSelf.length > 0 && (
            <Badge variant="secondary" className="ml-2 text-xs">{pendingSelf.length}</Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="team" data-testid="tab-team-assessments">
          Team Assessments
          {pendingTeam.length > 0 && (
            <Badge variant="secondary" className="ml-2 text-xs">{pendingTeam.length}</Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="received" data-testid="tab-received-assessments">
          Received Assessments
        </TabsTrigger>
        <TabsTrigger value="questions" data-testid="tab-question-setup">
          Question Setup
        </TabsTrigger>
      </TabsList>

      <TabsContent value="self" className="space-y-6">
        {loadingSelf ? (
          <LoadingSkeleton />
        ) : pendingSelf.length > 0 ? (
          <div className="grid gap-3">
            {pendingSelf.map(assignment => (
              <AssessmentCard 
                key={assignment.id} 
                assignment={assignment} 
                cycle={getCycle(assignment.cycleId)}
                showAssessee={false}
              />
            ))}
          </div>
        ) : (
          <EmptyState 
            title="No Self-Assessments"
            description="You don't have any pending self-assessments."
            icon={FileText}
          />
        )}
      </TabsContent>

      <TabsContent value="team" className="space-y-6">
        {loadingTeam ? (
          <LoadingSkeleton />
        ) : (
          <>
            {pendingTeam.length > 0 && (
              <div>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  Pending Reviews ({pendingTeam.length})
                </h3>
                <div className="grid gap-3">
                  {pendingTeam.map(assignment => (
                    <AssessmentCard 
                      key={assignment.id} 
                      assignment={assignment} 
                      cycle={getCycle(assignment.cycleId)}
                    />
                  ))}
                </div>
              </div>
            )}
            
            {completedTeam.length > 0 && (
              <div>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Completed ({completedTeam.length})
                </h3>
                <div className="grid gap-3">
                  {completedTeam.map(assignment => (
                    <AssessmentCard 
                      key={assignment.id} 
                      assignment={assignment} 
                      cycle={getCycle(assignment.cycleId)}
                    />
                  ))}
                </div>
              </div>
            )}
            
            {pendingTeam.length === 0 && completedTeam.length === 0 && (
              <EmptyState 
                title="No Team Assessments"
                description="You don't have any team members to assess yet."
                icon={Users}
              />
            )}
          </>
        )}
      </TabsContent>

      <TabsContent value="received" className="space-y-6">
        {loadingReceived ? (
          <LoadingSkeleton />
        ) : submittedReceived.length > 0 ? (
          <div className="grid gap-3">
            {submittedReceived.map(assignment => (
              <AssessmentCard 
                key={assignment.id} 
                assignment={assignment} 
                cycle={getCycle(assignment.cycleId)}
                showAssessee={false}
              />
            ))}
          </div>
        ) : (
          <EmptyState 
            title="No Received Assessments"
            description="Assessments from owners will appear here after they submit their review."
            icon={MessageSquare}
          />
        )}
      </TabsContent>

      <TabsContent value="questions" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Question Setup</CardTitle>
            <CardDescription>
              Configure assessment questions for your department's career paths.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={() => navigate("/assessments/questions")}
              data-testid="button-manage-questions"
            >
              <Settings className="h-4 w-4 mr-2" />
              Manage Questions
            </Button>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}

function OwnerView({ userId }: { userId: string }) {
  const [, navigate] = useLocation();

  const { data: cycles, isLoading: loadingCycles } = useQuery<AssessmentCycleWithStats[]>({
    queryKey: ['/api/assessments/cycles'],
  });

  const { data: allAssignments, isLoading: loadingAssignments } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments'],
  });

  const activeCycles = cycles?.filter(c => c.status === "active") || [];
  const draftCycles = cycles?.filter(c => c.status === "draft") || [];
  const closedCycles = cycles?.filter(c => c.status === "closed") || [];

  const pendingAssignments = allAssignments?.filter(a => a.status === "pending" || a.status === "in_progress") || [];
  const completedAssignments = allAssignments?.filter(a => a.status === "submitted" || a.status === "discussed") || [];

  return (
    <Tabs defaultValue="cycles" className="w-full">
      <TabsList className="mb-6 flex-wrap">
        <TabsTrigger value="cycles" data-testid="tab-cycle-management">
          Cycle Management
        </TabsTrigger>
        <TabsTrigger value="questions" data-testid="tab-question-setup">
          Question Setup
        </TabsTrigger>
        <TabsTrigger value="all" data-testid="tab-all-assessments">
          All Assessments
          {pendingAssignments.length > 0 && (
            <Badge variant="secondary" className="ml-2 text-xs">{pendingAssignments.length}</Badge>
          )}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="cycles" className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Assessment Cycles</h3>
          <Button 
            onClick={() => navigate("/assessments/cycles/new")}
            data-testid="button-create-cycle"
          >
            <Plus className="h-4 w-4 mr-2" />
            Create Cycle
          </Button>
        </div>

        {loadingCycles ? (
          <LoadingSkeleton />
        ) : (
          <>
            {activeCycles.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-3">Active Cycles</h4>
                <div className="grid gap-3 md:grid-cols-2">
                  {activeCycles.map(cycle => (
                    <CycleCard key={cycle.id} cycle={cycle} />
                  ))}
                </div>
              </div>
            )}

            {draftCycles.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-3">Draft Cycles</h4>
                <div className="grid gap-3 md:grid-cols-2">
                  {draftCycles.map(cycle => (
                    <CycleCard key={cycle.id} cycle={cycle} />
                  ))}
                </div>
              </div>
            )}

            {closedCycles.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-3">Closed Cycles</h4>
                <div className="grid gap-3 md:grid-cols-2">
                  {closedCycles.map(cycle => (
                    <CycleCard key={cycle.id} cycle={cycle} />
                  ))}
                </div>
              </div>
            )}

            {cycles?.length === 0 && (
              <EmptyState 
                title="No Assessment Cycles"
                description="Create your first assessment cycle to start the review process."
                icon={Calendar}
              />
            )}
          </>
        )}
      </TabsContent>

      <TabsContent value="questions" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Question Setup</CardTitle>
            <CardDescription>
              Configure assessment questions for all departments and career paths.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Create question groups by department and career path. Questions can be configured to require 
              responses from both parties (self and assessor) or just the assessor.
            </p>
            <Button 
              onClick={() => navigate("/assessments/questions")}
              data-testid="button-manage-questions"
            >
              <Settings className="h-4 w-4 mr-2" />
              Manage Questions
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="all" className="space-y-6">
        {loadingAssignments ? (
          <LoadingSkeleton />
        ) : (
          <>
            {pendingAssignments.length > 0 && (
              <div>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  Pending ({pendingAssignments.length})
                </h3>
                <div className="grid gap-3">
                  {pendingAssignments.slice(0, 10).map(assignment => (
                    <AssessmentCard 
                      key={assignment.id} 
                      assignment={assignment} 
                      cycle={cycles?.find(c => c.id === assignment.cycleId)}
                    />
                  ))}
                  {pendingAssignments.length > 10 && (
                    <p className="text-sm text-muted-foreground text-center py-2">
                      And {pendingAssignments.length - 10} more...
                    </p>
                  )}
                </div>
              </div>
            )}
            
            {completedAssignments.length > 0 && (
              <div>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Completed ({completedAssignments.length})
                </h3>
                <div className="grid gap-3">
                  {completedAssignments.slice(0, 10).map(assignment => (
                    <AssessmentCard 
                      key={assignment.id} 
                      assignment={assignment} 
                      cycle={cycles?.find(c => c.id === assignment.cycleId)}
                    />
                  ))}
                  {completedAssignments.length > 10 && (
                    <p className="text-sm text-muted-foreground text-center py-2">
                      And {completedAssignments.length - 10} more...
                    </p>
                  )}
                </div>
              </div>
            )}
            
            {allAssignments?.length === 0 && (
              <EmptyState 
                title="No Assessments"
                description="Assessments will appear here once a cycle is activated and assignments are created."
                icon={ClipboardList}
              />
            )}
          </>
        )}
      </TabsContent>
    </Tabs>
  );
}

export default function AssessmentsPage() {
  const { user } = useAuth();

  if (!user) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <LoadingSkeleton />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="rounded-lg bg-primary/10 p-2">
            <ClipboardList className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Assessments</h1>
            <p className="text-muted-foreground">
              {user.role === "owner" 
                ? "Manage assessment cycles and review company-wide progress"
                : user.role === "manager"
                ? "Complete self-assessments and review your team"
                : "View and complete your performance assessments"
              }
            </p>
          </div>
        </div>

        {user.role === "owner" ? (
          <OwnerView userId={user.id} />
        ) : user.role === "manager" ? (
          <ManagerView userId={user.id} departmentId={user.departmentId || undefined} />
        ) : (
          <EmployeeView userId={user.id} />
        )}
      </motion.div>
    </div>
  );
}
