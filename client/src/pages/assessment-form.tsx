import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { 
  ClipboardList, ArrowLeft, Clock, CheckCircle, Save, Send,
  Loader2, AlertCircle, Calendar
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format, formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import type { 
  AssessmentAssignmentWithDetails, 
  AssessmentQuestionWithAnswers,
  AssessmentAnswer,
  AssessmentCycle
} from "@shared/schema";

const statusColors = {
  pending: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  in_progress: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  submitted: "bg-green-500/10 text-green-600 dark:text-green-400",
  discussed: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
};

const statusLabels = {
  pending: "Not Started",
  in_progress: "In Progress",
  submitted: "Submitted",
  discussed: "Discussed",
};

const scoreLabels: Record<number, string> = {
  1: "Needs Improvement",
  2: "Below Expectations",
  3: "Meets Expectations",
  4: "Exceeds Expectations",
  5: "Outstanding",
};

const scoreColors: Record<number, string> = {
  1: "bg-red-500 hover:bg-red-600",
  2: "bg-orange-500 hover:bg-orange-600",
  3: "bg-yellow-500 hover:bg-yellow-600",
  4: "bg-lime-500 hover:bg-lime-600",
  5: "bg-green-500 hover:bg-green-600",
};

const scoreColorsSelected: Record<number, string> = {
  1: "bg-red-600 ring-2 ring-red-300",
  2: "bg-orange-600 ring-2 ring-orange-300",
  3: "bg-yellow-600 ring-2 ring-yellow-300",
  4: "bg-lime-600 ring-2 ring-lime-300",
  5: "bg-green-600 ring-2 ring-green-300",
};

interface LocalAnswerState {
  score?: number | null;
  responseText?: string;
  answerId?: string;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-20 w-full" />
      <div className="space-y-6">
        {[1, 2, 3].map(i => (
          <Skeleton key={i} className="h-48" />
        ))}
      </div>
    </div>
  );
}

function ScoreSelector({ 
  value, 
  onChange, 
  disabled = false 
}: { 
  value: number | null | undefined; 
  onChange: (score: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2" data-testid="score-selector">
      {[1, 2, 3, 4, 5].map((score) => {
        const isSelected = value === score;
        return (
          <Button
            key={score}
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(score)}
            className={cn(
              "min-w-[100px] text-white transition-all",
              isSelected ? scoreColorsSelected[score] : scoreColors[score],
              disabled && "opacity-50 cursor-not-allowed"
            )}
            data-testid={`score-button-${score}`}
          >
            <span className="font-bold mr-1">{score}</span>
            <span className="text-xs hidden sm:inline">{scoreLabels[score]}</span>
          </Button>
        );
      })}
    </div>
  );
}

const scoreDisplayColors: Record<number, string> = {
  1: "bg-red-400",
  2: "bg-orange-400",
  3: "bg-yellow-400",
  4: "bg-lime-400",
  5: "bg-green-400",
};

