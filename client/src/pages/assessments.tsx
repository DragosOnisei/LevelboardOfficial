import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { 
  ClipboardList, Calendar, Users, Settings, CheckCircle, 
  Clock, MessageSquare, ChevronRight, Plus, FileText, Building2,
  CalendarIcon, Play, XCircle, Loader2, Trash2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format, isPast, isFuture, differenceInDays, addBusinessDays } from "date-fns";
import AssessmentQuestionsPage from "./assessment-questions";
import { cn } from "@/lib/utils";
import type { 
  AssessmentCycle, 
  AssessmentAssignment, 
  AssessmentCycleWithStats,
  User,
  Department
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
  assesseeDepartmentId?: string;
  assessorName: string;
  cycleName: string;
}

const createCycleSchema = z.object({
  name: z.string().min(1, "Cycle name is required").max(200, "Name must be 200 characters or less"),
  year: z.number().min(2020).max(2100),
  cycleType: z.enum(["mid_year", "end_of_year"]),
  kickoffDate: z.date({ required_error: "Kick-off date is required" }),
  selfAssessmentDeadline: z.date({ required_error: "Self-assessment deadline is required" }),
  managerAssessmentDeadline: z.date({ required_error: "Manager assessment deadline is required" }),
  discussionDeadline: z.date({ required_error: "Discussion deadline is required" }),
}).refine(
  (data) => data.kickoffDate < data.selfAssessmentDeadline,
  { message: "Self-assessment deadline must be after kick-off date", path: ["selfAssessmentDeadline"] }
).refine(
  (data) => data.selfAssessmentDeadline < data.managerAssessmentDeadline,
  { message: "Manager assessment deadline must be after self-assessment deadline", path: ["managerAssessmentDeadline"] }
).refine(
  (data) => data.managerAssessmentDeadline < data.discussionDeadline,
  { message: "Discussion deadline must be after manager assessment deadline", path: ["discussionDeadline"] }
);

type CreateCycleFormData = z.infer<typeof createCycleSchema>;

