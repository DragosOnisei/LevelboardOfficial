import { useState } from "react";
import { motion } from "framer-motion";
import { 
  ClipboardCheck, Clock, CheckCircle, XCircle, Play,
  Award, TrendingUp, Calendar, ChevronRight, Star, Lock
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";

interface Assessment {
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
}

const assessments: Assessment[] = [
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
    description: "Advanced assessment on color theory and grading workflows",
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
    description: "Master-level assessment on VFX compositing techniques",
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

export default function AssessmentsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedTab, setSelectedTab] = useState("available");

  const completedAssessments = assessments.filter(a => a.status === "completed");
  const availableAssessments = assessments.filter(a => a.status === "available" || a.status === "in-progress");
  const lockedAssessments = assessments.filter(a => a.status === "locked");

  const totalXpEarned = completedAssessments.reduce((sum, a) => sum + a.xpReward, 0);
  const avgScore = completedAssessments.length > 0
    ? Math.round(completedAssessments.reduce((sum, a) => sum + (a.score || 0), 0) / completedAssessments.length)
    : 0;

  const handleStartAssessment = (assessment: Assessment) => {
    toast({
      title: "Assessment Starting",
      description: `Starting "${assessment.title}". Good luck!`,
    });
  };

  const handleContinueAssessment = (assessment: Assessment) => {
    toast({
      title: "Continuing Assessment",
      description: `Resuming "${assessment.title}"`,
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
            Assessments
          </h1>
          <p className="text-muted-foreground">Test your skills and earn XP rewards</p>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card data-testid="stat-completed">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-green-500/10">
                <CheckCircle className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{completedAssessments.length}</p>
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
                <p className="text-2xl font-bold">{availableAssessments.length}</p>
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
            Available ({availableAssessments.length})
          </TabsTrigger>
          <TabsTrigger value="completed" data-testid="tab-completed">
            Completed ({completedAssessments.length})
          </TabsTrigger>
          <TabsTrigger value="locked" data-testid="tab-locked">
            Locked ({lockedAssessments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="available" className="space-y-4">
          {availableAssessments.map((assessment, index) => (
            <motion.div
              key={assessment.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card data-testid={`assessment-card-${assessment.id}`}>
                <CardContent className="p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-lg">{assessment.title}</h3>
                        <Badge variant="secondary" className={difficultyColors[assessment.difficulty]}>
                          {assessment.difficulty}
                        </Badge>
                        {assessment.status === "in-progress" && (
                          <Badge variant="outline" className="gap-1">
                            <Clock className="h-3 w-3" />
                            In Progress
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        {assessment.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          {assessment.duration} min
                        </span>
                        <span>{assessment.questionsCount} questions</span>
                        <span>Pass: {assessment.passingScore}%</span>
                        <Badge variant="secondary">{assessment.category}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-lg font-bold text-primary">+{assessment.xpReward} XP</p>
                        <p className="text-xs text-muted-foreground">reward</p>
                      </div>
                      {assessment.status === "in-progress" ? (
                        <Button onClick={() => handleContinueAssessment(assessment)} data-testid={`button-continue-${assessment.id}`}>
                          Continue
                          <ChevronRight className="h-4 w-4 ml-1" />
                        </Button>
                      ) : (
                        <Button onClick={() => handleStartAssessment(assessment)} data-testid={`button-start-${assessment.id}`}>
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
          {completedAssessments.map((assessment, index) => (
            <motion.div
              key={assessment.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card data-testid={`assessment-completed-${assessment.id}`}>
                <CardContent className="p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="h-5 w-5 text-green-500" />
                        <h3 className="font-semibold text-lg">{assessment.title}</h3>
                        <Badge variant="secondary" className={difficultyColors[assessment.difficulty]}>
                          {assessment.difficulty}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        {assessment.description}
                      </p>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          Completed {assessment.completedAt?.toLocaleDateString()}
                        </span>
                        <Badge variant="secondary">{assessment.category}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-green-500">{assessment.score}%</p>
                        <p className="text-xs text-muted-foreground">Score</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-primary">+{assessment.xpReward}</p>
                        <p className="text-xs text-muted-foreground">XP earned</p>
                      </div>
                      <Button variant="outline" data-testid={`button-retake-${assessment.id}`}>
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
          {lockedAssessments.map((assessment, index) => (
            <motion.div
              key={assessment.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="opacity-60" data-testid={`assessment-locked-${assessment.id}`}>
                <CardContent className="p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Lock className="h-5 w-5 text-muted-foreground" />
                        <h3 className="font-semibold text-lg">{assessment.title}</h3>
                        <Badge variant="secondary" className={difficultyColors[assessment.difficulty]}>
                          {assessment.difficulty}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        {assessment.description}
                      </p>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          {assessment.duration} min
                        </span>
                        <span>{assessment.questionsCount} questions</span>
                        <Badge variant="secondary">{assessment.category}</Badge>
                      </div>
                      {assessment.prerequisite && (
                        <p className="text-sm text-amber-600 mt-2 flex items-center gap-1">
                          <Lock className="h-3 w-3" />
                          Requires: {assessment.prerequisite}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-lg font-bold text-muted-foreground">+{assessment.xpReward} XP</p>
                        <p className="text-xs text-muted-foreground">reward</p>
                      </div>
                      <Button disabled data-testid={`button-locked-${assessment.id}`}>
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
