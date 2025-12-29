import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Award, Plus, ChevronRight, ChevronDown, Pencil, Trash2, Copy,
  MoreVertical, ArrowUp, Target, Zap,
  Check, ChevronLeft, Loader2,
  Film, ClipboardList, Camera, Megaphone, Server,
  Calculator, Users, TrendingUp, Headphones, Settings,
  Scale, Sparkles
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
  description: string | null;
  ranks: unknown;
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
  xpPerLevel: 500,
  xpToRankUp: 2500,
  levelUpBonus: "Recognition badge",
  salaryRaisePercent: 5,
  color: "#94a3b8",
};

interface PreBuiltTemplate {
  name: string;
  description: string;
  ranks: RankConfig[];
}

interface DepartmentCategory {
  name: string;
  icon: string;
  description: string;
  templates: PreBuiltTemplate[];
}

const PRE_BUILT_TEMPLATES: DepartmentCategory[] = [
  {
    name: "Post-Production",
    icon: "film",
    description: "Video editing, color grading, VFX, and audio post",
    templates: [
      {
        name: "Video Editor",
        description: "Core video editing career path from assistant to lead editor",
        ranks: [
          { name: "Assistant Editor", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Software certification", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Editor", levels: 5, xpPerLevel: 600, xpToRankUp: 3000, levelUpBonus: "Project lead opportunity", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Editor", levels: 5, xpPerLevel: 900, xpToRankUp: 4500, levelUpBonus: "Client direct access", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Editor", levels: 5, xpPerLevel: 1200, xpToRankUp: 6000, levelUpBonus: "Mentorship role", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Lead Editor", levels: 5, xpPerLevel: 1800, xpToRankUp: 0, levelUpBonus: "Creative director track", salaryRaisePercent: 15, color: "#f59e0b" },
        ],
      },
      {
        name: "Colorist",
        description: "Color grading and correction specialist progression",
        ranks: [
          { name: "Color Assistant", levels: 5, xpPerLevel: 450, xpToRankUp: 2250, levelUpBonus: "DaVinci certification", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Colorist", levels: 5, xpPerLevel: 700, xpToRankUp: 3500, levelUpBonus: "Look development", salaryRaisePercent: 6, color: "#22c55e" },
          { name: "Colorist", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Feature film access", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Senior Colorist", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Suite ownership", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "Lead Colorist", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Department head track", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "VFX Artist",
        description: "Visual effects compositing and animation path",
        ranks: [
          { name: "VFX Trainee", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Software training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior VFX Artist", levels: 5, xpPerLevel: 750, xpToRankUp: 3750, levelUpBonus: "Specialty focus", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "VFX Artist", levels: 5, xpPerLevel: 1100, xpToRankUp: 5500, levelUpBonus: "Hero shot work", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Senior VFX Artist", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Sequence supervision", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "VFX Supervisor", levels: 5, xpPerLevel: 2200, xpToRankUp: 0, levelUpBonus: "Department leadership", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Sound Designer",
        description: "Audio post-production and sound design career path",
        ranks: [
          { name: "Audio Assistant", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Pro Tools certification", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Sound Editor", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Dialogue specialty", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Sound Designer", levels: 5, xpPerLevel: 950, xpToRankUp: 4750, levelUpBonus: "Feature projects", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Sound Designer", levels: 5, xpPerLevel: 1300, xpToRankUp: 6500, levelUpBonus: "Mixing credits", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Supervising Sound Editor", levels: 5, xpPerLevel: 1900, xpToRankUp: 0, levelUpBonus: "Post supervisor track", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
      {
        name: "Motion Graphics Artist",
        description: "Animation and motion graphics progression",
        ranks: [
          { name: "Graphics Assistant", levels: 5, xpPerLevel: 450, xpToRankUp: 2250, levelUpBonus: "After Effects mastery", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Motion Designer", levels: 5, xpPerLevel: 700, xpToRankUp: 3500, levelUpBonus: "Template creation", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Motion Graphics Artist", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Brand packages", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Motion Designer", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Creative lead role", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Motion Graphics Lead", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Art direction", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Pre-Production",
    icon: "clipboard",
    description: "Script development, planning, and creative design",
    templates: [
      {
        name: "Screenwriter",
        description: "Script development and story writing progression",
        ranks: [
          { name: "Script Reader", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Coverage training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Story Assistant", levels: 5, xpPerLevel: 600, xpToRankUp: 3000, levelUpBonus: "Writers room access", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Staff Writer", levels: 5, xpPerLevel: 900, xpToRankUp: 4500, levelUpBonus: "Episode credit", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Story Editor", levels: 5, xpPerLevel: 1300, xpToRankUp: 6500, levelUpBonus: "Co-producer credit", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "Showrunner Track", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Executive producer", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "Storyboard Artist",
        description: "Visual planning and storyboard creation path",
        ranks: [
          { name: "Storyboard Intern", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Digital tools training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Storyboard Artist", levels: 5, xpPerLevel: 600, xpToRankUp: 3000, levelUpBonus: "Sequence assignments", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Storyboard Artist", levels: 5, xpPerLevel: 900, xpToRankUp: 4500, levelUpBonus: "Action sequences", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Storyboard Artist", levels: 5, xpPerLevel: 1300, xpToRankUp: 6500, levelUpBonus: "Director collaboration", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Storyboard Supervisor", levels: 5, xpPerLevel: 1800, xpToRankUp: 0, levelUpBonus: "Visual development lead", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
      {
        name: "Concept Artist",
        description: "Visual development and concept design progression",
        ranks: [
          { name: "Art Intern", levels: 5, xpPerLevel: 450, xpToRankUp: 2250, levelUpBonus: "Prop designs", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Concept Artist", levels: 5, xpPerLevel: 700, xpToRankUp: 3500, levelUpBonus: "Character work", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Concept Artist", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Environment lead", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Senior Concept Artist", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Key frame artist", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "Art Director", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Production design", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Casting Director",
        description: "Talent acquisition and casting progression",
        ranks: [
          { name: "Casting Assistant", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Session coordination", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Casting Associate", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Background casting", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Casting Director", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Principal casting", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Senior Casting Director", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Star negotiations", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "Head of Casting", levels: 5, xpPerLevel: 2200, xpToRankUp: 0, levelUpBonus: "Studio-wide oversight", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Production",
    icon: "camera",
    description: "On-set production, directing, and cinematography",
    templates: [
      {
        name: "Director",
        description: "Creative leadership and directing career path",
        ranks: [
          { name: "Director Trainee", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Set observation", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "2nd Unit Director", levels: 5, xpPerLevel: 800, xpToRankUp: 4000, levelUpBonus: "B-roll direction", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "1st Unit Director", levels: 5, xpPerLevel: 1200, xpToRankUp: 6000, levelUpBonus: "Episode credits", salaryRaisePercent: 12, color: "#3b82f6" },
          { name: "Series Director", levels: 5, xpPerLevel: 1800, xpToRankUp: 9000, levelUpBonus: "Pilot direction", salaryRaisePercent: 18, color: "#a855f7" },
          { name: "Showrunner/Director", levels: 5, xpPerLevel: 2500, xpToRankUp: 0, levelUpBonus: "Executive producer", salaryRaisePercent: 25, color: "#f59e0b" },
        ],
      },
      {
        name: "Cinematographer",
        description: "Camera and lighting progression path",
        ranks: [
          { name: "Camera PA", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Equipment training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Camera Assistant", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Focus puller", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Camera Operator", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Steadicam cert", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Cinematographer", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Feature work", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "Director of Photography", levels: 5, xpPerLevel: 2200, xpToRankUp: 0, levelUpBonus: "ASC membership", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "Production Manager",
        description: "Production management and logistics progression",
        ranks: [
          { name: "Production Assistant", levels: 5, xpPerLevel: 350, xpToRankUp: 1750, levelUpBonus: "Department exposure", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Production Coordinator", levels: 5, xpPerLevel: 550, xpToRankUp: 2750, levelUpBonus: "Scheduling tools", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Production Supervisor", levels: 5, xpPerLevel: 850, xpToRankUp: 4250, levelUpBonus: "Budget management", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Unit Production Manager", levels: 5, xpPerLevel: 1200, xpToRankUp: 6000, levelUpBonus: "DGA eligibility", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Line Producer", levels: 5, xpPerLevel: 1800, xpToRankUp: 0, levelUpBonus: "Producer credit", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Gaffer",
        description: "Electrical and lighting department progression",
        ranks: [
          { name: "Lighting Technician", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Safety certification", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Best Boy Electric", levels: 5, xpPerLevel: 600, xpToRankUp: 3000, levelUpBonus: "Crew management", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Gaffer", levels: 5, xpPerLevel: 900, xpToRankUp: 4500, levelUpBonus: "Lighting design", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Chief Lighting Technician", levels: 5, xpPerLevel: 1300, xpToRankUp: 6500, levelUpBonus: "Large scale sets", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "Head of Lighting", levels: 5, xpPerLevel: 1800, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 17, color: "#f59e0b" },
        ],
      },
      {
        name: "Set Designer",
        description: "Production design and set construction path",
        ranks: [
          { name: "Art Department PA", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Drafting training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Set Dresser", levels: 5, xpPerLevel: 600, xpToRankUp: 3000, levelUpBonus: "Prop coordination", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Set Designer", levels: 5, xpPerLevel: 900, xpToRankUp: 4500, levelUpBonus: "CAD certification", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Art Director", levels: 5, xpPerLevel: 1300, xpToRankUp: 6500, levelUpBonus: "Build supervision", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Production Designer", levels: 5, xpPerLevel: 1900, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Marketing",
    icon: "megaphone",
    description: "Marketing, advertising, and brand management",
    templates: [
      {
        name: "Marketing Specialist",
        description: "General marketing and campaign management path",
        ranks: [
          { name: "Marketing Intern", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Analytics training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Marketing Coordinator", levels: 5, xpPerLevel: 600, xpToRankUp: 3000, levelUpBonus: "Campaign support", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Marketing Specialist", levels: 5, xpPerLevel: 900, xpToRankUp: 4500, levelUpBonus: "Campaign lead", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Senior Marketing Specialist", levels: 5, xpPerLevel: 1300, xpToRankUp: 6500, levelUpBonus: "Strategy development", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Marketing Manager", levels: 5, xpPerLevel: 1800, xpToRankUp: 0, levelUpBonus: "Department lead", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
      {
        name: "Content Creator",
        description: "Content creation and social media progression",
        ranks: [
          { name: "Content Intern", levels: 5, xpPerLevel: 350, xpToRankUp: 1750, levelUpBonus: "Platform training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Content Coordinator", levels: 5, xpPerLevel: 550, xpToRankUp: 2750, levelUpBonus: "Content calendar", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Content Creator", levels: 5, xpPerLevel: 800, xpToRankUp: 4000, levelUpBonus: "Brand voice", salaryRaisePercent: 7, color: "#3b82f6" },
          { name: "Senior Content Creator", levels: 5, xpPerLevel: 1100, xpToRankUp: 5500, levelUpBonus: "Video content", salaryRaisePercent: 10, color: "#a855f7" },
          { name: "Content Lead", levels: 5, xpPerLevel: 1600, xpToRankUp: 0, levelUpBonus: "Editorial direction", salaryRaisePercent: 14, color: "#f59e0b" },
        ],
      },
      {
        name: "Brand Manager",
        description: "Brand strategy and management progression",
        ranks: [
          { name: "Brand Coordinator", levels: 5, xpPerLevel: 450, xpToRankUp: 2250, levelUpBonus: "Guidelines mastery", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Brand Specialist", levels: 5, xpPerLevel: 700, xpToRankUp: 3500, levelUpBonus: "Collateral ownership", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Brand Manager", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Brand campaigns", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Senior Brand Manager", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Multi-brand", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "Brand Director", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Portfolio management", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "SEO Specialist",
        description: "Search optimization and analytics path",
        ranks: [
          { name: "SEO Analyst", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Tool certifications", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "SEO Specialist", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Technical SEO", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior SEO Specialist", levels: 5, xpPerLevel: 950, xpToRankUp: 4750, levelUpBonus: "Strategy ownership", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "SEO Manager", levels: 5, xpPerLevel: 1300, xpToRankUp: 6500, levelUpBonus: "Team leadership", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "SEO Director", levels: 5, xpPerLevel: 1800, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 16, color: "#f59e0b" },
        ],
      },
      {
        name: "Public Relations",
        description: "PR and communications progression",
        ranks: [
          { name: "PR Coordinator", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Media training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "PR Specialist", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Press releases", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "PR Manager", levels: 5, xpPerLevel: 950, xpToRankUp: 4750, levelUpBonus: "Media relationships", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Senior PR Manager", levels: 5, xpPerLevel: 1300, xpToRankUp: 6500, levelUpBonus: "Crisis management", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "PR Director", levels: 5, xpPerLevel: 1800, xpToRankUp: 0, levelUpBonus: "Executive comms", salaryRaisePercent: 17, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Information Technology",
    icon: "server",
    description: "Software development, infrastructure, and IT support",
    templates: [
      {
        name: "Software Developer",
        description: "Full-stack software development career path",
        ranks: [
          { name: "Junior Developer", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Tech stack cert", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "Developer", levels: 5, xpPerLevel: 800, xpToRankUp: 4000, levelUpBonus: "Feature ownership", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "Senior Developer", levels: 5, xpPerLevel: 1200, xpToRankUp: 6000, levelUpBonus: "Architecture role", salaryRaisePercent: 11, color: "#3b82f6" },
          { name: "Staff Engineer", levels: 5, xpPerLevel: 1700, xpToRankUp: 8500, levelUpBonus: "Tech lead", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "Principal Engineer", levels: 5, xpPerLevel: 2500, xpToRankUp: 0, levelUpBonus: "CTO track", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "DevOps Engineer",
        description: "Infrastructure and operations progression",
        ranks: [
          { name: "DevOps Associate", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Cloud certs", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "DevOps Engineer", levels: 5, xpPerLevel: 800, xpToRankUp: 4000, levelUpBonus: "CI/CD ownership", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "Senior DevOps Engineer", levels: 5, xpPerLevel: 1200, xpToRankUp: 6000, levelUpBonus: "Platform design", salaryRaisePercent: 11, color: "#3b82f6" },
          { name: "DevOps Lead", levels: 5, xpPerLevel: 1700, xpToRankUp: 8500, levelUpBonus: "Team leadership", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "Infrastructure Architect", levels: 5, xpPerLevel: 2400, xpToRankUp: 0, levelUpBonus: "Platform strategy", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "Data Analyst",
        description: "Data analysis and business intelligence path",
        ranks: [
          { name: "Data Analyst Intern", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "SQL mastery", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Data Analyst", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Visualization tools", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Data Analyst", levels: 5, xpPerLevel: 950, xpToRankUp: 4750, levelUpBonus: "Model development", salaryRaisePercent: 9, color: "#3b82f6" },
          { name: "Data Scientist", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "ML expertise", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "Principal Data Scientist", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "AI strategy", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
      {
        name: "IT Support",
        description: "Technical support and helpdesk progression",
        ranks: [
          { name: "IT Support Technician", levels: 5, xpPerLevel: 350, xpToRankUp: 1750, levelUpBonus: "CompTIA A+", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "IT Support Specialist", levels: 5, xpPerLevel: 550, xpToRankUp: 2750, levelUpBonus: "Network+", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior IT Specialist", levels: 5, xpPerLevel: 800, xpToRankUp: 4000, levelUpBonus: "Security+", salaryRaisePercent: 7, color: "#3b82f6" },
          { name: "IT Team Lead", levels: 5, xpPerLevel: 1100, xpToRankUp: 5500, levelUpBonus: "Team management", salaryRaisePercent: 10, color: "#a855f7" },
          { name: "IT Manager", levels: 5, xpPerLevel: 1600, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 14, color: "#f59e0b" },
        ],
      },
      {
        name: "Cybersecurity",
        description: "Information security and compliance path",
        ranks: [
          { name: "Security Analyst", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Security+", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "Security Engineer", levels: 5, xpPerLevel: 800, xpToRankUp: 4000, levelUpBonus: "CISSP track", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "Senior Security Engineer", levels: 5, xpPerLevel: 1200, xpToRankUp: 6000, levelUpBonus: "Pen testing", salaryRaisePercent: 12, color: "#3b82f6" },
          { name: "Security Architect", levels: 5, xpPerLevel: 1700, xpToRankUp: 8500, levelUpBonus: "Zero trust design", salaryRaisePercent: 16, color: "#a855f7" },
          { name: "CISO Track", levels: 5, xpPerLevel: 2400, xpToRankUp: 0, levelUpBonus: "Executive leadership", salaryRaisePercent: 22, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Finance & Accounting",
    icon: "calculator",
    description: "Financial management, accounting, and analysis",
    templates: [
      {
        name: "Accountant",
        description: "Accounting and financial reporting progression",
        ranks: [
          { name: "Accounting Clerk", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Software training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Staff Accountant", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "CPA track", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Accountant", levels: 5, xpPerLevel: 950, xpToRankUp: 4750, levelUpBonus: "GL ownership", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Accounting Manager", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Close process", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "Controller", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "CFO track", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Financial Analyst",
        description: "Financial analysis and planning path",
        ranks: [
          { name: "Financial Analyst I", levels: 5, xpPerLevel: 450, xpToRankUp: 2250, levelUpBonus: "Modeling skills", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "Financial Analyst II", levels: 5, xpPerLevel: 700, xpToRankUp: 3500, levelUpBonus: "Forecasting", salaryRaisePercent: 6, color: "#22c55e" },
          { name: "Senior Financial Analyst", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Board presentations", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "FP&A Manager", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Budget ownership", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "FP&A Director", levels: 5, xpPerLevel: 2200, xpToRankUp: 0, levelUpBonus: "Strategic planning", salaryRaisePercent: 19, color: "#f59e0b" },
        ],
      },
      {
        name: "Payroll Specialist",
        description: "Payroll administration and compliance",
        ranks: [
          { name: "Payroll Clerk", levels: 5, xpPerLevel: 350, xpToRankUp: 1750, levelUpBonus: "System training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Payroll Specialist", levels: 5, xpPerLevel: 550, xpToRankUp: 2750, levelUpBonus: "Multi-state", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Payroll Specialist", levels: 5, xpPerLevel: 800, xpToRankUp: 4000, levelUpBonus: "Compliance lead", salaryRaisePercent: 7, color: "#3b82f6" },
          { name: "Payroll Supervisor", levels: 5, xpPerLevel: 1100, xpToRankUp: 5500, levelUpBonus: "Team management", salaryRaisePercent: 10, color: "#a855f7" },
          { name: "Payroll Manager", levels: 5, xpPerLevel: 1600, xpToRankUp: 0, levelUpBonus: "Department head", salaryRaisePercent: 14, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Human Resources",
    icon: "users",
    description: "HR operations, recruiting, and talent management",
    templates: [
      {
        name: "HR Generalist",
        description: "General HR operations and support progression",
        ranks: [
          { name: "HR Coordinator", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "HRIS training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "HR Generalist", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Policy development", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior HR Generalist", levels: 5, xpPerLevel: 950, xpToRankUp: 4750, levelUpBonus: "Employee relations", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "HR Manager", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Strategic HR", salaryRaisePercent: 13, color: "#a855f7" },
          { name: "HR Director", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "CHRO track", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Recruiter",
        description: "Talent acquisition and recruiting path",
        ranks: [
          { name: "Recruiting Coordinator", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "ATS mastery", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Recruiter", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Full-cycle recruiting", salaryRaisePercent: 6, color: "#22c55e" },
          { name: "Senior Recruiter", levels: 5, xpPerLevel: 950, xpToRankUp: 4750, levelUpBonus: "Executive search", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Recruiting Manager", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Team leadership", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "Head of Talent", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "TA strategy", salaryRaisePercent: 18, color: "#f59e0b" },
        ],
      },
      {
        name: "Training Specialist",
        description: "Learning and development progression",
        ranks: [
          { name: "Training Coordinator", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "LMS management", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Training Specialist", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Course development", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Training Specialist", levels: 5, xpPerLevel: 950, xpToRankUp: 4750, levelUpBonus: "Program design", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "L&D Manager", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Strategy development", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Chief Learning Officer", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Executive leadership", salaryRaisePercent: 17, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Sales",
    icon: "trending-up",
    description: "Sales development and account management",
    templates: [
      {
        name: "Sales Representative",
        description: "Sales development and closing progression",
        ranks: [
          { name: "Sales Development Rep", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Pipeline quota", salaryRaisePercent: 4, color: "#94a3b8" },
          { name: "Inside Sales Rep", levels: 5, xpPerLevel: 700, xpToRankUp: 3500, levelUpBonus: "Closing skills", salaryRaisePercent: 8, color: "#22c55e" },
          { name: "Account Executive", levels: 5, xpPerLevel: 1100, xpToRankUp: 5500, levelUpBonus: "Enterprise accounts", salaryRaisePercent: 15, color: "#3b82f6" },
          { name: "Senior Account Executive", levels: 5, xpPerLevel: 1600, xpToRankUp: 8000, levelUpBonus: "Key accounts", salaryRaisePercent: 20, color: "#a855f7" },
          { name: "Sales Director", levels: 5, xpPerLevel: 2400, xpToRankUp: 0, levelUpBonus: "VP Sales track", salaryRaisePercent: 28, color: "#f59e0b" },
        ],
      },
      {
        name: "Account Manager",
        description: "Account management and customer success",
        ranks: [
          { name: "Account Coordinator", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "CRM mastery", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Account Manager", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Upselling", salaryRaisePercent: 6, color: "#22c55e" },
          { name: "Senior Account Manager", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Strategic accounts", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Key Account Manager", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Enterprise level", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "VP of Accounts", levels: 5, xpPerLevel: 2200, xpToRankUp: 0, levelUpBonus: "C-suite relationships", salaryRaisePercent: 22, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Customer Support",
    icon: "headphones",
    description: "Customer service and support operations",
    templates: [
      {
        name: "Customer Support Rep",
        description: "Customer service and support progression",
        ranks: [
          { name: "Support Agent", levels: 5, xpPerLevel: 350, xpToRankUp: 1750, levelUpBonus: "Product training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Support Specialist", levels: 5, xpPerLevel: 550, xpToRankUp: 2750, levelUpBonus: "Technical skills", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Support Specialist", levels: 5, xpPerLevel: 800, xpToRankUp: 4000, levelUpBonus: "Escalation handling", salaryRaisePercent: 7, color: "#3b82f6" },
          { name: "Support Team Lead", levels: 5, xpPerLevel: 1100, xpToRankUp: 5500, levelUpBonus: "Team coaching", salaryRaisePercent: 10, color: "#a855f7" },
          { name: "Support Manager", levels: 5, xpPerLevel: 1600, xpToRankUp: 0, levelUpBonus: "Operations lead", salaryRaisePercent: 14, color: "#f59e0b" },
        ],
      },
      {
        name: "Customer Success Manager",
        description: "Customer success and retention path",
        ranks: [
          { name: "Customer Success Associate", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Onboarding", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Customer Success Manager", levels: 5, xpPerLevel: 700, xpToRankUp: 3500, levelUpBonus: "Renewal ownership", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "Senior CSM", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Strategic accounts", salaryRaisePercent: 11, color: "#3b82f6" },
          { name: "CS Team Lead", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Team management", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "VP Customer Success", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Department strategy", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Operations",
    icon: "settings",
    description: "Business operations and project management",
    templates: [
      {
        name: "Operations Specialist",
        description: "Business operations and process management",
        ranks: [
          { name: "Operations Coordinator", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "Process docs", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Operations Specialist", levels: 5, xpPerLevel: 650, xpToRankUp: 3250, levelUpBonus: "Process improvement", salaryRaisePercent: 5, color: "#22c55e" },
          { name: "Senior Operations Specialist", levels: 5, xpPerLevel: 950, xpToRankUp: 4750, levelUpBonus: "Cross-functional", salaryRaisePercent: 8, color: "#3b82f6" },
          { name: "Operations Manager", levels: 5, xpPerLevel: 1400, xpToRankUp: 7000, levelUpBonus: "Department operations", salaryRaisePercent: 12, color: "#a855f7" },
          { name: "Director of Operations", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "COO track", salaryRaisePercent: 17, color: "#f59e0b" },
        ],
      },
      {
        name: "Project Manager",
        description: "Project management and delivery path",
        ranks: [
          { name: "Project Coordinator", levels: 5, xpPerLevel: 400, xpToRankUp: 2000, levelUpBonus: "PM tools training", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Project Manager", levels: 5, xpPerLevel: 700, xpToRankUp: 3500, levelUpBonus: "PMP track", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "Senior Project Manager", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Complex projects", salaryRaisePercent: 11, color: "#3b82f6" },
          { name: "Program Manager", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Multi-project", salaryRaisePercent: 15, color: "#a855f7" },
          { name: "PMO Director", levels: 5, xpPerLevel: 2200, xpToRankUp: 0, levelUpBonus: "Portfolio management", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
    ],
  },
  {
    name: "Legal",
    icon: "scale",
    description: "Legal services and compliance",
    templates: [
      {
        name: "Legal Counsel",
        description: "Legal advisory and counsel progression",
        ranks: [
          { name: "Legal Assistant", levels: 5, xpPerLevel: 450, xpToRankUp: 2250, levelUpBonus: "Research skills", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Junior Counsel", levels: 5, xpPerLevel: 750, xpToRankUp: 3750, levelUpBonus: "Contract drafting", salaryRaisePercent: 7, color: "#22c55e" },
          { name: "Legal Counsel", levels: 5, xpPerLevel: 1100, xpToRankUp: 5500, levelUpBonus: "Negotiations", salaryRaisePercent: 12, color: "#3b82f6" },
          { name: "Senior Legal Counsel", levels: 5, xpPerLevel: 1600, xpToRankUp: 8000, levelUpBonus: "Corporate governance", salaryRaisePercent: 17, color: "#a855f7" },
          { name: "General Counsel", levels: 5, xpPerLevel: 2400, xpToRankUp: 0, levelUpBonus: "Executive leadership", salaryRaisePercent: 25, color: "#f59e0b" },
        ],
      },
      {
        name: "Compliance Officer",
        description: "Regulatory compliance and risk management",
        ranks: [
          { name: "Compliance Analyst", levels: 5, xpPerLevel: 450, xpToRankUp: 2250, levelUpBonus: "Audit support", salaryRaisePercent: 3, color: "#94a3b8" },
          { name: "Compliance Specialist", levels: 5, xpPerLevel: 700, xpToRankUp: 3500, levelUpBonus: "Policy writing", salaryRaisePercent: 6, color: "#22c55e" },
          { name: "Compliance Officer", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Regulatory liaison", salaryRaisePercent: 10, color: "#3b82f6" },
          { name: "Senior Compliance Officer", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Risk assessment", salaryRaisePercent: 14, color: "#a855f7" },
          { name: "Chief Compliance Officer", levels: 5, xpPerLevel: 2200, xpToRankUp: 0, levelUpBonus: "Executive leadership", salaryRaisePercent: 20, color: "#f59e0b" },
        ],
      },
    ],
  },
];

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
  const { currentUser } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<CareerTemplate | null>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<CareerTemplate | null>(null);
  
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

  const { data: templates = [], isLoading } = useQuery<CareerTemplate[]>({
    queryKey: ["/api/career-templates"],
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
      toast({ title: "Template Created", description: "Your career template has been saved." });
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
        createdBy: currentUser?.id || "own-1",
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
      toast({ title: "Template Updated", description: "Your career template has been updated." });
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
      { name: "Entry", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Recognition badge", salaryRaisePercent: 3, color: "#94a3b8" },
      { name: "Junior", levels: 5, xpPerLevel: 750, xpToRankUp: 3750, levelUpBonus: "Skill certificate", salaryRaisePercent: 5, color: "#22c55e" },
      { name: "Mid", levels: 5, xpPerLevel: 1000, xpToRankUp: 5000, levelUpBonus: "Project opportunity", salaryRaisePercent: 8, color: "#3b82f6" },
      { name: "Senior", levels: 5, xpPerLevel: 1500, xpToRankUp: 7500, levelUpBonus: "Mentorship role", salaryRaisePercent: 12, color: "#a855f7" },
      { name: "Lead", levels: 5, xpPerLevel: 2000, xpToRankUp: 0, levelUpBonus: "Executive training", salaryRaisePercent: 15, color: "#f59e0b" },
    ]);
  };

  const handleEditTemplate = (template: CareerTemplate) => {
    setEditingTemplateId(template.id);
    setNewTemplateName(template.name);
    setNewTemplateDesc(template.description || "");
    const ranks = Array.isArray(template.ranks) ? template.ranks as RankConfig[] : [];
    setNewTemplateRanks(ranks.length > 0 ? ranks : [
      { name: "Entry", levels: 5, xpPerLevel: 500, xpToRankUp: 2500, levelUpBonus: "Recognition badge", salaryRaisePercent: 3, color: "#94a3b8" },
    ]);
    setWizardStep(1);
    setIsCreateOpen(true);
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
        createdBy: currentUser?.id || "own-1",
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
      createdBy: currentUser?.id || "own-1",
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
      createdBy: currentUser?.id || "own-1",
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

      {/* Pre-Built Templates Section */}
      <Collapsible defaultOpen={true} className="space-y-4">
        <CollapsibleTrigger asChild>
          <div className="flex items-center gap-2 cursor-pointer hover-elevate p-2 -m-2 rounded-lg">
            <Sparkles className="h-5 w-5 text-amber-500" />
            <h2 className="text-lg font-semibold">Pre-Built Career Templates</h2>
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
                  <h2 className="text-lg font-semibold">Activated Templates</h2>
                  <Badge variant="secondary" className="ml-2">
                    {activatedTemplates.length} active
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Pre-built templates you've activated for your organization.
                </p>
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
      </>
      )}

      <AlertDialog open={!!templateToDelete} onOpenChange={(open) => !open && setTemplateToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Career Template</AlertDialogTitle>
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
    </div>
  );
}
