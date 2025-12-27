import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { 
  Workflow, Lock, CheckCircle, Star, Zap,
  ChevronRight, Award, TrendingUp, Info, Building2,
  ExternalLink, Pencil, BookOpen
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
import type { SkillTutorial } from "@shared/schema";
import { 
  allDepartmentSkillTrees, 
  type SkillNode, 
  type SkillPath, 
  type DepartmentSkillTrees 
} from "@shared/skill-tree-data";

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
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  
  const userDepartment = useMemo(() => findDepartmentByName(user?.department), [user?.department]);
  const [selectedDeptId, setSelectedDeptId] = useState(userDepartment.id);
  const [selectedPath, setSelectedPath] = useState(userDepartment.paths[0]?.id || "");
  const [selectedNode, setSelectedNode] = useState<SkillNode | null>(null);
  
  // Tutorial editing state
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [tutorialUrl, setTutorialUrl] = useState("");
  const [tutorialTitle, setTutorialTitle] = useState("");
  
  // Check if user is a manager or owner
  const canEditTutorials = user?.role === "manager" || user?.role === "owner";
  
  // Fetch all skill tutorials
  const { data: skillTutorials = [] } = useQuery<SkillTutorial[]>({
    queryKey: ["/api/skill-tutorials"],
  });
  
  // Get tutorial for a specific skill - uses just the nodeId since it's unique
  const getSkillTutorial = (departmentId: string, pathId: string, nodeId: string) => {
    // First try just the nodeId (simpler format used by placeholder tutorials)
    const byNodeId = skillTutorials.find(t => t.skillId === nodeId);
    if (byNodeId) return byNodeId;
    // Fallback to full format for backward compatibility
    const skillId = `${departmentId}-${pathId}-${nodeId}`;
    return skillTutorials.find(t => t.skillId === skillId);
  };
  
  // Mutation to update skill tutorial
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
      setEditingSkillId(null);
      setTutorialUrl("");
      setTutorialTitle("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update tutorial link.",
        variant: "destructive",
      });
    },
  });
  
  const openEditDialog = (departmentId: string, pathId: string, nodeId: string, nodeName: string) => {
    const skillId = `${departmentId}-${pathId}-${nodeId}`;
    const existing = getSkillTutorial(departmentId, pathId, nodeId);
    setEditingSkillId(skillId);
    setTutorialUrl(existing?.tutorialUrl || "");
    setTutorialTitle(existing?.tutorialTitle || nodeName + " Tutorial");
  };
  
  const handleSaveTutorial = () => {
    if (!editingSkillId) return;
    updateTutorialMutation.mutate({
      skillId: editingSkillId,
      tutorialUrl,
      tutorialTitle,
    });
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
  const completedNodes = currentPath?.nodes.filter(n => n.status === "completed").length || 0;
  const totalNodes = currentPath?.nodes.length || 0;

  const handleUnlockSkill = (node: SkillNode) => {
    if (node.status !== "available") return;
    toast({
      title: "Skill Unlocked!",
      description: `You've started learning "${node.name}". Complete the tutorial to earn ${node.xpReward} XP!`,
    });
    setLocation("/tutorials");
  };

  const groupedNodes = currentPath?.nodes.reduce((acc, node) => {
    if (!acc[node.tier]) acc[node.tier] = [];
    acc[node.tier].push(node);
    return acc;
  }, {} as Record<number, SkillNode[]>) || {};

  const handleDepartmentChange = (deptId: string) => {
    setSelectedDeptId(deptId);
    const dept = allDepartmentSkillTrees.find(d => d.id === deptId);
    if (dept && dept.paths.length > 0) {
      setSelectedPath(dept.paths[0].id);
    }
    setSelectedNode(null);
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
        <div className="flex items-center gap-3 flex-wrap">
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
          <Badge variant="secondary" className="gap-1">
            <Zap className="h-3 w-3" />
            {user?.currentXp || 0} XP Available
          </Badge>
        </div>
      </motion.div>

      <Tabs value={selectedPath} onValueChange={setSelectedPath}>
        <TabsList className="grid w-full max-w-lg" style={{ gridTemplateColumns: `repeat(${skillPaths.length}, 1fr)` }}>
          {skillPaths.map(path => (
            <TabsTrigger key={path.id} value={path.id} data-testid={`tab-path-${path.id}`}>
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
                    <Badge variant="outline">Tier {tier}</Badge>
                    <div className="h-px flex-1 bg-border" />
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
                            {node.status === "available" && (() => {
                              const tutorial = getSkillTutorial(currentDepartment.id, path.id, node.id);
                              return tutorial?.tutorialUrl ? (
                                <Button
                                  size="sm"
                                  className="w-full mt-3"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    window.open(tutorial.tutorialUrl, "_blank");
                                  }}
                                  data-testid={`button-unlock-${node.id}`}
                                >
                                  Start Learning
                                  <ExternalLink className="h-4 w-4 ml-1" />
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  className="w-full mt-3"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleUnlockSkill(node);
                                  }}
                                  data-testid={`button-unlock-${node.id}`}
                                >
                                  Start Learning
                                  <ChevronRight className="h-4 w-4 ml-1" />
                                </Button>
                              );
                            })()}
                            {node.status === "completed" && (
                              <div className="flex items-center gap-1 text-xs text-green-600 mt-3">
                                <CheckCircle className="h-3 w-3" />
                                Completed
                              </div>
                            )}
                            
                            {/* Tutorial Link Section */}
                            {(() => {
                              const tutorial = getSkillTutorial(currentDepartment.id, path.id, node.id);
                              return (
                                <div className="mt-3 pt-3 border-t border-border/50">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                                      <BookOpen className="h-3 w-3 flex-shrink-0" />
                                      {tutorial?.tutorialUrl ? (
                                        <a 
                                          href={tutorial.tutorialUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          onClick={(e) => e.stopPropagation()}
                                          className="truncate hover:text-primary hover:underline"
                                          data-testid={`tutorial-link-${node.id}`}
                                        >
                                          {tutorial.tutorialTitle || "View Tutorial"}
                                          <ExternalLink className="h-2.5 w-2.5 inline ml-1" />
                                        </a>
                                      ) : (
                                        <span className="text-muted-foreground/60 italic">
                                          No tutorial added
                                        </span>
                                      )}
                                    </div>
                                    {canEditTutorials && (
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 flex-shrink-0"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openEditDialog(currentDepartment.id, path.id, node.id, node.name);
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
                  <p className="text-lg font-bold">Tier {selectedNode.tier}</p>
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

      {/* Edit Tutorial Dialog */}
      <Dialog open={!!editingSkillId} onOpenChange={(open) => !open && setEditingSkillId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Tutorial Link</DialogTitle>
            <DialogDescription>
              Add a link to a tutorial or training resource for this skill. This will be visible to all employees.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="tutorialTitle">Tutorial Title</Label>
              <Input
                id="tutorialTitle"
                placeholder="e.g., Introduction to SEO Basics"
                value={tutorialTitle}
                onChange={(e) => setTutorialTitle(e.target.value)}
                data-testid="input-tutorial-title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tutorialUrl">Tutorial URL</Label>
              <Input
                id="tutorialUrl"
                placeholder="https://example.com/tutorial"
                value={tutorialUrl}
                onChange={(e) => setTutorialUrl(e.target.value)}
                data-testid="input-tutorial-url"
              />
              <p className="text-xs text-muted-foreground">
                Paste a link to a YouTube video, online course, or training document.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingSkillId(null)}
              data-testid="button-cancel-tutorial"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSaveTutorial}
              disabled={updateTutorialMutation.isPending}
              data-testid="button-save-tutorial"
            >
              {updateTutorialMutation.isPending ? "Saving..." : "Save Tutorial"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