function DatePickerField({ 
  value, 
  onChange, 
  placeholder = "Pick a date",
  disabled = false 
}: { 
  value?: Date; 
  onChange: (date: Date | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal",
            !value && "text-muted-foreground"
          )}
          disabled={disabled}
          data-testid="date-picker-trigger"
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {value ? format(value, "PPP") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <CalendarComponent
          mode="single"
          selected={value}
          onSelect={(date) => {
            onChange(date);
            setOpen(false);
          }}
          defaultMonth={value}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}

function CreateCycleDialog({ 
  open, 
  onOpenChange,
  userId 
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void;
  userId: string;
}) {
  const { toast } = useToast();
  const currentYear = new Date().getFullYear();
  
  const form = useForm<CreateCycleFormData>({
    resolver: zodResolver(createCycleSchema),
    defaultValues: {
      name: "",
      year: currentYear,
      cycleType: "mid_year",
      kickoffDate: undefined,
      selfAssessmentDeadline: undefined,
      managerAssessmentDeadline: undefined,
      discussionDeadline: undefined,
    },
  });

  const createCycleMutation = useMutation({
    mutationFn: async (data: CreateCycleFormData) => {
      const response = await apiRequest("POST", "/api/assessments/cycles", {
        name: data.name,
        year: data.year,
        cycleType: data.cycleType,
        kickoffDate: data.kickoffDate.toISOString(),
        selfAssessmentDeadline: data.selfAssessmentDeadline.toISOString(),
        managerAssessmentDeadline: data.managerAssessmentDeadline.toISOString(),
        discussionDeadline: data.discussionDeadline.toISOString(),
        createdBy: userId,
        status: "draft",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/cycles"] });
      toast({
        title: "Cycle Created",
        description: "Your assessment cycle has been created as a draft.",
      });
      form.reset();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create assessment cycle",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: CreateCycleFormData) => {
    createCycleMutation.mutate(data);
  };

  const yearOptions = Array.from({ length: 10 }, (_, i) => currentYear - 2 + i);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Assessment Cycle</DialogTitle>
          <DialogDescription>
            Set up a new performance review cycle with custom deadlines.
          </DialogDescription>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cycle Name</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="e.g., Mid Year Performance Review - 2025 Q1/Q2" 
                      {...field} 
                      data-testid="input-cycle-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="year"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Year</FormLabel>
                    <Select 
                      value={String(field.value)} 
                      onValueChange={(v) => field.onChange(Number(v))}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-year">
                          <SelectValue placeholder="Select year" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {yearOptions.map((year) => (
                          <SelectItem key={year} value={String(year)}>
                            {year}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="cycleType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cycle Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger data-testid="select-cycle-type">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="mid_year">Mid-Year Review</SelectItem>
                        <SelectItem value="end_of_year">End-of-Year Review</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="space-y-4 pt-2">
              <h4 className="text-sm font-medium">Key Dates</h4>
              
              <FormField
                control={form.control}
                name="kickoffDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kick-off Date</FormLabel>
                    <FormControl>
                      <DatePickerField
                        value={field.value}
                        onChange={(date) => {
                          field.onChange(date);
                          if (date) {
                            form.setValue("selfAssessmentDeadline", addBusinessDays(date, 5));
                            form.setValue("managerAssessmentDeadline", addBusinessDays(date, 10));
                            form.setValue("discussionDeadline", addBusinessDays(date, 15));
                          }
                        }}
                        placeholder="When review cycle starts"
                      />
                    </FormControl>
                    <FormDescription>When the review cycle officially begins</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="selfAssessmentDeadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Self-Assessment Deadline</FormLabel>
                    <FormControl>
                      <DatePickerField
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Self-assessment due date"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="managerAssessmentDeadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Manager Assessment Deadline</FormLabel>
                    <FormControl>
                      <DatePickerField
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Manager assessment due date"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="discussionDeadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Discussion Deadline</FormLabel>
                    <FormControl>
                      <DatePickerField
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Final discussions due date"
                      />
                    </FormControl>
                    <FormDescription>When all 1:1 discussions should be completed</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter className="pt-4">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => onOpenChange(false)}
                disabled={createCycleMutation.isPending}
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createCycleMutation.isPending}
                data-testid="button-submit-cycle"
              >
                {createCycleMutation.isPending && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Create Cycle
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function AssessmentCard({ 
  assignment, 
  cycle,
  showAssessee = true,
  fromTab
}: { 
  assignment: AssessmentAssignmentWithDetails; 
  cycle?: AssessmentCycle;
  showAssessee?: boolean;
  fromTab?: string;
}) {
  const [, navigate] = useLocation();
  
  const dueDate = assignment.isSelfAssessment 
    ? cycle?.selfAssessmentDeadline 
    : cycle?.managerAssessmentDeadline;
  
  const isOverdue = dueDate && isPast(new Date(dueDate)) && assignment.status === "pending";
  const daysUntilDue = dueDate ? differenceInDays(new Date(dueDate), new Date()) : null;
  
  const displayTitle = showAssessee 
    ? assignment.assesseeName 
    : (cycle?.name || assignment.cycleName || "Assessment");
  
  const navigationUrl = fromTab 
    ? `/assessments/${assignment.id}?from=${fromTab}` 
    : `/assessments/${assignment.id}`;
  
  return (
    <Card 
      className="hover-elevate cursor-pointer transition-all"
      onClick={() => navigate(navigationUrl)}
      data-testid={`assessment-card-${assignment.id}`}
    >
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-4">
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
            <p className="font-medium truncate">
              {displayTitle}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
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
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CycleCard({ 
  cycle,
  onActivate,
  onClose,
  onDelete,
  onGenerateAssignments,
  isActivating,
  isClosing,
  isDeleting,
  isGenerating
}: { 
  cycle: AssessmentCycleWithStats;
  onActivate?: (cycleId: string) => void;
  onClose?: (cycleId: string) => void;
  onDelete?: (cycleId: string) => void;
  onGenerateAssignments?: (cycleId: string) => void;
  isActivating?: boolean;
  isClosing?: boolean;
  isDeleting?: boolean;
  isGenerating?: boolean;
}) {
  const selfDeadline = new Date(cycle.selfAssessmentDeadline);
  const managerDeadline = new Date(cycle.managerAssessmentDeadline);
  const kickoffDate = cycle.kickoffDate ? new Date(cycle.kickoffDate) : null;
  const discussionDeadline = cycle.discussionDeadline ? new Date(cycle.discussionDeadline) : null;
  
  const progress = cycle.totalAssignments > 0 
    ? Math.round((cycle.completedAssignments / cycle.totalAssignments) * 100)
    : 0;
  
  return (
    <Card data-testid={`cycle-card-${cycle.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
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
          {kickoffDate && (
            <div className="flex justify-between text-muted-foreground">
              <span>Kick-off Date</span>
              <span>{format(kickoffDate, "MMM d, yyyy")}</span>
            </div>
          )}
          <div className="flex justify-between text-muted-foreground">
            <span>Self-Assessment Deadline</span>
            <span className={isPast(selfDeadline) && cycle.status === "active" ? "text-red-500" : ""}>
              {format(selfDeadline, "MMM d, yyyy")}
            </span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Manager Assessment Deadline</span>
            <span className={isPast(managerDeadline) && cycle.status === "active" ? "text-red-500" : ""}>
              {format(managerDeadline, "MMM d, yyyy")}
            </span>
          </div>
          {discussionDeadline && (
            <div className="flex justify-between text-muted-foreground">
              <span>Discussion Deadline</span>
              <span className={isPast(discussionDeadline) && cycle.status === "active" ? "text-red-500" : ""}>
                {format(discussionDeadline, "MMM d, yyyy")}
              </span>
            </div>
          )}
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

        {(cycle.status === "draft" || cycle.status === "active" || cycle.status === "closed") && (
          <div className="flex gap-2 mt-4">
            {cycle.status === "draft" && onActivate && (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onActivate(cycle.id);
                }}
                disabled={isActivating}
                data-testid={`button-activate-cycle-${cycle.id}`}
              >
                {isActivating ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                Activate
              </Button>
            )}
            {cycle.status === "active" && onGenerateAssignments && (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onGenerateAssignments(cycle.id);
                }}
                disabled={isGenerating}
                data-testid={`button-generate-assignments-${cycle.id}`}
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Users className="h-4 w-4 mr-2" />
                )}
                Manually Push Assignments
              </Button>
            )}
            {cycle.status === "active" && onClose && (
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(cycle.id);
                }}
                disabled={isClosing}
                data-testid={`button-close-cycle-${cycle.id}`}
              >
                {isClosing ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4 mr-2" />
                )}
                Close Cycle
              </Button>
            )}
            {cycle.status === "closed" && onDelete && (
              <Button
                size="sm"
                variant="destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(cycle.id);
                }}
                disabled={isDeleting}
                data-testid={`button-delete-cycle-${cycle.id}`}
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4 mr-2" />
                )}
                Delete
              </Button>
            )}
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
    queryKey: ['/api/assessments/assignments', 'self', userId],
    queryFn: async () => {
      const res = await fetch(`/api/assessments/assignments?assesseeId=${userId}&isSelfAssessment=true`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch self assignments');
      return res.json();
    },
  });

  const { data: receivedAssignments, isLoading: loadingReceived } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments', 'received', userId],
    queryFn: async () => {
      const res = await fetch(`/api/assessments/assignments?assesseeId=${userId}&isSelfAssessment=false`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch received assignments');
      return res.json();
    },
  });

  const { data: cycles } = useQuery<AssessmentCycle[]>({
    queryKey: ['/api/assessments/cycles'],
  });

  const getCycle = (cycleId: string) => cycles?.find(c => c.id === cycleId);

  const pendingSelf = selfAssignments?.filter(a => a.status === "pending" || a.status === "in_progress") || [];
  const completedSelf = selfAssignments?.filter(a => a.status === "submitted" || a.status === "discussed") || [];
  const completedReceived = receivedAssignments?.filter(a => a.status === "submitted" || a.status === "discussed") || [];

  return (
    <Tabs defaultValue="pending" className="w-full">
      <TabsList className="mb-6">
        <TabsTrigger value="pending" data-testid="tab-pending-assessments">
          Pending Assessments
          {pendingSelf.length > 0 && (
            <Badge variant="secondary" className="ml-2 text-xs">{pendingSelf.length}</Badge>
          )}
        </TabsTrigger>
        <TabsTrigger value="completed" data-testid="tab-completed-assessments">
          Completed Assessments
        </TabsTrigger>
      </TabsList>

      <TabsContent value="pending" className="space-y-6">
        {loadingSelf ? (
          <LoadingSkeleton />
        ) : pendingSelf.length > 0 ? (
          <div>
            <h3 className="font-medium mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-500" />
              To Complete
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
        ) : (
          <EmptyState 
            title="No Pending Assessments"
            description="You don't have any assessments to complete right now. Check back when a new assessment cycle begins."
            icon={FileText}
          />
        )}
      </TabsContent>

      <TabsContent value="completed" className="space-y-6">
        {loadingSelf || loadingReceived ? (
          <LoadingSkeleton />
        ) : (
          <>
            {/* Show completed assessments as single combined items when manager has submitted */}
            {completedReceived.length > 0 && (
              <div>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Completed Assessments
                </h3>
                <div className="grid gap-3">
                  {completedReceived.map(assignment => (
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

            {/* Show self-assessments waiting for manager review */}
            {completedSelf.filter(self => 
              !completedReceived.some(rec => rec.cycleId === self.cycleId)
            ).length > 0 && (
              <div>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  Awaiting Manager Review
                </h3>
                <div className="grid gap-3">
                  {completedSelf
                    .filter(self => !completedReceived.some(rec => rec.cycleId === self.cycleId))
                    .map(assignment => (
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
            
            {completedSelf.length === 0 && completedReceived.length === 0 && (
              <EmptyState 
                title="No Completed Assessments"
                description="Your completed assessments and manager reviews will appear here."
                icon={CheckCircle}
              />
            )}
          </>
        )}
      </TabsContent>
    </Tabs>
  );
}

function ManagerView({ userId, departmentId }: { userId: string; departmentId?: string }) {
  const [, navigate] = useLocation();
  
  // Read tab from URL query parameters
  const urlParams = new URLSearchParams(window.location.search);
  const tabFromUrl = urlParams.get('tab');
  const validTabs = ['self', 'team', 'received', 'questions'];
  const initialTab = tabFromUrl && validTabs.includes(tabFromUrl) ? tabFromUrl : 'self';
  const [activeTab, setActiveTab] = useState(initialTab);

  const { data: selfAssignments, isLoading: loadingSelf } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments', 'self', userId],
    queryFn: async () => {
      const res = await fetch(`/api/assessments/assignments?assesseeId=${userId}&isSelfAssessment=true`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch self assignments');
      return res.json();
    },
  });

  const { data: teamAssignments, isLoading: loadingTeam } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments', 'team', userId],
    queryFn: async () => {
      const res = await fetch(`/api/assessments/assignments?assessorId=${userId}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch team assignments');
      return res.json();
    },
  });

  const { data: receivedAssignments, isLoading: loadingReceived } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments', 'received', userId],
    queryFn: async () => {
      const res = await fetch(`/api/assessments/assignments?assesseeId=${userId}&isSelfAssessment=false`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch received assignments');
      return res.json();
    },
  });

  const { data: questionGroups } = useQuery({
    queryKey: ['/api/assessments/question-groups', departmentId || 'all'],
    queryFn: async () => {
      const url = departmentId 
        ? `/api/assessments/question-groups?departmentId=${departmentId}`
        : '/api/assessments/question-groups';
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch question groups');
      return res.json();
    },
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
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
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
        <AssessmentQuestionsPage />
      </TabsContent>
    </Tabs>
  );
}

function OwnerView({ userId }: { userId: string }) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [activatingCycleId, setActivatingCycleId] = useState<string | null>(null);
  const [closingCycleId, setClosingCycleId] = useState<string | null>(null);
  const [deletingCycleId, setDeletingCycleId] = useState<string | null>(null);
  const [cycleToDelete, setCycleToDelete] = useState<string | null>(null);
  const [generatingCycleId, setGeneratingCycleId] = useState<string | null>(null);
  
  // Read tab from URL query parameter
  const searchParams = new URLSearchParams(window.location.search);
  const initialTab = searchParams.get("tab") || "cycles";
  const [activeTab, setActiveTab] = useState(initialTab);
  
  // Filters for All Assessments tab
  const [filterCycleId, setFilterCycleId] = useState<string>("");
  const [filterDepartmentId, setFilterDepartmentId] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");

  const { data: cycles, isLoading: loadingCycles } = useQuery<AssessmentCycleWithStats[]>({
    queryKey: ['/api/assessments/cycles'],
  });

  const { data: allAssignments, isLoading: loadingAssignments } = useQuery<AssessmentAssignmentWithDetails[]>({
    queryKey: ['/api/assessments/assignments'],
  });
  
  const { data: departments = [], isLoading: loadingDepartments } = useQuery<Department[]>({
    queryKey: ['/api/departments'],
  });

  const activateCycleMutation = useMutation({
    mutationFn: async (cycleId: string) => {
      const response = await apiRequest("POST", `/api/assessments/cycles/${cycleId}/activate`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/cycles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/assignments"] });
      toast({
        title: "Cycle Activated",
        description: "The assessment cycle is now active and notifications have been sent.",
      });
      setActivatingCycleId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to activate cycle",
        variant: "destructive",
      });
      setActivatingCycleId(null);
    },
  });

  const closeCycleMutation = useMutation({
    mutationFn: async (cycleId: string) => {
      const response = await apiRequest("POST", `/api/assessments/cycles/${cycleId}/close`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/cycles"] });
      toast({
        title: "Cycle Closed",
        description: "The assessment cycle has been closed.",
      });
      setClosingCycleId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to close cycle",
        variant: "destructive",
      });
      setClosingCycleId(null);
    },
  });

  const handleActivate = (cycleId: string) => {
    setActivatingCycleId(cycleId);
    activateCycleMutation.mutate(cycleId);
  };

  const handleClose = (cycleId: string) => {
    setClosingCycleId(cycleId);
    closeCycleMutation.mutate(cycleId);
  };

  const generateAssignmentsMutation = useMutation({
    mutationFn: async (cycleId: string) => {
      const response = await apiRequest("POST", `/api/assessments/cycles/${cycleId}/generate-assignments`);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/cycles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/assignments"] });
      toast({
        title: "Assignments Generated",
        description: `Created ${data.createdCount} assignments and sent ${data.notificationCount} notifications.`,
      });
      setGeneratingCycleId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate assignments",
        variant: "destructive",
      });
      setGeneratingCycleId(null);
    },
  });

  const handleGenerateAssignments = (cycleId: string) => {
    setGeneratingCycleId(cycleId);
    generateAssignmentsMutation.mutate(cycleId);
  };

  const deleteCycleMutation = useMutation({
    mutationFn: async (cycleId: string) => {
      await apiRequest("DELETE", `/api/assessments/cycles/${cycleId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/cycles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/assignments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/question-groups"] });
      toast({
        title: "Cycle Deleted",
        description: "The assessment cycle has been deleted.",
      });
      setDeletingCycleId(null);
      setCycleToDelete(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete cycle",
        variant: "destructive",
      });
      setDeletingCycleId(null);
    },
  });

  const handleDelete = (cycleId: string) => {
    setCycleToDelete(cycleId);
  };

  const confirmDelete = () => {
    if (cycleToDelete) {
      setDeletingCycleId(cycleToDelete);
      deleteCycleMutation.mutate(cycleToDelete);
    }
  };

  const activeCycles = cycles?.filter(c => c.status === "active") || [];
  const draftCycles = cycles?.filter(c => c.status === "draft") || [];
  const closedCycles = cycles?.filter(c => c.status === "closed") || [];

  // Filter to only show manager assessments (not self-assessments) to avoid duplicates
  const managerAssignments = allAssignments?.filter(a => !a.isSelfAssessment) || [];
  
  // Apply filters
  const filteredAssignments = managerAssignments.filter(a => {
    if (filterCycleId && a.cycleId !== filterCycleId) return false;
    if (filterDepartmentId && a.assesseeDepartmentId !== filterDepartmentId) return false;
    if (filterStatus) {
      const isPending = a.status === "pending" || a.status === "in_progress";
      const isCompleted = a.status === "submitted" || a.status === "discussed";
      if (filterStatus === "pending" && !isPending) return false;
      if (filterStatus === "completed" && !isCompleted) return false;
    }
    return true;
  });
  
  const pendingAssignments = filteredAssignments.filter(a => a.status === "pending" || a.status === "in_progress");
  const completedAssignments = filteredAssignments.filter(a => a.status === "submitted" || a.status === "discussed");
  
  // Group by cycle for organized display
  const groupByCycle = (assignments: typeof filteredAssignments) => {
    const grouped = new Map<string, typeof filteredAssignments>();
    assignments.forEach(a => {
      const cycleId = a.cycleId;
      if (!grouped.has(cycleId)) {
        grouped.set(cycleId, []);
      }
      grouped.get(cycleId)!.push(a);
    });
    return grouped;
  };
  
  const pendingByCycle = groupByCycle(pendingAssignments);
  const completedByCycle = groupByCycle(completedAssignments);

  return (
    <>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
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
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl font-bold" data-testid="text-cycle-management-title">
                Assessment Cycle Management
              </h1>
              <p className="text-muted-foreground mt-1">
                Create and manage assessment review cycles for your organization
              </p>
            </div>
            <Button 
              onClick={() => setIsCreateDialogOpen(true)}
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
                      <CycleCard 
                        key={cycle.id} 
                        cycle={cycle}
                        onClose={handleClose}
                        isClosing={closingCycleId === cycle.id}
                        onGenerateAssignments={handleGenerateAssignments}
                        isGenerating={generatingCycleId === cycle.id}
                      />
                    ))}
                  </div>
                </div>
              )}

              {draftCycles.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-3">Draft Cycles</h4>
                  <div className="grid gap-3 md:grid-cols-2">
                    {draftCycles.map(cycle => (
                      <CycleCard 
                        key={cycle.id} 
                        cycle={cycle}
                        onActivate={handleActivate}
                        isActivating={activatingCycleId === cycle.id}
                      />
                    ))}
                  </div>
                </div>
              )}

              {closedCycles.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-3">Closed Cycles</h4>
                  <div className="grid gap-3 md:grid-cols-2">
                    {closedCycles.map(cycle => (
                      <CycleCard 
                        key={cycle.id} 
                        cycle={cycle}
                        onDelete={handleDelete}
                        isDeleting={deletingCycleId === cycle.id}
                      />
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
          <AssessmentQuestionsPage />
        </TabsContent>

        <TabsContent value="all" className="space-y-6">
          {/* Filters */}
          <Card>
            <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Assessment Cycle</label>
                  <Select value={filterCycleId || "__all__"} onValueChange={(val) => setFilterCycleId(val === "__all__" ? "" : val)}>
                    <SelectTrigger data-testid="select-filter-cycle">
                      <SelectValue placeholder="All Cycles" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All Cycles</SelectItem>
                      {cycles?.map((cycle) => (
                        <SelectItem key={cycle.id} value={cycle.id}>
                          {cycle.name} ({cycle.year})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium mb-1.5 block">Department</label>
                  <Select value={filterDepartmentId || "__all__"} onValueChange={(val) => setFilterDepartmentId(val === "__all__" ? "" : val)}>
                    <SelectTrigger data-testid="select-filter-department">
                      <SelectValue placeholder="All Departments" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All Departments</SelectItem>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium mb-1.5 block">Status</label>
                  <Select value={filterStatus || "__all__"} onValueChange={(val) => setFilterStatus(val === "__all__" ? "" : val)}>
                    <SelectTrigger data-testid="select-filter-status">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All Statuses</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {loadingAssignments || loadingDepartments ? (
            <LoadingSkeleton />
          ) : (
            <>
              {pendingAssignments.length > 0 && (
                <div className="space-y-4">
                  <h3 className="font-medium flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-500" />
                    Pending ({pendingAssignments.length})
                  </h3>
                  {Array.from(pendingByCycle.entries()).map(([cycleId, assignments]) => {
                    const cycle = cycles?.find(c => c.id === cycleId);
                    return (
                      <div key={cycleId} className="space-y-2">
                        <h4 className="text-sm font-medium text-muted-foreground">
                          {cycle?.name || "Unknown Cycle"}
                        </h4>
                        <div className="grid gap-2">
                          {assignments.map(assignment => (
                            <AssessmentCard 
                              key={assignment.id} 
                              assignment={assignment} 
                              cycle={cycle}
                              fromTab="all"
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              
              {completedAssignments.length > 0 && (
                <div className="space-y-4">
                  <h3 className="font-medium flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    Completed ({completedAssignments.length})
                  </h3>
                  {Array.from(completedByCycle.entries()).map(([cycleId, assignments]) => {
                    const cycle = cycles?.find(c => c.id === cycleId);
                    return (
                      <div key={cycleId} className="space-y-2">
                        <h4 className="text-sm font-medium text-muted-foreground">
                          {cycle?.name || "Unknown Cycle"}
                        </h4>
                        <div className="grid gap-2">
                          {assignments.map(assignment => (
                            <AssessmentCard 
                              key={assignment.id} 
                              assignment={assignment} 
                              cycle={cycle}
                              fromTab="all"
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              
              {managerAssignments.length === 0 && (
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

      <CreateCycleDialog 
        open={isCreateDialogOpen} 
        onOpenChange={setIsCreateDialogOpen}
        userId={userId}
      />

      <AlertDialog open={!!cycleToDelete} onOpenChange={(open) => !open && setCycleToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Assessment Cycle</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this assessment cycle? This will also delete all associated question groups, questions, assignments, and answers. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              data-testid="button-confirm-delete-cycle"
            >
              {deleteCycleMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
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
