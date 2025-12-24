import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Award, Plus, ChevronRight, Pencil, Trash2, Copy,
  MoreVertical, ArrowUp, Star, Target, Zap
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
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
import { useToast } from "@/hooks/use-toast";

interface CareerTemplate {
  id: string;
  name: string;
  description: string;
  ranks: RankConfig[];
  usedByTeams: number;
  status: "active" | "draft";
}

interface RankConfig {
  name: string;
  levels: number;
  xpPerLevel: number;
  color: string;
}

const defaultTemplates: CareerTemplate[] = [
  {
    id: "1",
    name: "Standard Career Path",
    description: "Default progression from Entry to Lead with 5 ranks and 5 levels each",
    ranks: [
      { name: "Entry", levels: 5, xpPerLevel: 500, color: "#94a3b8" },
      { name: "Junior", levels: 5, xpPerLevel: 750, color: "#22c55e" },
      { name: "Mid", levels: 5, xpPerLevel: 1000, color: "#3b82f6" },
      { name: "Senior", levels: 5, xpPerLevel: 1500, color: "#a855f7" },
      { name: "Lead", levels: 5, xpPerLevel: 2000, color: "#f59e0b" },
    ],
    usedByTeams: 4,
    status: "active",
  },
  {
    id: "2",
    name: "Creative Track",
    description: "Specialized path for creative roles with focus on portfolio and peer recognition",
    ranks: [
      { name: "Apprentice", levels: 4, xpPerLevel: 400, color: "#94a3b8" },
      { name: "Creator", levels: 4, xpPerLevel: 600, color: "#22c55e" },
      { name: "Specialist", levels: 4, xpPerLevel: 900, color: "#3b82f6" },
      { name: "Master", levels: 4, xpPerLevel: 1200, color: "#a855f7" },
      { name: "Director", levels: 3, xpPerLevel: 1800, color: "#f59e0b" },
    ],
    usedByTeams: 2,
    status: "active",
  },
  {
    id: "3",
    name: "Technical Ladder",
    description: "Engineering-focused progression emphasizing technical skills and mentorship",
    ranks: [
      { name: "Associate", levels: 3, xpPerLevel: 600, color: "#94a3b8" },
      { name: "Engineer", levels: 4, xpPerLevel: 800, color: "#22c55e" },
      { name: "Senior Engineer", levels: 4, xpPerLevel: 1100, color: "#3b82f6" },
      { name: "Staff Engineer", levels: 3, xpPerLevel: 1500, color: "#a855f7" },
      { name: "Principal", levels: 2, xpPerLevel: 2500, color: "#f59e0b" },
    ],
    usedByTeams: 0,
    status: "draft",
  },
];

export default function CareerTemplatesPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState(defaultTemplates);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<CareerTemplate | null>(null);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateDesc, setNewTemplateDesc] = useState("");

  const handleCreateTemplate = () => {
    if (!newTemplateName.trim()) return;
    
    const newTemplate: CareerTemplate = {
      id: Date.now().toString(),
      name: newTemplateName,
      description: newTemplateDesc,
      ranks: [
        { name: "Entry", levels: 5, xpPerLevel: 500, color: "#94a3b8" },
        { name: "Junior", levels: 5, xpPerLevel: 750, color: "#22c55e" },
        { name: "Mid", levels: 5, xpPerLevel: 1000, color: "#3b82f6" },
        { name: "Senior", levels: 5, xpPerLevel: 1500, color: "#a855f7" },
        { name: "Lead", levels: 5, xpPerLevel: 2000, color: "#f59e0b" },
      ],
      usedByTeams: 0,
      status: "draft",
    };

    setTemplates([...templates, newTemplate]);
    toast({
      title: "Template Created",
      description: `${newTemplateName} has been created as a draft.`,
    });
    setNewTemplateName("");
    setNewTemplateDesc("");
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

  const getTotalLevels = (ranks: RankConfig[]) => 
    ranks.reduce((sum, r) => sum + r.levels, 0);

  const getTotalXpRequired = (ranks: RankConfig[]) =>
    ranks.reduce((sum, r) => sum + (r.levels * r.xpPerLevel), 0);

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
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="button-create-template">
              <Plus className="h-4 w-4" />
              Create Template
            </Button>
          </DialogTrigger>
          <DialogContent aria-describedby="create-template-description">
            <DialogHeader>
              <DialogTitle>Create Career Template</DialogTitle>
              <DialogDescription id="create-template-description">
                Design a new career progression path for teams.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="template-name">Template Name</Label>
                <Input
                  id="template-name"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  placeholder="e.g., Engineering Track"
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
                  data-testid="input-template-description"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateTemplate} data-testid="button-confirm-create-template">
                Create Template
              </Button>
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

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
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
                      <p className="text-xs text-muted-foreground">Total XP Required</p>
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
