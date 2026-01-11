import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Award, Plus, ChevronRight, ChevronDown, ChevronUp, Pencil, Trash2, Copy,
  MoreVertical, ArrowUp, Target, Zap,
  Check, ChevronLeft, Loader2,
  Film, ClipboardList, Camera, Megaphone, Server,
  Calculator, Users, TrendingUp, Headphones, Settings,
  Scale, Sparkles, Briefcase
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { 
  PRE_BUILT_CAREER_TEMPLATES, 
  DEFAULT_LEVEL_DEADLINE_WEEKS,
  DEFAULT_LEVEL_XP_REQUIRED,
  type RankConfig, 
  type PreBuiltTemplate, 
  type DepartmentCategory 
} from "@shared/career-templates-data";
import { MANAGER_RANKS, type ManagerRankConfig } from "@shared/schema";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Department {
  id: string;
  name: string;
}

interface CareerTemplate {
  id: string;
  name: string;
  description: string | null;
  ranks: unknown;
  status: string;
  createdBy: string;
  createdAt: string | null;
  updatedAt: string | null;
}

interface ManagerCareerTrack {
  id: string;
  name: string;
  description: string | null;
  departmentId: string | null;
  ranks: ManagerRankConfig[];
  isDefault: boolean;
  status: string;
  createdBy: string;
  createdAt: string | null;
  updatedAt: string | null;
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
  xpPerLevel: 100,
  xpToRankUp: 500,
  levelUpBonus: "Recognition badge",
  salaryRaisePercent: 5,
  color: "#94a3b8",
  levelDeadlineWeeks: [...DEFAULT_LEVEL_DEADLINE_WEEKS],
  levelXpRequired: [...DEFAULT_LEVEL_XP_REQUIRED],
};

const PRE_BUILT_TEMPLATES: DepartmentCategory[] = PRE_BUILT_CAREER_TEMPLATES;

const WIZARD_STEPS = [
  { id: 1, title: "Basic Info", description: "Name and description" },
  { id: 2, title: "Career Path", description: "Define ranks and progression" },
];

const getDepartmentIcon = (iconName: string) => {
  const iconMap: Record<string, typeof Film> = {
    film: Film,
    clipboard: ClipboardList,
    camera: Camera,
    megaphone: Megaphone,
    server: Server,
    calculator: Calculator,
    users: Users,
    "trending-up": TrendingUp,
    headphones: Headphones,
    settings: Settings,
    scale: Scale,
  };
  return iconMap[iconName] || Award;
};

