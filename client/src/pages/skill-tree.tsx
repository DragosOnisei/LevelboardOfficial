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

interface DepartmentSkillTrees {
  id: string;
  name: string;
  paths: SkillPath[];
}

const allDepartmentSkillTrees: DepartmentSkillTrees[] = [
  {
    id: "post-production",
    name: "Post-Production",
    paths: [
      {
        id: "editing", name: "Video Editing", description: "Master the art of video editing", icon: "film", color: "bg-blue-500", progress: 60,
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
        id: "color", name: "Color Grading", description: "Develop color grading expertise", icon: "palette", color: "bg-purple-500", progress: 40,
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
        id: "audio", name: "Audio Production", description: "Excel in audio mixing and design", icon: "music", color: "bg-green-500", progress: 20,
        nodes: [
          { id: "a1", name: "Audio Basics", description: "Understand audio fundamentals", xpRequired: 0, xpReward: 50, status: "completed", prerequisiteIds: [], tier: 1 },
          { id: "a2", name: "Noise Reduction", description: "Remove unwanted noise", xpRequired: 100, xpReward: 75, status: "available", prerequisiteIds: ["a1"], tier: 1 },
          { id: "a3", name: "EQ & Compression", description: "Master equalization and dynamics", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["a2"], tier: 2 },
          { id: "a4", name: "Sound Design", description: "Create custom sound effects", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["a3"], tier: 2 },
          { id: "a5", name: "Mixing", description: "Professional audio mixing", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["a4"], tier: 3 },
          { id: "a6", name: "Audio Master", description: "Complete audio mastery", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["a5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "marketing",
    name: "Marketing",
    paths: [
      {
        id: "digital", name: "Digital Marketing", description: "Master online marketing channels", icon: "globe", color: "bg-blue-500", progress: 0,
        nodes: [
          { id: "dm1", name: "SEO Fundamentals", description: "Learn search engine optimization basics", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "dm2", name: "Content Strategy", description: "Develop effective content plans", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["dm1"], tier: 1 },
          { id: "dm3", name: "PPC Advertising", description: "Run paid advertising campaigns", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["dm2"], tier: 2 },
          { id: "dm4", name: "Analytics Mastery", description: "Analyze marketing performance data", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["dm3"], tier: 2 },
          { id: "dm5", name: "Marketing Automation", description: "Automate marketing workflows", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["dm4"], tier: 3 },
          { id: "dm6", name: "Digital Strategist", description: "Lead digital marketing strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["dm5"], tier: 3 },
        ],
      },
      {
        id: "social", name: "Social Media", description: "Build social media expertise", icon: "share", color: "bg-pink-500", progress: 0,
        nodes: [
          { id: "sm1", name: "Platform Basics", description: "Understand major social platforms", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "sm2", name: "Content Creation", description: "Create engaging social content", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["sm1"], tier: 1 },
          { id: "sm3", name: "Community Management", description: "Build and engage communities", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["sm2"], tier: 2 },
          { id: "sm4", name: "Influencer Marketing", description: "Partner with influencers", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["sm3"], tier: 2 },
          { id: "sm5", name: "Viral Campaigns", description: "Create shareable campaigns", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["sm4"], tier: 3 },
          { id: "sm6", name: "Social Strategist", description: "Lead social media strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["sm5"], tier: 3 },
        ],
      },
      {
        id: "brand", name: "Brand Management", description: "Develop brand strategy skills", icon: "award", color: "bg-purple-500", progress: 0,
        nodes: [
          { id: "br1", name: "Brand Identity", description: "Understand brand fundamentals", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "br2", name: "Brand Guidelines", description: "Create and maintain brand standards", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["br1"], tier: 1 },
          { id: "br3", name: "Brand Positioning", description: "Position brands in the market", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["br2"], tier: 2 },
          { id: "br4", name: "Brand Storytelling", description: "Craft compelling brand narratives", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["br3"], tier: 2 },
          { id: "br5", name: "Brand Campaigns", description: "Lead major brand initiatives", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["br4"], tier: 3 },
          { id: "br6", name: "Brand Director", description: "Strategic brand leadership", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["br5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "it",
    name: "IT",
    paths: [
      {
        id: "dev", name: "Software Development", description: "Build software development skills", icon: "code", color: "bg-green-500", progress: 0,
        nodes: [
          { id: "dev1", name: "Programming Basics", description: "Learn fundamental programming", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "dev2", name: "Version Control", description: "Master Git and collaboration", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["dev1"], tier: 1 },
          { id: "dev3", name: "Database Design", description: "Design efficient databases", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["dev2"], tier: 2 },
          { id: "dev4", name: "API Development", description: "Build robust APIs", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["dev3"], tier: 2 },
          { id: "dev5", name: "System Architecture", description: "Design scalable systems", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["dev4"], tier: 3 },
          { id: "dev6", name: "Tech Lead", description: "Lead technical teams", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["dev5"], tier: 3 },
        ],
      },
      {
        id: "infra", name: "Infrastructure", description: "Master IT infrastructure", icon: "server", color: "bg-orange-500", progress: 0,
        nodes: [
          { id: "inf1", name: "Networking Basics", description: "Understand network fundamentals", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "inf2", name: "Server Administration", description: "Manage server environments", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["inf1"], tier: 1 },
          { id: "inf3", name: "Cloud Services", description: "Deploy cloud infrastructure", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["inf2"], tier: 2 },
          { id: "inf4", name: "DevOps Practices", description: "Implement CI/CD pipelines", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["inf3"], tier: 2 },
          { id: "inf5", name: "Infrastructure Security", description: "Secure IT infrastructure", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["inf4"], tier: 3 },
          { id: "inf6", name: "Infrastructure Architect", description: "Design enterprise infrastructure", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["inf5"], tier: 3 },
        ],
      },
      {
        id: "security", name: "Cybersecurity", description: "Develop security expertise", icon: "shield", color: "bg-red-500", progress: 0,
        nodes: [
          { id: "sec1", name: "Security Fundamentals", description: "Learn security principles", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "sec2", name: "Threat Assessment", description: "Identify security threats", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["sec1"], tier: 1 },
          { id: "sec3", name: "Penetration Testing", description: "Conduct security testing", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["sec2"], tier: 2 },
          { id: "sec4", name: "Incident Response", description: "Handle security incidents", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["sec3"], tier: 2 },
          { id: "sec5", name: "Security Architecture", description: "Design secure systems", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["sec4"], tier: 3 },
          { id: "sec6", name: "Security Director", description: "Lead security strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["sec5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "finance",
    name: "Finance",
    paths: [
      {
        id: "accounting", name: "Accounting", description: "Master financial accounting", icon: "calculator", color: "bg-emerald-500", progress: 0,
        nodes: [
          { id: "acc1", name: "Bookkeeping Basics", description: "Learn fundamental bookkeeping", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "acc2", name: "Financial Statements", description: "Prepare financial reports", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["acc1"], tier: 1 },
          { id: "acc3", name: "Cost Accounting", description: "Analyze costs and margins", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["acc2"], tier: 2 },
          { id: "acc4", name: "Tax Compliance", description: "Manage tax obligations", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["acc3"], tier: 2 },
          { id: "acc5", name: "Audit Preparation", description: "Prepare for financial audits", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["acc4"], tier: 3 },
          { id: "acc6", name: "Controller", description: "Lead accounting operations", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["acc5"], tier: 3 },
        ],
      },
      {
        id: "analysis", name: "Financial Analysis", description: "Develop analytical expertise", icon: "trending-up", color: "bg-blue-500", progress: 0,
        nodes: [
          { id: "fa1", name: "Data Analysis", description: "Analyze financial data", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "fa2", name: "Financial Modeling", description: "Build financial models", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["fa1"], tier: 1 },
          { id: "fa3", name: "Forecasting", description: "Predict financial outcomes", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["fa2"], tier: 2 },
          { id: "fa4", name: "Valuation", description: "Value businesses and assets", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["fa3"], tier: 2 },
          { id: "fa5", name: "Strategic Finance", description: "Drive strategic decisions", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["fa4"], tier: 3 },
          { id: "fa6", name: "Finance Director", description: "Lead financial strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["fa5"], tier: 3 },
        ],
      },
      {
        id: "budgeting", name: "Budgeting", description: "Master budget management", icon: "pie-chart", color: "bg-violet-500", progress: 0,
        nodes: [
          { id: "bud1", name: "Budget Basics", description: "Understand budgeting principles", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "bud2", name: "Budget Creation", description: "Develop departmental budgets", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["bud1"], tier: 1 },
          { id: "bud3", name: "Variance Analysis", description: "Analyze budget variances", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["bud2"], tier: 2 },
          { id: "bud4", name: "Cost Optimization", description: "Optimize spending efficiency", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["bud3"], tier: 2 },
          { id: "bud5", name: "Capital Planning", description: "Plan capital expenditures", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["bud4"], tier: 3 },
          { id: "bud6", name: "Budget Director", description: "Lead enterprise budgeting", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["bud5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "hr",
    name: "HR",
    paths: [
      {
        id: "recruiting", name: "Recruiting", description: "Master talent acquisition", icon: "users", color: "bg-teal-500", progress: 0,
        nodes: [
          { id: "rec1", name: "Sourcing Basics", description: "Find qualified candidates", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "rec2", name: "Interview Skills", description: "Conduct effective interviews", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["rec1"], tier: 1 },
          { id: "rec3", name: "Employer Branding", description: "Build employer brand", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["rec2"], tier: 2 },
          { id: "rec4", name: "Talent Pipeline", description: "Build talent pipelines", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["rec3"], tier: 2 },
          { id: "rec5", name: "Executive Search", description: "Recruit senior leaders", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["rec4"], tier: 3 },
          { id: "rec6", name: "Talent Director", description: "Lead talent strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["rec5"], tier: 3 },
        ],
      },
      {
        id: "development", name: "Learning & Development", description: "Build training expertise", icon: "graduation-cap", color: "bg-amber-500", progress: 0,
        nodes: [
          { id: "ld1", name: "Training Basics", description: "Design basic training", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "ld2", name: "Curriculum Design", description: "Create learning curricula", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["ld1"], tier: 1 },
          { id: "ld3", name: "E-Learning", description: "Develop digital learning", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["ld2"], tier: 2 },
          { id: "ld4", name: "Leadership Development", description: "Develop future leaders", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["ld3"], tier: 2 },
          { id: "ld5", name: "Learning Analytics", description: "Measure learning impact", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["ld4"], tier: 3 },
          { id: "ld6", name: "L&D Director", description: "Lead learning strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["ld5"], tier: 3 },
        ],
      },
      {
        id: "relations", name: "Employee Relations", description: "Master people management", icon: "heart", color: "bg-rose-500", progress: 0,
        nodes: [
          { id: "er1", name: "HR Policies", description: "Understand HR policies", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "er2", name: "Conflict Resolution", description: "Resolve workplace conflicts", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["er1"], tier: 1 },
          { id: "er3", name: "Performance Management", description: "Manage employee performance", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["er2"], tier: 2 },
          { id: "er4", name: "Employee Engagement", description: "Drive engagement initiatives", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["er3"], tier: 2 },
          { id: "er5", name: "Culture Building", description: "Shape company culture", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["er4"], tier: 3 },
          { id: "er6", name: "HR Director", description: "Lead HR strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["er5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "sales",
    name: "Sales",
    paths: [
      {
        id: "selling", name: "Sales Skills", description: "Master the art of selling", icon: "dollar-sign", color: "bg-green-500", progress: 0,
        nodes: [
          { id: "sl1", name: "Prospecting", description: "Find potential customers", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "sl2", name: "Discovery Calls", description: "Uncover customer needs", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["sl1"], tier: 1 },
          { id: "sl3", name: "Presentations", description: "Deliver compelling pitches", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["sl2"], tier: 2 },
          { id: "sl4", name: "Negotiation", description: "Close deals effectively", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["sl3"], tier: 2 },
          { id: "sl5", name: "Enterprise Sales", description: "Manage complex sales cycles", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["sl4"], tier: 3 },
          { id: "sl6", name: "Sales Director", description: "Lead sales teams", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["sl5"], tier: 3 },
        ],
      },
      {
        id: "crm", name: "CRM & Pipeline", description: "Master sales operations", icon: "database", color: "bg-blue-500", progress: 0,
        nodes: [
          { id: "crm1", name: "CRM Basics", description: "Learn CRM fundamentals", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "crm2", name: "Pipeline Management", description: "Manage sales pipeline", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["crm1"], tier: 1 },
          { id: "crm3", name: "Sales Forecasting", description: "Predict sales outcomes", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["crm2"], tier: 2 },
          { id: "crm4", name: "Sales Analytics", description: "Analyze sales data", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["crm3"], tier: 2 },
          { id: "crm5", name: "Sales Automation", description: "Automate sales processes", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["crm4"], tier: 3 },
          { id: "crm6", name: "RevOps Leader", description: "Lead revenue operations", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["crm5"], tier: 3 },
        ],
      },
      {
        id: "accounts", name: "Account Management", description: "Build client relationships", icon: "briefcase", color: "bg-purple-500", progress: 0,
        nodes: [
          { id: "am1", name: "Client Onboarding", description: "Onboard new clients", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "am2", name: "Relationship Building", description: "Build strong relationships", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["am1"], tier: 1 },
          { id: "am3", name: "Upselling", description: "Expand client accounts", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["am2"], tier: 2 },
          { id: "am4", name: "Retention Strategy", description: "Reduce client churn", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["am3"], tier: 2 },
          { id: "am5", name: "Strategic Accounts", description: "Manage key accounts", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["am4"], tier: 3 },
          { id: "am6", name: "VP of Accounts", description: "Lead account strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["am5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "support",
    name: "Support",
    paths: [
      {
        id: "customer", name: "Customer Service", description: "Master customer support", icon: "headphones", color: "bg-blue-500", progress: 0,
        nodes: [
          { id: "cs1", name: "Communication Basics", description: "Learn effective communication", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "cs2", name: "Issue Resolution", description: "Solve customer problems", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["cs1"], tier: 1 },
          { id: "cs3", name: "Product Expertise", description: "Master product knowledge", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["cs2"], tier: 2 },
          { id: "cs4", name: "Escalation Handling", description: "Handle complex escalations", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["cs3"], tier: 2 },
          { id: "cs5", name: "Team Leadership", description: "Lead support teams", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["cs4"], tier: 3 },
          { id: "cs6", name: "Support Director", description: "Lead support strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["cs5"], tier: 3 },
        ],
      },
      {
        id: "technical", name: "Technical Support", description: "Build technical expertise", icon: "wrench", color: "bg-orange-500", progress: 0,
        nodes: [
          { id: "ts1", name: "Troubleshooting", description: "Diagnose technical issues", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "ts2", name: "System Knowledge", description: "Understand system architecture", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["ts1"], tier: 1 },
          { id: "ts3", name: "Remote Support", description: "Provide remote assistance", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["ts2"], tier: 2 },
          { id: "ts4", name: "Advanced Diagnostics", description: "Solve complex issues", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["ts3"], tier: 2 },
          { id: "ts5", name: "Support Engineering", description: "Bridge support and engineering", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["ts4"], tier: 3 },
          { id: "ts6", name: "Tech Support Lead", description: "Lead technical support", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["ts5"], tier: 3 },
        ],
      },
      {
        id: "success", name: "Customer Success", description: "Drive customer outcomes", icon: "trophy", color: "bg-green-500", progress: 0,
        nodes: [
          { id: "su1", name: "Success Fundamentals", description: "Understand customer success", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "su2", name: "Onboarding Excellence", description: "Master customer onboarding", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["su1"], tier: 1 },
          { id: "su3", name: "Health Monitoring", description: "Track customer health", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["su2"], tier: 2 },
          { id: "su4", name: "Expansion Strategy", description: "Drive account expansion", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["su3"], tier: 2 },
          { id: "su5", name: "Advocacy Programs", description: "Build customer advocates", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["su4"], tier: 3 },
          { id: "su6", name: "CS Director", description: "Lead customer success", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["su5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "operations",
    name: "Operations",
    paths: [
      {
        id: "process", name: "Process Management", description: "Optimize business processes", icon: "settings", color: "bg-gray-500", progress: 0,
        nodes: [
          { id: "pm1", name: "Process Mapping", description: "Document business processes", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "pm2", name: "Process Analysis", description: "Analyze process efficiency", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["pm1"], tier: 1 },
          { id: "pm3", name: "Lean Methods", description: "Apply lean principles", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["pm2"], tier: 2 },
          { id: "pm4", name: "Six Sigma", description: "Reduce process variation", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["pm3"], tier: 2 },
          { id: "pm5", name: "Automation Strategy", description: "Automate operations", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["pm4"], tier: 3 },
          { id: "pm6", name: "Operations Director", description: "Lead operations strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["pm5"], tier: 3 },
        ],
      },
      {
        id: "supply", name: "Supply Chain", description: "Master supply chain management", icon: "truck", color: "bg-indigo-500", progress: 0,
        nodes: [
          { id: "sc1", name: "Inventory Basics", description: "Manage inventory levels", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "sc2", name: "Vendor Management", description: "Manage supplier relationships", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["sc1"], tier: 1 },
          { id: "sc3", name: "Logistics", description: "Optimize transportation", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["sc2"], tier: 2 },
          { id: "sc4", name: "Demand Planning", description: "Forecast demand accurately", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["sc3"], tier: 2 },
          { id: "sc5", name: "Global Supply Chain", description: "Manage international supply", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["sc4"], tier: 3 },
          { id: "sc6", name: "Supply Chain VP", description: "Lead supply chain strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["sc5"], tier: 3 },
        ],
      },
      {
        id: "quality", name: "Quality Assurance", description: "Ensure quality standards", icon: "check-circle", color: "bg-emerald-500", progress: 0,
        nodes: [
          { id: "qa1", name: "Quality Basics", description: "Understand quality principles", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "qa2", name: "Testing Methods", description: "Apply testing methodologies", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["qa1"], tier: 1 },
          { id: "qa3", name: "Quality Metrics", description: "Measure quality performance", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["qa2"], tier: 2 },
          { id: "qa4", name: "ISO Standards", description: "Implement quality standards", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["qa3"], tier: 2 },
          { id: "qa5", name: "Quality Systems", description: "Design quality systems", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["qa4"], tier: 3 },
          { id: "qa6", name: "Quality Director", description: "Lead quality strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["qa5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "legal",
    name: "Legal",
    paths: [
      {
        id: "contracts", name: "Contract Management", description: "Master contract law", icon: "file-text", color: "bg-slate-500", progress: 0,
        nodes: [
          { id: "cn1", name: "Contract Basics", description: "Understand contract law", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "cn2", name: "Contract Drafting", description: "Draft legal agreements", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["cn1"], tier: 1 },
          { id: "cn3", name: "Negotiation", description: "Negotiate contract terms", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["cn2"], tier: 2 },
          { id: "cn4", name: "Risk Assessment", description: "Assess contractual risks", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["cn3"], tier: 2 },
          { id: "cn5", name: "Complex Agreements", description: "Handle complex contracts", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["cn4"], tier: 3 },
          { id: "cn6", name: "Contracts Director", description: "Lead contract strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["cn5"], tier: 3 },
        ],
      },
      {
        id: "compliance", name: "Compliance", description: "Ensure regulatory compliance", icon: "shield", color: "bg-amber-500", progress: 0,
        nodes: [
          { id: "cp1", name: "Regulatory Basics", description: "Understand regulations", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "cp2", name: "Policy Development", description: "Create compliance policies", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["cp1"], tier: 1 },
          { id: "cp3", name: "Auditing", description: "Conduct compliance audits", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["cp2"], tier: 2 },
          { id: "cp4", name: "Risk Management", description: "Manage compliance risks", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["cp3"], tier: 2 },
          { id: "cp5", name: "Regulatory Strategy", description: "Navigate complex regulations", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["cp4"], tier: 3 },
          { id: "cp6", name: "Compliance Director", description: "Lead compliance strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["cp5"], tier: 3 },
        ],
      },
      {
        id: "ip", name: "Intellectual Property", description: "Protect intellectual assets", icon: "lock", color: "bg-purple-500", progress: 0,
        nodes: [
          { id: "ip1", name: "IP Fundamentals", description: "Understand IP law basics", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "ip2", name: "Trademark Management", description: "Manage trademarks", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["ip1"], tier: 1 },
          { id: "ip3", name: "Patent Strategy", description: "Develop patent portfolio", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["ip2"], tier: 2 },
          { id: "ip4", name: "IP Litigation", description: "Handle IP disputes", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["ip3"], tier: 2 },
          { id: "ip5", name: "Licensing", description: "Negotiate IP licenses", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["ip4"], tier: 3 },
          { id: "ip6", name: "IP Director", description: "Lead IP strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["ip5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "production",
    name: "Production",
    paths: [
      {
        id: "planning", name: "Production Planning", description: "Master production scheduling", icon: "calendar", color: "bg-blue-500", progress: 0,
        nodes: [
          { id: "pp1", name: "Scheduling Basics", description: "Learn production scheduling", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "pp2", name: "Resource Allocation", description: "Optimize resource use", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["pp1"], tier: 1 },
          { id: "pp3", name: "Capacity Planning", description: "Plan production capacity", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["pp2"], tier: 2 },
          { id: "pp4", name: "Just-in-Time", description: "Implement JIT production", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["pp3"], tier: 2 },
          { id: "pp5", name: "Advanced Planning", description: "Use APS systems", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["pp4"], tier: 3 },
          { id: "pp6", name: "Production Director", description: "Lead production strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["pp5"], tier: 3 },
        ],
      },
      {
        id: "crew", name: "Crew Management", description: "Lead production teams", icon: "users", color: "bg-orange-500", progress: 0,
        nodes: [
          { id: "cm1", name: "Team Coordination", description: "Coordinate crew activities", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "cm2", name: "Safety Management", description: "Ensure workplace safety", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["cm1"], tier: 1 },
          { id: "cm3", name: "Shift Management", description: "Manage production shifts", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["cm2"], tier: 2 },
          { id: "cm4", name: "Performance Tracking", description: "Track crew performance", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["cm3"], tier: 2 },
          { id: "cm5", name: "Union Relations", description: "Manage labor relations", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["cm4"], tier: 3 },
          { id: "cm6", name: "Crew Director", description: "Lead crew operations", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["cm5"], tier: 3 },
        ],
      },
      {
        id: "equipment", name: "Equipment & Logistics", description: "Manage production assets", icon: "truck", color: "bg-green-500", progress: 0,
        nodes: [
          { id: "eq1", name: "Equipment Basics", description: "Understand equipment needs", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "eq2", name: "Maintenance", description: "Plan equipment maintenance", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["eq1"], tier: 1 },
          { id: "eq3", name: "Asset Tracking", description: "Track production assets", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["eq2"], tier: 2 },
          { id: "eq4", name: "Procurement", description: "Procure equipment efficiently", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["eq3"], tier: 2 },
          { id: "eq5", name: "Facility Management", description: "Manage production facilities", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["eq4"], tier: 3 },
          { id: "eq6", name: "Logistics Director", description: "Lead equipment strategy", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["eq5"], tier: 3 },
        ],
      },
    ],
  },
  {
    id: "pre-production",
    name: "Pre-Production",
    paths: [
      {
        id: "scripting", name: "Script Development", description: "Master script development", icon: "file-text", color: "bg-violet-500", progress: 0,
        nodes: [
          { id: "scr1", name: "Script Analysis", description: "Analyze scripts effectively", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "scr2", name: "Story Structure", description: "Understand story structure", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["scr1"], tier: 1 },
          { id: "scr3", name: "Script Breakdown", description: "Break down production needs", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["scr2"], tier: 2 },
          { id: "scr4", name: "Revision Management", description: "Manage script revisions", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["scr3"], tier: 2 },
          { id: "scr5", name: "Development Executive", description: "Lead script development", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["scr4"], tier: 3 },
          { id: "scr6", name: "Development Head", description: "Head of development", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["scr5"], tier: 3 },
        ],
      },
      {
        id: "casting", name: "Casting", description: "Master the casting process", icon: "users", color: "bg-pink-500", progress: 0,
        nodes: [
          { id: "ca1", name: "Casting Basics", description: "Understand casting process", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "ca2", name: "Audition Management", description: "Run effective auditions", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["ca1"], tier: 1 },
          { id: "ca3", name: "Talent Evaluation", description: "Evaluate talent effectively", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["ca2"], tier: 2 },
          { id: "ca4", name: "Contract Negotiation", description: "Negotiate talent contracts", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["ca3"], tier: 2 },
          { id: "ca5", name: "Casting Strategy", description: "Develop casting strategies", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["ca4"], tier: 3 },
          { id: "ca6", name: "Casting Director", description: "Lead casting department", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["ca5"], tier: 3 },
        ],
      },
      {
        id: "location", name: "Location Scouting", description: "Find perfect locations", icon: "map-pin", color: "bg-teal-500", progress: 0,
        nodes: [
          { id: "lo1", name: "Location Research", description: "Research potential locations", xpRequired: 0, xpReward: 50, status: "available", prerequisiteIds: [], tier: 1 },
          { id: "lo2", name: "Site Evaluation", description: "Evaluate location suitability", xpRequired: 100, xpReward: 75, status: "locked", prerequisiteIds: ["lo1"], tier: 1 },
          { id: "lo3", name: "Permit Management", description: "Manage location permits", xpRequired: 200, xpReward: 100, status: "locked", prerequisiteIds: ["lo2"], tier: 2 },
          { id: "lo4", name: "Logistics Planning", description: "Plan location logistics", xpRequired: 400, xpReward: 150, status: "locked", prerequisiteIds: ["lo3"], tier: 2 },
          { id: "lo5", name: "Location Management", description: "Manage location operations", xpRequired: 600, xpReward: 200, status: "locked", prerequisiteIds: ["lo4"], tier: 3 },
          { id: "lo6", name: "Location Director", description: "Lead location department", xpRequired: 1000, xpReward: 300, status: "locked", prerequisiteIds: ["lo5"], tier: 3 },
        ],
      },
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
