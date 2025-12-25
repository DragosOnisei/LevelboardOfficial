import { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { 
  Workflow, Lock, CheckCircle, Star, Zap,
  ChevronRight, Award, TrendingUp, Info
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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";

interface SkillNode {
  id: string;
  name: string;
  description: string;
  xpRequired: number;
  xpReward: number;
  status: "locked" | "available" | "completed";
  prerequisiteIds: string[];
  tier: number;
}

interface SkillPath {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  nodes: SkillNode[];
  progress: number;
}

const skillPaths: SkillPath[] = [
  {
    id: "editing",
    name: "Video Editing",
    description: "Master the art of video editing",
    icon: "film",
    color: "bg-blue-500",
    progress: 60,
    nodes: [
      { id: "e1", name: "Basic Cuts", description: "Learn fundamental cutting techniques", xpRequired: 0, xpReward: 50, status: "completed", prerequisiteIds: [], tier: 1 },
      { id: "e2", name: "Transitions", description: "Add smooth transitions between clips", xpRequired: 100, xpReward: 75, status: "completed", prerequisiteIds: ["e1"], tier: 1 },
      { id: "e3", name: "Timeline Mastery", description: "Advanced timeline navigation", xpRequired: 200, xpReward: 100, status: "completed", prerequisiteIds: ["e2"], tier: 2 },
      { id: "e4", name: "Multi-cam Editing", description: "Edit footage from multiple cameras", xpRequired: 400, xpReward: 150, status: "available", prerequisiteIds: ["e3"], tier: 2 },
      { id: "e5", name: "Advanced Effects", description: "Apply complex visual effects", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["e4"], tier: 3 },
      { id: "e6", name: "Master Editor", description: "Complete mastery of editing", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["e5"], tier: 3 },
    ],
  },
  {
    id: "color",
    name: "Color Grading",
    description: "Develop color grading expertise",
    icon: "palette",
    color: "bg-purple-500",
    progress: 40,
    nodes: [
      { id: "c1", name: "Color Basics", description: "Understand color theory fundamentals", xpRequired: 0, xpReward: 50, status: "completed", prerequisiteIds: [], tier: 1 },
      { id: "c2", name: "White Balance", description: "Master white balance correction", xpRequired: 100, xpReward: 75, status: "completed", prerequisiteIds: ["c1"], tier: 1 },
      { id: "c3", name: "LUT Application", description: "Apply and customize LUTs", xpRequired: 200, xpReward: 100, status: "available", prerequisiteIds: ["c2"], tier: 2 },
      { id: "c4", name: "Secondary Color", description: "Targeted color adjustments", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["c3"], tier: 2 },
      { id: "c5", name: "Cinematic Looks", description: "Create cinematic color grades", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["c4"], tier: 3 },
      { id: "c6", name: "Color Master", description: "Complete color grading mastery", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["c5"], tier: 3 },
    ],
  },
  {
    id: "audio",
    name: "Audio Production",
    description: "Excel in audio mixing and design",
    icon: "music",
    color: "bg-green-500",
    progress: 20,
    nodes: [
      { id: "a1", name: "Audio Basics", description: "Understand audio fundamentals", xpRequired: 0, xpReward: 50, status: "completed", prerequisiteIds: [], tier: 1 },
      { id: "a2", name: "Noise Reduction", description: "Remove unwanted noise", xpRequired: 100, xpReward: 75, status: "available", prerequisiteIds: ["a1"], tier: 1 },
      { id: "a3", name: "EQ & Compression", description: "Master equalization and dynamics", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["a2"], tier: 2 },
      { id: "a4", name: "Sound Design", description: "Create custom sound effects", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["a3"], tier: 2 },
      { id: "a5", name: "Mixing", description: "Professional audio mixing", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["a4"], tier: 3 },
      { id: "a6", name: "Audio Master", description: "Complete audio mastery", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["a5"], tier: 3 },
    ],
  },
];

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

export default function SkillTreePage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedPath, setSelectedPath] = useState(skillPaths[0].id);
  const [selectedNode, setSelectedNode] = useState<SkillNode | null>(null);

  const currentPath = skillPaths.find(p => p.id === selectedPath) || skillPaths[0];
  const completedNodes = currentPath.nodes.filter(n => n.status === "completed").length;
  const totalNodes = currentPath.nodes.length;

  const handleUnlockSkill = (node: SkillNode) => {
    if (node.status !== "available") return;
    toast({
      title: "Skill Unlocked!",
      description: `You've started learning "${node.name}". Complete the tutorial to earn ${node.xpReward} XP!`,
    });
    setLocation("/tutorials");
  };

  const groupedNodes = currentPath.nodes.reduce((acc, node) => {
    if (!acc[node.tier]) acc[node.tier] = [];
    acc[node.tier].push(node);
    return acc;
  }, {} as Record<number, SkillNode[]>);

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
        <div className="flex items-center gap-3">
          <Badge variant="secondary" className="gap-1">
            <Zap className="h-3 w-3" />
            {user?.currentXp || 0} XP Available
          </Badge>
        </div>
      </motion.div>

      <Tabs value={selectedPath} onValueChange={setSelectedPath}>
        <TabsList className="grid grid-cols-3 w-full max-w-lg">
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
                            {node.status === "available" && (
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
                            )}
                            {node.status === "completed" && (
                              <div className="flex items-center gap-1 text-xs text-green-600 mt-3">
                                <CheckCircle className="h-3 w-3" />
                                Completed
                              </div>
                            )}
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
    </div>
  );
}
