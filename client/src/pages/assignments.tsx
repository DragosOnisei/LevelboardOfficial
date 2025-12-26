import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { 
  ClipboardCheck, Clock, CheckCircle, XCircle, Play,
  Award, TrendingUp, Calendar, ChevronRight, Star, Lock, Plus
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";

interface Assignment {
  id: string;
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

const assignments: Assignment[] = [
  {
    id: "1",
    title: "Video Editing Fundamentals",
    description: "Test your knowledge of basic video editing concepts and techniques",
    category: "Video Production",
    difficulty: "beginner",
    duration: 15,
    xpReward: 150,
    questionsCount: 20,
    passingScore: 70,
    status: "completed",
    score: 85,
    completedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5),
  },
  {
    id: "2",
    title: "Color Grading Mastery",
    description: "Advanced assignment on color theory and grading workflows",
    category: "Post-Production",
    difficulty: "advanced",
    duration: 30,
    xpReward: 300,
    questionsCount: 25,
    passingScore: 75,
    status: "available",
  },
  {
    id: "3",
    title: "Audio Mixing Basics",
    description: "Evaluate your understanding of audio mixing principles",
    category: "Audio",
    difficulty: "intermediate",
    duration: 20,
    xpReward: 200,
    questionsCount: 15,
    passingScore: 70,
    status: "available",
  },
  {
    id: "4",
    title: "Motion Graphics Principles",
    description: "Test your motion graphics and animation knowledge",
    category: "Motion Design",
    difficulty: "intermediate",
    duration: 25,
    xpReward: 250,
    questionsCount: 20,
    passingScore: 70,
    status: "in-progress",
  },
  {
    id: "5",
    title: "Advanced Compositing",
    description: "Master-level assignment on VFX compositing techniques",
    category: "VFX",
    difficulty: "advanced",
    duration: 45,
    xpReward: 500,
    questionsCount: 30,
    passingScore: 80,
    status: "locked",
    prerequisite: "Color Grading Mastery",
  },
  {
    id: "6",
    title: "Project Management for Creatives",
    description: "Assess your project planning and management skills",
    category: "Soft Skills",
    difficulty: "beginner",
    duration: 15,
    xpReward: 100,
    questionsCount: 15,
    passingScore: 65,
    status: "completed",
    score: 92,
    completedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10),
  },
];

const difficultyColors = {
  beginner: "bg-green-500/10 text-green-600",
  intermediate: "bg-amber-500/10 text-amber-600",
  advanced: "bg-red-500/10 text-red-600",
};

export default function AssignmentsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedTab, setSelectedTab] = useState("available");

  const isManagerOrOwner = user?.role === "manager" || user?.role === "owner";

  const completedAssignments = assignments.filter(a => a.status === "completed");
  const availableAssignments = assignments.filter(a => a.status === "available" || a.status === "in-progress");
  const lockedAssignments = assignments.filter(a => a.status === "locked");

  const totalXpEarned = completedAssignments.reduce((sum, a) => sum + a.xpReward, 0);
  const avgScore = completedAssignments.length > 0
    ? Math.round(completedAssignments.reduce((sum, a) => sum + (a.score || 0), 0) / completedAssignments.length)
    : 0;

  const handleStartAssignment = (assignment: Assignment) => {
    toast({
      title: "Assignment Starting",
      description: `Starting "${assignment.title}". Good luck!`,
    });
  };

  const handleContinueAssignment = (assignment: Assignment) => {
    toast({
      title: "Continuing Assignment",
      description: `Resuming "${assignment.title}"`,
    });
  };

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
          <p className="text-muted-foreground">Test your skills and earn XP rewards</p>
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
                <p className="text-2xl font-bold">{completedAssignments.length}</p>
                <p className="text-sm text-muted-foreground">Completed</p>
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
                <p className="text-2xl font-bold">{availableAssignments.length}</p>
                <p className="text-sm text-muted-foreground">Available</p>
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
                <p className="text-sm text-muted-foreground">Avg Score</p>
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
                <p className="text-sm text-muted-foreground">XP Earned</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="available" data-testid="tab-available">
            Available ({availableAssignments.length})
          </TabsTrigger>
          <TabsTrigger value="completed" data-testid="tab-completed">
            Completed ({completedAssignments.length})
          </TabsTrigger>
          <TabsTrigger value="locked" data-testid="tab-locked">
            Locked ({lockedAssignments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="available" className="space-y-4">
          {availableAssignments.map((assignment, index) => (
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
                      <div className="flex items-center gap-2 mb-2">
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
                        <span>{assignment.questionsCount} questions</span>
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
                        <Button onClick={() => handleContinueAssignment(assignment)} data-testid={`button-continue-${assignment.id}`}>
                          Continue
                          <ChevronRight className="h-4 w-4 ml-1" />
                        </Button>
                      ) : (
                        <Button onClick={() => handleStartAssignment(assignment)} data-testid={`button-start-${assignment.id}`}>
                          <Play className="h-4 w-4 mr-2" />
                          Start
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </TabsContent>

        <TabsContent value="completed" className="space-y-4">
          {completedAssignments.map((assignment, index) => (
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
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="h-5 w-5 text-green-500" />
                        <h3 className="font-semibold text-lg">{assignment.title}</h3>
                        <Badge variant="secondary" className={difficultyColors[assignment.difficulty]}>
                          {assignment.difficulty}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        {assignment.description}
                      </p>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          Completed {assignment.completedAt?.toLocaleDateString()}
                        </span>
                        <Badge variant="secondary">{assignment.category}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-green-500">{assignment.score}%</p>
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
          ))}
        </TabsContent>

        <TabsContent value="locked" className="space-y-4">
          {lockedAssignments.map((assignment, index) => (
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
                      <div className="flex items-center gap-2 mb-2">
                        <Lock className="h-5 w-5 text-muted-foreground" />
                        <h3 className="font-semibold text-lg">{assignment.title}</h3>
                        <Badge variant="secondary" className={difficultyColors[assignment.difficulty]}>
                          {assignment.difficulty}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        {assignment.description}
                      </p>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          {assignment.duration} min
                        </span>
                        <span>{assignment.questionsCount} questions</span>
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
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
