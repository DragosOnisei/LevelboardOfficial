import { useState, useMemo, useEffect, useRef } from "react";
import { useRoute, useLocation } from "wouter";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  ArrowLeft, Play, CheckCircle, XCircle, Plus, Trash2, Save, Pencil,
  Award, Zap, Layers, Download, Upload, Clock, AlertCircle, FileArchive, Timer,
  CloudUpload
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { allDepartmentSkillTrees, type SkillNode } from "@shared/skill-tree-data";

interface QuizQuestionFromAPI {
  id: string;
  questionText: string;
  answers: { id: string; answerText: string }[];
}

interface QuizQuestion {
  id: string;
  question: string;
  answers: { id: string; text: string }[];
}

interface QuizSubmitResult {
  score: number; // percentage (0-100)
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  xpAwarded: number;
  requiresProjectSubmission?: boolean;
}

interface TutorialData {
  skillId: string;
  videoUrl?: string;
  tutorialTitle?: string;
}

interface CompletionData {
  completed: boolean;
  passed?: boolean;
  score?: number;
  xpAwarded?: number;
  status?: string;
  quizDurationSeconds?: number;
}

interface ProjectAsset {
  id: number;
  skillId: string;
  fileName: string;
  fileSize: number;
  objectPath: string;
}

interface ProjectSubmission {
  id: number;
  userId: number;
  skillId: string;
  status: "pending" | "approved" | "rejected";
  feedback?: string;
  submittedAt: string;
  reviewedAt?: string;
  quizDurationSeconds?: number;
  workDurationSeconds?: number;
  downloadStartedAt?: string;
}

function getEmbedUrl(url: string): string | null {
  if (!url) return null;
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\s]+)/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  if (url.includes('frame.io') || url.includes('embed')) return url;
  return url;
}

function findSkillNode(skillId: string): { node: SkillNode; departmentName: string; pathName: string } | null {
  for (const dept of allDepartmentSkillTrees) {
    for (const path of dept.paths) {
      const node = path.nodes.find(n => n.id === skillId);
      if (node) {
        return { node, departmentName: dept.name, pathName: path.name };
      }
    }
  }
  return null;
}

