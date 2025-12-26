import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Award, Plus, ChevronRight, Pencil, Trash2, Copy,
  MoreVertical, ArrowUp, Star, Target, Zap, DollarSign,
  Check, ChevronLeft, GripVertical, TrendingUp
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";

interface RankConfig {
  name: string;
  levels: number;
  xpPerLevel: number;
  xpToRankUp: number;
  levelUpBonus: string;
  salaryRaisePercent: number;
  color: string;
}

interface CareerTemplate {
  id: string;
  name: string;
  description: string;
  ranks: RankConfig[];
  usedByTeams: number;
  status: "active" | "draft";
}

const RANK_COLORS = [
  "#94a3b8",
  "#22c55e",
  "#3b82f6",
  "#a855f7",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#ec4899",
];

const defaultRank: RankConfig = {
  name: "",
  levels: 5,
  xpPerLevel: 500,
  xpToRankUp: 2500,
  levelUpBonus: "Recognition badge",
  salaryRaisePercent: 5,
  color: "#94a3b8",
};

const defaultTemplates: CareerTemplate[] = [
  {
    id: "1",
    name: "Standard Career Path",
    description: "Default progression from Entry to Lead with 5 ranks and 5 levels each",
    ranks: [
      { name: "Entry", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Recognition badge", salaryRaisePercent: 3, color: "#94a3b8" },
      { name: "Junior", levels: 5, xpPerLevel: 750, xpToRankUp: 3750, levelUpBonus: "Skill certificate", salaryRaisePercent: 5, color: "#22c55e" },
      { name: "Mid", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Project lead opportunity", salaryRaisePercent: 8, color: "#3b82f6" },
      { name: "Senior", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Mentorship role", salaryRaisePercent: 12, color: "#a855f7" },
      { name: "Lead", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Executive training", salaryRaisePercent: 15, color: "#f59e0b" },
    ],
    usedByTeams: 4,
    status: "active",
  },
  {
    id: "2",
    name: "Creative Track",
    description: "Specialized path for creative roles with focus on portfolio and peer recognition",
    ranks: [
      { name: "Apprentice", levels: 4, xpPerLevel: 400, xpToRankUp: 1600, levelUpBonus: "Portfolio showcase", salaryRaisePercent: 3, color: "#94a3b8" },
      { name: "Creator", levels: 4, xpPerLevel: 600, xpToRankUp: 2400, levelUpBonus: "Creative workshop access", salaryRaisePercent: 5, color: "#22c55e" },
      { name: "Specialist", levels: 4, xpPerLevel: 900, xpToRankUp: 3600, levelUpBonus: "Industry conference", salaryRaisePercent: 8, color: "#3b82f6" },
      { name: "Master", levels: 4, xpPerLevel: 1200, xpToRankUp: 4800, levelUpBonus: "Creative direction role", salaryRaisePercent: 10, color: "#a855f7" },
      { name: "Director", levels: 3, xpPerLevel: 1800, xpToRankUp: 0, levelUpBonus: "Executive sponsorship", salaryRaisePercent: 15, color: "#f59e0b" },
    ],
    usedByTeams: 2,
    status: "active",
  },
  {
    id: "3",
    name: "Technical Ladder",
    description: "Engineering-focused progression emphasizing technical skills and mentorship",
    ranks: [
      { name: "Associate", levels: 3, xpPerLevel: 600, xpToRankUp: 1800, levelUpBonus: "Tech certification", salaryRaisePercent: 4, color: "#94a3b8" },
      { name: "Engineer", levels: 4, xpPerLevel: 800, xpToRankUp: 3200, levelUpBonus: "Architecture review access", salaryRaisePercent: 6, color: "#22c55e" },
      { name: "Senior Engineer", levels: 4, xpPerLevel: 1100, xpToRankUp: 4400, levelUpBonus: "Tech lead rotation", salaryRaisePercent: 10, color: "#3b82f6" },
      { name: "Staff Engineer", levels: 3, xpPerLevel: 1500, xpToRankUp: 4500, levelUpBonus: "Principal mentorship", salaryRaisePercent: 12, color: "#a855f7" },
      { name: "Principal", levels: 2, xpPerLevel: 2500, xpToRankUp: 0, levelUpBonus: "Strategic influence", salaryRaisePercent: 20, color: "#f59e0b" },
    ],
    usedByTeams: 0,
    status: "draft",
  },
];

const WIZARD_STEPS = [
  { id: 1, title: "Basic Info", description: "Name and description" },
  { id: 2, title: "Career Path", description: "Define ranks and progression" },
];

export default function CareerTemplatesPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState(defaultTemplates);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<CareerTemplate | null>(null);
  
  const [wizardStep, setWizardStep] = useState(1);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateDesc, setNewTemplateDesc] = useState("");
  const [newTemplateRanks, setNewTemplateRanks] = useState<RankConfig[]>([
    { name: "Entry", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Recognition badge", salaryRaisePercent: 3, color: "#94a3b8" },
    { name: "Junior", levels: 5, xpPerLevel: 750, xpToRankUp: 3750, levelUpBonus: "Skill certificate", salaryRaisePercent: 5, color: "#22c55e" },
    { name: "Mid", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Project opportunity", salaryRaisePercent: 8, color: "#3b82f6" },
    { name: "Senior", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Mentorship role", salaryRaisePercent: 12, color: "#a855f7" },
    { name: "Lead", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Executive training", salaryRaisePercent: 15, color: "#f59e0b" },
  ]);

  const resetWizard = () => {
    setWizardStep(1);
    setNewTemplateName("");
    setNewTemplateDesc("");
    setNewTemplateRanks([
      { name: "Entry", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Recognition badge", salaryRaisePercent: 3, color: "#94a3b8" },
      { name: "Junior", levels: 5, xpPerLevel: 750, xpToRankUp: 3750, levelUpBonus: "Skill certificate", salaryRaisePercent: 5, color: "#22c55e" },
      { name: "Mid", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Project opportunity", salaryRaisePercent: 8, color: "#3b82f6" },
      { name: "Senior", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Mentorship role", salaryRaisePercent: 12, color: "#a855f7" },
      { name: "Lead", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Executive training", salaryRaisePercent: 15, color: "#f59e0b" },
    ]);
  };

  const handleCreateTemplate = () => {
    if (!newTemplateName.trim() || newTemplateRanks.length === 0) return;
    
    const newTemplate: CareerTemplate = {
      id: Date.now().toString(),
      name: newTemplateName,
      description: newTemplateDesc,
      ranks: newTemplateRanks,
      usedByTeams: 0,
      status: "draft",
    };

    setTemplates([...templates, newTemplate]);
    toast({
      title: "Template Created",
      description: `${newTemplateName} has been created with ${newTemplateRanks.length} ranks.`,
    });
    resetWizard();
    setIsCreateOpen(false);
  };

  const handleDuplicate = (template: CareerTemplate) => {
    const duplicate: CareerTemplate = {
      ...template,
      id: Date.now().toString(),
      name: `${template.name} (Copy)`,
      usedByTeams: 0,
      status: "draft",
    };
    setTemplates([...templates, duplicate]);
    toast({
      title: "Template Duplicated",
      description: `A copy of ${template.name} has been created.`,
    });
  };

  const handleDelete = (id: string) => {
    setTemplates(templates.filter(t => t.id !== id));
    toast({
      title: "Template Deleted",
      description: "The template has been removed.",
    });
  };

  const updateRank = (index: number, field: keyof RankConfig, value: string | number) => {
    setNewTemplateRanks(ranks => 
      ranks.map((rank, i) => i === index ? { ...rank, [field]: value } : rank)
    );
  };

  const addRank = () => {
    const nextColor = RANK_COLORS[newTemplateRanks.length % RANK_COLORS.length];
    setNewTemplateRanks([...newTemplateRanks, { ...defaultRank, color: nextColor }]);
  };

  const removeRank = (index: number) => {
    if (newTemplateRanks.length > 1) {
      setNewTemplateRanks(newTemplateRanks.filter((_, i) => i !== index));
    }
  };

  const getTotalLevels = (ranks: RankConfig[]) => 
    ranks.reduce((sum, r) => sum + r.levels, 0);

  const getTotalXpRequired = (ranks: RankConfig[]) =>
    ranks.reduce((sum, r) => sum + (r.levels * r.xpPerLevel) + r.xpToRankUp, 0);

  const getTotalSalaryRaise = (ranks: RankConfig[]) =>
    ranks.reduce((sum, r) => sum + r.salaryRaisePercent, 0);

  const canProceedToStep2 = newTemplateName.trim().length > 0;
  const canFinish = newTemplateRanks.length > 0 && newTemplateRanks.every(r => r.name.trim().length > 0);

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Award className="h-6 w-6 text-primary" />
            Career Templates
          </h1>
          <p className="text-muted-foreground">Configure career progression paths for your organization</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) resetWizard();
        }}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="button-create-template">
              <Plus className="h-4 w-4" />
              Create Template
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-hidden flex flex-col" aria-describedby="create-template-description">
            <DialogHeader>
              <DialogTitle>Create Career Template</DialogTitle>
              <DialogDescription id="create-template-description">
                Design a complete career progression path with ranks, levels, and rewards.
              </DialogDescription>
            </DialogHeader>

            {/* Step Indicator */}
            <div className="flex items-center justify-center gap-2 py-4 border-b">
              {WIZARD_STEPS.map((step, idx) => (
                <div key={step.id} className="flex items-center">
                  <div 
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full transition-colors ${
                      wizardStep === step.id 
                        ? "bg-primary text-primary-foreground" 
                        : wizardStep > step.id 
                          ? "bg-green-500/20 text-green-600"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {wizardStep > step.id ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <span className="text-sm font-medium">{step.id}</span>
                    )}
                    <span className="text-sm font-medium">{step.title}</span>
                  </div>
                  {idx < WIZARD_STEPS.length - 1 && (
                    <ChevronRight className="h-4 w-4 mx-2 text-muted-foreground" />
                  )}
                </div>
              ))}
            </div>

            {/* Step Content */}
            <div className="flex-1 overflow-hidden">
              <AnimatePresence mode="wait">
                {wizardStep === 1 && (
                  <motion.div
                    key="step1"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="space-y-4 py-4"
                  >
                    <div className="space-y-2">
                      <Label htmlFor="template-name">Template Name</Label>
                      <Input
                        id="template-name"
                        value={newTemplateName}
                        onChange={(e) => setNewTemplateName(e.target.value)}
                        placeholder="e.g., Video Editor Track"
                        data-testid="input-template-name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="template-desc">Description</Label>
                      <Textarea
                        id="template-desc"
                        value={newTemplateDesc}
                        onChange={(e) => setNewTemplateDesc(e.target.value)}
                        placeholder="Describe the purpose of this career path..."
                        className="min-h-[100px]"
                        data-testid="input-template-description"
                      />
                    </div>
                  </motion.div>
                )}

                {wizardStep === 2 && (
                  <motion.div
                    key="step2"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-4 py-4"
                  >
                    {/* Summary Panel */}
                    <div className="grid grid-cols-4 gap-3 p-3 rounded-lg bg-muted/30 border">
                      <div className="text-center">
                        <p className="text-lg font-bold">{newTemplateRanks.length}</p>
                        <p className="text-xs text-muted-foreground">Ranks</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold">{getTotalLevels(newTemplateRanks)}</p>
                        <p className="text-xs text-muted-foreground">Total Levels</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold">{getTotalXpRequired(newTemplateRanks).toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">Total XP</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-green-600">+{getTotalSalaryRaise(newTemplateRanks)}%</p>
                        <p className="text-xs text-muted-foreground">Max Raise</p>
                      </div>
                    </div>

                    {/* Ranks Editor */}
                    <ScrollArea className="h-[350px] pr-4">
                      <Accordion type="multiple" defaultValue={newTemplateRanks.map((_, i) => `rank-${i}`)} className="space-y-2">
                        {newTemplateRanks.map((rank, index) => (
                          <AccordionItem 
                            key={index} 
                            value={`rank-${index}`}
                            className="border rounded-lg px-4"
                          >
                            <AccordionTrigger className="hover:no-underline py-3">
                              <div className="flex items-center gap-3 flex-1">
                                <div 
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: rank.color }}
                                />
                                <span className="font-medium">
                                  {rank.name || `Rank ${index + 1}`}
                                </span>
                                <Badge variant="secondary" className="ml-auto mr-2">
                                  {rank.levels} levels
                                </Badge>
                              </div>
                            </AccordionTrigger>
                            <AccordionContent className="pb-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <Label>Rank Name</Label>
                                  <Input
                                    value={rank.name}
                                    onChange={(e) => updateRank(index, "name", e.target.value)}
                                    placeholder="e.g., Junior Editor"
                                    data-testid={`input-rank-name-${index}`}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label>Number of Levels</Label>
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    value={rank.levels}
                                    onChange={(e) => {
                                      const val = e.target.value.replace(/\D/g, '');
                                      updateRank(index, "levels", Math.min(10, Math.max(1, parseInt(val) || 1)));
                                    }}
                                    data-testid={`input-rank-levels-${index}`}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label>Points per Level</Label>
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    value={rank.xpPerLevel}
                                    onChange={(e) => {
                                      const val = e.target.value.replace(/\D/g, '');
                                      updateRank(index, "xpPerLevel", parseInt(val) || 100);
                                    }}
                                    data-testid={`input-rank-xp-per-level-${index}`}
                                  />
                                  <p className="text-xs text-muted-foreground">Points needed to level up within this rank</p>
                                </div>
                                <div className="space-y-2">
                                  <Label>XP to Rank Up</Label>
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    value={rank.xpToRankUp}
                                    onChange={(e) => {
                                      const val = e.target.value.replace(/\D/g, '');
                                      updateRank(index, "xpToRankUp", parseInt(val) || 0);
                                    }}
                                    data-testid={`input-rank-xp-to-rankup-${index}`}
                                  />
                                  <p className="text-xs text-muted-foreground">
                                    {index < newTemplateRanks.length - 1 
                                      ? "Total XP needed to advance to next rank" 
                                      : "No next rank (set to 0)"}
                                  </p>
                                </div>
                                <div className="space-y-2">
                                  <Label>Level Up Bonus</Label>
                                  <Input
                                    value={rank.levelUpBonus}
                                    onChange={(e) => updateRank(index, "levelUpBonus", e.target.value)}
                                    placeholder="e.g., Recognition badge"
                                    data-testid={`input-rank-bonus-${index}`}
                                  />
                                  <p className="text-xs text-muted-foreground">Reward for each level up</p>
                                </div>
                                <div className="space-y-2">
                                  <Label>Salary Raise %</Label>
                                  <div className="flex items-center gap-2">
                                    <Input
                                      type="text"
                                      inputMode="numeric"
                                      pattern="[0-9]*"
                                      value={rank.salaryRaisePercent}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, '');
                                        updateRank(index, "salaryRaisePercent", Math.min(50, parseInt(val) || 0));
                                      }}
                                      data-testid={`input-rank-salary-${index}`}
                                    />
                                    <span className="text-muted-foreground">%</span>
                                  </div>
                                  <p className="text-xs text-muted-foreground">Raise when reaching this rank</p>
                                </div>
                                <div className="space-y-2">
                                  <Label>Color</Label>
                                  <div className="flex gap-2">
                                    {RANK_COLORS.map((color) => (
                                      <button
                                        key={color}
                                        type="button"
                                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                                          rank.color === color ? "border-foreground scale-110" : "border-transparent"
                                        }`}
                                        style={{ backgroundColor: color }}
                                        onClick={() => updateRank(index, "color", color)}
                                      />
                                    ))}
                                  </div>
                                </div>
                                <div className="flex items-end">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive"
                                    onClick={() => removeRank(index)}
                                    disabled={newTemplateRanks.length <= 1}
                                  >
                                    <Trash2 className="h-4 w-4 mr-1" />
                                    Remove
                                  </Button>
                                </div>
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        ))}
                      </Accordion>
                      <Button
                        variant="outline"
                        className="w-full mt-4 gap-2"
                        onClick={addRank}
                      >
                        <Plus className="h-4 w-4" />
                        Add Rank
                      </Button>
                    </ScrollArea>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Navigation Footer */}
            <DialogFooter className="flex-row justify-between gap-2 pt-4 border-t">
              <div>
                {wizardStep > 1 && (
                  <Button variant="outline" onClick={() => setWizardStep(s => s - 1)}>
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Back
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => {
                  resetWizard();
                  setIsCreateOpen(false);
                }}>
                  Cancel
                </Button>
                {wizardStep < WIZARD_STEPS.length ? (
                  <Button 
                    onClick={() => setWizardStep(s => s + 1)}
                    disabled={!canProceedToStep2}
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                ) : (
                  <Button 
                    onClick={handleCreateTemplate}
                    disabled={!canFinish}
                    data-testid="button-confirm-create-template"
                  >
                    Create Template
                  </Button>
                )}
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-primary/10">
                <Award className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{templates.length}</p>
                <p className="text-sm text-muted-foreground">Total Templates</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-green-500/10">
                <Target className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{templates.filter(t => t.status === "active").length}</p>
                <p className="text-sm text-muted-foreground">Active Templates</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-blue-500/10">
                <Zap className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{templates.reduce((sum, t) => sum + t.usedByTeams, 0)}</p>
                <p className="text-sm text-muted-foreground">Teams Using Templates</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4">
        {templates.map((template, index) => (
          <motion.div
            key={template.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <CardTitle>{template.name}</CardTitle>
                    <Badge variant={template.status === "active" ? "default" : "secondary"}>
                      {template.status}
                    </Badge>
                  </div>
                  <CardDescription className="mt-1">{template.description}</CardDescription>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" data-testid={`button-template-menu-${template.id}`}>
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setSelectedTemplate(template)}>
                      <Pencil className="h-4 w-4 mr-2" />
                      Edit Template
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleDuplicate(template)}>
                      <Copy className="h-4 w-4 mr-2" />
                      Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      className="text-destructive"
                      onClick={() => handleDelete(template.id)}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {template.ranks.map((rank, i) => (
                      <div
                        key={rank.name}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-full border"
                        style={{ borderColor: rank.color }}
                      >
                        <div 
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: rank.color }}
                        />
                        <span className="text-sm font-medium">{rank.name}</span>
                        <span className="text-xs text-muted-foreground">L1-{rank.levels}</span>
                        {i < template.ranks.length - 1 && (
                          <ArrowUp className="h-3 w-3 text-muted-foreground ml-1" />
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-2">
                    <div className="text-center p-3 rounded-lg bg-muted/30">
                      <p className="text-lg font-bold">{template.ranks.length}</p>
                      <p className="text-xs text-muted-foreground">Ranks</p>
                    </div>
                    <div className="text-center p-3 rounded-lg bg-muted/30">
                      <p className="text-lg font-bold">{getTotalLevels(template.ranks)}</p>
                      <p className="text-xs text-muted-foreground">Total Levels</p>
                    </div>
                    <div className="text-center p-3 rounded-lg bg-muted/30">
                      <p className="text-lg font-bold">{getTotalXpRequired(template.ranks).toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">Total XP</p>
                    </div>
                    <div className="text-center p-3 rounded-lg bg-muted/30">
                      <p className="text-lg font-bold text-green-600">+{getTotalSalaryRaise(template.ranks)}%</p>
                      <p className="text-xs text-muted-foreground">Max Raise</p>
                    </div>
                    <div className="text-center p-3 rounded-lg bg-muted/30">
                      <p className="text-lg font-bold">{template.usedByTeams}</p>
                      <p className="text-xs text-muted-foreground">Teams Using</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {templates.length === 0 && (
        <Card className="p-12 text-center">
          <Award className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No career templates yet</h3>
          <p className="text-muted-foreground mb-4">
            Create your first template to define career progression paths.
          </p>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Create Template
          </Button>
        </Card>
      )}
    </div>
  );
}
