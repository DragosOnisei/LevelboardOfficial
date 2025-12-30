import { useState, useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Building2, Building, Home, Briefcase, CheckCircle2, 
  ChevronRight, ChevronLeft, X, Plus, Sparkles, Shield, Search, Info
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { allDepartmentSkillTrees } from "@shared/skill-tree-data";
import { PRE_BUILT_CAREER_TEMPLATES } from "@shared/career-templates-data";

const pathNameToTemplateName: Record<string, string> = {
  "Video Editing": "Video Editor",
  "Color Grading": "Colorist",
  "Audio Production": "Sound Designer",
  "Motion Graphics": "Motion Graphics Artist",
  "VFX": "VFX Artist",
  "Digital Marketing": "Digital Marketing Specialist",
  "Social Media": "Social Media Manager",
  "Content Strategy": "Content Strategist",
  "Brand Design": "Brand Designer",
  "Analytics": "Marketing Analyst",
  "Software Development": "Software Developer",
  "DevOps": "DevOps Engineer",
  "Cybersecurity": "Security Analyst",
  "Data Engineering": "Data Engineer",
  "Cloud Architecture": "Cloud Architect",
  "Financial Analysis": "Financial Analyst",
  "Accounting": "Accountant",
  "Tax Specialist": "Tax Specialist",
  "Audit": "Auditor",
  "Treasury": "Treasury Analyst",
  "Recruiting": "Recruiter",
  "Learning & Development": "L&D Specialist",
  "Compensation": "Compensation Analyst",
  "Employee Relations": "HR Business Partner",
  "HR Operations": "HR Operations Specialist",
};

function getTemplateRanksCount(pathName: string): number {
  const templateName = pathNameToTemplateName[pathName] || pathName;
  for (const category of PRE_BUILT_CAREER_TEMPLATES) {
    const template = category.templates.find(t => t.name === templateName);
    if (template) {
      return template.ranks.length;
    }
  }
  return 5;
}

const companyFormSchema = z.object({
  companyName: z.string().min(2, "Company name must be at least 2 characters"),
});

type CompanyFormValues = z.infer<typeof companyFormSchema>;

const departmentDescriptions: Record<string, string> = {
  "post-production": "Video editing, color grading, and audio production",
  "marketing": "Digital marketing, social media, and brand management",
  "it": "Software development, infrastructure, and cybersecurity",
  "finance": "Accounting, financial analysis, and budgeting",
  "hr": "Recruiting, learning & development, and employee relations",
  "sales": "Sales skills, CRM management, and account management",
  "support": "Customer service and technical support",
  "operations": "Process management, quality assurance, and logistics",
  "legal": "Contracts, compliance, intellectual property, and policy",
  "production": "Production planning, crew management, and scheduling",
};

const houseExamplesByDepartment: Record<string, string[]> = {
  "post-production": ["YouTube House", "UGC House", "Shorts House", "Reels House"],
  "marketing": ["Growth House", "Brand House", "Content House", "Social House"],
  "it": ["Frontend House", "Backend House", "DevOps House", "Security House"],
  "finance": ["Revenue House", "Growth House", "Treasury House", "Audit House"],
  "hr": ["Talent House", "Culture House", "Development House", "Benefits House"],
  "sales": ["Enterprise House", "SMB House", "Outbound House", "Inbound House"],
  "support": ["Technical House", "Success House", "Onboarding House", "Escalation House"],
  "operations": ["Process House", "Quality House", "Logistics House", "Efficiency House"],
  "legal": ["Contracts House", "Compliance House", "IP House", "Policy House"],
  "production": ["Planning House", "Crew House", "Equipment House", "Scheduling House"],
};

const TOTAL_STEPS = 6;

export default function OnboardingPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { refreshAuthUser } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [companyName, setCompanyName] = useState("");
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [selectedHouses, setSelectedHouses] = useState<string[]>([]);
  const [customHouseInput, setCustomHouseInput] = useState("");
  const [rewardPeriod, setRewardPeriod] = useState<"monthly" | "quarterly" | "yearly">("monthly");
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [masterPassword, setMasterPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: {
      companyName: "",
    },
  });

  const startOnboardingMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/onboarding/start");
      return response.json();
    },
  });

  const saveCompanyMutation = useMutation({
    mutationFn: async (data: { companyName: string }) => {
      const response = await apiRequest("PATCH", "/api/onboarding/company", data);
      return response.json();
    },
  });

  const completeOnboardingMutation = useMutation({
    mutationFn: async (data: { 
      careerPaths?: string[]; 
      masterPassword: string;
      departments?: string[];
      houses?: string[];
      rewardPeriod?: string;
    }) => {
      const response = await apiRequest("PATCH", "/api/onboarding/complete", data);
      return response.json();
    },
  });

  useEffect(() => {
    startOnboardingMutation.mutate();
  }, []);

  const allDepartments = useMemo(() => {
    const deptIds = ["post-production", "marketing", "it", "finance", "hr", "sales", "support", "operations", "legal", "production"];
    return deptIds.map(id => {
      const existing = allDepartmentSkillTrees.find(d => d.id === id);
      return {
        id,
        name: existing?.name || id.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
        description: departmentDescriptions[id] || "",
      };
    });
  }, []);

  const filteredDepartments = useMemo(() => {
    if (!departmentSearch.trim()) return allDepartments;
    const search = departmentSearch.toLowerCase();
    return allDepartments.filter(d => 
      d.name.toLowerCase().includes(search) || 
      d.description.toLowerCase().includes(search)
    );
  }, [allDepartments, departmentSearch]);

  const suggestedHouses = useMemo(() => {
    if (selectedDepartments.length === 0) return [];
    
    const houses: string[] = [];
    if (selectedDepartments.length === 1) {
      const deptHouses = houseExamplesByDepartment[selectedDepartments[0]] || [];
      houses.push(...deptHouses.slice(0, 4));
    } else if (selectedDepartments.length === 2) {
      selectedDepartments.forEach(deptId => {
        const deptHouses = houseExamplesByDepartment[deptId] || [];
        houses.push(...deptHouses.slice(0, 2));
      });
    } else {
      selectedDepartments.slice(0, 4).forEach(deptId => {
        const deptHouses = houseExamplesByDepartment[deptId] || [];
        if (deptHouses.length > 0) houses.push(deptHouses[0]);
      });
    }
    return houses;
  }, [selectedDepartments]);

  const filteredCareerPaths = useMemo(() => {
    if (selectedDepartments.length === 0) {
      return allDepartmentSkillTrees.flatMap(dept => 
        dept.paths.map(path => ({
          id: path.id,
          name: path.name,
          description: path.description,
          departmentName: dept.name,
          ranks: getTemplateRanksCount(path.name),
        }))
      );
    }
    
    return allDepartmentSkillTrees
      .filter(dept => selectedDepartments.includes(dept.id))
      .flatMap(dept => 
        dept.paths.map(path => ({
          id: path.id,
          name: path.name,
          description: path.description,
          departmentName: dept.name,
          ranks: getTemplateRanksCount(path.name),
        }))
      );
  }, [selectedDepartments]);

  const handleNext = async () => {
    if (currentStep === 1) {
      const isValid = await form.trigger();
      if (!isValid) return;
      
      const values = form.getValues();
      setCompanyName(values.companyName);
      
      try {
        await saveCompanyMutation.mutateAsync({ companyName: values.companyName });
      } catch {
        toast({
          title: "Error",
          description: "Failed to save company name. Please try again.",
          variant: "destructive",
        });
        return;
      }
    }

    if (currentStep === 5) {
      if (!masterPassword || masterPassword.length < 8) {
        toast({
          title: "Password Required",
          description: "Master password must be at least 8 characters.",
          variant: "destructive",
        });
        return;
      }
      if (masterPassword !== confirmPassword) {
        toast({
          title: "Passwords Don't Match",
          description: "Please make sure your passwords match.",
          variant: "destructive",
        });
        return;
      }
    }

    if (currentStep < TOTAL_STEPS) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    if (currentStep < TOTAL_STEPS) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleComplete = async () => {
    if (!masterPassword || masterPassword.length < 8) {
      toast({
        title: "Password Required",
        description: "Master password must be at least 8 characters.",
        variant: "destructive",
      });
      return;
    }
    if (masterPassword !== confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please make sure your passwords match.",
        variant: "destructive",
      });
      return;
    }
    try {
      await completeOnboardingMutation.mutateAsync({
        careerPaths: selectedPaths.length > 0 ? selectedPaths : undefined,
        masterPassword,
        departments: selectedDepartments.length > 0 ? selectedDepartments : undefined,
        houses: selectedHouses.length > 0 ? selectedHouses : undefined,
        rewardPeriod,
      });
      toast({
        title: "Welcome aboard!",
        description: "Your account is all set up. Let's get started!",
      });
      localStorage.setItem("levelboard_show_owner_tour", "true");
      window.location.href = "/";
    } catch {
      toast({
        title: "Error",
        description: "Failed to complete onboarding. Please try again.",
        variant: "destructive",
      });
    }
  };

  const toggleDepartment = (deptId: string) => {
    if (selectedDepartments.includes(deptId)) {
      setSelectedDepartments(selectedDepartments.filter(d => d !== deptId));
    } else {
      setSelectedDepartments([...selectedDepartments, deptId]);
    }
  };

  const toggleHouse = (house: string) => {
    if (selectedHouses.includes(house)) {
      setSelectedHouses(selectedHouses.filter(h => h !== house));
    } else {
      setSelectedHouses([...selectedHouses, house]);
    }
  };

  const addCustomHouse = () => {
    const house = customHouseInput.trim();
    if (house && !selectedHouses.includes(house)) {
      setSelectedHouses([...selectedHouses, house]);
      setCustomHouseInput("");
    }
  };

  const removeHouse = (house: string) => {
    setSelectedHouses(selectedHouses.filter(h => h !== house));
  };

  const toggleCareerPath = (pathId: string) => {
    if (selectedPaths.includes(pathId)) {
      setSelectedPaths(selectedPaths.filter(p => p !== pathId));
    } else {
      setSelectedPaths([...selectedPaths, pathId]);
    }
  };

  const progressPercentage = (currentStep / TOTAL_STEPS) * 100;

  const stepIcons = [Building2, Building, Home, Briefcase, Shield, CheckCircle2];
  const stepTitles = ["Company Name", "Departments", "Houses", "Career Paths", "Security", "Welcome"];

  const rewardPeriodLabel = rewardPeriod === "monthly" ? "Monthly" : rewardPeriod === "quarterly" ? "Quarterly" : "Yearly";

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground" data-testid="text-step-indicator">
              Step {currentStep} of {TOTAL_STEPS}
            </p>
            <div className="flex items-center gap-2">
              {stepIcons.map((Icon, index) => (
                <div
                  key={index}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                    index + 1 <= currentStep
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                  data-testid={`step-icon-${index + 1}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              ))}
            </div>
          </div>
          <Progress value={progressPercentage} className="h-2" data-testid="progress-onboarding" />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            {currentStep === 1 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="w-6 h-6 text-primary" />
                    What's your company name?
                  </CardTitle>
                  <CardDescription>
                    This will be used to personalize your workspace
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Form {...form}>
                    <form 
                      className="space-y-6"
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleNext();
                      }}
                    >
                      <FormField
                        control={form.control}
                        name="companyName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Company Name</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Enter your company name"
                                {...field}
                                data-testid="input-company-name"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </form>
                  </Form>
                </CardContent>
              </Card>
            )}

            {currentStep === 2 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Building className="w-6 h-6 text-primary" />
                    Select your departments
                  </CardTitle>
                  <CardDescription>
                    Choose the departments in your organization. This helps organize career paths and skill trees.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 flex items-start gap-2">
                    <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-muted-foreground">
                      Select at least one department to unlock career path templates. You can add more departments anytime from settings.
                    </p>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search departments..."
                      value={departmentSearch}
                      onChange={(e) => setDepartmentSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleNext();
                        }
                      }}
                      className="pl-10"
                      data-testid="input-department-search"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[320px] overflow-y-auto">
                    {filteredDepartments.map((dept) => (
                      <div
                        key={dept.id}
                        className={`p-4 rounded-lg border cursor-pointer transition-colors hover-elevate ${
                          selectedDepartments.includes(dept.id)
                            ? "border-primary bg-primary/5"
                            : "border-border"
                        }`}
                        onClick={() => toggleDepartment(dept.id)}
                        data-testid={`card-department-${dept.id}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-medium">{dept.name}</h4>
                            <p className="text-sm text-muted-foreground mt-1">
                              {dept.description}
                            </p>
                          </div>
                          {selectedDepartments.includes(dept.id) && (
                            <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {selectedDepartments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t">
                      <span className="text-sm text-muted-foreground">Selected:</span>
                      {selectedDepartments.map((deptId) => {
                        const dept = allDepartments.find(d => d.id === deptId);
                        return (
                          <Badge key={deptId} variant="secondary">
                            {dept?.name || deptId}
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {currentStep === 3 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Home className="w-6 h-6 text-primary" />
                    Set up your houses
                  </CardTitle>
                  <CardDescription>
                    Create houses for friendly competition among your team members
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 flex items-start gap-2">
                    <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-muted-foreground">
                      When employees earn points, they contribute to their house's total. Think of it like Harry Potter houses!
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Reward Period</label>
                    <Select value={rewardPeriod} onValueChange={(v: "monthly" | "quarterly" | "yearly") => setRewardPeriod(v)}>
                      <SelectTrigger data-testid="select-reward-period">
                        <SelectValue placeholder="Select reward period" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="yearly">Yearly</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      House points reset at the end of each {rewardPeriod.replace("ly", "")} period
                    </p>
                  </div>

                  {suggestedHouses.length > 0 && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Suggested houses based on your departments</label>
                      <div className="flex flex-wrap gap-2">
                        {suggestedHouses.map((house) => (
                          <Badge
                            key={house}
                            variant={selectedHouses.includes(house) ? "default" : "outline"}
                            className="cursor-pointer"
                            onClick={() => toggleHouse(house)}
                            data-testid={`badge-house-suggestion-${house.toLowerCase().replace(/\s/g, "-")}`}
                          >
                            {selectedHouses.includes(house) && <CheckCircle2 className="w-3 h-3 mr-1" />}
                            {house}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Add custom house</label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter house name..."
                        value={customHouseInput}
                        onChange={(e) => setCustomHouseInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomHouse();
                          }
                        }}
                        data-testid="input-custom-house"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={addCustomHouse}
                        data-testid="button-add-house"
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {selectedHouses.length > 0 && (
                    <div className="space-y-2 pt-2 border-t">
                      <label className="text-sm font-medium">Your houses ({selectedHouses.length})</label>
                      <div className="flex flex-wrap gap-2">
                        {selectedHouses.map((house) => (
                          <Badge
                            key={house}
                            variant="secondary"
                            className="flex items-center gap-1 pr-1"
                          >
                            {house}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5 ml-1"
                              onClick={() => removeHouse(house)}
                              data-testid={`button-remove-house-${house.toLowerCase().replace(/\s/g, "-")}`}
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedHouses.length === 0 && selectedDepartments.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Select departments in the previous step to see house suggestions, or add your own custom houses.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

            {currentStep === 4 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="w-6 h-6 text-primary" />
                    Choose career path templates
                  </CardTitle>
                  <CardDescription>
                    {selectedDepartments.length > 0 
                      ? `Showing career paths for your selected departments. You can customize these later.`
                      : `Select templates to get started quickly. You can customize these later.`
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[400px] overflow-y-auto">
                    {filteredCareerPaths.map((template) => (
                      <div
                        key={template.id}
                        className={`p-4 rounded-lg border cursor-pointer transition-colors hover-elevate ${
                          selectedPaths.includes(template.id)
                            ? "border-primary bg-primary/5"
                            : "border-border"
                        }`}
                        onClick={() => toggleCareerPath(template.id)}
                        data-testid={`card-career-path-${template.id}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-medium">{template.name}</h4>
                            <p className="text-sm text-muted-foreground mt-1">
                              {template.description}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <Badge variant="outline" className="text-xs">
                                {template.departmentName}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {template.ranks} ranks
                              </span>
                            </div>
                          </div>
                          {selectedPaths.includes(template.id) && (
                            <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {selectedPaths.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center mt-4">
                      Select templates above or skip to create your own later.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

            {currentStep === 5 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="w-6 h-6 text-primary" />
                    Set up your master password
                  </CardTitle>
                  <CardDescription>
                    This password will be required to delete your company or make critical changes.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Shield className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">You are a Level 2 Owner</p>
                        <p className="text-sm text-muted-foreground mt-1">
                          As the founding owner, you have the highest privileges. You can create other owners, but they will be Level 1 owners who cannot delete the company.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium" htmlFor="master-password">
                        Master Password
                      </label>
                      <Input
                        id="master-password"
                        type="password"
                        placeholder="Enter a strong password (min 8 characters)"
                        value={masterPassword}
                        onChange={(e) => setMasterPassword(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleNext();
                          }
                        }}
                        data-testid="input-master-password"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium" htmlFor="confirm-password">
                        Confirm Password
                      </label>
                      <Input
                        id="confirm-password"
                        type="password"
                        placeholder="Confirm your master password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleNext();
                          }
                        }}
                        data-testid="input-confirm-password"
                      />
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Keep this password safe. You will need it to perform critical account actions like deleting your company.
                  </p>
                </CardContent>
              </Card>
            )}

            {currentStep === 6 && (
              <Card>
                <CardHeader className="text-center">
                  <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-br from-primary to-chart-2 flex items-center justify-center mb-4">
                    <Sparkles className="w-8 h-8 text-primary-foreground" />
                  </div>
                  <CardTitle className="text-2xl">
                    Welcome to {companyName || "LevelBoard"}!
                  </CardTitle>
                  <CardDescription className="text-base">
                    Your workspace is ready. Let's start building your team's success.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Building2 className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">Company</p>
                        <p className="text-sm text-muted-foreground">
                          {companyName || "Not set"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Building className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">Departments</p>
                        <p className="text-sm text-muted-foreground">
                          {selectedDepartments.length > 0
                            ? `${selectedDepartments.length} department${selectedDepartments.length > 1 ? "s" : ""} selected`
                            : "No departments selected"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Home className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">Houses</p>
                        <p className="text-sm text-muted-foreground">
                          {selectedHouses.length > 0
                            ? `${selectedHouses.length} house${selectedHouses.length > 1 ? "s" : ""} (${rewardPeriodLabel} rewards)`
                            : "No houses configured"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Briefcase className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">Career Paths</p>
                        <p className="text-sm text-muted-foreground">
                          {selectedPaths.length > 0
                            ? `${selectedPaths.length} template${selectedPaths.length > 1 ? "s" : ""} selected`
                            : "No templates selected"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Shield className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">Security</p>
                        <p className="text-sm text-muted-foreground">
                          Master password configured
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-between gap-4 mt-6">
          <div>
            {currentStep > 1 && currentStep < 6 && (
              <Button
                variant="ghost"
                onClick={handleBack}
                data-testid="button-back"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {(currentStep === 2 || currentStep === 3 || currentStep === 4) && (
              <Button
                variant="ghost"
                onClick={handleSkip}
                data-testid="button-skip"
              >
                Skip for now
              </Button>
            )}

            {currentStep < 6 && (
              <Button
                onClick={handleNext}
                disabled={saveCompanyMutation.isPending}
                data-testid="button-next"
              >
                {saveCompanyMutation.isPending ? "Saving..." : "Continue"}
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}

            {currentStep === 6 && (
              <Button
                onClick={handleComplete}
                disabled={completeOnboardingMutation.isPending}
                className="bg-gradient-to-r from-primary to-chart-2"
                data-testid="button-complete"
              >
                {completeOnboardingMutation.isPending ? "Setting up..." : "Get Started"}
                <Sparkles className="w-4 h-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