export default function TutorialDetailPage() {
  const [, params] = useRoute("/tutorial/:skillId");
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const skillId = params?.skillId || "";
  const skillInfo = useMemo(() => findSkillNode(skillId), [skillId]);
  
  const canEdit = user?.role === "manager" || user?.role === "owner";
  
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<QuizSubmitResult | null>(null);
  const [isEditingVideo, setIsEditingVideo] = useState(false);
  const [editVideoUrl, setEditVideoUrl] = useState("");
  const [isEditingQuiz, setIsEditingQuiz] = useState(false);
  const [editableQuestions, setEditableQuestions] = useState<QuizQuestion[]>([]);
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizElapsedTime, setQuizElapsedTime] = useState(0);
  const [finalQuizTime, setFinalQuizTime] = useState<number | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  const [projectDownloadStarted, setProjectDownloadStarted] = useState(false);
  const [projectWorkElapsedTime, setProjectWorkElapsedTime] = useState(0);
  const [downloadStartedAt, setDownloadStartedAt] = useState<string | null>(null);
  const projectTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const uploadDropzoneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (quizStarted && !quizResult) {
      timerIntervalRef.current = setInterval(() => {
        setQuizElapsedTime((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [quizStarted, quizResult]);

  useEffect(() => {
    const storageKey = `project_download_${skillId}_${user?.id}`;
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const downloadTime = new Date(stored);
      setDownloadStartedAt(stored);
      setProjectDownloadStarted(true);
      const elapsedSeconds = Math.floor((Date.now() - downloadTime.getTime()) / 1000);
      setProjectWorkElapsedTime(elapsedSeconds);
    }
  }, [skillId, user?.id]);

  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m ${secs}s`;
    }
    return `${mins}m ${secs}s`;
  };

  const handleStartQuiz = () => {
    setQuizStarted(true);
    setQuizElapsedTime(0);
    setAnswers({});
    setQuizResult(null);
    setFinalQuizTime(null);
  };
  
  const { data: tutorialData, isLoading: tutorialLoading } = useQuery<TutorialData>({
    queryKey: ["/api/skill-tutorials", skillId],
    enabled: !!skillId,
  });
  
  const { data: quizQuestions = [], isLoading: quizLoading } = useQuery<QuizQuestionFromAPI[], Error, QuizQuestion[], string[]>({
    queryKey: ["/api/skill-tutorials", skillId, "quiz"],
    enabled: !!skillId,
    select: (data: QuizQuestionFromAPI[]): QuizQuestion[] => {
      return data.map((q) => ({
        id: q.id,
        question: q.questionText,
        answers: q.answers.map((a) => ({
          id: a.id,
          text: a.answerText,
        })),
      }));
    },
  });
  
  const { data: completionData } = useQuery<CompletionData>({
    queryKey: ["/api/skill-tutorials", skillId, "completion", user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/skill-tutorials/${skillId}/completion?userId=${user?.id}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!skillId && !!user?.id,
  });

  const quizPassed = completionData?.passed || completionData?.completed || quizResult?.passed;
  
  const { data: projectAsset, isLoading: projectAssetLoading } = useQuery<ProjectAsset | null>({
    queryKey: ["/api/skill-tutorials", skillId, "project-files"],
    queryFn: async () => {
      const res = await fetch(`/api/skill-tutorials/${skillId}/project-files`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch project files");
      return res.json();
    },
    enabled: !!skillId && quizPassed,
  });
  
  const { data: projectSubmission, isLoading: submissionLoading } = useQuery<ProjectSubmission | null>({
    queryKey: ["/api/skill-tutorials", skillId, "project-submission", { userId: user?.id }],
    queryFn: async () => {
      const res = await fetch(`/api/skill-tutorials/${skillId}/project-submission?userId=${user?.id}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch project submission");
      return res.json();
    },
    enabled: !!skillId && !!user?.id && quizPassed,
  });

  useEffect(() => {
    if (projectDownloadStarted && !projectSubmission) {
      projectTimerRef.current = setInterval(() => {
        setProjectWorkElapsedTime((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (projectTimerRef.current) {
        clearInterval(projectTimerRef.current);
      }
    };
  }, [projectDownloadStarted, projectSubmission]);

  const handleFileSelect = (file: File) => {
    const maxSize = 1024 * 1024 * 1024; // 1GB
    if (file.size > maxSize) {
      toast({
        title: "File too large",
        description: "Maximum file size is 1GB",
        variant: "destructive",
      });
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile || !user?.id) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const res = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: selectedFile.name,
          size: selectedFile.size,
          contentType: selectedFile.type,
        }),
      });

      if (!res.ok) throw new Error("Failed to get upload URL");

      const { uploadURL } = await res.json();

      const xhr = new XMLHttpRequest();
      xhr.open("PUT", uploadURL, true);
      xhr.setRequestHeader("Content-Type", selectedFile.type);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          setUploadProgress(percent);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const objectPath = new URL(uploadURL).pathname;
          submitProjectMutation.mutate({
            objectKey: objectPath,
            fileName: selectedFile.name,
            fileSize: selectedFile.size,
          });
          setUploadDialogOpen(false);
          setSelectedFile(null);
          setUploadProgress(0);
        } else {
          throw new Error("Upload failed");
        }
        setIsUploading(false);
      };

      xhr.onerror = () => {
        setIsUploading(false);
        toast({
          title: "Upload failed",
          description: "Please try again",
          variant: "destructive",
        });
      };

      xhr.send(selectedFile);
    } catch (error) {
      setIsUploading(false);
      toast({
        title: "Upload failed",
        description: "Please try again",
        variant: "destructive",
      });
    }
  };
  
  const submitQuizMutation = useMutation({
    mutationFn: async (submitAnswers: Record<string, string>) => {
      setFinalQuizTime(quizElapsedTime);
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      const res = await fetch(`/api/skill-tutorials/${skillId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user?.id,
          answers: submitAnswers,
          timeTaken: quizElapsedTime,
        }),
        credentials: "include",
      });
      const data = await res.json();
      
      // Handle "Already completed" as a success case
      if (res.status === 400 && data.error === "Already completed" && data.completion) {
        return {
          passed: data.completion.passed,
          score: data.completion.quizScore,
          xpAwarded: data.completion.xpAwarded || 0,
          completion: data.completion,
          alreadyCompleted: true,
          requiresProjectSubmission: !!projectAsset,
        };
      }
      
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit quiz");
      }
      return data;
    },
    onSuccess: (result: QuizSubmitResult & { alreadyCompleted?: boolean }) => {
      setQuizResult(result);
      if (result.passed) {
        if (result.alreadyCompleted) {
          // Already passed before - just refresh the data and inform user
          toast({
            title: "Quiz Already Passed",
            description: "You've already passed this quiz. You can proceed to download the project files.",
          });
        } else {
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
          });
          toast({
            title: "Congratulations!",
            description: result.requiresProjectSubmission 
              ? `You have passed the Knowledge Check! (Completed in ${formatTime(finalQuizTime || quizElapsedTime)})`
              : `You passed and earned ${result.xpAwarded} XP! (Completed in ${formatTime(finalQuizTime || quizElapsedTime)})`,
          });
        }
      } else {
        toast({
          title: "Not Quite There Yet",
          description: "Please watch the tutorial video again and try the quiz once more. You've got this!",
          variant: "destructive",
        });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials", skillId, "completion"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit quiz. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  const updateVideoMutation = useMutation({
    mutationFn: async (videoUrl: string) => {
      return apiRequest("PUT", `/api/skill-tutorials/${skillId}/video`, { videoUrl });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials", skillId] });
      toast({ title: "Video Updated", description: "The video URL has been saved." });
      setIsEditingVideo(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update video.", variant: "destructive" });
    },
  });
  
  const updateQuizMutation = useMutation({
    mutationFn: async (questions: QuizQuestion[]) => {
      return apiRequest("PUT", `/api/skill-tutorials/${skillId}/quiz`, { questions });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials", skillId, "quiz"] });
      toast({ title: "Quiz Updated", description: "The quiz has been saved." });
      setIsEditingQuiz(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update quiz.", variant: "destructive" });
    },
  });

  const MAX_WORK_DURATION_SECONDS = 86340; // 23 hours 59 minutes

  const submitProjectMutation = useMutation({
    mutationFn: async (data: { objectKey: string; fileName: string; fileSize: number }) => {
      if (projectTimerRef.current) {
        clearInterval(projectTimerRef.current);
      }
      
      // Check if work duration exceeds maximum allowed time
      if (projectDownloadStarted && projectWorkElapsedTime > MAX_WORK_DURATION_SECONDS) {
        throw new Error("Work duration exceeded maximum allowed time of 23 hours 59 minutes. Submission auto-failed.");
      }
      
      return apiRequest("POST", `/api/skill-tutorials/${skillId}/project-submission`, {
        userId: user?.id,
        ...data,
        quizDurationSeconds: finalQuizTime || completionData?.quizDurationSeconds || null,
        workDurationSeconds: projectDownloadStarted ? projectWorkElapsedTime : null,
        downloadStartedAt: downloadStartedAt || null,
      });
    },
    onSuccess: () => {
      const storageKey = `project_download_${skillId}_${user?.id}`;
      localStorage.removeItem(storageKey);
      
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials", skillId, "project-submission"] });
      toast({
        title: "Project Submitted",
        description: "Your project has been submitted for review. You'll be notified when it's approved.",
      });
    },
    onError: (error: Error) => {
      // Check if this is an auto-fail due to time limit
      const isAutoFail = error.message.includes("auto-failed") || error.message.includes("23 hours 59 minutes");
      
      if (isAutoFail) {
        // Clear localStorage and reset timer state so user can re-download
        const storageKey = `project_download_${skillId}_${user?.id}`;
        localStorage.removeItem(storageKey);
        setProjectDownloadStarted(false);
        setProjectWorkElapsedTime(0);
        setDownloadStartedAt(null);
        if (projectTimerRef.current) {
          clearInterval(projectTimerRef.current);
        }
        
        toast({
          title: "Time Limit Exceeded",
          description: "Your project work time exceeded the 23h 59m limit. Please download the project files again to restart the timer.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Submission Failed",
          description: error.message || "Failed to submit project. Please try again.",
          variant: "destructive",
        });
      }
    },
  });

  const handleDownloadProjectFiles = async () => {
    try {
      const res = await fetch(`/api/skill-tutorials/${skillId}/project-files/download?userId=${user?.id}`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to get download URL");
      }
      const data = await res.json();
      if (data.downloadUrl) {
        window.open(data.downloadUrl, "_blank");
        
        if (!projectDownloadStarted) {
          const now = new Date().toISOString();
          const storageKey = `project_download_${skillId}_${user?.id}`;
          localStorage.setItem(storageKey, now);
          setDownloadStartedAt(now);
          setProjectDownloadStarted(true);
          setProjectWorkElapsedTime(0);
          
          await fetch(`/api/skill-tutorials/${skillId}/download-started`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: user?.id }),
          });
        }
      }
    } catch (error) {
      toast({
        title: "Download Error",
        description: error instanceof Error ? error.message : "Failed to download project files.",
        variant: "destructive",
      });
    }
  };

  
  const handleSubmitQuiz = () => {
    submitQuizMutation.mutate(answers);
  };
  
  const handleStartEditQuiz = () => {
    setEditableQuestions(quizQuestions.length > 0 ? [...quizQuestions] : []);
    setIsEditingQuiz(true);
  };
  
  const addQuestion = () => {
    setEditableQuestions([
      ...editableQuestions,
      { id: `q-${Date.now()}`, question: "", answers: [{ id: `a-${Date.now()}`, text: "" }] },
    ]);
  };
  
  const removeQuestion = (qIndex: number) => {
    setEditableQuestions(editableQuestions.filter((_, i) => i !== qIndex));
  };
  
  const updateQuestionText = (qIndex: number, text: string) => {
    const updated = [...editableQuestions];
    updated[qIndex].question = text;
    setEditableQuestions(updated);
  };
  
  const addAnswer = (qIndex: number) => {
    const updated = [...editableQuestions];
    updated[qIndex].answers.push({ id: `a-${Date.now()}`, text: "" });
    setEditableQuestions(updated);
  };
  
  const removeAnswer = (qIndex: number, aIndex: number) => {
    const updated = [...editableQuestions];
    updated[qIndex].answers = updated[qIndex].answers.filter((_, i) => i !== aIndex);
    setEditableQuestions(updated);
  };
  
  const updateAnswerText = (qIndex: number, aIndex: number, text: string) => {
    const updated = [...editableQuestions];
    updated[qIndex].answers[aIndex].text = text;
    setEditableQuestions(updated);
  };
  
  const embedUrl = tutorialData?.videoUrl ? getEmbedUrl(tutorialData.videoUrl) : null;
  
  if (!skillInfo) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Button variant="ghost" onClick={() => setLocation("/skill-tree")} data-testid="button-back">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Skill Tree
        </Button>
        <Card className="mt-6">
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">Skill not found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  const { node, departmentName, pathName } = skillInfo;
  const isLoading = tutorialLoading || quizLoading;
  
  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-4"
      >
        <Button variant="ghost" onClick={() => setLocation("/skill-tree")} data-testid="button-back">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{departmentName}</span>
          <span>/</span>
          <span>{pathName}</span>
        </div>
      </motion.div>
      
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <CardTitle className="text-2xl">{node.name}</CardTitle>
                <p className="text-muted-foreground mt-1">{node.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="gap-1">
                  <Layers className="h-3 w-3" />
                  Tier {node.tier}
                </Badge>
                <Badge variant="secondary" className="gap-1">
                  <Zap className="h-3 w-3" />
                  {node.xpRequired} XP Required
                </Badge>
                <Badge className="gap-1">
                  <Award className="h-3 w-3" />
                  +{node.xpReward} XP
                </Badge>
              </div>
            </div>
          </CardHeader>
        </Card>
      </motion.div>
      
      {completionData?.completed && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Card className="border-green-500/50 bg-green-500/5">
            <CardContent className="p-4 flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <span className="font-medium text-green-700 dark:text-green-400">
                Completed! You earned {completionData.xpAwarded} XP.
              </span>
            </CardContent>
          </Card>
        </motion.div>
      )}
      
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Play className="h-5 w-5" />
              Tutorial Video
            </CardTitle>
            {canEdit && !isEditingVideo && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditVideoUrl(tutorialData?.videoUrl || "");
                  setIsEditingVideo(true);
                }}
                data-testid="button-edit-video"
              >
                <Pencil className="h-4 w-4 mr-1" />
                Edit
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {isEditingVideo ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="videoUrl">Video URL</Label>
                  <Input
                    id="videoUrl"
                    placeholder="https://youtube.com/watch?v=... or https://vimeo.com/..."
                    value={editVideoUrl}
                    onChange={(e) => setEditVideoUrl(e.target.value)}
                    data-testid="input-video-url"
                  />
                  <p className="text-xs text-muted-foreground">
                    Supports YouTube, Vimeo, and Frame.io URLs
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => updateVideoMutation.mutate(editVideoUrl)}
                    disabled={updateVideoMutation.isPending}
                    data-testid="button-save-video"
                  >
                    <Save className="h-4 w-4 mr-1" />
                    Save
                  </Button>
                  <Button variant="outline" onClick={() => setIsEditingVideo(false)} data-testid="button-cancel-video">
                    Cancel
                  </Button>
                </div>
              </div>
            ) : embedUrl ? (
              <div className="aspect-video rounded-md overflow-hidden bg-muted">
                <iframe
                  src={embedUrl}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  title={`${node.name} Tutorial`}
                  data-testid="video-iframe"
                />
              </div>
            ) : (
              <div className="aspect-video rounded-md bg-muted flex items-center justify-center">
                <p className="text-muted-foreground">No video available</p>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
      
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle className="text-lg">Knowledge Check</CardTitle>
            {canEdit && !isEditingQuiz && (
              <Button variant="ghost" size="sm" onClick={handleStartEditQuiz} data-testid="button-edit-quiz">
                <Pencil className="h-4 w-4 mr-1" />
                Edit Quiz
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-24 rounded-md" />
                ))}
              </div>
            ) : isEditingQuiz ? (
              <div className="space-y-6">
                {editableQuestions.map((q, qIndex) => (
                  <div key={q.id} className="p-4 border rounded-md space-y-4">
                    <div className="flex items-start gap-2">
                      <div className="flex-1 space-y-2">
                        <Label>Question {qIndex + 1}</Label>
                        <Input
                          value={q.question}
                          onChange={(e) => updateQuestionText(qIndex, e.target.value)}
                          placeholder="Enter question..."
                          data-testid={`input-question-${qIndex}`}
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeQuestion(qIndex)}
                        data-testid={`button-remove-question-${qIndex}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    <div className="pl-4 space-y-2">
                      <Label className="text-sm text-muted-foreground">Answers</Label>
                      {q.answers.map((a, aIndex) => (
                        <div key={a.id} className="flex items-center gap-2">
                          <Input
                            value={a.text}
                            onChange={(e) => updateAnswerText(qIndex, aIndex, e.target.value)}
                            placeholder={`Answer ${aIndex + 1}`}
                            className="flex-1"
                            data-testid={`input-answer-${qIndex}-${aIndex}`}
                          />
                          {q.answers.length > 1 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removeAnswer(qIndex, aIndex)}
                              data-testid={`button-remove-answer-${qIndex}-${aIndex}`}
                            >
                              <Trash2 className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          )}
                        </div>
                      ))}
                      <Button variant="ghost" size="sm" onClick={() => addAnswer(qIndex)} data-testid={`button-add-answer-${qIndex}`}>
                        <Plus className="h-4 w-4 mr-1" />
                        Add Answer
                      </Button>
                    </div>
                  </div>
                ))}
                <Button variant="outline" onClick={addQuestion} data-testid="button-add-question">
                  <Plus className="h-4 w-4 mr-1" />
                  Add Question
                </Button>
                <div className="flex gap-2 pt-4 border-t">
                  <Button
                    onClick={() => updateQuizMutation.mutate(editableQuestions)}
                    disabled={updateQuizMutation.isPending}
                    data-testid="button-save-quiz"
                  >
                    <Save className="h-4 w-4 mr-1" />
                    Save Quiz
                  </Button>
                  <Button variant="outline" onClick={() => setIsEditingQuiz(false)} data-testid="button-cancel-quiz">
                    Cancel
                  </Button>
                </div>
              </div>
            ) : quizQuestions.length > 0 ? (
              <div className="space-y-6">
                {/* Quiz already passed from previous session - show completed state */}
                {quizPassed && !quizStarted && !quizResult ? (
                  <div className="text-center py-8">
                    <div className="p-4 rounded-full bg-green-500/10 w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                      <CheckCircle className="h-8 w-8 text-green-500" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2 text-green-600 dark:text-green-400">Knowledge Check Completed</h3>
                    <p className="text-muted-foreground mb-2">
                      You have already passed this quiz with a score of {completionData?.quizScore || 100}%.
                    </p>
                    {completionData?.quizDurationSeconds && (
                      <p className="text-sm text-muted-foreground">
                        Completed in {formatTime(completionData.quizDurationSeconds)}
                      </p>
                    )}
                    {projectAsset && (
                      <p className="text-sm text-primary mt-4">
                        Scroll down to download your project files and complete the next step.
                      </p>
                    )}
                  </div>
                ) : !quizStarted && !quizResult ? (
                  <div className="text-center py-8">
                    <div className="p-4 rounded-full bg-primary/10 w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                      <Play className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">Ready to Test Your Knowledge?</h3>
                    <p className="text-muted-foreground mb-6">
                      Complete the quiz to unlock the next step. A timer will start once you begin.
                    </p>
                    <Button onClick={handleStartQuiz} size="lg" data-testid="button-start-quiz">
                      <Play className="h-4 w-4 mr-2" />
                      Start Quiz
                    </Button>
                  </div>
                ) : (
                  <>
                    {(quizStarted || quizResult) && (
                      <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg mb-4">
                        <div className="flex items-center gap-2">
                          <Timer className="h-4 w-4 text-primary" />
                          <span className="text-sm font-medium">Time Elapsed</span>
                        </div>
                        <Badge variant="secondary" className="font-mono text-lg">
                          {formatTime(quizResult ? (finalQuizTime || quizElapsedTime) : quizElapsedTime)}
                        </Badge>
                      </div>
                    )}
                    {quizQuestions.map((q, index) => (
                      <div key={q.id} className="space-y-3">
                        <p className="font-medium">
                          {index + 1}. {q.question}
                        </p>
                        <RadioGroup
                          value={answers[q.id] || ""}
                          onValueChange={(value) => setAnswers({ ...answers, [q.id]: value })}
                          disabled={!!quizResult}
                          data-testid={`radio-group-${q.id}`}
                        >
                          {q.answers.map((a) => (
                            <div key={a.id} className="flex items-center space-x-2">
                              <RadioGroupItem value={a.id} id={a.id} data-testid={`radio-${a.id}`} />
                              <Label htmlFor={a.id} className="cursor-pointer">{a.text}</Label>
                            </div>
                          ))}
                        </RadioGroup>
                      </div>
                    ))}
                
                    {quizResult ? (
                      <div className="pt-4 border-t space-y-4">
                        <div className="flex items-center gap-4">
                          {quizResult.passed ? (
                            <CheckCircle className="h-6 w-6 text-green-500" />
                          ) : (
                            <XCircle className="h-6 w-6 text-destructive" />
                          )}
                          <div>
                            <p className="font-semibold">
                              {quizResult.score}%
                            </p>
                          </div>
                        </div>
                        <Progress value={quizResult.score} className="h-2" />
                        {!quizResult.passed && (
                          <Button
                            variant="outline"
                            onClick={() => {
                              setQuizResult(null);
                              setAnswers({});
                              setQuizStarted(true);
                              setQuizElapsedTime(0);
                              setFinalQuizTime(null);
                            }}
                            data-testid="button-retry-quiz"
                          >
                            Try Again
                          </Button>
                        )}
                      </div>
                    ) : (
                      <Button
                        onClick={handleSubmitQuiz}
                        disabled={Object.keys(answers).length < quizQuestions.length || submitQuizMutation.isPending}
                        data-testid="button-submit-quiz"
                      >
                        {submitQuizMutation.isPending ? "Submitting..." : "Submit Answers"}
                      </Button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <p>No quiz questions available for this skill.</p>
                {canEdit && (
                  <Button variant="outline" className="mt-4" onClick={handleStartEditQuiz} data-testid="button-create-quiz">
                    <Plus className="h-4 w-4 mr-1" />
                    Create Quiz
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {quizPassed && projectAsset && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileArchive className="h-5 w-5" />
                Project Files
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  This skill requires a practical project submission. Download the project files, complete the work offline, and upload your video submission for manager approval.
                </AlertDescription>
              </Alert>

              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <div className="flex-1 space-y-2">
                  <h4 className="font-medium text-sm">Step 1: Download Project Files</h4>
                  <p className="text-sm text-muted-foreground">
                    {projectAsset.fileName}
                  </p>
                  <Button 
                    onClick={handleDownloadProjectFiles}
                    variant="outline"
                    data-testid="button-download-project"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download Project Files
                  </Button>
                  {projectDownloadStarted && !projectSubmission && (
                    <div className="flex items-center gap-2 mt-3 p-3 bg-muted rounded-md">
                      <Timer className="h-4 w-4 text-primary animate-pulse" />
                      <div>
                        <p className="text-sm font-medium" data-testid="text-project-timer">
                          Project Work Time: {formatTime(projectWorkElapsedTime)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Timer started when you downloaded the files
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t pt-6">
                <h4 className="font-medium text-sm mb-2">Step 2: Submit Your Work</h4>
                
                {projectSubmission ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      {projectSubmission.status === "pending" && (
                        <>
                          <Clock className="h-5 w-5 text-amber-500" />
                          <div>
                            <p className="font-medium" data-testid="text-submission-status">Submission Pending Review</p>
                            <p className="text-sm text-muted-foreground">
                              Your submission is awaiting manager approval.
                            </p>
                          </div>
                        </>
                      )}
                      {projectSubmission.status === "approved" && (
                        <>
                          <CheckCircle className="h-5 w-5 text-green-500" />
                          <div>
                            <p className="font-medium text-green-700 dark:text-green-400" data-testid="text-submission-status">
                              Submission Approved
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Congratulations! Your project has been approved.
                            </p>
                          </div>
                        </>
                      )}
                      {projectSubmission.status === "rejected" && (
                        <>
                          <XCircle className="h-5 w-5 text-destructive" />
                          <div>
                            <p className="font-medium text-destructive" data-testid="text-submission-status">
                              Submission Rejected
                            </p>
                            {projectSubmission.feedback && (
                              <p className="text-sm text-muted-foreground mt-1">
                                Feedback: {projectSubmission.feedback}
                              </p>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                    
                    {(projectSubmission.quizDurationSeconds || projectSubmission.workDurationSeconds) && (
                      <div className="p-3 bg-muted rounded-md space-y-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          Completion Times
                        </p>
                        <div className="flex flex-wrap gap-4">
                          {projectSubmission.quizDurationSeconds && (
                            <div className="flex items-center gap-2">
                              <Timer className="h-4 w-4 text-primary" />
                              <span className="text-sm" data-testid="text-quiz-duration">
                                Quiz: {formatTime(projectSubmission.quizDurationSeconds)}
                              </span>
                            </div>
                          )}
                          {projectSubmission.workDurationSeconds && (
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4 text-primary" />
                              <span className="text-sm" data-testid="text-work-duration">
                                Project Work: {formatTime(projectSubmission.workDurationSeconds)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {projectSubmission.status === "rejected" && (
                      <div className="pt-2">
                        <p className="text-sm text-muted-foreground mb-2">
                          Please review the feedback and submit new project files:
                        </p>
                        <Button
                          onClick={() => setUploadDialogOpen(true)}
                          data-testid="button-submit-project"
                        >
                          <Upload className="h-4 w-4 mr-2" />
                          Resubmit Project
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      Upload your completed project files as a ZIP archive.
                    </p>
                    <Button
                      onClick={() => setUploadDialogOpen(true)}
                      data-testid="button-submit-project"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Upload Project Submission
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {quizPassed && !projectAsset && !projectAssetLoading && completionData?.status === "approved" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Card className="border-green-500/50 bg-green-500/5">
            <CardContent className="p-4 flex items-center gap-3">
              <Award className="h-5 w-5 text-green-500" />
              <span className="font-medium text-green-700 dark:text-green-400">
                Skill Mastered! You've completed all requirements for this skill.
              </span>
            </CardContent>
          </Card>
        </motion.div>
      )}

      <Dialog open={uploadDialogOpen} onOpenChange={(open) => {
        if (!isUploading) {
          setUploadDialogOpen(open);
          if (!open) {
            setSelectedFile(null);
            setUploadProgress(0);
          }
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Project Submission</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Project Files (ZIP)</Label>
              <div
                ref={uploadDropzoneRef}
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                  isUploading ? "opacity-50 cursor-not-allowed" : "hover-elevate"
                } ${selectedFile ? "border-green-500 bg-green-50 dark:bg-green-900/20" : "border-muted-foreground/25"}`}
                onClick={() => {
                  if (!isUploading) {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = ".zip,application/zip,application/x-zip-compressed";
                    input.onchange = (e) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      if (file) handleFileSelect(file);
                    };
                    input.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (uploadDropzoneRef.current && !isUploading) {
                    uploadDropzoneRef.current.classList.add("border-primary", "bg-primary/5");
                  }
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (uploadDropzoneRef.current) {
                    uploadDropzoneRef.current.classList.remove("border-primary", "bg-primary/5");
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (uploadDropzoneRef.current) {
                    uploadDropzoneRef.current.classList.remove("border-primary", "bg-primary/5");
                  }
                  const file = e.dataTransfer.files?.[0];
                  if (file && !isUploading) {
                    handleFileSelect(file);
                  }
                }}
                data-testid="dropzone-video-file"
              >
                {isUploading ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
                    <p className="text-sm text-muted-foreground">Uploading... {uploadProgress}%</p>
                    <Progress value={uploadProgress} className="w-48" />
                  </div>
                ) : selectedFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <FileArchive className="h-10 w-10 text-green-600 dark:text-green-400" />
                    <p className="font-medium">{selectedFile.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                    <p className="text-xs text-muted-foreground">Click to replace</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <CloudUpload className="h-10 w-10 text-muted-foreground" />
                    <p className="font-medium">Drop file here or click to upload</p>
                    <p className="text-sm text-muted-foreground">ZIP files only (max 1GB)</p>
                  </div>
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setUploadDialogOpen(false);
                setSelectedFile(null);
              }}
              disabled={isUploading}
              data-testid="button-cancel-upload"
            >
              Cancel
            </Button>
            <Button
              onClick={handleUploadSubmit}
              disabled={!selectedFile || isUploading}
              data-testid="button-confirm-upload"
            >
              {isUploading ? "Uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
