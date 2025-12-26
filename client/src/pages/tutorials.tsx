import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  BookOpen, Plus, Play, Clock, Star, ChevronRight,
  ExternalLink, CheckCircle, X, Youtube, AlertCircle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import type { Tutorial, Rank } from "@shared/schema";

interface TutorialCardProps {
  tutorial: Tutorial;
  onComplete?: () => void;
}

function TutorialCard({ tutorial, onComplete }: TutorialCardProps) {
  const extractVideoId = (url: string | null) => {
    if (!url) return null;
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?]+)/);
    return match ? match[1] : null;
  };

  const videoId = extractVideoId(tutorial.youtubeUrl);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="group"
    >
      <Card className="overflow-hidden hover-elevate transition-all">
        {videoId && (
          <div className="relative aspect-video bg-muted">
            <img
              src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`}
              alt={tutorial.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
              <a
                href={tutorial.youtubeUrl || "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 bg-red-600 rounded-full text-white"
                data-testid={`button-play-${tutorial.id}`}
              >
                <Play className="h-6 w-6" />
              </a>
            </div>
          </div>
        )}
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="font-semibold line-clamp-2">{tutorial.title}</h3>
            <Badge variant="secondary" className="flex-shrink-0">
              +{tutorial.xpReward} XP
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
            {tutorial.description}
          </p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {tutorial.requiredRank && (
                <Badge variant="outline" className="text-xs">
                  {tutorial.requiredRank} L{tutorial.requiredLevel || 1}+
                </Badge>
              )}
              {tutorial.skillPointsReward && tutorial.skillPointsReward > 0 && (
                <span className="flex items-center gap-1">
                  <Star className="h-3 w-3" />
                  {tutorial.skillPointsReward} SP
                </span>
              )}
            </div>
            <Button 
              size="sm" 
              variant="outline"
              onClick={onComplete}
              data-testid={`button-start-tutorial-${tutorial.id}`}
            >
              Start
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function TutorialsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newTutorial, setNewTutorial] = useState({
    title: "",
    description: "",
    youtubeUrl: "",
    xpReward: 50,
    skillPointsReward: 100,
    requiredRank: "Entry" as Rank,
    requiredLevel: 1,
    isMandatory: false,
  });

  const { data: tutorials = [], isLoading } = useQuery<Tutorial[]>({
    queryKey: ["/api/tutorials"],
    enabled: !!user,
  });

  const createMutation = useMutation({
    mutationFn: async (tutorial: typeof newTutorial) => {
      const res = await apiRequest("POST", "/api/tutorials", {
        ...tutorial,
        createdBy: user?.id,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tutorials"] });
      setIsAddDialogOpen(false);
      setNewTutorial({
        title: "",
        description: "",
        youtubeUrl: "",
        xpReward: 50,
        skillPointsReward: 100,
        requiredRank: "Entry",
        requiredLevel: 1,
        isMandatory: false,
      });
      toast({
        title: "Tutorial created",
        description: "The tutorial has been added successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create tutorial. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCreate = () => {
    if (!newTutorial.title || !newTutorial.description) {
      toast({
        title: "Missing fields",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }
    createMutation.mutate(newTutorial);
  };

  const isManager = user?.role === "manager" || user?.role === "owner";

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <div className="flex justify-between">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold">Tutorials</h1>
          <p className="text-muted-foreground">
            Learn new skills and earn XP through guided tutorials
          </p>
        </div>
        {isManager && (
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2" data-testid="button-add-tutorial">
                <Plus className="h-4 w-4" />
                Add Tutorial
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Add New Tutorial</DialogTitle>
                <DialogDescription>
                  Create a new tutorial for your team members to complete
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Title *</Label>
                  <Input
                    id="title"
                    placeholder="e.g., Color Grading Fundamentals"
                    value={newTutorial.title}
                    onChange={(e) => setNewTutorial({ ...newTutorial, title: e.target.value })}
                    data-testid="input-tutorial-title"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description *</Label>
                  <Textarea
                    id="description"
                    placeholder="Describe what this tutorial covers..."
                    value={newTutorial.description}
                    onChange={(e) => setNewTutorial({ ...newTutorial, description: e.target.value })}
                    data-testid="input-tutorial-description"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="youtubeUrl">YouTube URL</Label>
                  <div className="flex items-center gap-2">
                    <Youtube className="h-5 w-5 text-red-500" />
                    <Input
                      id="youtubeUrl"
                      placeholder="https://youtube.com/watch?v=..."
                      value={newTutorial.youtubeUrl}
                      onChange={(e) => setNewTutorial({ ...newTutorial, youtubeUrl: e.target.value })}
                      data-testid="input-tutorial-youtube"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="xpReward">XP Reward</Label>
                    <Input
                      id="xpReward"
                      type="number"
                      min={0}
                      value={newTutorial.xpReward}
                      onChange={(e) => setNewTutorial({ ...newTutorial, xpReward: parseInt(e.target.value) || 0 })}
                      data-testid="input-tutorial-xp"
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="skillPoints">Points</Label>
                    <Input
                      id="skillPoints"
                      type="number"
                      min={0}
                      value={newTutorial.skillPointsReward}
                      onChange={(e) => setNewTutorial({ ...newTutorial, skillPointsReward: parseInt(e.target.value) || 0 })}
                      data-testid="input-tutorial-sp"
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Required Rank</Label>
                    <Select
                      value={newTutorial.requiredRank}
                      onValueChange={(v) => setNewTutorial({ ...newTutorial, requiredRank: v as Rank })}
                    >
                      <SelectTrigger data-testid="select-tutorial-rank">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Entry">Entry</SelectItem>
                        <SelectItem value="Junior">Junior</SelectItem>
                        <SelectItem value="Mid">Mid</SelectItem>
                        <SelectItem value="Senior">Senior</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="requiredLevel">Required Level</Label>
                    <Input
                      id="requiredLevel"
                      type="number"
                      min={1}
                      max={6}
                      value={newTutorial.requiredLevel}
                      onChange={(e) => setNewTutorial({ ...newTutorial, requiredLevel: parseInt(e.target.value) || 1 })}
                      data-testid="input-tutorial-level"
                      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div className="space-y-0.5">
                    <Label htmlFor="mandatory" className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-amber-500" />
                      Mandatory Tutorial
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {newTutorial.isMandatory 
                        ? "Employees must complete this tutorial" 
                        : "This tutorial is optional for employees"}
                    </p>
                  </div>
                  <Switch
                    id="mandatory"
                    checked={newTutorial.isMandatory}
                    onCheckedChange={(checked) => setNewTutorial({ ...newTutorial, isMandatory: checked })}
                    data-testid="switch-tutorial-mandatory"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={handleCreate} 
                  disabled={createMutation.isPending}
                  data-testid="button-save-tutorial"
                >
                  {createMutation.isPending ? "Creating..." : "Create Tutorial"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </motion.div>

      {/* Tutorial Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {tutorials.length > 0 ? tutorials.map((tutorial, index) => (
            <motion.div
              key={tutorial.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <TutorialCard 
                tutorial={tutorial} 
                onComplete={() => {
                  toast({
                    title: "Tutorial Started",
                    description: `Opening "${tutorial.title}"...`,
                  });
                }}
              />
            </motion.div>
          )) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-full"
            >
              <Card className="text-center py-12">
                <CardContent>
                  <BookOpen className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No tutorials yet</h3>
                  <p className="text-muted-foreground">
                    {isManager 
                      ? "Add your first tutorial to help your team learn new skills."
                      : "Your manager hasn't added any tutorials yet. Check back later!"
                    }
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
