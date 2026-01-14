import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { 
  Workflow, Lock, CheckCircle, Star, Zap,
  ChevronRight, Award, TrendingUp, Info, Building2,
  ExternalLink, Pencil, BookOpen, Plus
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SkillTutorial, CustomSkill, SkillQuizQuestion, SkillQuizAnswer, User } from "@shared/schema";
import { 
  allDepartmentSkillTrees, 
  type SkillNode, 
  type SkillPath, 
  type DepartmentSkillTrees 
} from "@shared/skill-tree-data";
import { SkillEditorDialog, AddSkillDialog, type QuizQuestionWithAnswers } from "./tutorials";

const getNodeStatusColor = (status: SkillNode["status"]) => {
  switch (status) {
    case "completed": return "bg-green-500/20 border-green-500 text-green-500";
    case "available": return "bg-primary/20 border-primary text-primary";
    case "locked": return "bg-muted border-muted-foreground/30 text-muted-foreground";
  }
};

const getNodeIcon = (status: SkillNode["status"]) => {
  switch (status) {
    case "completed": return <CheckCircle className="h-5 w-5" />;
    case "available": return <Star className="h-5 w-5" />;
    case "locked": return <Lock className="h-5 w-5" />;
  }
};

const getTierLabel = (tier: number | string): string => {
  const tierNum = typeof tier === 'string' ? parseInt(tier) : tier;
  switch (tierNum) {
    case 1: return "Basic";
    case 2: return "Advanced";
    case 3: return "Expert";
    default: return `Tier ${tier}`;
  }
};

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

