import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { 
  BookOpen, Building2, ExternalLink, Pencil, Check, X, Link2, Plus, Trash2
} from "lucide-react";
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
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import type { SkillTutorial, CustomSkill } from "@shared/schema";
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

interface SkillRowProps {
  node: SkillNode;
  tutorial: SkillTutorial | undefined;
  canEdit: boolean;
  departmentId: string;
  pathId: string;
  onSave: (skillId: string, url: string, title: string) => void;
  isSaving: boolean;
  isCustom?: boolean;
  customSkillId?: string;
  onDeleteCustom?: (id: string) => void;
  onEditCustom?: (skill: CustomSkill) => void;
}

function SkillTutorialRow({ 
  node, 
  tutorial, 
  canEdit, 
  departmentId,
  pathId,
  onSave,
  isSaving,
  isCustom,
  customSkillId,
  onDeleteCustom,
  onEditCustom,
}: SkillRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editUrl, setEditUrl] = useState(tutorial?.tutorialUrl || "");
  const [editTitle, setEditTitle] = useState(tutorial?.tutorialTitle || node.name);

  const handleSave = () => {
    onSave(node.id, editUrl, editTitle);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditUrl(tutorial?.tutorialUrl || "");
    setEditTitle(tutorial?.tutorialTitle || node.name);
    setIsEditing(false);
  };

  return (
    <div 
      className="flex items-center justify-between p-3 rounded-md border bg-card hover-elevate"
      data-testid={`tutorial-row-${node.id}`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium truncate">{node.name}</span>
          <Badge variant="outline" className="text-xs">
            +{node.xpReward} XP
          </Badge>
          {isCustom && (
            <Badge variant="secondary" className="text-xs">
              Custom
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground truncate mt-0.5">
          {node.description}
        </p>
      </div>

      {isEditing ? (
        <div className="flex items-center gap-2 ml-4">
          <Input
            value={editUrl}
            onChange={(e) => setEditUrl(e.target.value)}
            placeholder="Tutorial URL..."
            className="w-64"
            data-testid={`input-tutorial-url-${node.id}`}
          />
          <Button
            size="icon"
            variant="ghost"
            onClick={handleSave}
            disabled={isSaving}
            data-testid={`button-save-${node.id}`}
          >
            <Check className="h-4 w-4 text-green-500" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={handleCancel}
            data-testid={`button-cancel-${node.id}`}
          >
            <X className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 ml-4">
          {tutorial?.tutorialUrl ? (
            <a
              href={tutorial.tutorialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-sm text-primary hover:underline"
              data-testid={`link-tutorial-${node.id}`}
            >
              <Link2 className="h-4 w-4" />
              View Tutorial
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <span className="text-sm text-muted-foreground italic">
              No tutorial available
            </span>
          )}
          {canEdit && (
            <>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setIsEditing(true)}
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
      )}
    </div>
  );
}

interface AddSkillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departmentId: string;
  pathId: string;
  tier: number;
  onSave: (skill: { name: string; description: string; xpReward: number }) => void;
  isPending: boolean;
}

function AddSkillDialog({ open, onOpenChange, departmentId, pathId, tier, onSave, isPending }: AddSkillDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [xpReward, setXpReward] = useState(50);

  const handleSave = () => {
    onSave({ name, description, xpReward });
    setName("");
    setDescription("");
    setXpReward(50);
  };

  const handleClose = () => {
    onOpenChange(false);
    setName("");
    setDescription("");
    setXpReward(50);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Skill to Tier {tier}</DialogTitle>
          <DialogDescription>
            Create a new skill that employees can complete to earn XP.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="skill-name">Skill Name</Label>
            <Input
              id="skill-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Advanced Rendering"
              data-testid="input-skill-name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="skill-description">Description</Label>
            <Textarea
              id="skill-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this skill teaches..."
              data-testid="input-skill-description"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="skill-xp">XP Reward</Label>
            <Input
              id="skill-xp"
              type="number"
              value={xpReward}
              onChange={(e) => setXpReward(parseInt(e.target.value) || 0)}
              min={0}
              data-testid="input-skill-xp"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          <Button 
            onClick={handleSave} 
            disabled={!name.trim() || !description.trim() || isPending}
            data-testid="button-save-skill"
          >
            {isPending ? "Adding..." : "Add Skill"}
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

  const getSkillTutorial = (nodeId: string) => {
    const byNodeId = skillTutorials.find(t => t.skillId === nodeId);
    if (byNodeId) return byNodeId;
    const skillId = `${selectedDeptId}-${selectedPath}-${nodeId}`;
    return skillTutorials.find(t => t.skillId === skillId);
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

  const createCustomSkillMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; xpReward: number; tier: number }) => {
      return apiRequest("POST", "/api/custom-skills", {
        departmentId: selectedDeptId,
        pathId: selectedPath,
        tier: data.tier,
        name: data.name,
        description: data.description,
        xpReward: data.xpReward,
        xpRequired: 0,
        createdBy: user?.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-skills", selectedDeptId, selectedPath] });
      setAddDialogOpen(false);
      toast({
        title: "Skill Added",
        description: "The new skill has been added successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add skill. Please try again.",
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

  const handleSaveTutorial = (skillId: string, url: string, title: string) => {
    updateTutorialMutation.mutate({ skillId, tutorialUrl: url, tutorialTitle: title });
  };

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

  const handleSaveNewSkill = (skill: { name: string; description: string; xpReward: number }) => {
    createCustomSkillMutation.mutate({ ...skill, tier: addDialogTier });
  };

  const handleDeleteCustomSkill = (id: string) => {
    if (confirm("Are you sure you want to delete this skill?")) {
      deleteCustomSkillMutation.mutate(id);
    }
  };

  // Convert custom skills to SkillNode format for display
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

  // Get static nodes by tier
  const staticTier1 = currentPath?.nodes.filter(n => n.tier === 1) || [];
  const staticTier2 = currentPath?.nodes.filter(n => n.tier === 2) || [];
  const staticTier3 = currentPath?.nodes.filter(n => n.tier === 3) || [];

  // Get custom skills by tier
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
            Access tutorials for each skill in your department's skill tree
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
                    <Badge variant="secondary">Tier 1</Badge>
                    Foundation Skills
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
                      onSave={handleSaveTutorial}
                      isSaving={updateTutorialMutation.isPending}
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
                      onSave={handleSaveTutorial}
                      isSaving={updateTutorialMutation.isPending}
                      isCustom
                      customSkillId={skill.id}
                      onDeleteCustom={handleDeleteCustomSkill}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Badge variant="secondary">Tier 2</Badge>
                    Intermediate Skills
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
                      onSave={handleSaveTutorial}
                      isSaving={updateTutorialMutation.isPending}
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
                      onSave={handleSaveTutorial}
                      isSaving={updateTutorialMutation.isPending}
                      isCustom
                      customSkillId={skill.id}
                      onDeleteCustom={handleDeleteCustomSkill}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Badge variant="secondary">Tier 3</Badge>
                    Advanced Skills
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
                      onSave={handleSaveTutorial}
                      isSaving={updateTutorialMutation.isPending}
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
                      onSave={handleSaveTutorial}
                      isSaving={updateTutorialMutation.isPending}
                      isCustom
                      customSkillId={skill.id}
                      onDeleteCustom={handleDeleteCustomSkill}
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
        onSave={handleSaveNewSkill}
        isPending={createCustomSkillMutation.isPending}
      />
    </div>
  );
}
