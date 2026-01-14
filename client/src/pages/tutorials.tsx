import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  BookOpen, Building2, ExternalLink, Pencil, Check, X, Link2, Plus, Trash2,
  Video, HelpCircle, Play, Award, CheckCircle, AlertCircle, RotateCcw,
  FolderArchive, Upload, Download, FileArchive, Calendar
} from "lucide-react";
import { ObjectUploader } from "@/components/ObjectUploader";
import { useUpload } from "@/hooks/use-upload";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Progress } from "@/components/ui/progress";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import type { SkillTutorial, CustomSkill, SkillQuizQuestion, SkillQuizAnswer, SkillCompletion } from "@shared/schema";
import { 
  allDepartmentSkillTrees, 
  type SkillNode,
  type DepartmentSkillTrees 
} from "@shared/skill-tree-data";

const findDepartmentByName = (name: string | undefined): DepartmentSkillTrees => {
  if (!name) return allDepartmentSkillTrees[0];
  const normalizedName = name.toLowerCase();
  const found = allDepartmentSkillTrees.find(d => 
    d.name.toLowerCase() === normalizedName || 
    d.id === normalizedName ||
    normalizedName.includes(d.id) ||
    normalizedName.includes(d.name.toLowerCase())
  );
  return found || allDepartmentSkillTrees[0];
};

function extractYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\s?]+)/,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

interface ProjectAsset {
  id: number;
  skillId: string;
  fileName: string;
  fileSize: number;
  objectPath: string;
  uploadedAt: string;
  uploadedBy: number;
}

export interface QuizQuestionWithAnswers extends SkillQuizQuestion {
  answers: SkillQuizAnswer[];
}

interface SkillEditorFormData {
  name: string;
  description: string;
  xpReward: number;
  xpRequired: number;
  videoUrl: string;
  passingScore: number;
  questions: {
    questionText: string;
    answers: {
      answerText: string;
      isCorrect: boolean;
    }[];
  }[];
}

export interface SkillEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  skill: SkillNode | null;
  skillId: string;
  tutorial: SkillTutorial | undefined;
  existingQuestions: QuizQuestionWithAnswers[];
  isCustomSkill: boolean;
  customSkill?: CustomSkill;
  onSaveComplete: () => void;
}