export default function SkillTreePage() {
  const { toast } = useToast();
  const { user: authContextUser } = useAuth();
  const [, setLocation] = useLocation();
  
  // Fetch fresh user data directly to ensure we have the correct XP
  const { data: freshUserData } = useQuery<User>({
    queryKey: ["/api/users", authContextUser?.id],
    queryFn: async () => {
      const response = await fetch(`/api/users/${authContextUser?.id}`, {
        cache: "no-cache",
        headers: { "Cache-Control": "no-cache" }
      });
      if (!response.ok) {
        throw new Error("Failed to fetch user data");
      }
      return response.json();
    },
    enabled: !!authContextUser?.id,
    staleTime: 0,
    refetchOnMount: "always",
  });
  
  // Use fresh user data if available, otherwise fall back to auth context
  const user = freshUserData || authContextUser;
  
  const userDepartment = useMemo(() => findDepartmentByName(user?.departmentId || undefined), [user?.departmentId]);
  const [selectedDeptId, setSelectedDeptId] = useState(userDepartment.id);
  const [selectedPath, setSelectedPath] = useState(userDepartment.paths[0]?.id || "");
  const [selectedNode, setSelectedNode] = useState<SkillNode | null>(null);
  
  // Skill editor state
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [editingSkill, setEditingSkill] = useState<SkillNode | null>(null);
  const [editingCustomSkill, setEditingCustomSkill] = useState<CustomSkill | undefined>(undefined);
  
  // Add skill dialog state
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [addDialogTier, setAddDialogTier] = useState(1);
  
  // Check if user is a manager or owner
  const canEditTutorials = user?.role === "manager" || user?.role === "owner";
  
  // Fetch all skill tutorials
  const { data: skillTutorials = [] } = useQuery<SkillTutorial[]>({
    queryKey: ["/api/skill-tutorials"],
  });

  // Fetch custom skills for selected department and path
  const { data: customSkills = [] } = useQuery<CustomSkill[]>({
    queryKey: ["/api/custom-skills", selectedDeptId, selectedPath],
    queryFn: () => fetch(`/api/custom-skills?departmentId=${selectedDeptId}&pathId=${selectedPath}`).then(r => r.json()),
    enabled: !!selectedDeptId && !!selectedPath,
  });

  // Fetch user's skill completions to track progress
  interface SkillProgress {
    skillId: string;
    quizPassed: boolean;
    downloadStarted: boolean;
    submitted: boolean;
    approved: boolean;
  }
  const { data: skillProgress = [] } = useQuery<SkillProgress[]>({
    queryKey: ["/api/skill-progress", user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/skill-progress?userId=${user?.id}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user?.id,
  });

  // Helper to get progress status for a skill
  const getSkillProgress = (skillId: string): SkillProgress | undefined => {
    return skillProgress.find(p => p.skillId === skillId);
  };

  // Check localStorage for download status (since download-started isn't persisted until submission)
  const checkLocalStorageDownload = (skillId: string): boolean => {
    if (typeof window === 'undefined') return false;
    const storageKey = `project_download_${skillId}_${user?.id}`;
    return !!localStorage.getItem(storageKey);
  };

  // Get button text based on progress
  const getButtonText = (skillId: string): string => {
    const progress = getSkillProgress(skillId);
    if (!progress) return "Start Learning";
    if (progress.approved) return "Skill Acquired";
    if (progress.submitted) return "Pending Approval";
    // Check both server and localStorage for download status
    if (progress.downloadStarted || checkLocalStorageDownload(skillId)) return "Upload Project Files";
    if (progress.quizPassed) return "Continue Learning";
    return "Continue Learning";
  };

  // Get button style based on progress state
  const getButtonStyle = (skillId: string): string => {
    const progress = getSkillProgress(skillId);
    if (!progress) return ""; // Default button style
    if (progress.approved) return "bg-green-500 hover:bg-green-600 text-white border-green-600";
    if (progress.submitted) return "bg-purple-500 hover:bg-purple-600 text-white border-purple-600";
    // In-progress states (quiz passed or downloaded but not submitted)
    if (progress.downloadStarted || checkLocalStorageDownload(skillId) || progress.quizPassed) {
      return "bg-orange-500 hover:bg-orange-600 text-white border-orange-600";
    }
    return "";
  };
  
  // Fetch quiz questions for editing skill
  const { data: editingQuizData } = useQuery<{ questions: SkillQuizQuestion[]; answers: SkillQuizAnswer[] }>({
    queryKey: ["/api/skill-tutorials", editingSkillId, "quiz"],
    queryFn: async () => {
      const res = await fetch(`/api/skill-tutorials/${editingSkillId}/quiz`);
      return res.json();
    },
    enabled: !!editingSkillId,
  });

  // Combine questions with their answers
  const editingQuestions: QuizQuestionWithAnswers[] = useMemo(() => {
    if (!editingQuizData?.questions) return [];
    return editingQuizData.questions.map(q => ({
      ...q,
      answers: (editingQuizData.answers || []).filter(a => a.questionId === q.id)
    }));
  }, [editingQuizData]);

  // Get tutorial for a specific skill - uses just the nodeId since it's unique
  const getSkillTutorial = (nodeId: string) => {
    return skillTutorials.find(t => t.skillId === nodeId);
  };

  // Get user's total XP for lock/unlock calculations
  const userXp = user?.totalXpLifetime ?? 0;
  
  // Open edit dialog for a skill
  const openEditDialog = (node: SkillNode, customSkill?: CustomSkill) => {
    setEditingSkillId(node.id);
    setEditingSkill(node);
    setEditingCustomSkill(customSkill);
  };
  
  const closeEditDialog = () => {
    setEditingSkillId(null);
    setEditingSkill(null);
    setEditingCustomSkill(undefined);
  };

  const handleEditorSaveComplete = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials"] });
    queryClient.invalidateQueries({ queryKey: ["/api/custom-skills"] });
    closeEditDialog();
  };
  
  useEffect(() => {
    setSelectedDeptId(userDepartment.id);
    if (userDepartment.paths.length > 0) {
      setSelectedPath(userDepartment.paths[0].id);
    }
    setSelectedNode(null);
  }, [userDepartment.id]);
  
  const currentDepartment = useMemo(() => 
    allDepartmentSkillTrees.find(d => d.id === selectedDeptId) || userDepartment,
    [selectedDeptId, userDepartment]
  );
  
  const skillPaths = currentDepartment.paths;

  const currentPath = skillPaths.find(p => p.id === selectedPath) || skillPaths[0];
  
  // Merge static nodes with custom skills for this path, applying dynamic status
  const allNodes = useMemo(() => {
    // Apply dynamic lock status based on user XP - logic inline to avoid closure issues
    const applyDynamicStatus = (node: SkillNode): SkillNode => {
      if (node.status === "completed") return node; // Keep completed status
      const isLocked = node.xpRequired > 0 && userXp < node.xpRequired;
      return {
        ...node,
        status: isLocked ? "locked" : "available",
      };
    };
    
    // Convert custom skill to SkillNode with dynamic status
    const customSkillToNode = (skill: CustomSkill): SkillNode => {
      const isLocked = skill.xpRequired > 0 && userXp < skill.xpRequired;
      return {
        id: `custom-${skill.id}`,
        name: skill.name,
        description: skill.description,
        xpRequired: skill.xpRequired,
        xpReward: skill.xpReward,
        status: isLocked ? "locked" : "available",
        prerequisiteIds: [],
        tier: skill.tier,
      };
    };

    const staticNodes = (currentPath?.nodes || []).map(applyDynamicStatus);
    const customNodes = customSkills
      .filter(s => s.pathId === selectedPath)
      .map(customSkillToNode);
    return [...staticNodes, ...customNodes];
  }, [currentPath?.nodes, customSkills, selectedPath, userXp]);

  const completedNodes = allNodes.filter(n => n.status === "completed").length;
  const totalNodes = allNodes.length;

  const handleUnlockSkill = (node: SkillNode) => {
    if (node.status !== "available") return;
    toast({
      title: "Skill Unlocked!",
      description: `You've started learning "${node.name}". Complete the tutorial to earn ${node.xpReward} XP!`,
    });
    setLocation("/tutorials");
  };

  const groupedNodes = allNodes.reduce((acc, node) => {
    if (!acc[node.tier]) acc[node.tier] = [];
    acc[node.tier].push(node);
    return acc;
  }, {} as Record<number, SkillNode[]>);

  // Sort each tier's nodes by XP reward (lowest to highest)
  Object.values(groupedNodes).forEach(nodes => {
    nodes.sort((a, b) => a.xpReward - b.xpReward);
  });

  const handleDepartmentChange = (deptId: string) => {
    setSelectedDeptId(deptId);
    const dept = allDepartmentSkillTrees.find(d => d.id === deptId);
    if (dept && dept.paths.length > 0) {
      setSelectedPath(dept.paths[0].id);
    }
    setSelectedNode(null);
  };

  const handleAddSkill = (tier: number) => {
    setAddDialogTier(tier);
    setAddDialogOpen(true);
  };

  const handleAddSkillComplete = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/custom-skills", selectedDeptId, selectedPath] });
    queryClient.invalidateQueries({ queryKey: ["/api/skill-tutorials"] });
    setAddDialogOpen(false);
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
            <Workflow className="h-6 w-6 text-primary" />
            Skill Tree
          </h1>
          <p className="text-muted-foreground">Unlock skills and level up your expertise</p>
        </div>
        <Select value={selectedDeptId} onValueChange={handleDepartmentChange}>
          <SelectTrigger className="w-[180px]" data-testid="select-department">
            <Building2 className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Select department" />
          </SelectTrigger>
          <SelectContent>
            {allDepartmentSkillTrees.map(dept => (
              <SelectItem key={dept.id} value={dept.id} data-testid={`dept-option-${dept.id}`}>
                {dept.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </motion.div>

      <Tabs value={selectedPath} onValueChange={setSelectedPath}>
        <TabsList className="grid w-full h-auto gap-1 grid-cols-2 sm:grid-cols-3 md:inline-flex md:w-auto">
          {skillPaths.map(path => (
            <TabsTrigger key={path.id} value={path.id} data-testid={`tab-path-${path.id}`} className="px-3 py-2 text-xs sm:text-sm">
              {path.name}
            </TabsTrigger>
          ))}
        </TabsList>

        {skillPaths.map(path => (
          <TabsContent key={path.id} value={path.id} className="space-y-6 mt-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{path.name}</CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">{path.description}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold">{completedNodes}/{totalNodes}</p>
                    <p className="text-xs text-muted-foreground">Skills Unlocked</p>
                  </div>
                </div>
                <Progress value={path.progress} className="mt-4" />
              </CardHeader>
            </Card>

            <div className="space-y-8">
              {Object.entries(groupedNodes).map(([tier, nodes]) => (
                <motion.div
                  key={tier}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Number(tier) * 0.1 }}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <Badge variant="outline" className="text-sm px-3 py-1">{getTierLabel(tier)}</Badge>
                    <div className="h-px flex-1 bg-border" />
                    {canEditTutorials && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleAddSkill(Number(tier))}
                        data-testid={`button-add-tier${tier}-skill`}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Add Skill
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {nodes.map((node, index) => (
                      <motion.div
                        key={node.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <Card
                          className={`cursor-pointer transition-all ${getNodeStatusColor(node.status)} ${
                            node.status === "available" ? "hover-elevate" : ""
                          } ${selectedNode?.id === node.id ? "ring-2 ring-primary" : ""}`}
                          onClick={() => setSelectedNode(node)}
                          data-testid={`skill-node-${node.id}`}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between mb-3">
                              <div className="p-2 rounded-lg bg-background/50">
                                {getNodeIcon(node.status)}
                              </div>
                              <Badge variant="secondary" className="text-xs">
                                +{node.xpReward} XP
                              </Badge>
                            </div>
                            <h3 className="font-semibold mb-1">{node.name}</h3>
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {node.description}
                            </p>
                            {node.status === "locked" && node.xpRequired > 0 && (
                              <p className="text-xs text-muted-foreground mt-2">
                                Requires {node.xpRequired} XP
                              </p>
                            )}
                            {node.status === "available" && (
                                <Button
                                  size="sm"
                                  className={`w-full mt-3 ${getButtonStyle(node.id)}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setLocation(`/tutorial/${node.id}`);
                                  }}
                                  data-testid={`button-unlock-${node.id}`}
                                >
                                  {getButtonText(node.id)}
                                  <ChevronRight className="h-4 w-4 ml-1" />
                                </Button>
                            )}
                            {node.status === "completed" && (
                              <div className="flex items-center gap-1 text-xs text-green-600 mt-3">
                                <CheckCircle className="h-3 w-3" />
                                Completed
                              </div>
                            )}
                            
                            {/* Tutorial Link Section - only show if no tutorial exists */}
                            {(() => {
                              const tutorial = getSkillTutorial(node.id);
                              const hasTutorial = tutorial?.tutorialUrl || tutorial?.videoUrl;
                              
                              // Hide the section entirely if tutorial exists and user can't edit
                              if (hasTutorial && !canEditTutorials) {
                                return null;
                              }
                              
                              return (
                                <div className="mt-3 pt-3 border-t border-border/50">
                                  <div className="flex items-center justify-between gap-2">
                                    {!hasTutorial && (
                                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                                        <BookOpen className="h-3 w-3 flex-shrink-0" />
                                        <span className="text-muted-foreground/60 italic">
                                          No tutorial added
                                        </span>
                                      </div>
                                    )}
                                    {hasTutorial && canEditTutorials && <div />}
                                    {canEditTutorials && (
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 flex-shrink-0"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const isCustom = node.id.startsWith("custom-");
                                          const customSkill = isCustom 
                                            ? customSkills.find(cs => `custom-${cs.id}` === node.id)
                                            : undefined;
                                          openEditDialog(node, customSkill);
                                        }}
                                        data-testid={`button-edit-tutorial-${node.id}`}
                                      >
                                        <Pencil className="h-3 w-3" />
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {selectedNode && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-lg ${getNodeStatusColor(selectedNode.status)}`}>
                    {getNodeIcon(selectedNode.status)}
                  </div>
                  <div>
                    <CardTitle>{selectedNode.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">{selectedNode.description}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedNode(null)}
                  data-testid="button-close-details"
                >
                  Close
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg bg-muted/30 text-center">
                  <Award className="h-5 w-5 mx-auto mb-2 text-primary" />
                  <p className="text-lg font-bold">+{selectedNode.xpReward}</p>
                  <p className="text-xs text-muted-foreground">XP Reward</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/30 text-center">
                  <TrendingUp className="h-5 w-5 mx-auto mb-2 text-primary" />
                  <p className="text-lg font-bold">{getTierLabel(selectedNode.tier)}</p>
                  <p className="text-xs text-muted-foreground">Skill Level</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/30 text-center">
                  <Zap className="h-5 w-5 mx-auto mb-2 text-primary" />
                  <p className="text-lg font-bold">{selectedNode.xpRequired}</p>
                  <p className="text-xs text-muted-foreground">XP Required</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/30 text-center">
                  <Info className="h-5 w-5 mx-auto mb-2 text-primary" />
                  <p className="text-lg font-bold capitalize">{selectedNode.status}</p>
                  <p className="text-xs text-muted-foreground">Status</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Skill Editor Dialog */}
      <SkillEditorDialog
        open={!!editingSkillId}
        onOpenChange={(open) => !open && closeEditDialog()}
        skill={editingSkill}
        skillId={editingSkillId || ""}
        tutorial={editingSkillId ? getSkillTutorial(editingSkillId) : undefined}
        existingQuestions={editingQuestions}
        isCustomSkill={editingSkillId?.startsWith("custom-") || false}
        customSkill={editingCustomSkill}
        onSaveComplete={handleEditorSaveComplete}
      />

      {/* Add Skill Dialog */}
      <AddSkillDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        departmentId={selectedDeptId}
        pathId={selectedPath}
        tier={addDialogTier}
        onSaveComplete={handleAddSkillComplete}
      />
    </div>
  );
}
