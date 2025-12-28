import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Building2, Users, Briefcase, CheckCircle2, 
  ChevronRight, ChevronLeft, X, Plus, Sparkles, Shield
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
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";

const companyFormSchema = z.object({
  companyName: z.string().min(2, "Company name must be at least 2 characters"),
});

type CompanyFormValues = z.infer<typeof companyFormSchema>;

const careerPathTemplates = [
  {
    id: "software-engineering",
    name: "Software Engineering",
    description: "From junior developer to tech lead and beyond",
    icon: "code",
    levels: 6,
  },
  {
    id: "product-management",
    name: "Product Management",
    description: "Build products that customers love",
    icon: "briefcase",
    levels: 5,
  },
  {
    id: "design",
    name: "Design",
    description: "UI/UX design career progression",
    icon: "palette",
    levels: 5,
  },
  {
    id: "sales",
    name: "Sales",
    description: "From SDR to VP of Sales",
    icon: "trending-up",
    levels: 6,
  },
  {
    id: "marketing",
    name: "Marketing",
    description: "Growth, content, and brand marketing paths",
    icon: "megaphone",
    levels: 5,
  },
  {
    id: "customer-success",
    name: "Customer Success",
    description: "Help customers achieve their goals",
    icon: "heart",
    levels: 4,
  },
];

const TOTAL_STEPS = 5;

export default function OnboardingPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { refreshAuthUser } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [companyName, setCompanyName] = useState("");
  const [inviteEmails, setInviteEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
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

  const inviteStaffMutation = useMutation({
    mutationFn: async (data: { emails: string[] }) => {
      const response = await apiRequest("POST", "/api/onboarding/invite", data);
      return response.json();
    },
  });

  const completeOnboardingMutation = useMutation({
    mutationFn: async (data: { careerPaths?: string[]; masterPassword: string }) => {
      const response = await apiRequest("PATCH", "/api/onboarding/complete", data);
      return response.json();
    },
  });

  useEffect(() => {
    startOnboardingMutation.mutate();
  }, []);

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

    if (currentStep === 2 && inviteEmails.length > 0) {
      try {
        await inviteStaffMutation.mutateAsync({ emails: inviteEmails });
      } catch {
        toast({
          title: "Error",
          description: "Failed to send invitations. You can try again later.",
          variant: "destructive",
        });
      }
    }

    if (currentStep === 4) {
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
      });
      toast({
        title: "Welcome aboard!",
        description: "Your account is all set up. Let's get started!",
      });
      // Force full page reload to ensure fresh auth state
      window.location.href = "/";
    } catch {
      toast({
        title: "Error",
        description: "Failed to complete onboarding. Please try again.",
        variant: "destructive",
      });
    }
  };

  const addEmail = () => {
    const email = emailInput.trim();
    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !inviteEmails.includes(email)) {
      setInviteEmails([...inviteEmails, email]);
      setEmailInput("");
    }
  };

  const removeEmail = (email: string) => {
    setInviteEmails(inviteEmails.filter(e => e !== email));
  };

  const toggleCareerPath = (pathId: string) => {
    if (selectedPaths.includes(pathId)) {
      setSelectedPaths(selectedPaths.filter(p => p !== pathId));
    } else {
      setSelectedPaths([...selectedPaths, pathId]);
    }
  };

  const progressPercentage = (currentStep / TOTAL_STEPS) * 100;

  const stepIcons = [Building2, Users, Briefcase, Shield, CheckCircle2];
  const stepTitles = ["Company Name", "Invite Staff", "Career Paths", "Security", "Welcome"];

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
                    <form className="space-y-6">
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
                    <Users className="w-6 h-6 text-primary" />
                    Invite your team
                  </CardTitle>
                  <CardDescription>
                    Add team members by email. You can always do this later.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      placeholder="colleague@company.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addEmail();
                        }
                      }}
                      data-testid="input-invite-email"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={addEmail}
                      data-testid="button-add-email"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>

                  {inviteEmails.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {inviteEmails.map((email) => (
                        <Badge
                          key={email}
                          variant="secondary"
                          className="flex items-center gap-1 pr-1"
                        >
                          {email}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 ml-1"
                            onClick={() => removeEmail(email)}
                            data-testid={`button-remove-email-${email}`}
                          >
                            <X className="w-3 h-3" />
                          </Button>
                        </Badge>
                      ))}
                    </div>
                  )}

                  {inviteEmails.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No invitations added yet. Add emails above or skip this step.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

            {currentStep === 3 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="w-6 h-6 text-primary" />
                    Choose career path templates
                  </CardTitle>
                  <CardDescription>
                    Select templates to get started quickly. You can customize these later.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {careerPathTemplates.map((template) => (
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
                            <p className="text-xs text-muted-foreground mt-2">
                              {template.levels} levels
                            </p>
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

            {currentStep === 4 && (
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

            {currentStep === 5 && (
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
                        <Users className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">Invitations</p>
                        <p className="text-sm text-muted-foreground">
                          {inviteEmails.length > 0
                            ? `${inviteEmails.length} team member${inviteEmails.length > 1 ? "s" : ""} invited`
                            : "No invitations sent"}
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
            {currentStep > 1 && currentStep < 5 && (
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
            {(currentStep === 2 || currentStep === 3) && (
              <Button
                variant="ghost"
                onClick={handleSkip}
                data-testid="button-skip"
              >
                Skip for now
              </Button>
            )}

            {currentStep < 5 && (
              <Button
                onClick={handleNext}
                disabled={saveCompanyMutation.isPending}
                data-testid="button-next"
              >
                {saveCompanyMutation.isPending ? "Saving..." : "Next"}
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}

            {currentStep === 5 && (
              <Button
                onClick={handleComplete}
                disabled={completeOnboardingMutation.isPending}
                data-testid="button-complete"
              >
                {completeOnboardingMutation.isPending ? "Setting up..." : "Get Started"}
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
