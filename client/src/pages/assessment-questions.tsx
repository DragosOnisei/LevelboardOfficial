import { useState, useEffect } from "react";
import { useQuery, useMutation, keepPreviousData } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { 
  ClipboardList, Plus, ChevronDown, ChevronRight, Trash2, 
  Copy, Loader2, ArrowUp, ArrowDown, Settings2, Building2,
  Briefcase, Users, User
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { 
  AssessmentCycle, 
  AssessmentQuestionGroup,
  AssessmentQuestion,
  Department,
  CareerTemplate
} from "@shared/schema";

interface QuestionGroupWithDetails extends AssessmentQuestionGroup {
  departmentName?: string;
  careerPathName?: string;
  questionsCount?: number;
}

const createGroupSchema = z.object({
  cycleId: z.string().min(1, "Cycle is required"),
  departmentId: z.string().optional(),
  careerPathId: z.string().optional(),
  targetRole: z.enum(["staff", "manager"]),
});

type CreateGroupFormData = z.infer<typeof createGroupSchema>;

const createQuestionSchema = z.object({
  groupId: z.string().min(1),
  questionText: z.string().min(1, "Question text is required"),
  responseType: z.enum(["both_parties", "assessor_only"]),
  category: z.string().optional(),
  sortOrder: z.number().default(0),
  isActive: z.boolean().default(true),
});

type CreateQuestionFormData = z.infer<typeof createQuestionSchema>;

function CreateGroupDialog({
  open,
  onOpenChange,
  cycles,
  departments,
  careerPaths,
  userRole,
  userDepartmentId,
  selectedCycleId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cycles: AssessmentCycle[];
  departments: Department[];
  careerPaths: CareerTemplate[];
  userRole: string;
  userDepartmentId?: string | null;
  selectedCycleId?: string;
}) {
  const { toast } = useToast();

  const form = useForm<CreateGroupFormData>({
    resolver: zodResolver(createGroupSchema),
    defaultValues: {
      cycleId: selectedCycleId || "",
      departmentId: userRole === "manager" ? (userDepartmentId || "") : "",
      careerPathId: "",
      targetRole: "staff",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateGroupFormData) => {
      const response = await apiRequest("POST", "/api/assessments/question-groups", {
        cycleId: data.cycleId,
        departmentId: data.departmentId || null,
        careerPathId: data.careerPathId || null,
        targetRole: data.targetRole,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/question-groups"] });
      toast({
        title: "Question Group Created",
        description: "Your question group has been created successfully.",
      });
      form.reset();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create question group",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: CreateGroupFormData) => {
    createMutation.mutate(data);
  };

  const filteredDepartments = userRole === "manager" && userDepartmentId
    ? departments.filter(d => d.id === userDepartmentId)
    : departments;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create Question Group</DialogTitle>
          <DialogDescription>
            Create a new question group for a specific cycle and department.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="cycleId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Assessment Cycle</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger data-testid="select-group-cycle">
                        <SelectValue placeholder="Select cycle" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {cycles.map((cycle) => (
                        <SelectItem key={cycle.id} value={cycle.id}>
                          {cycle.name} ({cycle.year})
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
              name="departmentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Department (Optional)</FormLabel>
                  <Select value={field.value || "__all__"} onValueChange={(val) => field.onChange(val === "__all__" ? "" : val)}>
                    <FormControl>
                      <SelectTrigger data-testid="select-group-department">
                        <SelectValue placeholder="All Departments" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__all__">All Departments</SelectItem>
                      {filteredDepartments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Leave empty to apply to all departments
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="careerPathId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Career Path (Optional)</FormLabel>
                  <Select value={field.value || "__all__"} onValueChange={(val) => field.onChange(val === "__all__" ? "" : val)}>
                    <FormControl>
                      <SelectTrigger data-testid="select-group-career-path">
                        <SelectValue placeholder="All Career Paths" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__all__">All Career Paths</SelectItem>
                      {careerPaths.map((path) => (
                        <SelectItem key={path.id} value={path.id}>
                          {path.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Narrow down to a specific career path
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="targetRole"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Target Role</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger data-testid="select-group-target-role">
                        <SelectValue placeholder="Select target role" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="staff">Staff</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Who is being assessed with these questions
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={createMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                data-testid="button-submit-group"
              >
                {createMutation.isPending && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                Create Group
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function CopyQuestionsDialog({
  open,
  onOpenChange,
  targetGroupId,
  cycles,
  currentCycleId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetGroupId: string;
  cycles: AssessmentCycle[];
  currentCycleId: string;
}) {
  const { toast } = useToast();
  const [selectedCycleId, setSelectedCycleId] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");

  const previousCycles = cycles.filter(c => c.id !== currentCycleId);

  const { data: sourceGroups = [], isLoading: loadingGroups } = useQuery<AssessmentQuestionGroup[]>({
    queryKey: ["/api/assessments/question-groups", { cycleId: selectedCycleId }],
    enabled: !!selectedCycleId,
  });

  const copyMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(
        "POST",
        `/api/assessments/question-groups/${selectedGroupId}/copy`,
        { targetGroupId }
      );
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/questions"] });
      toast({
        title: "Questions Copied",
        description: "Questions have been copied successfully.",
      });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to copy questions",
        variant: "destructive",
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Copy Questions from Previous Cycle</DialogTitle>
          <DialogDescription>
            Select a question group from a previous cycle to copy its questions.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium">Select Cycle</label>
            <Select value={selectedCycleId} onValueChange={(v) => {
              setSelectedCycleId(v);
              setSelectedGroupId("");
            }}>
              <SelectTrigger className="mt-1.5" data-testid="select-copy-cycle">
                <SelectValue placeholder="Select a previous cycle" />
              </SelectTrigger>
              <SelectContent>
                {previousCycles.map((cycle) => (
                  <SelectItem key={cycle.id} value={cycle.id}>
                    {cycle.name} ({cycle.year})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedCycleId && (
            <div>
              <label className="text-sm font-medium">Select Question Group</label>
              {loadingGroups ? (
                <Skeleton className="h-10 w-full mt-1.5" />
              ) : sourceGroups.length === 0 ? (
                <p className="text-sm text-muted-foreground mt-1.5">
                  No question groups found in this cycle.
                </p>
              ) : (
                <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
                  <SelectTrigger className="mt-1.5" data-testid="select-copy-group">
                    <SelectValue placeholder="Select a group" />
                  </SelectTrigger>
                  <SelectContent>
                    {sourceGroups.map((group) => (
                      <SelectItem key={group.id} value={group.id}>
                        {group.targetRole === "staff" ? "Staff" : "Manager"} Questions
                        {group.departmentId ? " (Dept specific)" : " (All depts)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={copyMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={() => copyMutation.mutate()}
            disabled={!selectedGroupId || copyMutation.isPending}
            data-testid="button-confirm-copy"
          >
            {copyMutation.isPending && (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            )}
            Copy Questions
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function QuestionItem({
  question,
  onUpdate,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}: {
  question: AssessmentQuestion;
  onUpdate: (id: string, data: Partial<AssessmentQuestion>) => void;
  onDelete: (id: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(question.questionText);
  const [editCategory, setEditCategory] = useState(question.category || "");
  const [editResponseType, setEditResponseType] = useState(question.responseType);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleSave = () => {
    onUpdate(question.id, {
      questionText: editText,
      category: editCategory || null,
      responseType: editResponseType,
    });
    setIsEditing(false);
  };

  return (
    <>
      <div className="flex items-start gap-3 p-3 rounded-md border bg-background">
        <div className="flex flex-col gap-1 shrink-0">
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6"
            disabled={isFirst}
            onClick={onMoveUp}
            data-testid={`button-move-up-${question.id}`}
          >
            <ArrowUp className="h-3 w-3" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6"
            disabled={isLast}
            onClick={onMoveDown}
            data-testid={`button-move-down-${question.id}`}
          >
            <ArrowDown className="h-3 w-3" />
          </Button>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          {isEditing ? (
            <div className="space-y-3">
              <Textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                className="min-h-[80px]"
                data-testid={`input-edit-question-${question.id}`}
              />
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground">Category</label>
                  <Input
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    placeholder="e.g., Communication"
                    className="mt-1"
                    data-testid={`input-edit-category-${question.id}`}
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground">Response Type</label>
                  <Select value={editResponseType} onValueChange={setEditResponseType}>
                    <SelectTrigger className="mt-1" data-testid={`select-edit-response-${question.id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="both_parties">Both parties answer</SelectItem>
                      <SelectItem value="assessor_only">Assessor only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave} data-testid={`button-save-question-${question.id}`}>
                  Save
                </Button>
                <Button size="sm" variant="outline" onClick={() => setIsEditing(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <>
              <p 
                className="text-sm cursor-pointer hover:text-primary"
                onClick={() => setIsEditing(true)}
                data-testid={`text-question-${question.id}`}
              >
                {question.questionText}
              </p>
              <div className="flex gap-2 flex-wrap">
                <Badge variant="secondary" className="text-xs">
                  {question.responseType === "both_parties" ? "Both parties" : "Assessor only"}
                </Badge>
                {question.category && (
                  <Badge variant="outline" className="text-xs">
                    {question.category}
                  </Badge>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex gap-1 shrink-0">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setShowDeleteConfirm(true)}
            data-testid={`button-delete-question-${question.id}`}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Question</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this question? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => onDelete(question.id)}
              data-testid={`button-confirm-delete-${question.id}`}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function QuestionGroupCard({
  group,
  departments,
  careerPaths,
  cycles,
  currentCycleId,
}: {
  group: AssessmentQuestionGroup;
  departments: Department[];
  careerPaths: CareerTemplate[];
  cycles: AssessmentCycle[];
  currentCycleId: string;
}) {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [showCopyDialog, setShowCopyDialog] = useState(false);
  const [showDeleteGroupConfirm, setShowDeleteGroupConfirm] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newQuestionCategory, setNewQuestionCategory] = useState("");
  const [newQuestionType, setNewQuestionType] = useState<"both_parties" | "assessor_only">("both_parties");

  const department = departments.find(d => d.id === group.departmentId);
  const careerPath = careerPaths.find(p => p.id === group.careerPathId);

  const { data: questions = [], isLoading: loadingQuestions } = useQuery<AssessmentQuestion[]>({
    queryKey: ["/api/assessments/questions", group.id],
    queryFn: async () => {
      const response = await fetch(`/api/assessments/questions?groupId=${group.id}`, { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch questions");
      return response.json();
    },
  });

  const createQuestionMutation = useMutation({
    mutationFn: async (data: CreateQuestionFormData) => {
      const response = await apiRequest("POST", "/api/assessments/questions", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/questions", group.id] });
      setNewQuestionText("");
      setNewQuestionCategory("");
      setNewQuestionType("both_parties");
      toast({
        title: "Question Added",
        description: "The question has been added successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add question",
        variant: "destructive",
      });
    },
  });

  const updateQuestionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AssessmentQuestion> }) => {
      const response = await apiRequest("PATCH", `/api/assessments/questions/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/questions", group.id] });
      toast({
        title: "Question Updated",
        description: "The question has been updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update question",
        variant: "destructive",
      });
    },
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/assessments/questions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/questions", group.id] });
      toast({
        title: "Question Deleted",
        description: "The question has been removed.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete question",
        variant: "destructive",
      });
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/assessments/question-groups/${group.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments/question-groups"] });
      toast({
        title: "Question Group Deleted",
        description: "The question group has been removed.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete question group",
        variant: "destructive",
      });
    },
  });

  const handleAddQuestion = () => {
    if (!newQuestionText.trim()) return;
    
    const maxSortOrder = questions.length > 0 
      ? Math.max(...questions.map(q => q.sortOrder)) 
      : -1;

    createQuestionMutation.mutate({
      groupId: group.id,
      questionText: newQuestionText,
      responseType: newQuestionType,
      category: newQuestionCategory || undefined,
      sortOrder: maxSortOrder + 1,
      isActive: true,
    });
  };

  const handleMoveQuestion = (questionId: string, direction: "up" | "down") => {
    const sortedQuestions = [...questions].sort((a, b) => a.sortOrder - b.sortOrder);
    const currentIndex = sortedQuestions.findIndex(q => q.id === questionId);
    
    if (direction === "up" && currentIndex > 0) {
      const prevQuestion = sortedQuestions[currentIndex - 1];
      const currentQuestion = sortedQuestions[currentIndex];
      updateQuestionMutation.mutate({ id: currentQuestion.id, data: { sortOrder: prevQuestion.sortOrder } });
      updateQuestionMutation.mutate({ id: prevQuestion.id, data: { sortOrder: currentQuestion.sortOrder } });
    } else if (direction === "down" && currentIndex < sortedQuestions.length - 1) {
      const nextQuestion = sortedQuestions[currentIndex + 1];
      const currentQuestion = sortedQuestions[currentIndex];
      updateQuestionMutation.mutate({ id: currentQuestion.id, data: { sortOrder: nextQuestion.sortOrder } });
      updateQuestionMutation.mutate({ id: nextQuestion.id, data: { sortOrder: currentQuestion.sortOrder } });
    }
  };

  const sortedQuestions = [...questions].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <>
      <Card data-testid={`group-card-${group.id}`}>
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover-elevate">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {isOpen ? (
                    <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="text-base">
                        {group.targetRole === "staff" ? "Staff" : "Manager"} Assessment Questions
                      </CardTitle>
                      <Badge variant="secondary">
                        {loadingQuestions ? "..." : `${questions.length} question${questions.length !== 1 ? "s" : ""}`}
                      </Badge>
                    </div>
                    <CardDescription className="mt-1 flex items-center gap-2 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3 w-3" />
                        {department?.name || "All Departments"}
                      </span>
                      {careerPath && (
                        <span className="flex items-center gap-1">
                          <Briefcase className="h-3 w-3" />
                          {careerPath.name}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        {group.targetRole === "staff" ? (
                          <User className="h-3 w-3" />
                        ) : (
                          <Users className="h-3 w-3" />
                        )}
                        {group.targetRole === "staff" ? "Assessing Staff" : "Assessing Managers"}
                      </span>
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowCopyDialog(true);
                    }}
                    data-testid={`button-copy-${group.id}`}
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy from Previous
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowDeleteGroupConfirm(true);
                    }}
                    data-testid={`button-delete-group-${group.id}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </CardHeader>
          </CollapsibleTrigger>

          <CollapsibleContent>
            <CardContent className="pt-0">
              {loadingQuestions ? (
                <div className="space-y-2">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedQuestions.map((question, index) => (
                    <QuestionItem
                      key={question.id}
                      question={question}
                      onUpdate={(id, data) => updateQuestionMutation.mutate({ id, data })}
                      onDelete={(id) => deleteQuestionMutation.mutate(id)}
                      onMoveUp={() => handleMoveQuestion(question.id, "up")}
                      onMoveDown={() => handleMoveQuestion(question.id, "down")}
                      isFirst={index === 0}
                      isLast={index === sortedQuestions.length - 1}
                    />
                  ))}

                  <div className="pt-4 border-t space-y-3">
                    <p className="text-sm font-medium">Add New Question</p>
                    <Textarea
                      placeholder="Enter your assessment question..."
                      value={newQuestionText}
                      onChange={(e) => setNewQuestionText(e.target.value)}
                      className="min-h-[80px]"
                      data-testid={`input-new-question-${group.id}`}
                    />
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <Input
                          placeholder="Category (optional)"
                          value={newQuestionCategory}
                          onChange={(e) => setNewQuestionCategory(e.target.value)}
                          data-testid={`input-new-category-${group.id}`}
                        />
                      </div>
                      <Select 
                        value={newQuestionType} 
                        onValueChange={(v) => setNewQuestionType(v as "both_parties" | "assessor_only")}
                      >
                        <SelectTrigger className="w-[180px]" data-testid={`select-new-type-${group.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="both_parties">Both parties answer</SelectItem>
                          <SelectItem value="assessor_only">Assessor only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      onClick={handleAddQuestion}
                      disabled={!newQuestionText.trim() || createQuestionMutation.isPending}
                      data-testid={`button-add-question-${group.id}`}
                    >
                      {createQuestionMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4 mr-2" />
                      )}
                      Add Question
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      <CopyQuestionsDialog
        open={showCopyDialog}
        onOpenChange={setShowCopyDialog}
        targetGroupId={group.id}
        cycles={cycles}
        currentCycleId={currentCycleId}
      />

      <AlertDialog open={showDeleteGroupConfirm} onOpenChange={setShowDeleteGroupConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Question Group</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this question group? This will also delete all questions in the group. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteGroupMutation.mutate()}
              data-testid={`button-confirm-delete-group-${group.id}`}
            >
              {deleteGroupMutation.isPending ? (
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

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <Card key={i}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <Skeleton className="h-5 w-5" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-64" />
              </div>
            </div>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="rounded-full bg-muted p-4 mb-4">
        <ClipboardList className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="font-medium mb-1">No Question Groups</h3>
      <p className="text-sm text-muted-foreground max-w-sm">
        Create a question group to start configuring assessment questions for this cycle.
      </p>
    </div>
  );
}

export default function AssessmentQuestionsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedCycleId, setSelectedCycleId] = useState<string>("");
  const [filterDepartmentId, setFilterDepartmentId] = useState<string>("");
  const [filterCareerPathId, setFilterCareerPathId] = useState<string>("");
  const [filterTargetRole, setFilterTargetRole] = useState<string>("");

  const isOwner = user?.role === "owner";
  const isManager = user?.role === "manager";

  if (!isOwner && !isManager) {
    return (
      <div className="p-8">
        <Card>
          <CardContent className="p-8 text-center">
            <Settings2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">Access Restricted</h2>
            <p className="text-muted-foreground">
              Only owners and managers can access question setup.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { data: cycles = [], isLoading: loadingCycles } = useQuery<AssessmentCycle[]>({
    queryKey: ["/api/assessments/cycles"],
  });

  // Auto-select the cycle if there's only one
  useEffect(() => {
    if (cycles.length === 1 && !selectedCycleId) {
      setSelectedCycleId(cycles[0].id);
    }
  }, [cycles, selectedCycleId]);

  const { data: departments = [], isLoading: loadingDepartments } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  const { data: careerPaths = [], isLoading: loadingCareerPaths } = useQuery<CareerTemplate[]>({
    queryKey: ["/api/career-templates"],
  });

  const { data: questionGroups = [], isLoading: loadingGroups, isPlaceholderData } = useQuery<AssessmentQuestionGroup[]>({
    queryKey: ["/api/assessments/question-groups", selectedCycleId, filterDepartmentId, filterCareerPathId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCycleId) params.append("cycleId", selectedCycleId);
      if (filterDepartmentId) params.append("departmentId", filterDepartmentId);
      if (filterCareerPathId) params.append("careerPathId", filterCareerPathId);
      const url = `/api/assessments/question-groups${params.toString() ? `?${params.toString()}` : ""}`;
      const response = await fetch(url, { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch question groups");
      return response.json();
    },
    placeholderData: keepPreviousData,
  });
  
  const showSkeleton = loadingGroups && !isPlaceholderData;

  const filteredDepartments = isManager && user?.departmentId
    ? departments.filter(d => d.id === user.departmentId)
    : departments;

  const filteredGroups = questionGroups.filter(group => {
    if (filterTargetRole && group.targetRole !== filterTargetRole) {
      return false;
    }
    if (isManager && user?.departmentId && group.departmentId && group.departmentId !== user.departmentId) {
      return false;
    }
    return true;
  });

  const isLoading = loadingCycles || loadingDepartments || loadingCareerPaths;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">
            Assessment Question Setup
          </h1>
          <p className="text-muted-foreground mt-1">
            Configure assessment questions for each review cycle
          </p>
        </div>
        <Button
          onClick={() => setShowCreateDialog(true)}
          disabled={cycles.length === 0}
          data-testid="button-create-group"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Question Group
        </Button>
      </div>

      {cycles.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Assessment Cycle</label>
                {loadingCycles ? (
                  <Skeleton className="h-10 w-full" />
                ) : (
                  <Select value={selectedCycleId} onValueChange={setSelectedCycleId}>
                    <SelectTrigger data-testid="select-filter-cycle">
                      <SelectValue placeholder="Select cycle" />
                    </SelectTrigger>
                    <SelectContent>
                      {cycles.map((cycle) => (
                        <SelectItem key={cycle.id} value={cycle.id}>
                          {cycle.name} ({cycle.year})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Department</label>
                {loadingDepartments ? (
                  <Skeleton className="h-10 w-full" />
                ) : (
                  <Select value={filterDepartmentId || "__all__"} onValueChange={(val) => setFilterDepartmentId(val === "__all__" ? "" : val)}>
                    <SelectTrigger data-testid="select-filter-department">
                      <SelectValue placeholder="All Departments" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All Departments</SelectItem>
                      {filteredDepartments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Career Path</label>
                {loadingCareerPaths ? (
                  <Skeleton className="h-10 w-full" />
                ) : (
                  <Select value={filterCareerPathId || "__all__"} onValueChange={(val) => setFilterCareerPathId(val === "__all__" ? "" : val)}>
                    <SelectTrigger data-testid="select-filter-career-path">
                      <SelectValue placeholder="All Career Paths" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All Career Paths</SelectItem>
                      {careerPaths.map((path) => (
                        <SelectItem key={path.id} value={path.id}>
                          {path.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Target Role</label>
                <Select value={filterTargetRole || "__all__"} onValueChange={(val) => setFilterTargetRole(val === "__all__" ? "" : val)}>
                  <SelectTrigger data-testid="select-filter-target-role">
                    <SelectValue placeholder="All Roles" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Roles</SelectItem>
                    <SelectItem value="staff">Staff</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {showSkeleton ? (
        <LoadingSkeleton />
      ) : questionGroups.length === 0 ? (
        <EmptyState />
      ) : filteredGroups.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-muted p-4 mb-4">
            <ClipboardList className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="font-medium mb-1">No Matching Groups</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            No question groups match your current filters.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredGroups.map((group) => (
            <QuestionGroupCard
              key={group.id}
              group={group}
              departments={departments}
              careerPaths={careerPaths}
              cycles={cycles}
              currentCycleId={selectedCycleId}
            />
          ))}
        </div>
      )}

      <CreateGroupDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        cycles={cycles}
        departments={departments}
        careerPaths={careerPaths}
        userRole={user?.role || "employee"}
        userDepartmentId={user?.departmentId}
        selectedCycleId={selectedCycleId}
      />
    </div>
  );
}
