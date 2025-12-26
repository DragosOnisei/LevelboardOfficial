import { useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowLeft, 
  Clock, 
  Target, 
  Users,
  CheckCircle,
  XCircle,
  HelpCircle,
  Award,
  Edit
} from "lucide-react";
import { motion } from "framer-motion";
import type { Assignment, AssignmentQuestion, User } from "@shared/schema";

interface AssignmentWithQuestions extends Assignment {
  questions: AssignmentQuestion[];
}

interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  userId: string;
  answers: { questionId: string; answer: string }[];
  score: number | null;
  submittedAt: string | null;
  status: "not_started" | "in_progress" | "completed";
}

const difficultyColors: Record<string, string> = {
  beginner: "bg-green-500/10 text-green-500",
  intermediate: "bg-yellow-500/10 text-yellow-500",
  advanced: "bg-orange-500/10 text-orange-500",
  expert: "bg-red-500/10 text-red-500",
};

export default function AssignmentDetailsPage() {
  const [, params] = useRoute("/assignments/:id/details");
  const assignmentId = params?.id;
  const { user } = useAuth();

  const { data: assignment, isLoading: assignmentLoading } = useQuery<AssignmentWithQuestions>({
    queryKey: ["/api/assignments", assignmentId],
    enabled: !!assignmentId,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const { data: assignees = [], isLoading: assigneesLoading } = useQuery<any[]>({
    queryKey: ["/api/assignments", assignmentId, "assignees"],
    enabled: !!assignmentId,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const submissions = assignees.map(a => ({
    id: a.id,
    assignmentId: a.assignmentId,
    userId: a.userId,
    answers: [],
    score: a.score,
    submittedAt: a.completedAt,
    status: a.status as "not_started" | "in_progress" | "completed",
  }));

  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const isLoading = assignmentLoading || assigneesLoading;

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">Assignment not found</p>
            <Link href="/assignments">
              <Button variant="outline" className="mt-4">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Assignments
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const completedSubmissions = submissions.filter(s => s.status === "completed");
  const inProgressSubmissions = submissions.filter(s => s.status === "in_progress");
  const notStartedCount = submissions.filter(s => s.status === "not_started").length;
  
  const averageScore = completedSubmissions.length > 0
    ? Math.round(completedSubmissions.reduce((sum, s) => sum + (s.score || 0), 0) / completedSubmissions.length)
    : 0;

  const getUserName = (userId: string) => {
    const foundUser = allUsers.find(u => u.id === userId);
    return foundUser?.displayName || "Unknown User";
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between gap-4 flex-wrap"
      >
        <div className="flex items-center gap-4">
          <Link href="/assignments">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">{assignment.title}</h1>
            <p className="text-muted-foreground">{assignment.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={assignment.status === "locked" ? "outline" : "default"}>
            {assignment.status === "locked" ? "Draft" : "Published"}
          </Badge>
          <Badge variant="secondary" className={difficultyColors[assignment.difficulty]}>
            {assignment.difficulty}
          </Badge>
          <Link href={`/assignments/${assignment.id}/edit`}>
            <Button variant="outline" size="sm" data-testid="button-edit">
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Button>
          </Link>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-green-500/10">
                <CheckCircle className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{completedSubmissions.length}</p>
                <p className="text-sm text-muted-foreground">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-blue-500/10">
                <Clock className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{inProgressSubmissions.length}</p>
                <p className="text-sm text-muted-foreground">In Progress</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-gray-500/10">
                <HelpCircle className="h-5 w-5 text-gray-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{notStartedCount}</p>
                <p className="text-sm text-muted-foreground">Not Started</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-purple-500/10">
                <Target className="h-5 w-5 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{averageScore}%</p>
                <p className="text-sm text-muted-foreground">Avg Score</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Assignment Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Duration</p>
              <p className="font-medium">{assignment.duration} min</p>
            </div>
            <div>
              <p className="text-muted-foreground">Pass Rate</p>
              <p className="font-medium">{assignment.passingScore}%</p>
            </div>
            <div>
              <p className="text-muted-foreground">XP Reward</p>
              <p className="font-medium flex items-center gap-1">
                <Award className="h-4 w-4 text-amber-500" />
                {assignment.xpReward} XP
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Questions</p>
              <p className="font-medium">{assignment.questions?.length || 0}</p>
            </div>
          </div>
          {assignment.category && (
            <div>
              <p className="text-muted-foreground text-sm mb-1">Category</p>
              <Badge variant="secondary">{assignment.category}</Badge>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Submissions</CardTitle>
        </CardHeader>
        <CardContent>
          {submissions.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">
              No submissions yet
            </p>
          ) : (
            <div className="space-y-3">
              {submissions.map((submission) => (
                <div
                  key={submission.id}
                  className="flex items-center justify-between p-3 rounded-lg border"
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-full ${
                      submission.status === "completed" 
                        ? "bg-green-500/10" 
                        : submission.status === "in_progress"
                        ? "bg-blue-500/10"
                        : "bg-gray-500/10"
                    }`}>
                      {submission.status === "completed" ? (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      ) : submission.status === "in_progress" ? (
                        <Clock className="h-4 w-4 text-blue-500" />
                      ) : (
                        <HelpCircle className="h-4 w-4 text-gray-500" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">{getUserName(submission.userId)}</p>
                      <p className="text-sm text-muted-foreground">
                        {submission.status === "completed" && submission.submittedAt
                          ? `Submitted ${new Date(submission.submittedAt).toLocaleDateString()}`
                          : submission.status === "in_progress"
                          ? "In progress"
                          : "Not started"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {submission.status === "completed" && submission.score !== null && (
                      <Badge 
                        variant={submission.score >= assignment.passingScore ? "default" : "destructive"}
                      >
                        {submission.score}%
                        {submission.score >= assignment.passingScore ? (
                          <CheckCircle className="h-3 w-3 ml-1" />
                        ) : (
                          <XCircle className="h-3 w-3 ml-1" />
                        )}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