export default function CareerTemplatesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<CareerTemplate | null>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<CareerTemplate | null>(null);
  const [pendingEditTemplate, setPendingEditTemplate] = useState<CareerTemplate | null>(null);
  
  const [wizardStep, setWizardStep] = useState(1);
  
  // Manager track state
  const [isManagerTrackOpen, setIsManagerTrackOpen] = useState(false);
  const [editingManagerTrackId, setEditingManagerTrackId] = useState<string | null>(null);
  const [managerTrackName, setManagerTrackName] = useState("");
  const [managerTrackDesc, setManagerTrackDesc] = useState("");
  const [managerTrackDepartmentId, setManagerTrackDepartmentId] = useState<string | null>(null);
  const [managerTrackRanks, setManagerTrackRanks] = useState<ManagerRankConfig[]>(
    MANAGER_RANKS.map((name, i) => ({
      name,
      levels: 5,
      xpPerLevel: 100,
      color: RANK_COLORS[i % RANK_COLORS.length],
    }))
  );
  const [managerTrackToDelete, setManagerTrackToDelete] = useState<ManagerCareerTrack | null>(null);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateDesc, setNewTemplateDesc] = useState("");
  const [newTemplateRanks, setNewTemplateRanks] = useState<RankConfig[]>([
    { name: "Entry", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Recognition badge", salaryRaisePercent: 3, color: "#94a3b8", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
    { name: "Junior", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Skill certificate", salaryRaisePercent: 5, color: "#22c55e", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
    { name: "Mid", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Project opportunity", salaryRaisePercent: 8, color: "#3b82f6", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
    { name: "Senior", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Mentorship role", salaryRaisePercent: 12, color: "#a855f7", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
    { name: "Lead", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Executive training", salaryRaisePercent: 15, color: "#f59e0b", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
  ]);

  const { data: templates = [], isLoading } = useQuery<CareerTemplate[]>({
    queryKey: ["/api/career-templates"],
  });

  const { data: managerTracks = [], isLoading: isLoadingManagerTracks } = useQuery<ManagerCareerTrack[]>({
    queryKey: ["/api/manager-career-tracks"],
  });

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  // Manager track mutations
  const createManagerTrackMutation = useMutation({
    mutationFn: async (data: { name: string; description: string | null; departmentId: string | null; ranks: ManagerRankConfig[]; status: string; createdBy: string }) => {
      return apiRequest("POST", "/api/manager-career-tracks", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/manager-career-tracks"] });
      toast({ title: "Manager Track Created", description: "Your manager track has been saved." });
      resetManagerTrack();
      setIsManagerTrackOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create manager track.", variant: "destructive" });
    },
  });

  const updateManagerTrackMutation = useMutation({
    mutationFn: async (data: { id: string; name: string; description: string | null; departmentId: string | null; ranks: ManagerRankConfig[]; status: string }) => {
      return apiRequest("PATCH", `/api/manager-career-tracks/${data.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/manager-career-tracks"] });
      toast({ title: "Manager Track Updated", description: "Your manager track has been updated." });
      resetManagerTrack();
      setIsManagerTrackOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update manager track.", variant: "destructive" });
    },
  });

  const deleteManagerTrackMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/manager-career-tracks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/manager-career-tracks"] });
      toast({ title: "Manager Track Deleted", description: "The manager track has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete manager track.", variant: "destructive" });
    },
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (data: { name: string; description: string | null; ranks: RankConfig[]; status: string; createdBy: string }) => {
      return apiRequest("POST", "/api/career-templates", data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/career-templates"] });
      if (variables.status === "active") {
        queryClient.invalidateQueries({ queryKey: ["/api/departments"] });
      }
      toast({ title: "Career Path Created", description: "Your career path has been saved." });
      resetWizard();
      setIsCreateOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create template.", variant: "destructive" });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/career-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/career-templates"] });
      toast({ title: "Template Deleted", description: "The template has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete template.", variant: "destructive" });
    },
  });

  const duplicateTemplateMutation = useMutation({
    mutationFn: async (template: CareerTemplate) => {
      const ranks = Array.isArray(template.ranks) ? template.ranks : [];
      return apiRequest("POST", "/api/career-templates", {
        name: `${template.name} (Copy)`,
        description: template.description,
        ranks,
        status: "draft",
        createdBy: user?.id || "own-1",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/career-templates"] });
      toast({ title: "Template Duplicated", description: "A copy of the template has been created." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to duplicate template.", variant: "destructive" });
    },
  });

  const updateTemplateMutation = useMutation({
    mutationFn: async (data: { id: string; name: string; description: string | null; ranks: RankConfig[]; status: string }) => {
      return apiRequest("PATCH", `/api/career-templates/${data.id}`, data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/career-templates"] });
      if (variables.status === "active") {
        queryClient.invalidateQueries({ queryKey: ["/api/departments"] });
      }
      toast({ title: "Career Path Updated", description: "Your career path has been updated." });
      resetWizard();
      setIsCreateOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update template.", variant: "destructive" });
    },
  });

  const resetWizard = () => {
    setWizardStep(1);
    setNewTemplateName("");
    setNewTemplateDesc("");
    setEditingTemplateId(null);
    setNewTemplateRanks([
      { name: "Entry", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Recognition badge", salaryRaisePercent: 3, color: "#94a3b8", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
      { name: "Junior", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Skill certificate", salaryRaisePercent: 5, color: "#22c55e", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
      { name: "Mid", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Project opportunity", salaryRaisePercent: 8, color: "#3b82f6", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
      { name: "Senior", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Mentorship role", salaryRaisePercent: 12, color: "#a855f7", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
      { name: "Lead", levels: 5, xpPerLevel: 100, xpToRankUp: 0, levelUpBonus: "Executive training", salaryRaisePercent: 15, color: "#f59e0b", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
    ]);
  };

  const resetManagerTrack = () => {
    setEditingManagerTrackId(null);
    setManagerTrackName("");
    setManagerTrackDesc("");
    setManagerTrackDepartmentId(null);
    setManagerTrackRanks(
      MANAGER_RANKS.map((name, i) => ({
        name,
        levels: 5,
        xpPerLevel: 100,
        color: RANK_COLORS[i % RANK_COLORS.length],
      }))
    );
  };

  const handleOpenManagerTrackCreate = () => {
    resetManagerTrack();
    setIsManagerTrackOpen(true);
  };

  const handleEditManagerTrack = (track: ManagerCareerTrack) => {
    setEditingManagerTrackId(track.id);
    setManagerTrackName(track.name);
    setManagerTrackDesc(track.description || "");
    setManagerTrackDepartmentId(track.departmentId);
    const ranks = Array.isArray(track.ranks) ? track.ranks : [];
    setManagerTrackRanks(ranks.length > 0 ? ranks : MANAGER_RANKS.map((name, i) => ({
      name,
      levels: 5,
      xpPerLevel: 100,
      color: RANK_COLORS[i % RANK_COLORS.length],
    })));
    setIsManagerTrackOpen(true);
  };

  const handleSaveManagerTrack = () => {
    if (!managerTrackName.trim() || managerTrackRanks.length === 0) return;
    
    if (editingManagerTrackId) {
      updateManagerTrackMutation.mutate({
        id: editingManagerTrackId,
        name: managerTrackName,
        description: managerTrackDesc || null,
        departmentId: managerTrackDepartmentId,
        ranks: managerTrackRanks,
        status: "active",
      });
    } else {
      createManagerTrackMutation.mutate({
        name: managerTrackName,
        description: managerTrackDesc || null,
        departmentId: managerTrackDepartmentId,
        ranks: managerTrackRanks,
        status: "active",
        createdBy: user?.id || "own-1",
      });
    }
  };

  const handleDeleteManagerTrack = (track: ManagerCareerTrack) => {
    setManagerTrackToDelete(track);
  };

  const confirmDeleteManagerTrack = () => {
    if (managerTrackToDelete) {
      deleteManagerTrackMutation.mutate(managerTrackToDelete.id);
      setManagerTrackToDelete(null);
    }
  };

  const updateManagerRank = (index: number, field: keyof ManagerRankConfig, value: string | number) => {
    setManagerTrackRanks(ranks => 
      ranks.map((rank, i) => i === index ? { ...rank, [field]: value } : rank)
    );
  };

  const addManagerRank = () => {
    const nextColor = RANK_COLORS[managerTrackRanks.length % RANK_COLORS.length];
    setManagerTrackRanks([...managerTrackRanks, { name: "", levels: 5, xpPerLevel: 100, color: nextColor }]);
  };

  const removeManagerRank = (index: number) => {
    if (managerTrackRanks.length > 1) {
      setManagerTrackRanks(managerTrackRanks.filter((_, i) => i !== index));
    }
  };

  const getManagerTrackTotalLevels = () =>
    managerTrackRanks.reduce((sum, r) => sum + (r.levels || 5), 0);

  const getManagerTrackTotalXp = () =>
    managerTrackRanks.reduce((sum, r) => sum + ((r.levels || 5) - 1) * (r.xpPerLevel || 100), 0);

  const handleEditTemplate = (template: CareerTemplate) => {
    // If the template is active, show a warning first
    if (template.status === "active") {
      setPendingEditTemplate(template);
      return;
    }
    proceedWithEdit(template);
  };

  const proceedWithEdit = (template: CareerTemplate) => {
    setEditingTemplateId(template.id);
    setNewTemplateName(template.name);
    setNewTemplateDesc(template.description || "");
    const ranks = Array.isArray(template.ranks) ? template.ranks as RankConfig[] : [];
    // Ensure all ranks have levelDeadlineWeeks and levelXpRequired
    const ranksWithDefaults = ranks.map(rank => ({
      ...rank,
      levelDeadlineWeeks: rank.levelDeadlineWeeks || [...DEFAULT_LEVEL_DEADLINE_WEEKS],
      levelXpRequired: rank.levelXpRequired || [...DEFAULT_LEVEL_XP_REQUIRED],
    }));
    setNewTemplateRanks(ranksWithDefaults.length > 0 ? ranksWithDefaults : [
      { name: "Entry", levels: 5, xpPerLevel: 100, xpToRankUp: 500, levelUpBonus: "Recognition badge", salaryRaisePercent: 3, color: "#94a3b8", levelDeadlineWeeks: [12, 8, 4, 4], levelXpRequired: [100, 100, 100, 100] },
    ]);
    setWizardStep(1);
    setIsCreateOpen(true);
    setPendingEditTemplate(null);
  };

  const handleSaveTemplate = () => {
    if (!newTemplateName.trim() || newTemplateRanks.length === 0) return;
    
    if (editingTemplateId) {
      updateTemplateMutation.mutate({
        id: editingTemplateId,
        name: newTemplateName,
        description: newTemplateDesc || null,
        ranks: newTemplateRanks,
        status: "active",
      });
    } else {
      createTemplateMutation.mutate({
        name: newTemplateName,
        description: newTemplateDesc || null,
        ranks: newTemplateRanks,
        status: "active",
        createdBy: user?.id || "own-1",
      });
    }
  };

  const handleCreateTemplate = () => {
    if (!newTemplateName.trim() || newTemplateRanks.length === 0) return;
    
    createTemplateMutation.mutate({
      name: newTemplateName,
      description: newTemplateDesc || null,
      ranks: newTemplateRanks,
      status: "active",
      createdBy: user?.id || "own-1",
    });
  };

  const handleDeleteTemplate = (template: CareerTemplate) => {
    setTemplateToDelete(template);
  };

  const confirmDeleteTemplate = () => {
    if (templateToDelete) {
      deleteTemplateMutation.mutate(templateToDelete.id);
      setTemplateToDelete(null);
    }
  };

  const handleDuplicateTemplate = (template: CareerTemplate) => {
    duplicateTemplateMutation.mutate(template);
  };

  const handleActivatePrebuilt = (template: PreBuiltTemplate) => {
    createTemplateMutation.mutate({
      name: template.name,
      description: template.description,
      ranks: template.ranks,
      status: "active",
      createdBy: user?.id || "own-1",
    });
  };

  const handleEditPrebuilt = (template: PreBuiltTemplate) => {
    setNewTemplateName(template.name);
    setNewTemplateDesc(template.description);
    setNewTemplateRanks([...template.ranks]);
    setEditingTemplateId(null);
    setWizardStep(1);
    setIsCreateOpen(true);
  };

  const getRanksArray = (ranks: unknown): RankConfig[] => {
    if (Array.isArray(ranks)) return ranks as RankConfig[];
    return [];
  };

  const updateRank = (index: number, field: keyof RankConfig, value: string | number) => {
    setNewTemplateRanks(ranks => 
      ranks.map((rank, i) => i === index ? { ...rank, [field]: value } : rank)
    );
  };

  const updateDeadlineWeeks = (rankIndex: number, levelIndex: number, weeks: number) => {
    setNewTemplateRanks(ranks => 
      ranks.map((rank, i) => {
        if (i !== rankIndex) return rank;
        const newDeadlines = [...(rank.levelDeadlineWeeks || DEFAULT_LEVEL_DEADLINE_WEEKS)];
        // Ensure array is long enough
        while (newDeadlines.length <= levelIndex) {
          newDeadlines.push(4);
        }
        newDeadlines[levelIndex] = weeks;
        return { ...rank, levelDeadlineWeeks: newDeadlines };
      })
    );
  };

  const updateXpRequired = (rankIndex: number, levelIndex: number, xp: number) => {
    setNewTemplateRanks(ranks => 
      ranks.map((rank, i) => {
        if (i !== rankIndex) return rank;
        const newXpRequired = [...(rank.levelXpRequired || DEFAULT_LEVEL_XP_REQUIRED)];
        // Ensure array is long enough
        while (newXpRequired.length <= levelIndex) {
          newXpRequired.push(100);
        }
        newXpRequired[levelIndex] = xp;
        return { ...rank, levelXpRequired: newXpRequired };
      })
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
    ranks.reduce((sum, r) => {
      const xpRequired = r.levelXpRequired || DEFAULT_LEVEL_XP_REQUIRED;
      // Sum XP for all level transitions (levels - 1)
      let rankTotal = 0;
      for (let i = 0; i < r.levels - 1; i++) {
        rankTotal += xpRequired[Math.min(i, xpRequired.length - 1)] || 100;
      }
      return sum + rankTotal;
    }, 0);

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
            Career Paths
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
              Create a Career Path
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-hidden flex flex-col" aria-describedby="create-template-description">
            <DialogHeader>
              <DialogTitle>{editingTemplateId ? "Edit Career Path" : "Create Career Path"}</DialogTitle>
              <DialogDescription id="create-template-description">
                {editingTemplateId ? "Update the career progression path with ranks, levels, and rewards." : "Design a complete career progression path with ranks, levels, and rewards."}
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
                      <Label htmlFor="template-name">Career Name</Label>
                      <Input
                        id="template-name"
                        value={newTemplateName}
                        onChange={(e) => setNewTemplateName(e.target.value)}
                        placeholder="e.g., Video Editor"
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
                                  <div className="flex items-center gap-2">
                                    <Button
                                      type="button"
                                      size="icon"
                                      variant="outline"
                                      onClick={() => updateRank(index, "levels", Math.max(1, rank.levels - 1))}
                                      disabled={rank.levels <= 1}
                                      data-testid={`button-levels-decrease-${index}`}
                                    >
                                      <ChevronDown className="h-4 w-4" />
                                    </Button>
                                    <Input
                                      type="text"
                                      inputMode="numeric"
                                      pattern="[0-9]*"
                                      value={rank.levels}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, '');
                                        updateRank(index, "levels", Math.min(5, Math.max(1, parseInt(val) || 1)));
                                      }}
                                      className="w-16 text-center"
                                      data-testid={`input-rank-levels-${index}`}
                                    />
                                    <Button
                                      type="button"
                                      size="icon"
                                      variant="outline"
                                      onClick={() => updateRank(index, "levels", Math.min(5, rank.levels + 1))}
                                      disabled={rank.levels >= 5}
                                      data-testid={`button-levels-increase-${index}`}
                                    >
                                      <ChevronUp className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                                {/* XP Required per Level Section - only show if more than 1 level */}
                                {rank.levels > 1 && (
                                  <div className="col-span-2 space-y-2 pt-2 border-t">
                                    <Label className="flex items-center gap-2">
                                      XP Required per Level
                                      <Badge variant="outline" className="text-xs font-normal">XP</Badge>
                                    </Label>
                                    <p className="text-xs text-muted-foreground mb-2">
                                      Set the XP needed to advance through each level
                                    </p>
                                    <div className="grid grid-cols-4 gap-2">
                                      {Array.from({ length: Math.min(rank.levels - 1, 4) }, (_, levelIdx) => {
                                        const xpRequired = rank.levelXpRequired || DEFAULT_LEVEL_XP_REQUIRED;
                                        const xp = xpRequired[levelIdx] ?? DEFAULT_LEVEL_XP_REQUIRED[Math.min(levelIdx, DEFAULT_LEVEL_XP_REQUIRED.length - 1)] ?? 100;
                                        return (
                                          <div key={levelIdx} className="space-y-1">
                                            <Label className="text-xs text-muted-foreground">
                                              L{levelIdx + 1} to L{levelIdx + 2}
                                            </Label>
                                            <Input
                                              type="text"
                                              inputMode="numeric"
                                              pattern="[0-9]*"
                                              value={xp}
                                              onChange={(e) => {
                                                const val = e.target.value.replace(/\D/g, '');
                                                updateXpRequired(index, levelIdx, Math.max(1, parseInt(val) || 100));
                                              }}
                                              data-testid={`input-xp-required-${index}-${levelIdx}`}
                                            />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                                
                                {/* Level Deadline Weeks Section - only show if more than 1 level */}
                                {rank.levels > 1 && (
                                  <div className="col-span-2 space-y-2 pt-2 border-t">
                                    <Label className="flex items-center gap-2">
                                      Time Limits per Level
                                      <Badge variant="outline" className="text-xs font-normal">weeks</Badge>
                                    </Label>
                                    <p className="text-xs text-muted-foreground mb-2">
                                      Set the number of weeks employees have to complete each level before triggering notifications
                                    </p>
                                    <div className="grid grid-cols-4 gap-2">
                                      {Array.from({ length: Math.min(rank.levels - 1, 4) }, (_, levelIdx) => {
                                        const deadlines = rank.levelDeadlineWeeks || DEFAULT_LEVEL_DEADLINE_WEEKS;
                                        const weeks = deadlines[levelIdx] ?? DEFAULT_LEVEL_DEADLINE_WEEKS[Math.min(levelIdx, DEFAULT_LEVEL_DEADLINE_WEEKS.length - 1)] ?? 4;
                                        return (
                                          <div key={levelIdx} className="space-y-1">
                                            <Label className="text-xs text-muted-foreground">
                                              L{levelIdx + 1} to L{levelIdx + 2}
                                            </Label>
                                            <Input
                                              type="text"
                                              inputMode="numeric"
                                              pattern="[0-9]*"
                                              value={weeks}
                                              onChange={(e) => {
                                                const val = e.target.value.replace(/\D/g, '');
                                                updateDeadlineWeeks(index, levelIdx, Math.max(1, parseInt(val) || 1));
                                              }}
                                              data-testid={`input-deadline-weeks-${index}-${levelIdx}`}
                                            />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                                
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
                    onClick={handleSaveTemplate}
                    disabled={!canFinish || createTemplateMutation.isPending || updateTemplateMutation.isPending}
                    data-testid="button-confirm-create-template"
                  >
                    {(createTemplateMutation.isPending || updateTemplateMutation.isPending) ? "Saving..." : editingTemplateId ? "Update Career Path" : "Create Career Path"}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </motion.div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-primary/10">
                <Award className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{templates.length}</p>
                <p className="text-sm text-muted-foreground">Total Career Paths</p>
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
                <p className="text-sm text-muted-foreground">Active Career Paths</p>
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
                <p className="text-2xl font-bold">{templates.length > 0 ? templates.length : 0}</p>
                <p className="text-sm text-muted-foreground">Teams Using Career Paths</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="staff" className="w-full">
        <TabsList>
          <TabsTrigger value="staff" data-testid="tab-staff">Staff</TabsTrigger>
          <TabsTrigger value="management" data-testid="tab-management">Management</TabsTrigger>
        </TabsList>
        <TabsContent value="staff" className="space-y-6 mt-4">
      {/* Pre-Built Templates Section */}
      <Collapsible defaultOpen={false} className="space-y-4">
        <CollapsibleTrigger asChild>
          <div className="flex items-center gap-2 cursor-pointer hover-elevate p-2 -m-2 rounded-lg">
            <Sparkles className="h-5 w-5 text-amber-500" />
            <h2 className="text-lg font-semibold">Pre-Built Career Paths</h2>
            <Badge variant="secondary" className="ml-2">
              {PRE_BUILT_TEMPLATES.reduce((sum, cat) => sum + cat.templates.length, 0)} available
            </Badge>
            <ChevronDown className="h-5 w-5 ml-auto transition-transform duration-200 [.open_&]:rotate-180" />
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <p className="text-sm text-muted-foreground mb-4">
            Activate ready-made career paths for your team, or customize them to fit your needs.
          </p>
          <Accordion type="multiple" className="space-y-2">
          {PRE_BUILT_TEMPLATES.map((category) => {
            const IconComponent = getDepartmentIcon(category.icon);
            const activatedNames = templates.map(t => t.name);
            return (
              <AccordionItem 
                key={category.name} 
                value={category.name}
                className="border rounded-lg px-4"
              >
                <AccordionTrigger className="hover:no-underline py-4">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="p-2 rounded-lg bg-muted">
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <div className="flex-1 text-left">
                      <span className="font-medium">{category.name}</span>
                      <p className="text-xs text-muted-foreground font-normal">
                        {category.description}
                      </p>
                    </div>
                    <Badge variant="secondary" className="mr-2">
                      {category.templates.length} templates
                    </Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-4">
                  <div className="grid gap-3">
                    {category.templates.map((template) => {
                      const isActivated = activatedNames.includes(template.name);
                      return (
                        <Card key={template.name} className={isActivated ? "opacity-60" : ""}>
                          <CardContent className="p-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="font-medium">{template.name}</h4>
                                  {isActivated && (
                                    <Badge variant="outline" className="text-green-600 border-green-600">
                                      <Check className="h-3 w-3 mr-1" />
                                      Activated
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground mb-3">
                                  {template.description}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {template.ranks.map((rank, i) => (
                                    <div
                                      key={rank.name}
                                      className="flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs"
                                      style={{ borderColor: rank.color }}
                                    >
                                      <div 
                                        className="w-1.5 h-1.5 rounded-full"
                                        style={{ backgroundColor: rank.color }}
                                      />
                                      <span>{rank.name}</span>
                                      {i < template.ranks.length - 1 && (
                                        <ArrowUp className="h-2.5 w-2.5 text-muted-foreground" />
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div className="flex gap-2 sm:flex-col">
                                <Button
                                  size="sm"
                                  onClick={() => handleActivatePrebuilt(template)}
                                  disabled={isActivated || createTemplateMutation.isPending}
                                  data-testid={`button-activate-${template.name.toLowerCase().replace(/\s+/g, "-")}`}
                                >
                                  {createTemplateMutation.isPending ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <>
                                      <Plus className="h-4 w-4 mr-1" />
                                      Activate
                                    </>
                                  )}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleEditPrebuilt(template)}
                                  data-testid={`button-edit-${template.name.toLowerCase().replace(/\s+/g, "-")}`}
                                >
                                  <Pencil className="h-4 w-4 mr-1" />
                                  Customize
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
          </Accordion>
        </CollapsibleContent>
      </Collapsible>

      {/* Custom Templates Section */}
      {(() => {
        const prebuiltNames = PRE_BUILT_TEMPLATES.flatMap(cat => cat.templates.map(t => t.name));
        const customTemplates = templates.filter(t => !prebuiltNames.includes(t.name));
        const activatedTemplates = templates.filter(t => prebuiltNames.includes(t.name));
        
        return (
          <>
            {customTemplates.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Pencil className="h-5 w-5 text-purple-500" />
                  <h2 className="text-lg font-semibold">Custom Templates</h2>
                  <Badge variant="secondary" className="ml-2">
                    {customTemplates.length} created
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Career paths you've created from scratch for your organization.
                </p>
                <div className="grid gap-4">
                  {customTemplates.map((template, index) => (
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
                              <Badge variant="outline" className="text-purple-600 border-purple-600">
                                Custom
                              </Badge>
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
                              <DropdownMenuItem onClick={() => handleEditTemplate(template)}>
                                <Pencil className="h-4 w-4 mr-2" />
                                Edit Template
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleDuplicateTemplate(template)}>
                                <Copy className="h-4 w-4 mr-2" />
                                Duplicate
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                className="text-destructive"
                                onClick={() => handleDeleteTemplate(template)}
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
                              {getRanksArray(template.ranks).map((rank, i) => (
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
                                  {i < getRanksArray(template.ranks).length - 1 && (
                                    <ArrowUp className="h-3 w-3 text-muted-foreground ml-1" />
                                  )}
                                </div>
                              ))}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-2">
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{getRanksArray(template.ranks).length}</p>
                                <p className="text-xs text-muted-foreground">Ranks</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{getTotalLevels(getRanksArray(template.ranks))}</p>
                                <p className="text-xs text-muted-foreground">Total Levels</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{getTotalXpRequired(getRanksArray(template.ranks)).toLocaleString()}</p>
                                <p className="text-xs text-muted-foreground">Total XP</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold text-green-600">+{getTotalSalaryRaise(getRanksArray(template.ranks))}%</p>
                                <p className="text-xs text-muted-foreground">Max Raise</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{template.status === "active" ? 1 : 0}</p>
                                <p className="text-xs text-muted-foreground">Teams Using</p>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Activated Pre-Built Templates Section */}
            {activatedTemplates.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold">Activated Career Paths</h2>
                  <Badge variant="secondary" className="ml-2">
                    {activatedTemplates.length} active
                  </Badge>
                </div>
                <div className="grid gap-4">
                  {activatedTemplates.map((template, index) => (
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
                              <DropdownMenuItem onClick={() => handleEditTemplate(template)}>
                                <Pencil className="h-4 w-4 mr-2" />
                                Edit Template
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleDuplicateTemplate(template)}>
                                <Copy className="h-4 w-4 mr-2" />
                                Duplicate
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                className="text-destructive"
                                onClick={() => handleDeleteTemplate(template)}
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
                              {getRanksArray(template.ranks).map((rank, i) => (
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
                                  {i < getRanksArray(template.ranks).length - 1 && (
                                    <ArrowUp className="h-3 w-3 text-muted-foreground ml-1" />
                                  )}
                                </div>
                              ))}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-2">
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{getRanksArray(template.ranks).length}</p>
                                <p className="text-xs text-muted-foreground">Ranks</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{getTotalLevels(getRanksArray(template.ranks))}</p>
                                <p className="text-xs text-muted-foreground">Total Levels</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{getTotalXpRequired(getRanksArray(template.ranks)).toLocaleString()}</p>
                                <p className="text-xs text-muted-foreground">Total XP</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold text-green-600">+{getTotalSalaryRaise(getRanksArray(template.ranks))}%</p>
                                <p className="text-xs text-muted-foreground">Max Raise</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{template.status === "active" ? 1 : 0}</p>
                                <p className="text-xs text-muted-foreground">Teams Using</p>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </>
        );
      })()}
        </TabsContent>
        <TabsContent value="management" className="mt-4">
          <div className="space-y-6">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-primary" />
                  Management Career Paths
                </h2>
                <p className="text-muted-foreground text-sm mt-1">
                  Configure career progression paths for managers. Different departments can have customized manager ladders.
                </p>
              </div>
              <Button 
                className="gap-2" 
                data-testid="button-create-manager-track"
                onClick={handleOpenManagerTrackCreate}
              >
                <Plus className="h-4 w-4" />
                Create Manager Track
              </Button>
            </div>

            {isLoadingManagerTracks ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : managerTracks.length === 0 ? (
              /* Empty State - Default Progression */
              <Card data-testid="card-default-manager-progression">
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <Briefcase className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Default Manager Progression</h3>
                    <p className="text-muted-foreground max-w-md mb-6">
                      No custom manager tracks have been created yet. The default progression path is used for all managers.
                    </p>
                    
                    {/* Default Progression Visualization */}
                    <div className="flex flex-wrap justify-center gap-2 mb-6">
                      {MANAGER_RANKS.map((rank, i) => (
                        <div
                          key={rank}
                          className="flex items-center gap-2 px-3 py-1.5 rounded-full border bg-muted/30"
                        >
                          <div 
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: RANK_COLORS[i % RANK_COLORS.length] }}
                          />
                          <span className="text-sm font-medium">{rank}</span>
                          {i < MANAGER_RANKS.length - 1 && (
                            <ArrowUp className="h-3 w-3 text-muted-foreground ml-1" />
                          )}
                        </div>
                      ))}
                    </div>

                    <p className="text-sm text-muted-foreground mb-4">
                      Create custom manager tracks to define department-specific progression paths with unique requirements and benefits.
                    </p>
                    
                    <Button 
                      variant="outline" 
                      className="gap-2"
                      data-testid="button-create-first-manager-track"
                      onClick={handleOpenManagerTrackCreate}
                    >
                      <Plus className="h-4 w-4" />
                      Create Custom Track
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              /* Manager Tracks Grid */
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold">Manager Career Tracks</h2>
                  <Badge variant="secondary" className="ml-2">
                    {managerTracks.length} track{managerTracks.length !== 1 ? 's' : ''}
                  </Badge>
                </div>
                <div className="grid gap-4">
                  {managerTracks.map((track, index) => (
                    <motion.div
                      key={track.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      data-testid={`card-manager-track-${track.id}`}
                    >
                      <Card>
                        <CardHeader className="flex flex-row items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <CardTitle>{track.name}</CardTitle>
                              <Badge variant={track.status === "active" ? "default" : "secondary"}>
                                {track.status}
                              </Badge>
                              {track.isDefault && (
                                <Badge variant="outline" className="text-blue-600 border-blue-600">
                                  Default
                                </Badge>
                              )}
                            </div>
                            {track.description && (
                              <CardDescription className="mt-1">{track.description}</CardDescription>
                            )}
                            {track.departmentId && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Department-specific track
                              </p>
                            )}
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" data-testid={`button-manager-track-menu-${track.id}`}>
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem 
                                onClick={() => handleEditManagerTrack(track)}
                                data-testid={`button-edit-manager-track-${track.id}`}
                              >
                                <Pencil className="h-4 w-4 mr-2" />
                                Edit Track
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                className="text-destructive"
                                onClick={() => handleDeleteManagerTrack(track)}
                                data-testid={`button-delete-manager-track-${track.id}`}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4">
                            {/* Rank Progression Visualization */}
                            <div className="flex flex-wrap gap-2">
                              {getRanksArray(track.ranks).map((rank, i) => (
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
                                  {i < getRanksArray(track.ranks).length - 1 && (
                                    <ArrowUp className="h-3 w-3 text-muted-foreground ml-1" />
                                  )}
                                </div>
                              ))}
                            </div>
                            {/* Stats */}
                            <div className="grid grid-cols-3 gap-4 pt-2">
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{getRanksArray(track.ranks).length}</p>
                                <p className="text-xs text-muted-foreground">Ranks</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{getTotalLevels(getRanksArray(track.ranks))}</p>
                                <p className="text-xs text-muted-foreground">Total Levels</p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-muted/30">
                                <p className="text-lg font-bold">{getTotalXpRequired(getRanksArray(track.ranks)).toLocaleString()}</p>
                                <p className="text-xs text-muted-foreground">Total XP</p>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
        </>
      )}

      {/* Manager Track Dialog */}
      <Dialog open={isManagerTrackOpen} onOpenChange={(open) => {
        setIsManagerTrackOpen(open);
        if (!open) resetManagerTrack();
      }}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col" aria-describedby="manager-track-description">
          <DialogHeader>
            <DialogTitle>{editingManagerTrackId ? "Edit Manager Track" : "Create Manager Track"}</DialogTitle>
            <DialogDescription id="manager-track-description">
              {editingManagerTrackId ? "Update the manager career track with ranks and progression settings." : "Define a manager career progression path with ranks and levels."}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="flex-1 max-h-[calc(90vh-180px)] pr-4">
            <div className="space-y-6 py-4">
              {/* Basic Info */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="manager-track-name">Track Name *</Label>
                  <Input
                    id="manager-track-name"
                    value={managerTrackName}
                    onChange={(e) => setManagerTrackName(e.target.value)}
                    placeholder="e.g., Engineering Management"
                    data-testid="input-manager-track-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="manager-track-desc">Description</Label>
                  <Textarea
                    id="manager-track-desc"
                    value={managerTrackDesc}
                    onChange={(e) => setManagerTrackDesc(e.target.value)}
                    placeholder="Optional description for this manager track..."
                    className="min-h-[80px]"
                    data-testid="input-manager-track-description"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="manager-track-department">Department (Optional)</Label>
                  <Select
                    value={managerTrackDepartmentId || "all"}
                    onValueChange={(value) => setManagerTrackDepartmentId(value === "all" ? null : value)}
                  >
                    <SelectTrigger data-testid="select-manager-track-department">
                      <SelectValue placeholder="All Departments" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Leave blank to apply to all departments, or select a specific department.
                  </p>
                </div>
              </div>

              {/* Summary Panel */}
              <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-muted/30 border">
                <div className="text-center">
                  <p className="text-lg font-bold">{managerTrackRanks.length}</p>
                  <p className="text-xs text-muted-foreground">Ranks</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold">{getManagerTrackTotalLevels()}</p>
                  <p className="text-xs text-muted-foreground">Total Levels</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold">{getManagerTrackTotalXp().toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Total XP</p>
                </div>
              </div>

              {/* Ranks Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Manager Ranks</Label>
                  <Button variant="outline" size="sm" onClick={addManagerRank} data-testid="button-add-manager-rank">
                    <Plus className="h-3 w-3 mr-1" />
                    Add Rank
                  </Button>
                </div>
                <Accordion type="multiple" defaultValue={managerTrackRanks.map((_, i) => `mrank-${i}`)} className="space-y-2">
                  {managerTrackRanks.map((rank, index) => (
                    <AccordionItem 
                      key={index} 
                      value={`mrank-${index}`}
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
                            {rank.levels || 5} levels
                          </Badge>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="pb-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Rank Name</Label>
                            <Input
                              value={rank.name}
                              onChange={(e) => updateManagerRank(index, "name", e.target.value)}
                              placeholder="e.g., Senior Manager"
                              data-testid={`input-manager-rank-name-${index}`}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Levels</Label>
                            <Input
                              type="number"
                              min={1}
                              max={10}
                              value={rank.levels || 5}
                              onChange={(e) => updateManagerRank(index, "levels", parseInt(e.target.value) || 5)}
                              data-testid={`input-manager-rank-levels-${index}`}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>XP per Level</Label>
                            <Input
                              type="number"
                              min={50}
                              max={1000}
                              step={50}
                              value={rank.xpPerLevel || 100}
                              onChange={(e) => updateManagerRank(index, "xpPerLevel", parseInt(e.target.value) || 100)}
                              data-testid={`input-manager-rank-xp-${index}`}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Color</Label>
                            <div className="flex gap-1 flex-wrap">
                              {RANK_COLORS.map((color) => (
                                <button
                                  key={color}
                                  type="button"
                                  className={`w-6 h-6 rounded-full border-2 transition-transform ${
                                    rank.color === color ? "border-foreground scale-110" : "border-transparent"
                                  }`}
                                  style={{ backgroundColor: color }}
                                  onClick={() => updateManagerRank(index, "color", color)}
                                  data-testid={`button-manager-rank-color-${index}-${color}`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                        {managerTrackRanks.length > 1 && (
                          <div className="mt-4 pt-4 border-t">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              onClick={() => removeManagerRank(index)}
                              data-testid={`button-remove-manager-rank-${index}`}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Remove Rank
                            </Button>
                          </div>
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            </div>
          </ScrollArea>

          <DialogFooter className="gap-2 pt-4 border-t">
            <Button variant="outline" onClick={() => setIsManagerTrackOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveManagerTrack}
              disabled={!managerTrackName.trim() || managerTrackRanks.length === 0 || managerTrackRanks.some(r => !r.name.trim()) || createManagerTrackMutation.isPending || updateManagerTrackMutation.isPending}
              data-testid="button-save-manager-track"
            >
              {(createManagerTrackMutation.isPending || updateManagerTrackMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingManagerTrackId ? "Update Track" : "Create Track"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manager Track Delete Confirmation */}
      <AlertDialog open={!!managerTrackToDelete} onOpenChange={(open) => !open && setManagerTrackToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Manager Track</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{managerTrackToDelete?.name}"? This action cannot be undone.
              {managerTrackToDelete?.status === "active" && " This track is currently active and may be in use."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDeleteManagerTrack}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!templateToDelete} onOpenChange={(open) => !open && setTemplateToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Career Path</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{templateToDelete?.name}"? This action cannot be undone. 
              {templateToDelete?.status === "active" && " This template is currently active and may be in use."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDeleteTemplate}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Warning dialog for editing active career path */}
      <AlertDialog open={!!pendingEditTemplate} onOpenChange={(open) => !open && setPendingEditTemplate(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Edit Active Career Path</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                You are about to edit an active career path: <strong>{pendingEditTemplate?.name}</strong>
              </p>
              <p className="text-warning-foreground bg-warning/10 p-3 rounded-md border border-warning/20">
                Changes you make will immediately affect all employees currently on this career path. This includes XP requirements, time limits, and progression settings.
              </p>
              <p>Are you sure you want to continue?</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => pendingEditTemplate && proceedWithEdit(pendingEditTemplate)}
            >
              Continue Editing
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
