import { motion } from "framer-motion";
import { useRoute, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { 
  ClipboardList, ArrowLeft, Clock, CheckCircle, User, MessageSquare,
  ChevronDown, ChevronUp
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { format } from "date-fns";
import type { AssessmentAssignmentWithDetails } from "@shared/schema";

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

const scoreColors = [
  "bg-red-500",
  "bg-orange-500", 
  "bg-yellow-500",
  "bg-lime-500",
  "bg-green-500",
];

function ScoreBadge({ score, label }: { score: number | null | undefined; label: string }) {
  if (score === null || score === undefined) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">{label}:</span>
        <Badge variant="outline" className="text-xs">-</Badge>
      </div>
    );
  }
  
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">{label}:</span>
      <Badge className={`${scoreColors[score - 1] || scoreColors[0]} text-white text-xs`}>
        {score}
      </Badge>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map(i => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    </div>
  );
}

export default function AssessmentDetailPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [match, params] = useRoute("/assessments/:id");
  const assessmentId = params?.id;
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());

  const { data: assignment, isLoading } = useQuery<AssessmentAssignmentWithDetails>({
    queryKey: ['/api/assessments/assignments', assessmentId],
    enabled: !!assessmentId,
  });

  const toggleQuestion = (questionId: string) => {
    setExpandedQuestions(prev => {
      const next = new Set(prev);
      if (next.has(questionId)) {
        next.delete(questionId);
      } else {
        next.add(questionId);
      }
      return next;
    });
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
            <Button onClick={() => navigate("/assessments")} data-testid="button-back-to-assessments">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Assessments
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isSelfAssessment = assignment.isSelfAssessment;
  const isAssessee = user?.id === assignment.assesseeId;
  const isAssessor = user?.id === assignment.assessorId;

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Button 
          variant="ghost" 
          onClick={() => navigate("/assessments")}
          className="mb-4"
          data-testid="button-back"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Assessments
        </Button>

        <div className="flex items-start justify-between gap-4 mb-6">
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
              <h1 className="text-xl font-bold">
                {isSelfAssessment ? "Self-Assessment" : `Assessment for ${assignment.assesseeName}`}
              </h1>
              <p className="text-muted-foreground">{assignment.cycleName}</p>
            </div>
          </div>
          <Badge className={statusColors[assignment.status as keyof typeof statusColors] || statusColors.pending}>
            {statusLabels[assignment.status as keyof typeof statusLabels] || "Pending"}
          </Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-2 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                <User className="h-4 w-4" />
                <span>Assessee</span>
              </div>
              <p className="font-medium">{assignment.assesseeName}</p>
              {assignment.assesseeRole && (
                <p className="text-sm text-muted-foreground capitalize">{assignment.assesseeRole}</p>
              )}
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                <MessageSquare className="h-4 w-4" />
                <span>Assessor</span>
              </div>
              <p className="font-medium">{assignment.assessorName}</p>
              {assignment.selfSubmittedAt && (
                <p className="text-xs text-muted-foreground">
                  Self submitted: {format(new Date(assignment.selfSubmittedAt), "MMM d, yyyy")}
                </p>
              )}
              {assignment.assessorSubmittedAt && (
                <p className="text-xs text-muted-foreground">
                  Assessor submitted: {format(new Date(assignment.assessorSubmittedAt), "MMM d, yyyy")}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-3">
          <h2 className="font-medium">Questions</h2>
          
          {assignment.questions?.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground">No questions available for this assessment.</p>
              </CardContent>
            </Card>
          ) : (
            assignment.questions?.map((question, index) => (
              <Collapsible
                key={question.id}
                open={expandedQuestions.has(question.id)}
                onOpenChange={() => toggleQuestion(question.id)}
              >
                <Card data-testid={`question-card-${question.id}`}>
                  <CollapsibleTrigger asChild>
                    <CardHeader className="cursor-pointer hover-elevate py-3 px-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">Q{index + 1}</span>
                            {question.category && (
                              <Badge variant="outline" className="text-xs">{question.category}</Badge>
                            )}
                          </div>
                          <p className="font-medium mt-1 line-clamp-2">{question.questionText}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <ScoreBadge score={question.selfAnswer?.score} label="Self" />
                          {question.responseType === "both_parties" && (
                            <ScoreBadge score={question.assessorAnswer?.score} label="Assessor" />
                          )}
                          {expandedQuestions.has(question.id) ? (
                            <ChevronUp className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0 pb-4 px-4 border-t">
                      <div className="grid gap-4 md:grid-cols-2 pt-4">
                        <div>
                          <h4 className="text-sm font-medium mb-2">Self-Assessment Response</h4>
                          {question.selfAnswer?.responseText ? (
                            <p className="text-sm text-muted-foreground">
                              {question.selfAnswer.responseText}
                            </p>
                          ) : (
                            <p className="text-sm text-muted-foreground italic">No response yet</p>
                          )}
                        </div>
                        
                        {question.responseType === "both_parties" && (
                          <div>
                            <h4 className="text-sm font-medium mb-2">Assessor Response</h4>
                            {question.assessorAnswer?.responseText ? (
                              <p className="text-sm text-muted-foreground">
                                {question.assessorAnswer.responseText}
                              </p>
                            ) : (
                              <p className="text-sm text-muted-foreground italic">No response yet</p>
                            )}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}