export function SkillEditorDialog({
  open,
  onOpenChange,
  skill,
  skillId,
  tutorial,
  existingQuestions,
  isCustomSkill,
  customSkill,
  onSaveComplete,
}: SkillEditorDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("basic");
  const [videoSourceType, setVideoSourceType] = useState<"youtube" | "upload">("youtube");
  const [uploadedVideoPath, setUploadedVideoPath] = useState<string>("");
  
  const { uploadFile: uploadVideoFile, isUploading: isUploadingVideo, progress: videoUploadProgress } = useUpload({
    onSuccess: (response) => {
      setUploadedVideoPath(response.objectPath);
      toast({
        title: "Video Uploaded",
        description: "Your tutorial video has been uploaded successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  const defaultValues: SkillEditorFormData = {
    name: customSkill?.name || skill?.name || "",
    description: customSkill?.description || skill?.description || "",
    xpReward: customSkill?.xpReward || skill?.xpReward || 50,
    xpRequired: customSkill?.xpRequired || skill?.xpRequired || 0,
    videoUrl: tutorial?.videoUrl || "",
    passingScore: tutorial?.passingScore ?? 100,
    questions: existingQuestions.length > 0 
      ? existingQuestions.map(q => ({
          questionText: q.questionText,
          answers: q.answers.length > 0 
            ? q.answers.map(a => ({ answerText: a.answerText, isCorrect: a.isCorrect }))
            : [
                { answerText: "", isCorrect: true },
                { answerText: "", isCorrect: false },
                { answerText: "", isCorrect: false },
                { answerText: "", isCorrect: false },
              ]
        }))
      : [{
          questionText: "",
          answers: [
            { answerText: "", isCorrect: true },
            { answerText: "", isCorrect: false },
            { answerText: "", isCorrect: false },
            { answerText: "", isCorrect: false },
          ]
        }]
  };

  const form = useForm<SkillEditorFormData>({
    defaultValues,
  });

  const { fields: questionFields, append: appendQuestion, remove: removeQuestion } = useFieldArray({
    control: form.control,
    name: "questions",
  });

  useEffect(() => {
    if (open) {
      form.reset(defaultValues);
      // Determine video source type based on existing tutorial videoUrl
      const existingVideoUrl = tutorial?.videoUrl || "";
      if (existingVideoUrl && !extractYouTubeVideoId(existingVideoUrl)) {
        // If it's not a YouTube URL, it's an uploaded video
        setVideoSourceType("upload");
        setUploadedVideoPath(existingVideoUrl);
      } else {
        setVideoSourceType("youtube");
        setUploadedVideoPath("");
      }
    }
  }, [open, skillId, existingQuestions]);

  const saveVideoMutation = useMutation({
    mutationFn: async (videoUrl: string) => {
      return apiRequest("PUT", `/api/skill-tutorials/${skillId}/video`, { videoUrl });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials"] });
    },
  });

  const saveQuizMutation = useMutation({
    mutationFn: async (questions: SkillEditorFormData["questions"]) => {
      return apiRequest("PUT", `/api/skill-tutorials/${skillId}/quiz`, { questions });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials", skillId, "quiz"] });
    },
  });

  const savePassingScoreMutation = useMutation({
    mutationFn: async (passingScore: number) => {
      return apiRequest("PUT", `/api/skill-tutorials/${skillId}/passing-score`, { passingScore });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials"] });
    },
  });

  const updateCustomSkillMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; xpReward: number; xpRequired: number }) => {
      if (!customSkill) return;
      return apiRequest("PATCH", `/api/custom-skills/${customSkill.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-skills"] });
    },
  });

  const { data: projectAsset, isLoading: projectAssetLoading } = useQuery<ProjectAsset | null>({
    queryKey: ["/api/skill-tutorials", skillId, "project-files"],
    queryFn: async () => {
      const res = await fetch(`/api/skill-tutorials/${skillId}/project-files`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch project files");
      return res.json();
    },
    enabled: open && !!skillId,
  });

  const { uploadFile: uploadProjectFile, isUploading: uploadingProjectFile, progress: projectUploadProgress } = useUpload({
    onSuccess: (response) => {
      saveProjectFileMutation.mutate({
        fileName: response.metadata.name || "project-files.zip",
        fileSize: response.metadata.size || 0,
        objectKey: response.objectPath,
        uploadedBy: user?.id,
      });
    },
    onError: (error) => {
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const saveProjectFileMutation = useMutation({
    mutationFn: async (data: { fileName: string; fileSize: number; objectKey: string; uploadedBy?: string }) => {
      return apiRequest("POST", `/api/skill-tutorials/${skillId}/project-files`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials", skillId, "project-files"] });
      toast({
        title: "Project File Uploaded",
        description: "The project file has been saved successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save project file metadata.",
        variant: "destructive",
      });
    },
  });

  const deleteProjectFileMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", `/api/skill-tutorials/${skillId}/project-files`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials", skillId, "project-files"] });
      toast({
        title: "Project File Deleted",
        description: "The project file has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete project file.",
        variant: "destructive",
      });
    },
  });

  const handleDeleteProjectFile = () => {
    if (confirm("Are you sure you want to delete this project file?")) {
      deleteProjectFileMutation.mutate();
    }
  };

  const handleSave = async () => {
    const data = form.getValues();
    
    try {
      const promises: Promise<any>[] = [];
      
      // Use uploaded video path or YouTube URL
      // Only update video if we have a valid new value (don't erase existing video when switching to upload mode without uploading)
      const finalVideoUrl = videoSourceType === "upload" ? uploadedVideoPath : data.videoUrl;
      const hasNewVideo = videoSourceType === "youtube" 
        ? data.videoUrl.trim() !== (tutorial?.videoUrl || "")
        : uploadedVideoPath.trim() !== "";
      if (hasNewVideo && finalVideoUrl !== (tutorial?.videoUrl || "")) {
        promises.push(saveVideoMutation.mutateAsync(finalVideoUrl));
      }
      
      const hasQuestions = data.questions.some(q => q.questionText.trim());
      if (hasQuestions) {
        const validQuestions = data.questions.filter(q => 
          q.questionText.trim() && 
          q.answers.some(a => a.answerText.trim() && a.isCorrect) &&
          q.answers.filter(a => a.answerText.trim()).length >= 2
        );
        if (validQuestions.length > 0) {
          promises.push(saveQuizMutation.mutateAsync(validQuestions));
        }
      }
      
      // Save passing score if changed
      if (data.passingScore !== (tutorial?.passingScore ?? 100)) {
        promises.push(savePassingScoreMutation.mutateAsync(data.passingScore));
      }
      
      if (isCustomSkill && customSkill) {
        if (data.name !== customSkill.name || 
            data.description !== customSkill.description || 
            data.xpReward !== customSkill.xpReward ||
            data.xpRequired !== customSkill.xpRequired) {
          promises.push(updateCustomSkillMutation.mutateAsync({
            name: data.name,
            description: data.description,
            xpReward: data.xpReward,
            xpRequired: data.xpRequired,
          }));
        }
      }
      
      await Promise.all(promises);
      
      toast({
        title: "Saved Successfully",
        description: "Skill tutorial and quiz have been updated.",
      });
      
      onSaveComplete();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save changes. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleSetCorrectAnswer = (questionIndex: number, answerIndex: number) => {
    const questions = form.getValues("questions");
    questions[questionIndex].answers = questions[questionIndex].answers.map((a, i) => ({
      ...a,
      isCorrect: i === answerIndex
    }));
    form.setValue("questions", questions);
  };

  const addNewQuestion = () => {
    appendQuestion({
      questionText: "",
      answers: [
        { answerText: "", isCorrect: true },
        { answerText: "", isCorrect: false },
        { answerText: "", isCorrect: false },
        { answerText: "", isCorrect: false },
      ]
    });
  };

  const isSaving = saveVideoMutation.isPending || saveQuizMutation.isPending || updateCustomSkillMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5" />
            Edit Skill: {skill?.name || customSkill?.name}
          </DialogTitle>
          <DialogDescription>
            Configure tutorial video and quiz questions for this skill.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic" data-testid="tab-basic-info">
              Basic Info
            </TabsTrigger>
            <TabsTrigger value="tutorial" data-testid="tab-tutorial">
              <Video className="h-4 w-4 mr-1" />
              Tutorial
            </TabsTrigger>
            <TabsTrigger value="quiz" data-testid="tab-quiz">
              <HelpCircle className="h-4 w-4 mr-1" />
              Quiz
            </TabsTrigger>
            <TabsTrigger value="project" data-testid="tab-project-files">
              <FolderArchive className="h-4 w-4 mr-1" />
              Project Files
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="skill-name">Skill Name</Label>
              <Input
                id="skill-name"
                {...form.register("name")}
                disabled={!isCustomSkill}
                placeholder="Skill name"
                data-testid="input-skill-name"
              />
              {!isCustomSkill && (
                <p className="text-xs text-muted-foreground">
                  Built-in skill names cannot be changed.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="skill-description">Description</Label>
              <Textarea
                id="skill-description"
                {...form.register("description")}
                disabled={!isCustomSkill}
                placeholder="Describe what this skill teaches..."
                data-testid="input-skill-description"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="skill-xp">XP Reward</Label>
              <Input
                id="skill-xp"
                type="number"
                {...form.register("xpReward", { valueAsNumber: true })}
                disabled={!isCustomSkill}
                min={0}
                data-testid="input-skill-xp"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="skill-xp-required">Minimum XP to Unlock</Label>
              <Input
                id="skill-xp-required"
                type="number"
                {...form.register("xpRequired", { valueAsNumber: true })}
                disabled={!isCustomSkill}
                min={0}
                data-testid="input-skill-xp-required"
              />
              <p className="text-xs text-muted-foreground">
                Employees need this much XP before they can start this skill.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="tutorial" className="space-y-4 mt-4">
            <div className="space-y-3">
              <Label>Video Source</Label>
              <RadioGroup
                value={videoSourceType}
                onValueChange={(value) => setVideoSourceType(value as "youtube" | "upload")}
                className="flex gap-4"
                data-testid="radio-edit-video-source"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="youtube" id="edit-video-youtube" />
                  <Label htmlFor="edit-video-youtube" className="cursor-pointer">YouTube URL</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="upload" id="edit-video-upload" />
                  <Label htmlFor="edit-video-upload" className="cursor-pointer">Upload Video</Label>
                </div>
              </RadioGroup>
            </div>
            
            {videoSourceType === "youtube" ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="video-url">YouTube Video URL</Label>
                  <Input
                    id="video-url"
                    {...form.register("videoUrl")}
                    placeholder="https://www.youtube.com/watch?v=..."
                    data-testid="input-video-url"
                  />
                  <p className="text-xs text-muted-foreground">
                    Paste a YouTube video URL. Employees will watch this before taking the quiz.
                  </p>
                </div>
                
                {form.watch("videoUrl") && extractYouTubeVideoId(form.watch("videoUrl")) && (
                  <div className="aspect-video rounded-lg overflow-hidden border">
                    <iframe
                      src={`https://www.youtube.com/embed/${extractYouTubeVideoId(form.watch("videoUrl"))}`}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title="Tutorial Preview"
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Upload Tutorial Video</Label>
                  <div className="border-2 border-dashed rounded-lg p-6 text-center">
                    {uploadedVideoPath ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center gap-2 text-green-600">
                          <CheckCircle className="h-5 w-5" />
                          <span className="font-medium">Video uploaded successfully</span>
                        </div>
                        <p className="text-sm text-muted-foreground truncate max-w-md mx-auto">
                          {uploadedVideoPath.split('/').pop()}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setUploadedVideoPath("")}
                        >
                          Remove & Upload Different Video
                        </Button>
                      </div>
                    ) : isUploadingVideo ? (
                      <div className="space-y-3">
                        <Upload className="h-8 w-8 mx-auto text-muted-foreground animate-pulse" />
                        <p className="text-sm text-muted-foreground">Uploading video...</p>
                        <Progress value={videoUploadProgress} className="w-48 mx-auto" />
                      </div>
                    ) : (
                      <label className="block cursor-pointer space-y-3">
                        <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">Click to upload a video</p>
                          <p className="text-xs text-muted-foreground">MP4, MOV, or WebM up to 500MB</p>
                        </div>
                        <input
                          type="file"
                          accept="video/mp4,video/quicktime,video/webm"
                          className="sr-only"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              await uploadVideoFile(file);
                            }
                          }}
                          data-testid="input-edit-upload-video"
                        />
                      </label>
                    )}
                  </div>
                </div>
                
                {uploadedVideoPath && (
                  <div className="aspect-video rounded-lg overflow-hidden border bg-black">
                    <video
                      src={uploadedVideoPath.startsWith('/') ? uploadedVideoPath : `/objects/${uploadedVideoPath}`}
                      controls
                      className="w-full h-full"
                    />
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="quiz" className="space-y-4 mt-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50 border">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center h-10 w-10 rounded-full bg-primary/10">
                  <Award className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">Passing Score</p>
                  <p className="text-xs text-muted-foreground">
                    Minimum correct answers to pass
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  id="passing-score"
                  type="number"
                  {...form.register("passingScore", { valueAsNumber: true })}
                  min={0}
                  max={100}
                  className="w-20 text-center"
                  data-testid="input-passing-score"
                />
                <span className="text-sm font-medium text-muted-foreground">%</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium">Quiz Questions</h4>
                <p className="text-sm text-muted-foreground">
                  Create multiple choice questions. Mark the correct answer for each.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addNewQuestion}
                data-testid="button-add-question"
              >
                <Plus className="h-4 w-4 mr-1" />
                Add Question
              </Button>
            </div>

            <div className="space-y-6">
              {questionFields.map((field, qIndex) => (
                <Card key={field.id} className="p-4">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-2">
                        <Label>Question {qIndex + 1}</Label>
                        <Input
                          {...form.register(`questions.${qIndex}.questionText`)}
                          placeholder="Enter your question..."
                          data-testid={`input-question-${qIndex}`}
                        />
                      </div>
                      {questionFields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeQuestion(qIndex)}
                          className="mt-6"
                          data-testid={`button-remove-question-${qIndex}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">
                        Answer Options (select the correct one)
                      </Label>
                      {[0, 1, 2, 3].map((aIndex) => (
                        <div key={aIndex} className="flex items-center gap-2">
                          <Controller
                            control={form.control}
                            name={`questions.${qIndex}.answers.${aIndex}.isCorrect`}
                            render={({ field: correctField }) => (
                              <Button
                                type="button"
                                variant={correctField.value ? "default" : "outline"}
                                size="icon"
                                className="shrink-0"
                                onClick={() => handleSetCorrectAnswer(qIndex, aIndex)}
                                data-testid={`button-correct-${qIndex}-${aIndex}`}
                              >
                                <Check className={`h-4 w-4 ${correctField.value ? "text-white" : ""}`} />
                              </Button>
                            )}
                          />
                          <Input
                            {...form.register(`questions.${qIndex}.answers.${aIndex}.answerText`)}
                            placeholder={`Answer option ${aIndex + 1}`}
                            className="flex-1"
                            data-testid={`input-answer-${qIndex}-${aIndex}`}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="project" className="space-y-4 mt-4">
            <div className="space-y-2">
              <h4 className="font-medium flex items-center gap-2">
                <FolderArchive className="h-4 w-4" />
                Project Files
              </h4>
              <p className="text-sm text-muted-foreground">
                Upload a ZIP file containing project materials (raw footage, briefs, etc.).
                Employees must pass the quiz to access these files.
                After completing the project work, employees submit their deliverable for manager approval.
              </p>
            </div>

            {projectAssetLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
              </div>
            ) : projectAsset ? (
              <Card className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <FileArchive className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{projectAsset.fileName}</p>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground">
                        <span>{formatFileSize(projectAsset.fileSize)}</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(projectAsset.uploadedAt), "MMM d, yyyy")}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer">
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        disabled={uploadingProjectFile}
                      >
                        <span>
                          <Upload className="h-4 w-4 mr-1" />
                          {uploadingProjectFile ? "Uploading..." : "Replace"}
                        </span>
                      </Button>
                      <input
                        type="file"
                        accept=".zip,application/zip,application/x-zip-compressed"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            await uploadProjectFile(file);
                            e.target.value = "";
                          }
                        }}
                        disabled={uploadingProjectFile}
                        data-testid="input-replace-project"
                      />
                    </label>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleDeleteProjectFile}
                      disabled={deleteProjectFileMutation.isPending}
                      data-testid="button-delete-project"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      {deleteProjectFileMutation.isPending ? "Deleting..." : "Delete"}
                    </Button>
                  </div>
                </div>
              </Card>
            ) : (
              <label className="block cursor-pointer">
                <Card className="p-6 border-dashed hover:border-primary/50 hover:bg-muted/30 transition-colors">
                  <div className="text-center space-y-4">
                    <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                      {uploadingProjectFile ? (
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                      ) : (
                        <Upload className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">
                        {uploadingProjectFile ? `Uploading... ${projectUploadProgress}%` : "No project file uploaded"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {uploadingProjectFile ? "Please wait while your file uploads" : "Click to upload a ZIP file with project materials"}
                      </p>
                    </div>
                  </div>
                </Card>
                <input
                  type="file"
                  accept=".zip,application/zip,application/x-zip-compressed"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      await uploadProjectFile(file);
                      e.target.value = "";
                    }
                  }}
                  disabled={uploadingProjectFile}
                  data-testid="input-upload-project"
                />
              </label>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={isSaving}
            data-testid="button-save-skill-editor"
          >
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface QuizTakingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  skill: SkillNode | null;
  skillId: string;
  tutorial: SkillTutorial | undefined;
  questions: QuizQuestionWithAnswers[];
  existingCompletion: SkillCompletion | undefined;
  onComplete: () => void;
}

function QuizTakingDialog({
  open,
  onOpenChange,
  skill,
  skillId,
  tutorial,
  questions,
  existingCompletion,
  onComplete,
}: QuizTakingDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{
    score: number;
    passed: boolean;
    xpAwarded: number;
    badges: string[];
  } | null>(null);
  const [showingResults, setShowingResults] = useState(false);

  useEffect(() => {
    if (open) {
      setAnswers({});
      setResult(null);
      setShowingResults(false);
    }
  }, [open]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/skill-tutorials/${skillId}/submit`, {
        userId: user?.id,
        answers,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setResult({
        score: data.score,
        passed: data.passed,
        xpAwarded: data.xpAwarded || 0,
        badges: data.awardedBadges || [],
      });
      setShowingResults(true);
      queryClient.invalidateQueries({ queryKey: ["/api/skill-completions"] });
      onComplete();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit quiz. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleAnswerChange = (questionId: string, answerId: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answerId }));
  };

  const handleSubmit = () => {
    if (Object.keys(answers).length < questions.length) {
      toast({
        title: "Incomplete Quiz",
        description: "Please answer all questions before submitting.",
        variant: "destructive",
      });
      return;
    }
    submitMutation.mutate();
  };

  const handleRetake = () => {
    setAnswers({});
    setResult(null);
    setShowingResults(false);
  };

  const videoId = tutorial?.videoUrl ? extractYouTubeVideoId(tutorial.videoUrl) : null;
  const allAnswered = Object.keys(answers).length === questions.length;

  if (questions.length === 0) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{skill?.name}</DialogTitle>
            <DialogDescription>
              {skill?.description}
            </DialogDescription>
          </DialogHeader>
          
          {videoId && (
            <div className="aspect-video rounded-lg overflow-hidden border">
              <iframe
                src={`https://www.youtube.com/embed/${videoId}`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={skill?.name}
              />
            </div>
          )}
          
          <div className="text-center py-4">
            <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
            <p className="text-muted-foreground">
              No quiz available for this skill yet.
            </p>
          </div>
          
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Play className="h-5 w-5" />
            {skill?.name}
          </DialogTitle>
          <DialogDescription>
            {existingCompletion?.passed 
              ? "You've already completed this skill! Review below."
              : skill?.description
            }
          </DialogDescription>
        </DialogHeader>

        {showingResults && result ? (
          <div className="space-y-6 py-4">
            <div className="text-center space-y-4">
              {result.passed ? (
                <>
                  <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle className="h-10 w-10 text-green-600 dark:text-green-400" />
                  </div>
                  <h3 className="text-2xl font-bold text-green-600 dark:text-green-400">
                    Congratulations!
                  </h3>
                  <p className="text-muted-foreground">
                    You passed with a score of {result.score}%
                  </p>
                </>
              ) : (
                <>
                  <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto">
                    <AlertCircle className="h-10 w-10 text-red-600 dark:text-red-400" />
                  </div>
                  <h3 className="text-2xl font-bold text-red-600 dark:text-red-400">
                    Not Quite!
                  </h3>
                  <p className="text-muted-foreground">
                    You scored {result.score}%. You need 70% to pass.
                  </p>
                </>
              )}
              
              <div className="flex items-center justify-center gap-4 pt-4">
                <div className="text-center">
                  <div className="text-3xl font-bold">{result.score}%</div>
                  <div className="text-sm text-muted-foreground">Score</div>
                </div>
                {result.passed && result.xpAwarded > 0 && (
                  <div className="text-center">
                    <div className="text-3xl font-bold text-primary">+{result.xpAwarded}</div>
                    <div className="text-sm text-muted-foreground">XP Earned</div>
                  </div>
                )}
              </div>

              {result.passed && result.badges.length > 0 && (
                <div className="pt-4">
                  <div className="flex items-center justify-center gap-2">
                    <Award className="h-5 w-5 text-amber-500" />
                    <span className="font-medium">Badge Earned:</span>
                    {result.badges.map((badge, i) => (
                      <Badge key={i} variant="secondary">{badge}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              {!result.passed && (
                <Button variant="outline" onClick={handleRetake} data-testid="button-retake-quiz">
                  <RotateCcw className="h-4 w-4 mr-1" />
                  Retake Quiz
                </Button>
              )}
              <Button onClick={() => onOpenChange(false)}>
                {result.passed ? "Done" : "Close"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            {videoId && (
              <div className="aspect-video rounded-lg overflow-hidden border">
                <iframe
                  src={`https://www.youtube.com/embed/${videoId}`}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  title={skill?.name}
                  data-testid="video-player"
                />
              </div>
            )}

            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Quiz Questions</h4>
                <Badge variant="outline">
                  {Object.keys(answers).length} / {questions.length} answered
                </Badge>
              </div>

              {questions.map((question, qIndex) => (
                <Card key={question.id} className="p-4">
                  <div className="space-y-3">
                    <p className="font-medium">
                      {qIndex + 1}. {question.questionText}
                    </p>
                    <RadioGroup
                      value={answers[question.id] || ""}
                      onValueChange={(value) => handleAnswerChange(question.id, value)}
                      data-testid={`radio-group-question-${qIndex}`}
                    >
                      {question.answers.map((answer, aIndex) => (
                        <div key={answer.id} className="flex items-center space-x-2">
                          <RadioGroupItem 
                            value={answer.id} 
                            id={`answer-${question.id}-${answer.id}`}
                            data-testid={`radio-answer-${qIndex}-${aIndex}`}
                          />
                          <Label 
                            htmlFor={`answer-${question.id}-${answer.id}`}
                            className="cursor-pointer"
                          >
                            {answer.answerText}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </div>
                </Card>
              ))}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleSubmit}
                disabled={!allAnswered || submitMutation.isPending}
                data-testid="button-submit-quiz"
              >
                {submitMutation.isPending ? "Submitting..." : "Submit Quiz"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface SkillRowProps {
  node: SkillNode;
  tutorial: SkillTutorial | undefined;
  canEdit: boolean;
  departmentId: string;
  pathId: string;
  isSaving: boolean;
  isCustom?: boolean;
  customSkillId?: string;
  customSkill?: CustomSkill;
  onDeleteCustom?: (id: string) => void;
  onEditSkill: (node: SkillNode, isCustom: boolean, customSkill?: CustomSkill) => void;
  onTakeQuiz: (node: SkillNode) => void;
  completion?: SkillCompletion;
}

function SkillTutorialRow({ 
  node, 
  tutorial, 
  canEdit, 
  departmentId,
  pathId,
  isSaving,
  isCustom,
  customSkillId,
  customSkill,
  onDeleteCustom,
  onEditSkill,
  onTakeQuiz,
  completion,
}: SkillRowProps) {
  const isCompleted = completion?.passed;

  return (
    <div 
      className={`flex items-center justify-between p-3 rounded-md border bg-card hover-elevate cursor-pointer ${isCompleted ? "border-green-500/50" : ""}`}
      onClick={() => !canEdit && onTakeQuiz(node)}
      data-testid={`tutorial-row-${node.id}`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          {isCompleted && (
            <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
          )}
          <span className="font-medium truncate">{node.name}</span>
          <Badge variant="outline" className="text-xs">
            +{node.xpReward} XP
          </Badge>
          {isCustom && (
            <Badge variant="secondary" className="text-xs">
              Custom
            </Badge>
          )}
          {isCompleted && (
            <Badge className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/30 text-xs">
              Completed ({completion?.quizScore}%)
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground truncate mt-0.5">
          {node.description}
        </p>
      </div>

      <div className="flex items-center gap-2 ml-4" onClick={(e) => e.stopPropagation()}>
        {tutorial?.videoUrl && (
          <Badge variant="outline" className="text-xs">
            <Video className="h-3 w-3 mr-1" />
            Video
          </Badge>
        )}
        
        {!canEdit && (
          <Button
            size="sm"
            variant={isCompleted ? "outline" : "default"}
            onClick={() => onTakeQuiz(node)}
            data-testid={`button-take-quiz-${node.id}`}
          >
            <Play className="h-4 w-4 mr-1" />
            {isCompleted ? "Review" : "Start"}
          </Button>
        )}
        
        {canEdit && (
          <>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onEditSkill(node, !!isCustom, customSkill)}
              data-testid={`button-edit-${node.id}`}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            {isCustom && customSkillId && onDeleteCustom && (
              <Button
                size="icon"
                variant="ghost"
                onClick={() => onDeleteCustom(customSkillId)}
                data-testid={`button-delete-${node.id}`}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface AddSkillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departmentId: string;
  pathId: string;
  tier: number;
  onSaveComplete: () => void;
}

interface AddSkillFormData {
  name: string;
  description: string;
  xpReward: number;
  xpRequired: number;
  videoUrl: string;
  passingScore: number;
  questions: {
    questionText: string;
    answers: {
      answerText: string;
      isCorrect: boolean;
    }[];
  }[];
}

const getTierLabel = (tier: number): string => {
  switch (tier) {
    case 1: return "Basic";
    case 2: return "Advanced";
    case 3: return "Expert";
    default: return `Tier ${tier}`;
  }
};

export function AddSkillDialog({ open, onOpenChange, departmentId, pathId, tier, onSaveComplete }: AddSkillDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("basic");
  const [isSaving, setIsSaving] = useState(false);
  const [videoSourceType, setVideoSourceType] = useState<"youtube" | "upload">("youtube");
  const [uploadedVideoPath, setUploadedVideoPath] = useState<string>("");
  
  const { uploadFile, isUploading: isUploadingVideo, progress: uploadProgress } = useUpload({
    onSuccess: (response) => {
      setUploadedVideoPath(response.objectPath);
      toast({
        title: "Video Uploaded",
        description: "Your tutorial video has been uploaded successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const [uploadedProjectFile, setUploadedProjectFile] = useState<{
    fileName: string;
    fileSize: number;
    objectKey: string;
  } | null>(null);

  const { uploadFile: uploadProjectFile, isUploading: isUploadingProject, progress: projectUploadProgress } = useUpload({
    onSuccess: (response) => {
      setUploadedProjectFile({
        fileName: response.metadata.name,
        fileSize: response.metadata.size,
        objectKey: response.objectPath,
      });
      toast({
        title: "Project File Uploaded",
        description: "Your project file has been uploaded successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const defaultValues: AddSkillFormData = {
    name: "",
    description: "",
    xpReward: 50,
    xpRequired: 0,
    videoUrl: "",
    passingScore: 100,
    questions: [{
      questionText: "",
      answers: [
        { answerText: "", isCorrect: true },
        { answerText: "", isCorrect: false },
        { answerText: "", isCorrect: false },
        { answerText: "", isCorrect: false },
      ]
    }]
  };

  const form = useForm<AddSkillFormData>({
    defaultValues,
  });

  const { fields: questionFields, append: appendQuestion, remove: removeQuestion } = useFieldArray({
    control: form.control,
    name: "questions",
  });

  useEffect(() => {
    if (open) {
      form.reset(defaultValues);
      setActiveTab("basic");
      setVideoSourceType("youtube");
      setUploadedVideoPath("");
      setUploadedProjectFile(null);
    }
  }, [open]);

  const createSkillMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; xpReward: number; xpRequired: number; departmentId: string; pathId: string; tier: number; createdBy: string }) => {
      const res = await apiRequest("POST", "/api/custom-skills", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-skills"] });
    },
  });

  const handleSave = async () => {
    const data = form.getValues();
    
    if (!data.name.trim() || !data.description.trim()) {
      toast({
        title: "Validation Error",
        description: "Please fill in the skill name and description.",
        variant: "destructive",
      });
      return;
    }

    if (!user?.id) {
      toast({
        title: "Error",
        description: "You must be logged in to create a skill.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    
    try {
      const newSkill = await createSkillMutation.mutateAsync({
        name: data.name,
        description: data.description,
        xpReward: data.xpReward,
        xpRequired: data.xpRequired,
        departmentId,
        pathId,
        tier,
        createdBy: user.id,
      });
      
      const skillId = `custom-${newSkill.id}`;
      
      // Use uploaded video path or YouTube URL
      const finalVideoUrl = videoSourceType === "upload" ? uploadedVideoPath : data.videoUrl;
      if (finalVideoUrl.trim()) {
        await apiRequest("PUT", `/api/skill-tutorials/${skillId}/video`, { videoUrl: finalVideoUrl });
        queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials"] });
      }
      
      const hasQuestions = data.questions.some(q => q.questionText.trim());
      if (hasQuestions) {
        const validQuestions = data.questions.filter(q => 
          q.questionText.trim() && 
          q.answers.some(a => a.answerText.trim() && a.isCorrect) &&
          q.answers.filter(a => a.answerText.trim()).length >= 2
        );
        if (validQuestions.length > 0) {
          await apiRequest("PUT", `/api/skill-tutorials/${skillId}/quiz`, { questions: validQuestions });
          queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials", skillId, "quiz"] });
        }
      }
      
      // Save passing score
      if (data.passingScore !== 100) {
        await apiRequest("PUT", `/api/skill-tutorials/${skillId}/passing-score`, { passingScore: data.passingScore });
        queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials"] });
      }
      
      // Save project file if uploaded
      if (uploadedProjectFile) {
        await apiRequest("POST", `/api/skill-tutorials/${skillId}/project-files`, {
          ...uploadedProjectFile,
          uploadedBy: user.id,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials", skillId, "project-files"] });
      }
      
      toast({
        title: "Skill Created",
        description: `"${data.name}" has been added to Tier ${tier}.`,
      });
      
      onSaveComplete();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create skill. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetCorrectAnswer = (questionIndex: number, answerIndex: number) => {
    const questions = form.getValues("questions");
    questions[questionIndex].answers = questions[questionIndex].answers.map((a, i) => ({
      ...a,
      isCorrect: i === answerIndex
    }));
    form.setValue("questions", questions);
  };

  const addNewQuestion = () => {
    appendQuestion({
      questionText: "",
      answers: [
        { answerText: "", isCorrect: true },
        { answerText: "", isCorrect: false },
        { answerText: "", isCorrect: false },
        { answerText: "", isCorrect: false },
      ]
    });
  };

  const handleClose = () => {
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Add New {getTierLabel(tier)} Skill
          </DialogTitle>
          <DialogDescription>
            Create a new skill with tutorial video and quiz questions.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic" data-testid="add-tab-basic-info">
              Basic Info
            </TabsTrigger>
            <TabsTrigger value="tutorial" data-testid="add-tab-tutorial">
              <Video className="h-4 w-4 mr-1" />
              Tutorial
            </TabsTrigger>
            <TabsTrigger value="quiz" data-testid="add-tab-quiz">
              <HelpCircle className="h-4 w-4 mr-1" />
              Quiz
            </TabsTrigger>
            <TabsTrigger value="project" data-testid="add-tab-project-files">
              <FolderArchive className="h-4 w-4 mr-1" />
              Project Files
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="add-skill-name">Skill Name</Label>
              <Input
                id="add-skill-name"
                {...form.register("name")}
                placeholder="e.g., Advanced Rendering"
                data-testid="input-add-skill-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-skill-description">Description</Label>
              <Textarea
                id="add-skill-description"
                {...form.register("description")}
                placeholder="Describe what this skill teaches..."
                data-testid="input-add-skill-description"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-skill-xp">XP Reward</Label>
              <Input
                id="add-skill-xp"
                type="number"
                {...form.register("xpReward", { valueAsNumber: true })}
                min={0}
                data-testid="input-add-skill-xp"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-skill-xp-required">Minimum XP to Unlock</Label>
              <Input
                id="add-skill-xp-required"
                type="number"
                {...form.register("xpRequired", { valueAsNumber: true })}
                min={0}
                data-testid="input-add-skill-xp-required"
              />
              <p className="text-xs text-muted-foreground">
                Employees need this much XP before they can start this skill.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="tutorial" className="space-y-4 mt-4">
            <div className="space-y-3">
              <Label>Video Source</Label>
              <RadioGroup
                value={videoSourceType}
                onValueChange={(value) => setVideoSourceType(value as "youtube" | "upload")}
                className="flex gap-4"
                data-testid="radio-video-source"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="youtube" id="video-youtube" />
                  <Label htmlFor="video-youtube" className="cursor-pointer">YouTube URL</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="upload" id="video-upload" />
                  <Label htmlFor="video-upload" className="cursor-pointer">Upload Video</Label>
                </div>
              </RadioGroup>
            </div>
            
            {videoSourceType === "youtube" ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="add-video-url">YouTube Video URL</Label>
                  <Input
                    id="add-video-url"
                    {...form.register("videoUrl")}
                    placeholder="https://www.youtube.com/watch?v=..."
                    data-testid="input-add-video-url"
                  />
                  <p className="text-xs text-muted-foreground">
                    Paste a YouTube video URL. Employees will watch this before taking the quiz.
                  </p>
                </div>
                
                {form.watch("videoUrl") && extractYouTubeVideoId(form.watch("videoUrl")) && (
                  <div className="aspect-video rounded-lg overflow-hidden border">
                    <iframe
                      src={`https://www.youtube.com/embed/${extractYouTubeVideoId(form.watch("videoUrl"))}`}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title="Tutorial Preview"
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Upload Tutorial Video</Label>
                  <div className="border-2 border-dashed rounded-lg p-6 text-center">
                    {uploadedVideoPath ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center gap-2 text-green-600">
                          <CheckCircle className="h-5 w-5" />
                          <span className="font-medium">Video uploaded successfully</span>
                        </div>
                        <p className="text-sm text-muted-foreground truncate max-w-md mx-auto">
                          {uploadedVideoPath.split('/').pop()}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setUploadedVideoPath("")}
                        >
                          Remove & Upload Different Video
                        </Button>
                      </div>
                    ) : isUploadingVideo ? (
                      <div className="space-y-3">
                        <Upload className="h-8 w-8 mx-auto text-muted-foreground animate-pulse" />
                        <p className="text-sm text-muted-foreground">Uploading video...</p>
                        <Progress value={uploadProgress} className="w-48 mx-auto" />
                      </div>
                    ) : (
                      <label className="block cursor-pointer space-y-3">
                        <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">Click to upload a video</p>
                          <p className="text-xs text-muted-foreground">MP4, MOV, or WebM up to 500MB</p>
                        </div>
                        <input
                          type="file"
                          accept="video/mp4,video/quicktime,video/webm"
                          className="sr-only"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              await uploadFile(file);
                            }
                          }}
                          data-testid="input-upload-video"
                        />
                      </label>
                    )}
                  </div>
                </div>
                
                {uploadedVideoPath && (
                  <div className="aspect-video rounded-lg overflow-hidden border bg-black">
                    <video
                      src={uploadedVideoPath.startsWith('/') ? uploadedVideoPath : `/objects/${uploadedVideoPath}`}
                      controls
                      className="w-full h-full"
                    />
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="quiz" className="space-y-4 mt-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50 border">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center h-10 w-10 rounded-full bg-primary/10">
                  <Award className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">Passing Score</p>
                  <p className="text-xs text-muted-foreground">
                    Minimum correct answers to pass
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  id="add-passing-score"
                  type="number"
                  {...form.register("passingScore", { valueAsNumber: true })}
                  min={0}
                  max={100}
                  className="w-20 text-center"
                  data-testid="input-add-passing-score"
                />
                <span className="text-sm font-medium text-muted-foreground">%</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium">Quiz Questions</h4>
                <p className="text-sm text-muted-foreground">
                  Create multiple choice questions. Mark the correct answer for each.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addNewQuestion}
                data-testid="button-add-add-question"
              >
                <Plus className="h-4 w-4 mr-1" />
                Add Question
              </Button>
            </div>

            <div className="space-y-6">
              {questionFields.map((field, qIndex) => (
                <Card key={field.id} className="p-4">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-2">
                        <Label>Question {qIndex + 1}</Label>
                        <Input
                          {...form.register(`questions.${qIndex}.questionText`)}
                          placeholder="Enter your question..."
                          data-testid={`input-add-question-${qIndex}`}
                        />
                      </div>
                      {questionFields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeQuestion(qIndex)}
                          className="mt-6"
                          data-testid={`button-remove-add-question-${qIndex}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">
                        Answers (click to mark correct)
                      </Label>
                      <div className="grid gap-2">
                        {form.watch(`questions.${qIndex}.answers`)?.map((answer, aIndex) => (
                          <div
                            key={aIndex}
                            className={`flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors ${
                              answer.isCorrect 
                                ? "border-green-500 bg-green-500/10" 
                                : "hover:bg-muted/50"
                            }`}
                            onClick={() => handleSetCorrectAnswer(qIndex, aIndex)}
                            data-testid={`answer-add-option-${qIndex}-${aIndex}`}
                          >
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                              answer.isCorrect ? "border-green-500 bg-green-500" : "border-muted-foreground"
                            }`}>
                              {answer.isCorrect && <Check className="h-3 w-3 text-white" />}
                            </div>
                            <Input
                              {...form.register(`questions.${qIndex}.answers.${aIndex}.answerText`)}
                              placeholder={`Answer ${aIndex + 1}`}
                              className="flex-1 border-0 bg-transparent focus-visible:ring-0"
                              onClick={(e) => e.stopPropagation()}
                              data-testid={`input-add-answer-${qIndex}-${aIndex}`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="project" className="space-y-4 mt-4">
            <div className="space-y-2">
              <h4 className="font-medium flex items-center gap-2">
                <FolderArchive className="h-4 w-4" />
                Project Files
              </h4>
              <p className="text-sm text-muted-foreground">
                Upload a ZIP file containing project materials (raw footage, briefs, etc.).
                Employees must pass the quiz to access these files.
                After completing the project work, employees submit their deliverable for manager approval.
              </p>
            </div>

            {uploadedProjectFile ? (
              <Card className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <FileArchive className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{uploadedProjectFile.fileName}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatFileSize(uploadedProjectFile.fileSize)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer">
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        disabled={isUploadingProject}
                      >
                        <span>
                          <Upload className="h-4 w-4 mr-1" />
                          {isUploadingProject ? "Uploading..." : "Replace"}
                        </span>
                      </Button>
                      <input
                        type="file"
                        accept=".zip,application/zip,application/x-zip-compressed"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            await uploadProjectFile(file);
                            e.target.value = "";
                          }
                        }}
                        disabled={isUploadingProject}
                        data-testid="input-add-replace-project"
                      />
                    </label>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setUploadedProjectFile(null)}
                      data-testid="button-add-delete-project"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Remove
                    </Button>
                  </div>
                </div>
              </Card>
            ) : (
              <label className="block cursor-pointer">
                <Card className="p-6 border-dashed hover:border-primary/50 hover:bg-muted/30 transition-colors">
                  <div className="text-center space-y-4">
                    <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                      {isUploadingProject ? (
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                      ) : (
                        <Upload className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">
                        {isUploadingProject ? `Uploading... ${projectUploadProgress}%` : "No project file uploaded"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {isUploadingProject ? "Please wait while your file uploads" : "Click to upload a ZIP file with project materials"}
                      </p>
                    </div>
                  </div>
                </Card>
                <input
                  type="file"
                  accept=".zip,application/zip,application/x-zip-compressed"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      await uploadProjectFile(file);
                      e.target.value = "";
                    }
                  }}
                  disabled={isUploadingProject}
                  data-testid="input-add-upload-project"
                />
              </label>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          <Button 
            onClick={handleSave} 
            disabled={isSaving}
            data-testid="button-save-new-skill"
          >
            {isSaving ? "Creating..." : "Create Skill"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function TutorialsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const userDepartment = useMemo(() => findDepartmentByName(user?.departmentId || undefined), [user?.departmentId]);
  const [selectedDeptId, setSelectedDeptId] = useState(userDepartment.id);
  
  const selectedDepartment = useMemo(() => 
    allDepartmentSkillTrees.find(d => d.id === selectedDeptId) || allDepartmentSkillTrees[0],
    [selectedDeptId]
  );
  
  const [selectedPath, setSelectedPath] = useState(selectedDepartment.paths[0]?.id || "");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [addDialogTier, setAddDialogTier] = useState(1);
  
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorSkill, setEditorSkill] = useState<SkillNode | null>(null);
  const [editorSkillId, setEditorSkillId] = useState("");
  const [editorIsCustom, setEditorIsCustom] = useState(false);
  const [editorCustomSkill, setEditorCustomSkill] = useState<CustomSkill | undefined>();
  
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizSkill, setQuizSkill] = useState<SkillNode | null>(null);
  const [quizSkillId, setQuizSkillId] = useState("");

  const currentPath = useMemo(() => 
    selectedDepartment.paths.find(p => p.id === selectedPath) || selectedDepartment.paths[0],
    [selectedDepartment, selectedPath]
  );

  const canEdit = user?.role === "manager" || user?.role === "owner";

  const { data: skillTutorials = [], isLoading } = useQuery<SkillTutorial[]>({
    queryKey: ["/api/skill-tutorials"],
  });

  const { data: customSkills = [] } = useQuery<CustomSkill[]>({
    queryKey: ["/api/custom-skills", selectedDeptId, selectedPath],
    queryFn: () => fetch(`/api/custom-skills?departmentId=${selectedDeptId}&pathId=${selectedPath}`).then(r => r.json()),
  });

  const { data: skillCompletions = [] } = useQuery<SkillCompletion[]>({
    queryKey: ["/api/skill-completions", user?.id],
    queryFn: () => fetch(`/api/skill-completions?userId=${user?.id}`).then(r => r.json()),
    enabled: !!user?.id,
  });

  const { data: editorQuestions = [] } = useQuery<QuizQuestionWithAnswers[]>({
    queryKey: ["/api/skill-tutorials", editorSkillId, "quiz"],
    queryFn: () => fetch(`/api/skill-tutorials/${editorSkillId}/quiz`).then(r => r.json()),
    enabled: !!editorSkillId && editorOpen,
  });

  const { data: quizQuestions = [] } = useQuery<QuizQuestionWithAnswers[]>({
    queryKey: ["/api/skill-tutorials", quizSkillId, "quiz"],
    queryFn: () => fetch(`/api/skill-tutorials/${quizSkillId}/quiz`).then(r => r.json()),
    enabled: !!quizSkillId && quizOpen,
  });

  const getSkillTutorial = (nodeId: string) => {
    const byNodeId = skillTutorials.find(t => t.skillId === nodeId);
    if (byNodeId) return byNodeId;
    const skillId = `${selectedDeptId}-${selectedPath}-${nodeId}`;
    return skillTutorials.find(t => t.skillId === skillId);
  };

  const getSkillCompletion = (nodeId: string) => {
    return skillCompletions.find(c => c.skillId === nodeId);
  };

  const updateTutorialMutation = useMutation({
    mutationFn: async ({ skillId, tutorialUrl, tutorialTitle }: { skillId: string; tutorialUrl: string; tutorialTitle: string }) => {
      return apiRequest("PUT", `/api/skill-tutorials/${skillId}`, {
        tutorialUrl,
        tutorialTitle,
        updatedBy: user?.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials"] });
      toast({
        title: "Tutorial Updated",
        description: "The tutorial link has been saved successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update tutorial. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteCustomSkillMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/custom-skills/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-skills", selectedDeptId, selectedPath] });
      toast({
        title: "Skill Deleted",
        description: "The skill has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete skill. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleDepartmentChange = (deptId: string) => {
    setSelectedDeptId(deptId);
    const dept = allDepartmentSkillTrees.find(d => d.id === deptId);
    if (dept && dept.paths.length > 0) {
      setSelectedPath(dept.paths[0].id);
    }
  };

  const handleAddSkill = (tier: number) => {
    setAddDialogTier(tier);
    setAddDialogOpen(true);
  };

  const handleDeleteCustomSkill = (id: string) => {
    if (confirm("Are you sure you want to delete this skill?")) {
      deleteCustomSkillMutation.mutate(id);
    }
  };

  const handleEditSkill = (node: SkillNode, isCustom: boolean, customSkill?: CustomSkill) => {
    const skillId = isCustom && customSkill ? `custom-${customSkill.id}` : node.id;
    setEditorSkill(node);
    setEditorSkillId(skillId);
    setEditorIsCustom(isCustom);
    setEditorCustomSkill(customSkill);
    setEditorOpen(true);
  };

  const handleTakeQuiz = (node: SkillNode) => {
    const isCustom = node.id.startsWith("custom-");
    const skillId = node.id;
    setQuizSkill(node);
    setQuizSkillId(skillId);
    setQuizOpen(true);
  };

  const customSkillToNode = (skill: CustomSkill): SkillNode => ({
    id: `custom-${skill.id}`,
    name: skill.name,
    description: skill.description,
    xpRequired: skill.xpRequired,
    xpReward: skill.xpReward,
    status: "available",
    prerequisiteIds: [],
    tier: skill.tier,
  });

  const staticTier1 = currentPath?.nodes.filter(n => n.tier === 1) || [];
  const staticTier2 = currentPath?.nodes.filter(n => n.tier === 2) || [];
  const staticTier3 = currentPath?.nodes.filter(n => n.tier === 3) || [];

  const customTier1 = customSkills.filter(s => s.tier === 1);
  const customTier2 = customSkills.filter(s => s.tier === 2);
  const customTier3 = customSkills.filter(s => s.tier === 3);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-6xl mx-auto">
        <div className="flex justify-between">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-48" />
        </div>
        <Skeleton className="h-10 w-full" />
        <div className="space-y-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            Skill Tutorials
          </h1>
          <p className="text-muted-foreground">
            {canEdit 
              ? "Manage tutorials and quizzes for your team's skill development"
              : "Complete tutorials and quizzes to earn XP and badges"
            }
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-muted-foreground" />
          <Select value={selectedDeptId} onValueChange={handleDepartmentChange}>
            <SelectTrigger className="w-48" data-testid="select-department">
              <SelectValue placeholder="Select department" />
            </SelectTrigger>
            <SelectContent>
              {allDepartmentSkillTrees.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      <Tabs value={selectedPath} onValueChange={setSelectedPath}>
        <TabsList className="flex-wrap h-auto gap-1">
          {selectedDepartment.paths.map((path) => (
            <TabsTrigger 
              key={path.id} 
              value={path.id}
              data-testid={`tab-path-${path.id}`}
            >
              {path.name}
            </TabsTrigger>
          ))}
        </TabsList>

        {selectedDepartment.paths.map((path) => (
          <TabsContent key={path.id} value={path.id} className="space-y-6 mt-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  {path.name}
                </CardTitle>
                <p className="text-sm text-muted-foreground">{path.description}</p>
              </CardHeader>
            </Card>

            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Badge variant="secondary" className="text-sm px-3 py-1">Basic</Badge>
                    Basic Skills
                  </h3>
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddSkill(1)}
                      data-testid="button-add-tier1-skill"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Skill
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  {staticTier1.map((node) => (
                    <SkillTutorialRow
                      key={node.id}
                      node={node}
                      tutorial={getSkillTutorial(node.id)}
                      canEdit={canEdit}
                      departmentId={selectedDeptId}
                      pathId={selectedPath}
                      isSaving={updateTutorialMutation.isPending}
                      onEditSkill={handleEditSkill}
                      onTakeQuiz={handleTakeQuiz}
                      completion={getSkillCompletion(node.id)}
                    />
                  ))}
                  {customTier1.map((skill) => (
                    <SkillTutorialRow
                      key={skill.id}
                      node={customSkillToNode(skill)}
                      tutorial={getSkillTutorial(`custom-${skill.id}`)}
                      canEdit={canEdit}
                      departmentId={selectedDeptId}
                      pathId={selectedPath}
                      isSaving={updateTutorialMutation.isPending}
                      isCustom
                      customSkillId={skill.id}
                      customSkill={skill}
                      onDeleteCustom={handleDeleteCustomSkill}
                      onEditSkill={handleEditSkill}
                      onTakeQuiz={handleTakeQuiz}
                      completion={getSkillCompletion(`custom-${skill.id}`)}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Badge variant="secondary" className="text-sm px-3 py-1">Advanced</Badge>
                    Advanced Skills
                  </h3>
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddSkill(2)}
                      data-testid="button-add-tier2-skill"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Skill
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  {staticTier2.map((node) => (
                    <SkillTutorialRow
                      key={node.id}
                      node={node}
                      tutorial={getSkillTutorial(node.id)}
                      canEdit={canEdit}
                      departmentId={selectedDeptId}
                      pathId={selectedPath}
                      isSaving={updateTutorialMutation.isPending}
                      onEditSkill={handleEditSkill}
                      onTakeQuiz={handleTakeQuiz}
                      completion={getSkillCompletion(node.id)}
                    />
                  ))}
                  {customTier2.map((skill) => (
                    <SkillTutorialRow
                      key={skill.id}
                      node={customSkillToNode(skill)}
                      tutorial={getSkillTutorial(`custom-${skill.id}`)}
                      canEdit={canEdit}
                      departmentId={selectedDeptId}
                      pathId={selectedPath}
                      isSaving={updateTutorialMutation.isPending}
                      isCustom
                      customSkillId={skill.id}
                      customSkill={skill}
                      onDeleteCustom={handleDeleteCustomSkill}
                      onEditSkill={handleEditSkill}
                      onTakeQuiz={handleTakeQuiz}
                      completion={getSkillCompletion(`custom-${skill.id}`)}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Badge variant="secondary" className="text-sm px-3 py-1">Expert</Badge>
                    Expert Skills
                  </h3>
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddSkill(3)}
                      data-testid="button-add-tier3-skill"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Skill
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  {staticTier3.map((node) => (
                    <SkillTutorialRow
                      key={node.id}
                      node={node}
                      tutorial={getSkillTutorial(node.id)}
                      canEdit={canEdit}
                      departmentId={selectedDeptId}
                      pathId={selectedPath}
                      isSaving={updateTutorialMutation.isPending}
                      onEditSkill={handleEditSkill}
                      onTakeQuiz={handleTakeQuiz}
                      completion={getSkillCompletion(node.id)}
                    />
                  ))}
                  {customTier3.map((skill) => (
                    <SkillTutorialRow
                      key={skill.id}
                      node={customSkillToNode(skill)}
                      tutorial={getSkillTutorial(`custom-${skill.id}`)}
                      canEdit={canEdit}
                      departmentId={selectedDeptId}
                      pathId={selectedPath}
                      isSaving={updateTutorialMutation.isPending}
                      isCustom
                      customSkillId={skill.id}
                      customSkill={skill}
                      onDeleteCustom={handleDeleteCustomSkill}
                      onEditSkill={handleEditSkill}
                      onTakeQuiz={handleTakeQuiz}
                      completion={getSkillCompletion(`custom-${skill.id}`)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <AddSkillDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        departmentId={selectedDeptId}
        pathId={selectedPath}
        tier={addDialogTier}
        onSaveComplete={() => {
          queryClient.invalidateQueries({ queryKey: ["/api/custom-skills"] });
          queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials"] });
        }}
      />

      <SkillEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        skill={editorSkill}
        skillId={editorSkillId}
        tutorial={getSkillTutorial(editorSkillId)}
        existingQuestions={editorQuestions}
        isCustomSkill={editorIsCustom}
        customSkill={editorCustomSkill}
        onSaveComplete={() => {
          queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials"] });
          queryClient.invalidateQueries({ queryKey: ["/api/custom-skills"] });
        }}
      />

      <QuizTakingDialog
        open={quizOpen}
        onOpenChange={setQuizOpen}
        skill={quizSkill}
        skillId={quizSkillId}
        tutorial={getSkillTutorial(quizSkillId)}
        questions={quizQuestions}
        existingCompletion={getSkillCompletion(quizSkillId)}
        onComplete={() => {
          queryClient.invalidateQueries({ queryKey: ["/api/skill-completions"] });
        }}
      />
    </div>
  );
}
