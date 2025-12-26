import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList, FileText, HelpCircle, Users, Check,
  Plus, Trash2, ChevronLeft, ChevronRight, Award, Clock,
  Target, BookOpen, ArrowLeft, Save
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { User, Tutorial, Assignment, AssignmentQuestion, AssignmentAssignee } from "@shared/schema";

const STEPS = [
  { id: 1, title: "Overview", icon: ClipboardList },
  { id: 2, title: "Content", icon: FileText },
  { id: 3, title: "Questions", icon: HelpCircle },
  { id: 4, title: "Review & Assign", icon: Users },
];

const CATEGORIES = [
  "Video Production",
  "Audio",
  "Post-Production",
  "Motion Design",
  "VFX",
  "Soft Skills",
  "Technical",
  "Creative",
  "Other",
];

const questionSchema = z.object({
  questionText: z.string().min(1, "Question text is required"),
  options: z.array(z.string().min(1)).length(4, "Exactly 4 options are required"),
  correctAnswer: z.string().min(1, "Correct answer is required"),
});

const formSchema = z.object({
  title: z.string().min(1, "Title is required").max(100, "Title must be 100 characters or less"),
  description: z.string().min(1, "Description is required").max(500, "Description must be 500 characters or less"),
  category: z.string().min(1, "Category is required"),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  duration: z.number().min(5, "Duration must be at least 5 minutes").max(180, "Duration must be 180 minutes or less"),
  xpReward: z.number().min(10, "XP reward must be at least 10").max(1000, "XP reward must be 1000 or less"),
  passingScore: z.number().min(1, "Passing score must be at least 1%").max(100, "Passing score must be 100% or less"),
  linkedTutorialId: z.string().optional(),
  contentInstructions: z.string().optional(),
  status: z.enum(["draft", "published", "archived"]),
  questions: z.array(questionSchema).min(1, "At least one question is required"),
  assignees: z.array(z.string()),
});

type FormData = z.infer<typeof formSchema>;

interface Question {
  id?: string;
  questionText: string;
  options: string[];
  correctAnswer: string;
}

interface AssignmentWithQuestions extends Assignment {
  questions?: AssignmentQuestion[];
  contentInstructions?: string;
}

interface AssigneeWithUser extends AssignmentAssignee {
  user?: User;
}