function CombinedResultsView({
  questions,
  assesseeName,
  assesseeAvatar,
  assessorName,
}: {
  questions: AssessmentQuestionWithAnswers[];
  assesseeName: string;
  assesseeAvatar?: string;
  assessorName: string;
}) {
  return (
    <Accordion type="multiple" className="space-y-3" data-testid="combined-results-accordion">
      {questions.map((question) => {
        const isBothParties = question.responseType === "both_parties";
        const selfScore = question.selfAnswer?.score;
        const assessorScore = question.assessorAnswer?.score;
        
        const displayTitle = question.category 
          ? `${question.category}: ${question.questionText}` 
          : question.questionText;
        
        return (
          <AccordionItem 
            key={question.id} 
            value={question.id}
            className="border rounded-lg overflow-hidden bg-card"
            data-testid={`result-question-${question.id}`}
          >
            <AccordionTrigger className="px-4 py-3 hover:no-underline">
              <div className="flex items-center justify-between w-full pr-4">
                <span className="text-left font-medium">{displayTitle}</span>
                <div className="flex items-center gap-2">
                  {/* Show employee score only for both_parties questions */}
                  {isBothParties && selfScore && (
                    <span 
                      className={cn(
                        "w-8 h-8 rounded flex items-center justify-center text-white font-bold text-sm",
                        scoreDisplayColors[selfScore]
                      )}
                      title={`${assesseeName}: ${selfScore}`}
                    >
                      {selfScore}
                    </span>
                  )}
                  {/* Always show assessor score if available */}
                  {assessorScore && (
                    <span 
                      className={cn(
                        "w-8 h-8 rounded flex items-center justify-center text-white font-bold text-sm",
                        scoreDisplayColors[assessorScore]
                      )}
                      title={`${assessorName}: ${assessorScore}`}
                    >
                      {assessorScore}
                    </span>
                  )}
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-4 pb-4">
              {question.questionText !== displayTitle && (
                <p className="text-sm text-muted-foreground mb-4">{question.questionText}</p>
              )}
              
              <div className="space-y-4">
                {/* Only show employee response for both_parties questions */}
                {isBothParties && question.selfAnswer && (
                  <div className="flex gap-3">
                    {selfScore && (
                      <span 
                        className={cn(
                          "w-8 h-8 rounded flex items-center justify-center text-white font-bold text-sm shrink-0",
                          scoreDisplayColors[selfScore]
                        )}
                      >
                        {selfScore}
                      </span>
                    )}
                    <Avatar className="h-8 w-8 shrink-0">
                      {assesseeAvatar && <AvatarImage src={assesseeAvatar} alt={assesseeName} />}
                      <AvatarFallback className="text-xs">
                        {assesseeName?.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-green-600 dark:text-green-400 mb-1">
                        {assesseeName}
                      </p>
                      {question.selfAnswer.responseText && (
                        <p className="text-sm whitespace-pre-wrap">{question.selfAnswer.responseText}</p>
                      )}
                      {!question.selfAnswer.responseText && (
                        <p className="text-sm text-muted-foreground italic">No response provided</p>
                      )}
                    </div>
                  </div>
                )}
                
                {question.assessorAnswer && (
                  <div className="flex gap-3">
                    {/* Always show assessor score if available */}
                    {assessorScore && (
                      <span 
                        className={cn(
                          "w-8 h-8 rounded flex items-center justify-center text-white font-bold text-sm shrink-0",
                          scoreDisplayColors[assessorScore]
                        )}
                      >
                        {assessorScore}
                      </span>
                    )}
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarFallback className="text-xs bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300">
                        {assessorName?.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-purple-600 dark:text-purple-400 mb-1">
                        {assessorName}
                      </p>
                      {question.assessorAnswer.responseText && (
                        <ul className="text-sm">
                          <li className="list-disc ml-4">{question.assessorAnswer.responseText}</li>
                        </ul>
                      )}
                      {!question.assessorAnswer.responseText && (
                        <p className="text-sm text-muted-foreground italic">No response provided</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}

function QuestionCard({
  question,
  localAnswer,
  selfAnswer,
  onScoreChange,
  onTextChange,
  isAssessor,
  isSelfAssessment,
  isSubmitted,
  index,
}: {
  question: AssessmentQuestionWithAnswers;
  localAnswer: LocalAnswerState;
  selfAnswer?: AssessmentAnswer;
  onScoreChange: (questionId: string, score: number) => void;
  onTextChange: (questionId: string, text: string) => void;
  isAssessor: boolean;
  isSelfAssessment: boolean;
  isSubmitted: boolean;
  index: number;
}) {
  const isBothParties = question.responseType === "both_parties";
  const showSelfAnswer = isAssessor && !isSelfAssessment && selfAnswer;

  return (
    <Card data-testid={`question-card-${question.id}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className="text-xs">
                Q{index + 1}
              </Badge>
              {question.category && (
                <Badge variant="secondary" className="text-xs">
                  {question.category}
                </Badge>
              )}
              {isBothParties ? (
                <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs">
                  Score Required
                </Badge>
              ) : (
                <Badge className="bg-slate-500/10 text-slate-600 dark:text-slate-400 text-xs">
                  Assessor Only
                </Badge>
              )}
            </div>
            <CardTitle className="text-base font-medium leading-relaxed">
              {question.questionText}
            </CardTitle>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {showSelfAnswer && (
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <Label className="text-sm font-medium text-muted-foreground">
              Employee's Self-Assessment
            </Label>
            {isBothParties && selfAnswer.score && (
              <div className="flex items-center gap-2">
                <Badge className={cn("text-white", scoreColorsSelected[selfAnswer.score])}>
                  {selfAnswer.score} - {scoreLabels[selfAnswer.score]}
                </Badge>
              </div>
            )}
            {selfAnswer.responseText && (
              <p className="text-sm whitespace-pre-wrap">{selfAnswer.responseText}</p>
            )}
            {!selfAnswer.score && !selfAnswer.responseText && (
              <p className="text-sm text-muted-foreground italic">No response provided</p>
            )}
          </div>
        )}

        {isBothParties && (
          <div className="space-y-2">
            <Label className="text-sm font-medium">
              {isSelfAssessment ? "Your Score" : "Your Assessment Score"}
            </Label>
            <ScoreSelector
              value={localAnswer.score}
              onChange={(score) => onScoreChange(question.id, score)}
              disabled={isSubmitted}
            />
          </div>
        )}

        <div className="space-y-2">
          <Label className="text-sm font-medium">
            {isSelfAssessment ? "Explain Your Score" : "Feedback & Comments"}
            <span className="text-red-500 ml-1">*</span>
          </Label>
          <Textarea
            value={localAnswer.responseText || ""}
            onChange={(e) => onTextChange(question.id, e.target.value)}
            disabled={isSubmitted}
            placeholder={
              isSelfAssessment 
                ? "Explain why you gave yourself this score..." 
                : "Provide specific feedback and examples..."
            }
            className="min-h-[100px] resize-none"
            data-testid={`textarea-${question.id}`}
          />
        </div>
      </CardContent>
    </Card>
  );
}

export default function AssessmentFormPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [match, params] = useRoute("/assessments/:assignmentId");
  const assignmentId = params?.assignmentId;
  
  // Get the source tab from URL query parameter
  const searchParams = new URLSearchParams(window.location.search);
  const fromTab = searchParams.get("from");
  const backUrl = fromTab === "all" ? "/assessments?tab=all" : "/assessments";
  
  const [localAnswers, setLocalAnswers] = useState<Record<string, LocalAnswerState>>({});
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  const { data: assignment, isLoading } = useQuery<AssessmentAssignmentWithDetails>({
    queryKey: ['/api/assessments/assignments', assignmentId],
    enabled: !!assignmentId,
  });

  const { data: cycle } = useQuery<AssessmentCycle>({
    queryKey: ['/api/assessments/cycles', assignment?.cycleId],
    enabled: !!assignment?.cycleId,
  });

  const isSelfAssessment = assignment?.isSelfAssessment ?? false;
  const isAssessee = user?.id === assignment?.assesseeId;
  const isAssessor = user?.id === assignment?.assessorId;
  const isSubmitted = isSelfAssessment 
    ? !!assignment?.selfSubmittedAt 
    : !!assignment?.assessorSubmittedAt;

  useEffect(() => {
    if (assignment?.questions) {
      const initialAnswers: Record<string, LocalAnswerState> = {};
      for (const question of assignment.questions) {
        const existingAnswer = isSelfAssessment ? question.selfAnswer : question.assessorAnswer;
        initialAnswers[question.id] = {
          score: existingAnswer?.score ?? null,
          responseText: existingAnswer?.responseText ?? "",
          answerId: existingAnswer?.id,
        };
      }
      setLocalAnswers(initialAnswers);
    }
  }, [assignment?.questions, isSelfAssessment]);

  const saveAnswerMutation = useMutation({
    mutationFn: async (data: { questionId: string; score?: number | null; responseText?: string }) => {
      const response = await apiRequest("POST", `/api/assessments/assignments/${assignmentId}/answers`, {
        questionId: data.questionId,
        score: data.score,
        responseText: data.responseText,
        responderRole: isSelfAssessment ? "self" : "assessor",
        isDraft: true,
      });
      return response.json();
    },
    onSuccess: (result, variables) => {
      setLocalAnswers(prev => ({
        ...prev,
        [variables.questionId]: {
          ...prev[variables.questionId],
          answerId: result.id,
        },
      }));
      setLastSaved(new Date());
      setHasChanges(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Save Failed",
        description: error.message || "Failed to save your answer",
        variant: "destructive",
      });
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const endpoint = isSelfAssessment 
        ? `/api/assessments/assignments/${assignmentId}/submit-self`
        : `/api/assessments/assignments/${assignmentId}/submit-assessor`;
      const response = await apiRequest("POST", endpoint);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/assessments/assignments', assignmentId] });
      queryClient.invalidateQueries({ queryKey: ['/api/assessments/assignments'] });
      toast({
        title: "Assessment Submitted",
        description: isSelfAssessment 
          ? "Your self-assessment has been submitted successfully."
          : "Your assessment has been submitted successfully.",
      });
      navigate(backUrl);
    },
    onError: (error: Error) => {
      toast({
        title: "Submission Failed",
        description: error.message || "Failed to submit assessment",
        variant: "destructive",
      });
    },
  });

  const saveAllDrafts = useCallback(async () => {
    if (!hasChanges || !assignment?.questions) return;

    for (const question of assignment.questions) {
      const localAnswer = localAnswers[question.id];
      if (localAnswer) {
        await saveAnswerMutation.mutateAsync({
          questionId: question.id,
          score: localAnswer.score,
          responseText: localAnswer.responseText,
        });
      }
    }
  }, [hasChanges, assignment?.questions, localAnswers, saveAnswerMutation]);

  useEffect(() => {
    if (hasChanges && !isSubmitted) {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
      autoSaveTimerRef.current = setTimeout(() => {
        saveAllDrafts();
      }, 30000);
    }

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [hasChanges, isSubmitted, saveAllDrafts]);

  const handleScoreChange = (questionId: string, score: number) => {
    setLocalAnswers(prev => ({
      ...prev,
      [questionId]: { ...prev[questionId], score },
    }));
    setHasChanges(true);
  };

  const handleTextChange = (questionId: string, text: string) => {
    setLocalAnswers(prev => ({
      ...prev,
      [questionId]: { ...prev[questionId], responseText: text },
    }));
    setHasChanges(true);
  };

  const handleSaveDraft = async () => {
    await saveAllDrafts();
    toast({
      title: "Draft Saved",
      description: "Your progress has been saved.",
    });
  };

  const handleSubmit = () => {
    const questions = assignment?.questions || [];
    const bothPartiesQuestions = questions.filter(q => q.responseType === "both_parties");
    const missingScores = bothPartiesQuestions.filter(q => {
      const answer = localAnswers[q.id];
      return !answer?.score;
    });

    if (missingScores.length > 0) {
      toast({
        title: "Missing Scores",
        description: `Please provide a score for all required questions (${missingScores.length} remaining).`,
        variant: "destructive",
      });
      return;
    }

    const missingComments = bothPartiesQuestions.filter(q => {
      const answer = localAnswers[q.id];
      return !answer?.responseText?.trim();
    });

    if (missingComments.length > 0) {
      toast({
        title: "Missing Explanations",
        description: `Please explain your score for all questions (${missingComments.length} remaining).`,
        variant: "destructive",
      });
      return;
    }

    setShowSubmitDialog(true);
  };

  const confirmSubmit = async () => {
    await saveAllDrafts();
    submitMutation.mutate();
    setShowSubmitDialog(false);
  };

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <LoadingSkeleton />
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardContent className="py-12 text-center">
            <ClipboardList className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-lg font-medium mb-2">Assessment Not Found</h2>
            <p className="text-muted-foreground mb-4">
              The assessment you're looking for doesn't exist or you don't have access to it.
            </p>
            <Button onClick={() => navigate(backUrl)} data-testid="button-back-to-assessments">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Assessments
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const canEdit = (isSelfAssessment && isAssessee) || (!isSelfAssessment && isAssessor);
  const currentStatus = assignment.status as keyof typeof statusLabels;

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Button 
          variant="ghost" 
          onClick={() => navigate(backUrl)}
          className="mb-4"
          data-testid="button-back"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Assessments
        </Button>

        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  {assignment.assesseeAvatar && (
                    <AvatarImage src={assignment.assesseeAvatar} alt={assignment.assesseeName} />
                  )}
                  <AvatarFallback>
                    {assignment.assesseeName?.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() || "?"}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <CardTitle className="text-xl">
                    {isSelfAssessment ? "Self-Assessment" : `Performance Assessment for ${assignment.assesseeName}`}
                  </CardTitle>
                  <CardDescription>{assignment.cycleName}</CardDescription>
                </div>
              </div>
              <Badge className={statusColors[currentStatus] || statusColors.pending}>
                {statusLabels[currentStatus] || "Pending"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3 text-sm">
              {cycle && (
                <>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Self-Assessment Due:</span>
                    <span className="font-medium">
                      {format(new Date(cycle.selfAssessmentDeadline), "MMM d, yyyy")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Manager Due:</span>
                    <span className="font-medium">
                      {format(new Date(cycle.managerAssessmentDeadline), "MMM d, yyyy")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Discussion By:</span>
                    <span className="font-medium">
                      {format(new Date(cycle.discussionDeadline), "MMM d, yyyy")}
                    </span>
                  </div>
                </>
              )}
            </div>
            
            {isSubmitted && (
              <div className="mt-4 flex items-center gap-2 text-green-600 dark:text-green-400">
                <CheckCircle className="h-4 w-4" />
                <span className="text-sm font-medium">
                  {isSelfAssessment ? "Self-assessment submitted" : "Assessment submitted"}
                  {isSelfAssessment && assignment.selfSubmittedAt && (
                    <span className="text-muted-foreground ml-1">
                      on {format(new Date(assignment.selfSubmittedAt), "MMM d, yyyy")}
                    </span>
                  )}
                  {!isSelfAssessment && assignment.assessorSubmittedAt && (
                    <span className="text-muted-foreground ml-1">
                      on {format(new Date(assignment.assessorSubmittedAt), "MMM d, yyyy")}
                    </span>
                  )}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Questions</h2>
            {!isSubmitted && (
              <div className="flex items-center gap-3">
                {lastSaved && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Saved {formatDistanceToNow(lastSaved, { addSuffix: true })}
                  </span>
                )}
                {hasChanges && (
                  <Badge variant="outline" className="text-xs">
                    Unsaved changes
                  </Badge>
                )}
              </div>
            )}
          </div>

          {(() => {
            const assessorHasSubmitted = !!assignment.assessorSubmittedAt;
            const isOwnerOrManager = user?.role === "owner" || user?.role === "manager";
            const visibleQuestions = assignment.questions?.filter(q => {
              if (q.responseType === "both_parties") return true;
              if (isAssessor && !isSelfAssessment) return true;
              if (isAssessee && assessorHasSubmitted) return true;
              // Owners and managers can see all questions including assessor-only
              if (isOwnerOrManager && assessorHasSubmitted) return true;
              return false;
            }) || [];
            
            if (visibleQuestions.length === 0) {
              return (
                <Card>
                  <CardContent className="py-8 text-center">
                    <AlertCircle className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground">No questions available for this assessment.</p>
                  </CardContent>
                </Card>
              );
            }
            
            // Show combined results view when viewing a completed manager assessment
            const showCombinedResults = !isSelfAssessment && assessorHasSubmitted;
            
            if (showCombinedResults) {
              return (
                <CombinedResultsView
                  questions={visibleQuestions}
                  assesseeName={assignment.assesseeName || "Employee"}
                  assesseeAvatar={assignment.assesseeAvatar}
                  assessorName={assignment.assessorName || "Manager"}
                />
              );
            }
            
            return (
              <div className="space-y-4">
                {visibleQuestions.map((question, index) => (
                  <QuestionCard
                    key={question.id}
                    question={question}
                    localAnswer={localAnswers[question.id] || {}}
                    selfAnswer={question.selfAnswer}
                    onScoreChange={handleScoreChange}
                    onTextChange={handleTextChange}
                    isAssessor={isAssessor && !isSelfAssessment}
                    isSelfAssessment={isSelfAssessment}
                    isSubmitted={isSubmitted}
                    index={index}
                  />
                ))}
              </div>
            );
          })()}
        </div>

        {canEdit && !isSubmitted && (
          <div className="sticky bottom-0 bg-background border-t py-4 mt-6 flex items-center justify-between gap-4">
            <Button
              variant="outline"
              onClick={handleSaveDraft}
              disabled={saveAnswerMutation.isPending || !hasChanges}
              data-testid="button-save-draft"
            >
              {saveAnswerMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save Draft
            </Button>

            <Button
              onClick={handleSubmit}
              disabled={submitMutation.isPending}
              data-testid="button-submit-assessment"
            >
              {submitMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Submit Assessment
            </Button>
          </div>
        )}
      </motion.div>

      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit Assessment</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to submit this assessment? This action cannot be undone.
              Once submitted, you will not be able to make any changes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-submit">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmSubmit}
              data-testid="button-confirm-submit"
            >
              Submit Assessment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
