import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Zap, Plus, Pencil, Trash2, Save, X,
  BookOpen, Trophy, Users, FileText, Star, Clock, Lock
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";

interface XpRule {
  id: string;
  name: string;
  description: string;
  xpAmount: number;
  source: string;
  teamId?: string | null;
  createdBy: string;
  createdAt: Date | null;
}

const sourceIcons: Record<string, typeof Zap> = {
  tutorial: BookOpen,
  assignment: Trophy,
  contribution: FileText,
  peer_recognition: Users,
  notion: FileText,
  default: Star,
};

const sourceLabels: Record<string, string> = {
  tutorial: "Tutorial Completion",
  assignment: "Assignment Pass",
  contribution: "Project Contribution",
  peer_recognition: "Peer Recognition",
  notion: "Notion Task",
  house_points: "House Points",
  shift: "Shift Tracking",
};

// Built-in system rules that cannot be edited or deleted
const SYSTEM_RULES = [
  {
    id: "system-shift-xp",
    name: "Shift Completion",
    description: "1 XP for starting and ending a shift (7+ hours worked, manually ended)",
    xpAmount: 1,
    source: "shift",
    isSystem: true,
  },
];

function SystemRuleCard({ rule }: { rule: typeof SYSTEM_RULES[0] }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <Card className="border-dashed">
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-lg bg-muted">
              <Clock className="h-5 w-5 text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{rule.name}</h3>
                    <Badge variant="outline" className="text-xs gap-1">
                      <Lock className="h-3 w-3" />
                      System
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {rule.description}
                  </p>
                </div>
                <Badge variant="secondary" className="flex-shrink-0 text-lg px-3">
                  +{rule.xpAmount} XP
                </Badge>
              </div>
              <div className="flex items-center mt-3">
                <Badge variant="outline" className="text-xs">
                  {sourceLabels[rule.source] || rule.source}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function XpRuleCard({ rule, onEdit, onDelete }: { rule: XpRule; onEdit: () => void; onDelete: () => void }) {
  const Icon = sourceIcons[rule.source] || sourceIcons.default;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
    >
      <Card className="hover-elevate">
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-lg bg-primary/10">
              <Icon className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{rule.name}</h3>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {rule.description}
                  </p>
                </div>
                <Badge variant="secondary" className="flex-shrink-0 text-lg px-3">
                  +{rule.xpAmount} XP
                </Badge>
              </div>
              <div className="flex items-center justify-between mt-3">
                <Badge variant="outline" className="text-xs">
                  {sourceLabels[rule.source] || rule.source}
                </Badge>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={onEdit}
                    data-testid={`button-edit-rule-${rule.id}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button 
                        variant="ghost" 
                        size="icon"
                        data-testid={`button-delete-rule-${rule.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete XP Rule</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete "{rule.name}"? This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function XpRulesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<XpRule | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    xpAmount: 50,
    source: "tutorial",
  });

  const { data: rules = [], isLoading } = useQuery<XpRule[]>({
    queryKey: ["/api/xp-rules"],
    enabled: !!user,
  });

  const createMutation = useMutation({
    mutationFn: async (rule: typeof formData) => {
      const res = await apiRequest("POST", "/api/xp-rules", {
        ...rule,
        createdBy: user?.id,
        teamId: user?.teamId,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/xp-rules"] });
      closeDialog();
      toast({
        title: "XP Rule created",
        description: "The rule has been added successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create rule. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & typeof formData) => {
      const res = await apiRequest("PATCH", `/api/xp-rules/${id}`, updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/xp-rules"] });
      closeDialog();
      toast({
        title: "XP Rule updated",
        description: "The rule has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update rule. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/xp-rules/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/xp-rules"] });
      toast({
        title: "XP Rule deleted",
        description: "The rule has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete rule. Please try again.",
        variant: "destructive",
      });
    },
  });

  const openCreateDialog = () => {
    setEditingRule(null);
    setFormData({
      name: "",
      description: "",
      xpAmount: 50,
      source: "tutorial",
    });
    setIsDialogOpen(true);
  };

  const openEditDialog = (rule: XpRule) => {
    setEditingRule(rule);
    setFormData({
      name: rule.name,
      description: rule.description,
      xpAmount: rule.xpAmount,
      source: rule.source,
    });
    setIsDialogOpen(true);
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    setEditingRule(null);
  };

  const handleSave = () => {
    if (!formData.name || !formData.description) {
      toast({
        title: "Missing fields",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    if (editingRule) {
      updateMutation.mutate({ id: editingRule.id, ...formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const isManager = user?.role === "manager" || user?.role === "owner";

  if (!isManager) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[calc(100vh-80px)]">
        <Card className="max-w-md text-center">
          <CardContent className="pt-8 pb-6 px-8">
            <Zap className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h2 className="text-xl font-semibold mb-2">Access Restricted</h2>
            <p className="text-muted-foreground">
              Only managers and owners can configure XP rules.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-4xl mx-auto">
        <div className="flex justify-between">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="space-y-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold">XP Rules</h1>
          <p className="text-muted-foreground">
            Configure how team members earn XP for different activities
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" onClick={openCreateDialog} data-testid="button-add-xp-rule">
              <Plus className="h-4 w-4" />
              Add Rule
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingRule ? "Edit XP Rule" : "Create XP Rule"}
              </DialogTitle>
              <DialogDescription>
                Define how many XP points are awarded for specific activities
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Rule Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Tutorial Completion Bonus"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  data-testid="input-rule-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  placeholder="Describe when this XP is awarded..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  data-testid="input-rule-description"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="xpAmount">XP Amount *</Label>
                  <Input
                    id="xpAmount"
                    type="number"
                    min={1}
                    value={formData.xpAmount}
                    onChange={(e) => setFormData({ ...formData, xpAmount: parseInt(e.target.value) || 0 })}
                    data-testid="input-rule-xp"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Activity Type</Label>
                  <Select
                    value={formData.source}
                    onValueChange={(v) => setFormData({ ...formData, source: v })}
                  >
                    <SelectTrigger data-testid="select-rule-source">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tutorial">Tutorial Completion</SelectItem>
                      <SelectItem value="assignment">Assignment Pass</SelectItem>
                      <SelectItem value="contribution">Project Contribution</SelectItem>
                      <SelectItem value="peer_recognition">Peer Recognition</SelectItem>
                      <SelectItem value="notion">Notion Task</SelectItem>
                      <SelectItem value="house_points">House Points</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeDialog}>
                Cancel
              </Button>
              <Button 
                onClick={handleSave}
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-save-rule"
              >
                <Save className="h-4 w-4 mr-2" />
                {editingRule ? "Update Rule" : "Create Rule"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </motion.div>

      {/* System Rules */}
      <div className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground">System Rules</h2>
        {SYSTEM_RULES.map((rule) => (
          <SystemRuleCard key={rule.id} rule={rule} />
        ))}
      </div>

      {/* Custom Rules List */}
      <div className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground">Custom Rules</h2>
        <AnimatePresence mode="popLayout">
          {rules.length > 0 ? rules.map((rule) => (
            <XpRuleCard
              key={rule.id}
              rule={rule}
              onEdit={() => openEditDialog(rule)}
              onDelete={() => deleteMutation.mutate(rule.id)}
            />
          )) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <Card className="text-center py-12">
                <CardContent>
                  <Zap className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No custom XP rules configured</h3>
                  <p className="text-muted-foreground mb-4">
                    Add custom XP rules to define additional ways team members can earn experience points.
                  </p>
                  <Button onClick={openCreateDialog}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Custom Rule
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