export default function EditAssignmentPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const params = useParams<{ id: string }>();
  const assignmentId = params.id;
  
  const [currentStep, setCurrentStep] = useState(1);
  const [questions, setQuestions] = useState<Question[]>([
    { questionText: "", options: ["", "", "", ""], correctAnswer: "" },
  ]);
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "",
      difficulty: "beginner",
      duration: 30,
      xpReward: 100,
      passingScore: 70,
      linkedTutorialId: "",
      contentInstructions: "",
      status: "draft",
      questions: [],
      assignees: [],
    },
  });

  const { data: assignment, isLoading: isLoadingAssignment } = useQuery<AssignmentWithQuestions>({
    queryKey: ["/api/assignments", assignmentId],
    enabled: !!assignmentId,
  });

  const { data: existingAssignees = [], isLoading: isLoadingAssignees } = useQuery<AssigneeWithUser[]>({
    queryKey: ["/api/assignments", assignmentId, "assignees"],
    enabled: !!assignmentId,
  });

  const { data: tutorials = [] } = useQuery<Tutorial[]>({
    queryKey: ["/api/tutorials"],
  });

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const employees = users.filter(u => u.role === "employee");

  useEffect(() => {
    if (assignment && !isDataLoaded) {
      form.reset({
        title: assignment.title || "",
        description: assignment.description || "",
        category: assignment.category || "",
        difficulty: (assignment.difficulty as "beginner" | "intermediate" | "advanced") || "beginner",
        duration: assignment.duration || 30,
        xpReward: assignment.xpReward || 100,
        passingScore: assignment.passingScore || 70,
        linkedTutorialId: assignment.linkedTutorialId || "",
        contentInstructions: assignment.contentInstructions || "",
        status: (assignment.status as "draft" | "published" | "archived") || "draft",
        questions: [],
        assignees: [],
      });

      if (assignment.questions && assignment.questions.length > 0) {
        setQuestions(assignment.questions.map(q => ({
          id: q.id,
          questionText: q.questionText || "",
          options: Array.isArray(q.options) ? (q.options as string[]) : ["", "", "", ""],
          correctAnswer: q.correctAnswer || "",
        })));
      }

      setIsDataLoaded(true);
    }
  }, [assignment, form, isDataLoaded]);

  useEffect(() => {
    if (existingAssignees.length > 0 && isDataLoaded) {
      const assigneeUserIds = existingAssignees.map(a => a.userId);
      setSelectedAssignees(assigneeUserIds);
    }
  }, [existingAssignees, isDataLoaded]);

  const updateAssignmentMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("PUT", `/api/assignments/${assignmentId}`, {
        title: data.title,
        description: data.description,
        category: data.category,
        difficulty: data.difficulty,
        duration: data.duration,
        xpReward: data.xpReward,
        passingScore: data.passingScore,
        linkedTutorialId: data.linkedTutorialId && data.linkedTutorialId !== "none" ? data.linkedTutorialId : null,
        contentInstructions: data.contentInstructions,
        status: data.status,
      });
      return response.json();
    },
    onSuccess: async (_, data) => {
      const existingQuestions = assignment?.questions || [];
      for (const q of existingQuestions) {
        await apiRequest("DELETE", `/api/assignments/${assignmentId}/questions/${q.id}`);
      }

      const validQuestions = questions.filter(
        q => q.questionText.trim() && q.options.every(o => o.trim()) && q.correctAnswer
      );
      for (let i = 0; i < validQuestions.length; i++) {
        const q = validQuestions[i];
        await apiRequest("POST", `/api/assignments/${assignmentId}/questions`, {
          questionText: q.questionText,
          questionType: "multiple_choice",
          options: q.options,
          correctAnswer: q.correctAnswer,
          orderIndex: i,
        });
      }

      const existingAssigneeIds = existingAssignees.map(a => a.userId);
      const newAssigneeIds = selectedAssignees.filter(id => !existingAssigneeIds.includes(id));
      
      if (newAssigneeIds.length > 0) {
        await apiRequest("POST", `/api/assignments/${assignmentId}/assign`, {
          userIds: newAssigneeIds,
          assignedBy: user?.id,
        });
      }

      queryClient.invalidateQueries({ queryKey: ["/api/assignments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/assignments", assignmentId] });
      queryClient.invalidateQueries({ queryKey: ["/api/assignments", assignmentId, "assignees"] });
      
      toast({
        title: "Assignment Updated",
        description: "Your changes have been saved successfully!",
      });
      navigate(`/assignments/${assignmentId}/details`);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update assignment",
        variant: "destructive",
      });
    },
  });

  const validateCurrentStep = (): boolean => {
    const values = form.getValues();
    
    if (currentStep === 1) {
      const requiredFields = ["title", "description", "category", "difficulty"];
      for (const field of requiredFields) {
        if (!values[field as keyof FormData]) {
          form.setError(field as any, { message: `${field} is required` });
          return false;
        }
      }
      if (values.duration < 5) {
        form.setError("duration", { message: "Duration must be at least 5 minutes" });
        return false;
      }
      if (values.xpReward < 10) {
        form.setError("xpReward", { message: "XP reward must be at least 10" });
        return false;
      }
      if (values.passingScore < 1 || values.passingScore > 100) {
        form.setError("passingScore", { message: "Passing score must be between 1-100%" });
        return false;
      }
      return true;
    }
    
    if (currentStep === 3) {
      const validQuestions = questions.filter(
        q => q.questionText.trim() && q.options.every(o => o.trim()) && q.correctAnswer
      );
      if (validQuestions.length === 0) {
        toast({
          title: "Validation Error",
          description: "Please add at least one complete question",
          variant: "destructive",
        });
        return false;
      }
      return true;
    }
    
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep() && currentStep < 4) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const addQuestion = () => {
    setQuestions([...questions, { questionText: "", options: ["", "", "", ""], correctAnswer: "" }]);
  };

  const removeQuestion = (index: number) => {
    if (questions.length > 1) {
      setQuestions(questions.filter((_, i) => i !== index));
    }
  };

  const updateQuestion = (index: number, field: keyof Question, value: string | string[]) => {
    const updated = [...questions];
    if (field === "options" && Array.isArray(value)) {
      updated[index].options = value;
    } else if (typeof value === "string" && field !== "id") {
      (updated[index] as any)[field] = value;
    }
    setQuestions(updated);
  };

  const updateOption = (questionIndex: number, optionIndex: number, value: string) => {
    const updated = [...questions];
    updated[questionIndex].options[optionIndex] = value;
    setQuestions(updated);
  };

  const toggleAssignee = (userId: string) => {
    setSelectedAssignees(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = () => {
    const validQuestions = questions.filter(
      q => q.questionText.trim() && q.options.every(o => o.trim()) && q.correctAnswer
    );
    
    if (validQuestions.length === 0) {
      toast({
        title: "Validation Error",
        description: "Please add at least one complete question",
        variant: "destructive",
      });
      return;
    }

    const values = form.getValues();
    
    updateAssignmentMutation.mutate({
      ...values,
      questions: validQuestions,
      assignees: selectedAssignees,
    });
  };

  const difficultyColors = {
    beginner: "bg-green-500/10 text-green-600",
    intermediate: "bg-amber-500/10 text-amber-600",
    advanced: "bg-red-500/10 text-red-600",
  };

  const isLoading = isLoadingAssignment || isLoadingAssignees;

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/3"></div>
          <div className="h-12 bg-muted rounded"></div>
          <div className="h-64 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="p-6 max-w-4xl mx-auto text-center">
        <h2 className="text-xl font-semibold mb-2">Assignment not found</h2>
        <p className="text-muted-foreground mb-4">The assignment you're looking for doesn't exist.</p>
        <Button onClick={() => navigate("/assignments")} data-testid="button-back-to-assignments">
          Back to Assignments
        </Button>
      </div>
    );
  }

  const renderStepIndicator = () => (
    <div className="flex items-center justify-center gap-2 mb-8">
      {STEPS.map((step, index) => {
        const Icon = step.icon;
        const isActive = currentStep === step.id;
        const isCompleted = currentStep > step.id;
        
        return (
          <div key={step.id} className="flex items-center" data-testid={`step-indicator-${step.id}`}>
            <div
              className={`flex items-center justify-center w-10 h-10 rounded-full transition-all ${
                isCompleted
                  ? "bg-primary text-primary-foreground"
                  : isActive
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {isCompleted ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
            </div>
            <span
              className={`ml-2 text-sm font-medium hidden sm:inline ${
                isActive ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {step.title}
            </span>
            {index < STEPS.length - 1 && (
              <div
                className={`w-8 h-0.5 mx-2 ${
                  isCompleted ? "bg-primary" : "bg-muted"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );

  const renderStep1 = () => (
    <div className="space-y-6">
      <FormField
        control={form.control}
        name="title"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Title *</FormLabel>
            <FormControl>
              <Input
                placeholder="Enter assignment title"
                {...field}
                data-testid="input-title"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Description *</FormLabel>
            <FormControl>
              <Textarea
                placeholder="Describe what this assignment covers..."
                className="min-h-24"
                {...field}
                data-testid="input-description"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category *</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger data-testid="select-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="difficulty"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Difficulty *</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger data-testid="select-difficulty">
                    <SelectValue placeholder="Select difficulty" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="beginner">Beginner</SelectItem>
                  <SelectItem value="intermediate">Intermediate</SelectItem>
                  <SelectItem value="advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="status"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Status</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger data-testid="select-status">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <FormField
          control={form.control}
          name="duration"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                Duration (minutes) *
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={5}
                  max={180}
                  {...field}
                  onChange={e => field.onChange(parseInt(e.target.value) || 30)}
                  data-testid="input-duration"
                  className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="xpReward"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-1">
                <Award className="w-4 h-4" />
                XP Reward *
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={10}
                  max={1000}
                  {...field}
                  onChange={e => field.onChange(parseInt(e.target.value) || 100)}
                  data-testid="input-xp-reward"
                  className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="passingScore"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-1">
                <Target className="w-4 h-4" />
                Passing Score (%) *
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  {...field}
                  onChange={e => field.onChange(parseInt(e.target.value) || 70)}
                  data-testid="input-passing-score"
                  className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6">
      <FormField
        control={form.control}
        name="linkedTutorialId"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="flex items-center gap-1">
              <BookOpen className="w-4 h-4" />
              Link to Tutorial (Optional)
            </FormLabel>
            <FormDescription>
              Associate this assignment with an existing tutorial for additional context
            </FormDescription>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger data-testid="select-tutorial">
                  <SelectValue placeholder="Select a tutorial (optional)" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="none">No linked tutorial</SelectItem>
                {tutorials.map(tutorial => (
                  <SelectItem key={tutorial.id} value={tutorial.id}>
                    {tutorial.title}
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
        name="contentInstructions"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Additional Content Instructions (Optional)</FormLabel>
            <FormDescription>
              Provide any additional instructions, resources, or context for this assignment
            </FormDescription>
            <FormControl>
              <Textarea
                placeholder="Add any supplementary instructions, links to resources, or preparation guidelines..."
                className="min-h-40"
                {...field}
                data-testid="input-content-instructions"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-lg font-semibold">Questions</h3>
          <p className="text-sm text-muted-foreground">
            Add multiple choice questions for this assignment
          </p>
        </div>
        <Button onClick={addQuestion} size="sm" data-testid="button-add-question">
          <Plus className="w-4 h-4 mr-1" />
          Add Question
        </Button>
      </div>

      <div className="space-y-6">
        {questions.map((question, qIndex) => (
          <Card key={qIndex}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Question {qIndex + 1}</CardTitle>
                {questions.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeQuestion(qIndex)}
                    data-testid={`button-remove-question-${qIndex}`}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Question Text *</label>
                <Textarea
                  placeholder="Enter your question..."
                  value={question.questionText}
                  onChange={(e) => updateQuestion(qIndex, "questionText", e.target.value)}
                  className="mt-1"
                  data-testid={`input-question-text-${qIndex}`}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Options *</label>
                {question.options.map((option, oIndex) => (
                  <div key={oIndex} className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground w-6">
                      {String.fromCharCode(65 + oIndex)}.
                    </span>
                    <Input
                      placeholder={`Option ${String.fromCharCode(65 + oIndex)}`}
                      value={option}
                      onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                      data-testid={`input-option-${qIndex}-${oIndex}`}
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="text-sm font-medium">Correct Answer *</label>
                <Select
                  value={question.correctAnswer}
                  onValueChange={(value) => updateQuestion(qIndex, "correctAnswer", value)}
                >
                  <SelectTrigger className="mt-1" data-testid={`select-correct-answer-${qIndex}`}>
                    <SelectValue placeholder="Select correct answer" />
                  </SelectTrigger>
                  <SelectContent>
                    {question.options.map((option, oIndex) => (
                      <SelectItem key={oIndex} value={option || `option-${oIndex}`} disabled={!option.trim()}>
                        {option || `Option ${String.fromCharCode(65 + oIndex)} (empty)`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderStep4 = () => {
    const values = form.getValues();
    const linkedTutorial = values.linkedTutorialId && values.linkedTutorialId !== "none" 
      ? tutorials.find(t => t.id === values.linkedTutorialId) 
      : null;
    const validQuestions = questions.filter(
      q => q.questionText.trim() && q.options.every(o => o.trim()) && q.correctAnswer
    );

    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Assignment Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="text-sm text-muted-foreground">Title</span>
                <p className="font-medium" data-testid="review-title">{values.title || "Not set"}</p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Category</span>
                <p className="font-medium" data-testid="review-category">{values.category || "Not set"}</p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Difficulty</span>
                <Badge className={difficultyColors[values.difficulty]} data-testid="review-difficulty">
                  {values.difficulty}
                </Badge>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Status</span>
                <Badge variant="outline" data-testid="review-status">{values.status}</Badge>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Duration</span>
                <p className="font-medium" data-testid="review-duration">{values.duration} minutes</p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">XP Reward</span>
                <p className="font-medium text-primary" data-testid="review-xp">{values.xpReward} XP</p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Passing Score</span>
                <p className="font-medium" data-testid="review-passing-score">{values.passingScore}%</p>
              </div>
            </div>

            <div>
              <span className="text-sm text-muted-foreground">Description</span>
              <p className="text-sm mt-1" data-testid="review-description">{values.description || "Not set"}</p>
            </div>

            {linkedTutorial && (
              <div>
                <span className="text-sm text-muted-foreground">Linked Tutorial</span>
                <p className="font-medium" data-testid="review-linked-tutorial">{linkedTutorial.title}</p>
              </div>
            )}

            {values.contentInstructions && (
              <div>
                <span className="text-sm text-muted-foreground">Additional Instructions</span>
                <p className="text-sm mt-1" data-testid="review-content-instructions">{values.contentInstructions}</p>
              </div>
            )}

            <div>
              <span className="text-sm text-muted-foreground">Questions</span>
              <p className="font-medium" data-testid="review-questions-count">{validQuestions.length} question(s)</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assign to Team Members</CardTitle>
            <CardDescription>
              Select employees to assign this assignment to
            </CardDescription>
          </CardHeader>
          <CardContent>
            {employees.length === 0 ? (
              <p className="text-sm text-muted-foreground">No employees available</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {employees.map(employee => (
                  <div
                    key={employee.id}
                    className="flex items-center space-x-3 p-2 rounded-md hover-elevate cursor-pointer"
                    onClick={() => toggleAssignee(employee.id)}
                    data-testid={`checkbox-assignee-${employee.id}`}
                  >
                    <div 
                      className={`h-4 w-4 shrink-0 rounded-sm border flex items-center justify-center ${
                        selectedAssignees.includes(employee.id) 
                          ? 'bg-primary border-primary text-primary-foreground' 
                          : 'border-primary'
                      }`}
                      role="checkbox"
                      aria-checked={selectedAssignees.includes(employee.id)}
                    >
                      {selectedAssignees.includes(employee.id) && <Check className="h-3 w-3" />}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{employee.displayName}</p>
                      <p className="text-xs text-muted-foreground">{employee.titleLabel}</p>
                    </div>
                    {employee.currentRank && (
                      <Badge variant="outline">{employee.currentRank}</Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
            {selectedAssignees.length > 0 && (
              <p className="text-sm text-muted-foreground mt-3" data-testid="text-selected-count">
                {selectedAssignees.length} employee(s) selected
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <Button
          variant="ghost"
          onClick={() => navigate(`/assignments/${assignmentId}/details`)}
          className="mb-4"
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Assignment
        </Button>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-primary" />
          Edit Assignment
        </h1>
        <p className="text-muted-foreground">Update assignment details and content</p>
      </motion.div>

      {renderStepIndicator()}

      <Card>
        <CardHeader>
          <CardTitle>{STEPS[currentStep - 1].title}</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={e => e.preventDefault()}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  {currentStep === 1 && renderStep1()}
                  {currentStep === 2 && renderStep2()}
                  {currentStep === 3 && renderStep3()}
                  {currentStep === 4 && renderStep4()}
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center justify-between mt-8 pt-6 border-t gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={currentStep === 1}
                  data-testid="button-back-step"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Back
                </Button>

                {currentStep < 4 ? (
                  <Button
                    type="button"
                    onClick={handleNext}
                    data-testid="button-next-step"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={updateAssignmentMutation.isPending}
                    data-testid="button-save"
                  >
                    <Save className="w-4 h-4 mr-1" />
                    {updateAssignmentMutation.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                )}
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
