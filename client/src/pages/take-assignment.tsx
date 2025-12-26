import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, ChevronLeft, ChevronRight, Clock, Award, Target,
  CheckCircle, XCircle, AlertCircle, Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import confetti from "canvas-confetti";
import type { Assignment, AssignmentQuestion } from "@shared/schema";

interface AssignmentWithQuestions extends Assignment {
  questions: AssignmentQuestion[];
}

export default function TakeAssignmentPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const params = useParams<{ id: string }>();
  const assignmentId = params.id;

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState<{
    score: number;
    passed: boolean;
    correctAnswers: number;
    totalQuestions: number;
    xpEarned: number;
  } | null>(null);

  const { data: assignment, isLoading } = useQuery<AssignmentWithQuestions>({
    queryKey: ['/api/assignments', assignmentId],
    enabled: !!assignmentId,
  });

  const submitMutation = useMutation({
    mutationFn: async (submissionData: { answers: Record<number, string> }) => {
      // Transform answers from index-based to questionId-based format
      const questions = assignment?.questions || [];
      const answersArray = Object.entries(submissionData.answers).map(([index, answer]) => ({
        questionId: questions[parseInt(index)]?.id,
        answer,
      })).filter(a => a.questionId);

      const response = await apiRequest(
        "POST",
        `/api/users/${user?.id}/assignments/${assignmentId}/submit`,
        { answers: answersArray }
      );
      return response.json();
    },
    onSuccess: (data) => {
      setSubmitted(true);
      setResults(data);
      queryClient.invalidateQueries({ queryKey: ['/api/users', user?.id, 'assignments'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/me'] });
      
      if (data.passed) {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
        toast({
          title: "Congratulations!",
          description: `You passed with ${data.score}% and earned ${data.xpEarned} XP!`,
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Submission Failed",
        description: error.message || "Could not submit your answers. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto flex items-center justify-center min-h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Assignment Not Found</h2>
            <p className="text-muted-foreground mb-4">This assignment doesn't exist or you don't have access to it.</p>
            <Button onClick={() => navigate("/assignments")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Assignments
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const questions = assignment.questions || [];
  const currentQuestion = questions[currentQuestionIndex];
  const totalQuestions = questions.length;
  const progressPercentage = ((currentQuestionIndex + 1) / totalQuestions) * 100;
  const allAnswered = questions.every((_, idx) => answers[idx] !== undefined);

  const handleSelectAnswer = (answer: string) => {
    setAnswers(prev => ({
      ...prev,
      [currentQuestionIndex]: answer,
    }));
  };

  const handleSubmit = () => {
    submitMutation.mutate({ answers });
  };

  if (submitted && results) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <Card>
            <CardHeader className="text-center">
              <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center mb-4 ${
                results.passed ? 'bg-green-500/10' : 'bg-red-500/10'
              }`}>
                {results.passed ? (
                  <CheckCircle className="h-8 w-8 text-green-500" />
                ) : (
                  <XCircle className="h-8 w-8 text-red-500" />
                )}
              </div>
              <CardTitle className="text-2xl">
                {results.passed ? "Congratulations!" : "Keep Practicing!"}
              </CardTitle>
              <CardDescription>
                {results.passed
                  ? "You successfully completed this assignment!"
                  : `You needed ${assignment.passingScore}% to pass. Try again!`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-3xl font-bold text-primary">{results.score}%</p>
                  <p className="text-sm text-muted-foreground">Your Score</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-3xl font-bold">{results.correctAnswers}/{results.totalQuestions}</p>
                  <p className="text-sm text-muted-foreground">Correct</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-3xl font-bold text-amber-500">+{results.xpEarned}</p>
                  <p className="text-sm text-muted-foreground">XP Earned</p>
                </div>
              </div>

              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={() => navigate("/assignments")}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Assignments
                </Button>
                {!results.passed && (
                  <Button onClick={() => {
                    setSubmitted(false);
                    setResults(null);
                    setAnswers({});
                    setCurrentQuestionIndex(0);
                  }}>
                    Try Again
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <Button
          variant="ghost"
          onClick={() => navigate("/assignments")}
          className="mb-4"
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Assignments
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">{assignment.title}</h1>
            <p className="text-muted-foreground">{assignment.description}</p>
          </div>
          <div className="flex items-center gap-4">
            <Badge variant="outline" className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {assignment.duration} min
            </Badge>
            <Badge variant="outline" className="flex items-center gap-1">
              <Target className="h-3 w-3" />
              Pass: {assignment.passingScore}%
            </Badge>
            <Badge className="flex items-center gap-1 bg-primary/10 text-primary">
              <Award className="h-3 w-3" />
              +{assignment.xpReward} XP
            </Badge>
          </div>
        </div>
      </motion.div>

      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted-foreground">
            Question {currentQuestionIndex + 1} of {totalQuestions}
          </span>
          <span className="text-sm font-medium">{Math.round(progressPercentage)}%</span>
        </div>
        <Progress value={progressPercentage} className="h-2" />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestionIndex}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-lg" data-testid={`question-${currentQuestionIndex + 1}`}>
                {currentQuestion?.questionText}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RadioGroup
                value={answers[currentQuestionIndex] || ""}
                onValueChange={handleSelectAnswer}
                className="space-y-3"
              >
                {(currentQuestion?.options as string[] || []).map((option, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center space-x-3 p-3 rounded-md border cursor-pointer hover-elevate ${
                      answers[currentQuestionIndex] === option
                        ? 'border-primary bg-primary/5'
                        : 'border-border'
                    }`}
                    onClick={() => handleSelectAnswer(option)}
                  >
                    <RadioGroupItem value={option} id={`option-${idx}`} />
                    <Label htmlFor={`option-${idx}`} className="cursor-pointer flex-1">
                      {option}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>

      <div className="flex items-center justify-between mt-6">
        <Button
          variant="outline"
          onClick={() => setCurrentQuestionIndex(prev => prev - 1)}
          disabled={currentQuestionIndex === 0}
          data-testid="button-prev-question"
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          Previous
        </Button>

        <div className="flex gap-2">
          {questions.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentQuestionIndex(idx)}
              className={`w-8 h-8 rounded-full text-sm font-medium transition-colors ${
                idx === currentQuestionIndex
                  ? 'bg-primary text-primary-foreground'
                  : answers[idx] !== undefined
                    ? 'bg-primary/20 text-primary'
                    : 'bg-muted text-muted-foreground'
              }`}
              data-testid={`button-question-${idx + 1}`}
            >
              {idx + 1}
            </button>
          ))}
        </div>

        {currentQuestionIndex < totalQuestions - 1 ? (
          <Button
            onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
            disabled={answers[currentQuestionIndex] === undefined}
            data-testid="button-next-question"
          >
            Next
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        ) : (
          <Button
            onClick={handleSubmit}
            disabled={!allAnswered || submitMutation.isPending}
            data-testid="button-submit-assignment"
          >
            {submitMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CheckCircle className="h-4 w-4 mr-2" />
            )}
            Submit
          </Button>
        )}
      </div>
    </div>
  );
}
