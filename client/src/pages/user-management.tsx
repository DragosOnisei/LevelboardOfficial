import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { 
  Shield, Search, Filter, Mail, Key, Users, Briefcase,
  UserPlus, UserCheck, UserX, UserMinus, RotateCcw,
  ChevronRight, ChevronLeft, Copy, Check, Loader2, Link2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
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
  DialogTrigger,
} from "@/components/ui/dialog";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { Textarea } from "@/components/ui/textarea";
import type { User, Department, House, CareerTemplate } from "@shared/schema";
import { CORPORATE_TITLES, ROLE_TIERS, type RoleTier } from "@shared/schema";

const inviteFormSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  departmentId: z.string().min(1, "Please select a department"),
  houseId: z.string().min(1, "Please select a house"),
  careerPathId: z.string().min(1, "Please select a career path"),
});

type InviteFormData = z.infer<typeof inviteFormSchema>;

function InviteEmployeeWizard({ 
  open, 
  onOpenChange 
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const form = useForm<InviteFormData>({
    resolver: zodResolver(inviteFormSchema),
    defaultValues: {
      email: "",
      departmentId: "",
      houseId: "",
      careerPathId: "",
    },
  });

  const { data: departments = [], isLoading: loadingDepartments } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
    enabled: open,
  });

  const { data: houses = [], isLoading: loadingHouses } = useQuery<House[]>({
    queryKey: ["/api/houses"],
    enabled: open,
  });

  const { data: careerTemplates = [], isLoading: loadingCareerTemplates } = useQuery<CareerTemplate[]>({
    queryKey: ["/api/career-templates"],
    enabled: open,
  });

  const activeCareerTemplates = careerTemplates.filter(t => t.status === "active");

  const createInvitationMutation = useMutation({
    mutationFn: async (data: InviteFormData) => {
      const response = await apiRequest("POST", "/api/invitations", data);
      return response.json();
    },
    onSuccess: (data) => {
      setGeneratedUrl(data.invitationUrl);
      queryClient.invalidateQueries({ queryKey: ["/api/invitations"] });
      toast({
        title: "Invitation Created",
        description: "The invitation link has been generated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Create Invitation",
        description: error.message || "An error occurred while creating the invitation.",
        variant: "destructive",
      });
    },
  });

  const handleNext = async () => {
    if (step === 1) {
      const isValid = await form.trigger("email");
      if (isValid) {
        setStep(2);
      }
    } else if (step === 2) {
      const isValid = await form.trigger(["departmentId", "houseId", "careerPathId"]);
      if (isValid) {
        setStep(3);
      }
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleGenerateLink = () => {
    const values = form.getValues();
    createInvitationMutation.mutate(values);
  };

  const handleCopyLink = async () => {
    if (generatedUrl) {
      try {
        await navigator.clipboard.writeText(generatedUrl);
        setCopied(true);
        toast({
          title: "Link Copied",
          description: "The invitation link has been copied to your clipboard.",
        });
        setTimeout(() => setCopied(false), 2000);
      } catch {
        toast({
          title: "Copy Failed",
          description: "Failed to copy the link. Please copy it manually.",
          variant: "destructive",
        });
      }
    }
  };

  const handleCreateAnother = () => {
    form.reset();
    setStep(1);
    setGeneratedUrl(null);
    setCopied(false);
    createInvitationMutation.reset();
  };

  const handleClose = () => {
    form.reset();
    setStep(1);
    setGeneratedUrl(null);
    setCopied(false);
    createInvitationMutation.reset();
    onOpenChange(false);
  };

  const getDepartmentName = (id: string) => departments.find(d => d.id === id)?.name || id;
  const getHouseName = (id: string) => houses.find(h => h.id === id)?.name || id;
  const getCareerPathName = (id: string) => careerTemplates.find(c => c.id === id)?.name || id;

  const isLoadingData = loadingDepartments || loadingHouses || loadingCareerTemplates;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]" aria-describedby="invite-wizard-description">
        <DialogHeader>
          <DialogTitle>Invite New Employee</DialogTitle>
          <DialogDescription id="invite-wizard-description">
            {step === 1 && "Enter the email address for the new team member."}
            {step === 2 && "Select department, house, and career path assignments."}
            {step === 3 && (generatedUrl ? "Share this invitation link with the new employee." : "Review the details and generate the invitation link.")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-2 py-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                s === step
                  ? "bg-primary text-primary-foreground"
                  : s < step
                  ? "bg-primary/20 text-primary"
                  : "bg-muted text-muted-foreground"
              }`}
              data-testid={`wizard-step-indicator-${s}`}
            >
              {s < step ? <Check className="h-4 w-4" /> : s}
            </div>
          ))}
        </div>

        <Form {...form}>
          <form className="space-y-4 py-4">
            {step === 1 && (
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Address</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="employee@company.com"
                        data-testid="input-invite-email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {step === 2 && (
              <>
                {isLoadingData ? (
                  <div className="space-y-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : (
                  <>
                    <FormField
                      control={form.control}
                      name="departmentId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Department</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-department">
                                <SelectValue placeholder="Select a department" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {departments.map((dept) => (
                                <SelectItem 
                                  key={dept.id} 
                                  value={dept.id}
                                  data-testid={`select-department-option-${dept.id}`}
                                >
                                  {dept.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="houseId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>House</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-house">
                                <SelectValue placeholder="Select a house" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {houses.map((house) => (
                                <SelectItem 
                                  key={house.id} 
                                  value={house.id}
                                  data-testid={`select-house-option-${house.id}`}
                                >
                                  {house.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="careerPathId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Career Path</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-career-path">
                                <SelectValue placeholder="Select a career path" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {activeCareerTemplates.map((template) => (
                                <SelectItem 
                                  key={template.id} 
                                  value={template.id}
                                  data-testid={`select-career-path-option-${template.id}`}
                                >
                                  {template.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}
              </>
            )}

            {step === 3 && (
              <div className="space-y-4">
                {!generatedUrl ? (
                  <div className="space-y-3">
                    <div className="rounded-lg border p-4 space-y-3">
                      <h4 className="font-medium text-sm text-muted-foreground">Summary</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Email:</span>
                          <span className="font-medium" data-testid="summary-email">{form.getValues("email")}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Department:</span>
                          <span className="font-medium" data-testid="summary-department">{getDepartmentName(form.getValues("departmentId"))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">House:</span>
                          <span className="font-medium" data-testid="summary-house">{getHouseName(form.getValues("houseId"))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Career Path:</span>
                          <span className="font-medium" data-testid="summary-career-path">{getCareerPathName(form.getValues("careerPathId"))}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-green-600">
                      <Check className="h-5 w-5" />
                      <span className="font-medium">Invitation link generated successfully!</span>
                    </div>
                    <div className="rounded-lg border p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <Link2 className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">Invitation Link</span>
                      </div>
                      <div className="flex gap-2">
                        <Input
                          value={generatedUrl}
                          readOnly
                          className="font-mono text-sm"
                          data-testid="input-generated-url"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={handleCopyLink}
                          data-testid="button-copy-link"
                        >
                          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        This link expires in 7 days. Share it with the new employee to complete their onboarding.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </form>
        </Form>

        <DialogFooter className="flex gap-2 sm:gap-0">
          {step > 1 && !generatedUrl && (
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              data-testid="button-wizard-back"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
          )}
          
          {step < 3 && (
            <Button
              type="button"
              onClick={handleNext}
              disabled={isLoadingData}
              data-testid="button-wizard-next"
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          )}

          {step === 3 && !generatedUrl && (
            <Button
              type="button"
              onClick={handleGenerateLink}
              disabled={createInvitationMutation.isPending}
              data-testid="button-generate-link"
            >
              {createInvitationMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4 mr-2" />
                  Generate Invitation Link
                </>
              )}
            </Button>
          )}

          {generatedUrl && (
            <div className="flex gap-2 w-full sm:w-auto">
              <Button
                type="button"
                variant="outline"
                onClick={handleCreateAnother}
                data-testid="button-create-another"
              >
                <UserPlus className="h-4 w-4 mr-2" />
                Invite Another
              </Button>
              <Button
                type="button"
                onClick={handleClose}
                data-testid="button-wizard-close"
              >
                Done
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function UserManagementPage() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [userToSuspend, setUserToSuspend] = useState<User | null>(null);
  const [showSuspended, setShowSuspended] = useState(false);

  // Change Employee Position state variables
  const [promoteDialogOpen, setPromoteDialogOpen] = useState(false);
  const [selectedEmployeeToPromote, setSelectedEmployeeToPromote] = useState("");
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [selectedTier, setSelectedTier] = useState<"staff" | "management" | "executive" | "governance">("staff");
  const [selectedTitleKey, setSelectedTitleKey] = useState("junior");
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [changeReason, setChangeReason] = useState("");
  const [selectedCareerPath, setSelectedCareerPath] = useState("");
  const [selectedHouse, setSelectedHouse] = useState("");
  const [selectedLeadershipTitle, setSelectedLeadershipTitle] = useState("");
  const [selectedHeadOfHouseId, setSelectedHeadOfHouseId] = useState("");
  const [employeeInitialized, setEmployeeInitialized] = useState(false);

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: suspendedUsers = [], isLoading: loadingSuspended } = useQuery<User[]>({
    queryKey: ["/api/users/suspended"],
  });

  const suspendUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await apiRequest("POST", `/api/users/${userId}/suspend`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users/suspended"] });
      toast({
        title: "Employee Suspended",
        description: "The employee has been suspended and can no longer log in. You can reactivate them at any time.",
      });
      setUserToSuspend(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Suspend Employee",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const reactivateUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await apiRequest("POST", `/api/users/${userId}/reactivate`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users/suspended"] });
      toast({
        title: "Employee Reactivated",
        description: "The employee has been reactivated and can now log in again.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Reactivate Employee",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const { data: houses = [] } = useQuery<House[]>({
    queryKey: ["/api/houses"],
  });

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  const { data: careerTemplates = [] } = useQuery<CareerTemplate[]>({
    queryKey: ["/api/career-templates"],
  });

  // Filter users by role for the dialog
  const employees = users.filter(u => u.role === "employee");
  const managers = users.filter(u => u.role === "manager");

  // Query for employee house memberships
  const employeeIds = employees.map(e => e.id);
  const { data: employeeHouses = {} } = useQuery<Record<string, House>>({
    queryKey: ["/api/houses/batch-users", "employees", employeeIds.join(",")],
    queryFn: async () => {
      if (employeeIds.length === 0) return {};
      const res = await fetch("/api/houses/batch-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: employeeIds, roleScope: "employee" }),
      });
      return res.json();
    },
    enabled: employeeIds.length > 0,
  });

  // Query for manager house memberships
  const managerIds = managers.map(m => m.id);
  const { data: managerHouses = {} } = useQuery<Record<string, House>>({
    queryKey: ["/api/houses/batch-users", "managers", managerIds.join(",")],
    queryFn: async () => {
      if (managerIds.length === 0) return {};
      const res = await fetch("/api/houses/batch-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: managerIds, roleScope: "manager" }),
      });
      return res.json();
    },
    enabled: managerIds.length > 0,
  });

  // Batch fetch house memberships for all users
  const userIds = users.map(u => u.id);
  const { data: userHouses = {} } = useQuery<Record<string, House>>({
    queryKey: ["/api/houses/batch-users", userIds.join(",")],
    queryFn: async () => {
      if (userIds.length === 0) return {};
      const res = await fetch("/api/houses/batch-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds, roleScope: "employee" }),
      });
      return res.json();
    },
    enabled: userIds.length > 0,
  });

  const tierLabels: Record<RoleTier, string> = {
    governance: "Governance",
    executive: "Executive",
    management: "Management",
    staff: "Staff",
  };

  // Initialize form fields when an employee is selected for position change
  useEffect(() => {
    if (selectedEmployeeToPromote && !employeeInitialized) {
      const employee = [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote);
      if (employee) {
        // Initialize department from employee's current department
        if (employee.departmentId) {
          setSelectedDepartment(employee.departmentId);
        }
        // Initialize tier from employee's role
        if (employee.role === "owner") {
          setSelectedTier(employee.tier || "executive");
        } else if (employee.role === "manager") {
          setSelectedTier(employee.tier || "management");
        } else {
          setSelectedTier(employee.tier || "staff");
        }
        // Initialize title key
        if (employee.titleKey) {
          setSelectedTitleKey(employee.titleKey);
        } else if (employee.currentRank) {
          setSelectedTitleKey(employee.currentRank);
        }
        // Initialize level
        if (employee.currentLevel) {
          setSelectedLevel(employee.currentLevel);
        }
        // Initialize career path
        const empCareerPath = careerTemplates.find(t => t.id === employee.careerPathId);
        if (empCareerPath) {
          setSelectedCareerPath(empCareerPath.id);
        } else {
          setSelectedCareerPath("");
        }
        // Initialize house from the employee's house data
        const empHouse = employeeHouses[employee.id] || managerHouses[employee.id];
        if (empHouse) {
          setSelectedHouse(empHouse.id);
        } else {
          setSelectedHouse("");
        }
        // Initialize leadership title
        if (employee.titleLabel) {
          setSelectedLeadershipTitle(employee.titleLabel);
        } else {
          setSelectedLeadershipTitle("");
        }
        // Mark as initialized
        setEmployeeInitialized(true);
      }
    }
  }, [selectedEmployeeToPromote, employees, managers, careerTemplates, employeeHouses, managerHouses, employeeInitialized]);

  // Reset initialization flag when employee selection changes
  useEffect(() => {
    if (!selectedEmployeeToPromote) {
      setEmployeeInitialized(false);
    }
  }, [selectedEmployeeToPromote]);

  const promoteMutation = useMutation({
    mutationFn: async ({ 
      userId, tier, titleKey, level, careerPathId, houseId, departmentId, leadershipTitle, headOfHouseId 
    }: { 
      userId: string; tier: RoleTier; titleKey: string; level: number; 
      careerPathId?: string; houseId?: string; departmentId?: string; leadershipTitle?: string; headOfHouseId?: string;
    }) => {
      const titleInfo = CORPORATE_TITLES[tier].find(t => t.key === titleKey);
      const legacyRole = tier === "governance" || tier === "executive" ? "owner" 
        : tier === "management" ? "manager" : "employee";
      const response = await apiRequest("POST", `/api/users/${userId}/promote`, {
        role: legacyRole,
        currentRank: tier === "staff" && careerPathId ? titleKey : (titleInfo?.label || titleKey),
        currentLevel: level,
        promotedBy: currentUser?.id,
        tier,
        titleKey,
        careerPathId,
        houseId,
        departmentId,
        titleLabel: leadershipTitle || undefined,
        headOfHouseId: headOfHouseId || undefined,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/xp-events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/houses"] });
      setPromoteDialogOpen(false);
      setSelectedEmployeeToPromote("");
      setEmployeeSearchQuery("");
      setSelectedTier("staff");
      setSelectedTitleKey("junior");
      setSelectedLevel(1);
      setSelectedLeadershipTitle("");
      setSelectedHeadOfHouseId("");
      const titleInfo = CORPORATE_TITLES[selectedTier].find(t => t.key === selectedTitleKey);
      toast({
        title: "Position Updated",
        description: `Employee position has been updated to ${titleInfo?.label || selectedTitleKey}${selectedTier === "staff" ? ` Level ${selectedLevel}` : ""}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to promote employee",
        variant: "destructive",
      });
    },
  });

  const handlePromote = () => {
    if (!selectedEmployeeToPromote) {
      toast({
        title: "No Employee Selected",
        description: "Please select an employee to promote",
        variant: "destructive",
      });
      return;
    }
    const selectedEmployee = [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote);
    promoteMutation.mutate({
      userId: selectedEmployeeToPromote,
      tier: selectedTier,
      titleKey: selectedTitleKey,
      level: selectedLevel,
      careerPathId: selectedTier === "staff" ? (selectedCareerPath || undefined) : undefined,
      houseId: selectedTier === "staff" ? (selectedHouse || undefined) : undefined,
      departmentId: selectedDepartment || selectedEmployee?.departmentId || undefined,
      leadershipTitle: selectedLeadershipTitle || undefined,
      headOfHouseId: selectedLeadershipTitle === "Head of House" ? (selectedHeadOfHouseId || undefined) : undefined,
    });
  };

  const getHouseName = (userId: string) => {
    const house = userHouses[userId];
    return house?.name || "Unassigned";
  };

  const { user: currentUser } = useAuth();
  
  const filteredUsers = users.filter(u => {
    // Exclude the currently logged-in user from the list
    if (u.id === currentUser?.id) return false;
    
    const matchesSearch = 
      u.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.username.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    
    return matchesSearch && matchesRole;
  });

  // Exclude current user from stats as well
  const otherUsers = users.filter(u => u.id !== currentUser?.id);
  const userStats = {
    total: otherUsers.length,
    employees: otherUsers.filter(u => u.role === "employee").length,
    managers: otherUsers.filter(u => u.role === "manager").length,
    owners: otherUsers.filter(u => u.role === "owner").length,
  };

  const roleColors: Record<string, string> = {
    employee: "bg-blue-500/10 text-blue-600",
    manager: "bg-purple-500/10 text-purple-600",
    owner: "bg-amber-500/10 text-amber-600",
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20" />)}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" />
            Employee Management
          </h1>
          <p className="text-muted-foreground">Manage employees and their permissions</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button 
            className="gap-2" 
            variant="outline"
            onClick={() => setPromoteDialogOpen(true)}
            data-testid="button-change-position"
          >
            <Users className="h-4 w-4" />
            Change Employee's Position
          </Button>
          <Button 
            className="gap-2" 
            onClick={() => setIsInviteOpen(true)}
            data-testid="button-invite-employee"
          >
            <UserPlus className="h-4 w-4" />
            Invite Employee
          </Button>
        </div>
      </motion.div>

      <InviteEmployeeWizard open={isInviteOpen} onOpenChange={setIsInviteOpen} />

      {/* Change Employee Position Dialog */}
      <Dialog open={promoteDialogOpen} onOpenChange={(open) => {
        setPromoteDialogOpen(open);
        if (!open) {
          setSelectedEmployeeToPromote("");
          setEmployeeSearchQuery("");
          setSelectedDepartment("");
          setSelectedTier("staff");
          setSelectedTitleKey("junior");
          setSelectedLevel(1);
          setChangeReason("");
          setSelectedCareerPath("");
          setSelectedHouse("");
          setSelectedLeadershipTitle("");
          setEmployeeInitialized(false);
        }
      }}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Change Employee's Position</DialogTitle>
            <DialogDescription>
              Select an employee and update their department, position, rank, and level
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Show search and list only when no employee is selected */}
            {!selectedEmployeeToPromote ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="promote-employee-search">Search Employee</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="promote-employee-search"
                      placeholder="Type to search..."
                      value={employeeSearchQuery}
                      onChange={(e) => {
                        setEmployeeSearchQuery(e.target.value);
                      }}
                      className="pl-9"
                      data-testid="input-promote-employee-search"
                    />
                  </div>
                </div>
                <div className="max-h-40 overflow-y-auto border rounded-md">
                  {[...employees, ...managers]
                    .filter((emp) => {
                      if (!employeeSearchQuery) return true;
                      const query = employeeSearchQuery.toLowerCase();
                      return (
                        emp.displayName.toLowerCase().includes(query) ||
                        emp.email.toLowerCase().includes(query) ||
                        (emp.currentRank?.toLowerCase().includes(query) ?? false)
                      );
                    })
                    .map((emp) => {
                      const dept = departments.find(d => d.id === emp.departmentId);
                      return (
                        <div
                          key={emp.id}
                          onClick={() => setSelectedEmployeeToPromote(emp.id)}
                          className="p-3 cursor-pointer border-b last:border-b-0 hover-elevate"
                          data-testid={`employee-option-${emp.id}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-medium">{emp.displayName}</p>
                              <p className="text-xs text-muted-foreground">{emp.email}</p>
                            </div>
                            <div className="text-right">
                              <Badge variant="outline" className="text-xs">
                                {emp.currentRank && emp.currentRank !== "Entry" ? `${emp.currentRank} L${emp.currentLevel || 1}` : `Level ${emp.currentLevel || 1}`}
                              </Badge>
                              {dept && (
                                <p className="text-xs text-muted-foreground mt-1">{dept.name}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  {[...employees, ...managers].filter((emp) => {
                    if (!employeeSearchQuery) return true;
                    const query = employeeSearchQuery.toLowerCase();
                    return (
                      emp.displayName.toLowerCase().includes(query) ||
                      emp.email.toLowerCase().includes(query) ||
                      (emp.currentRank?.toLowerCase().includes(query) ?? false)
                    );
                  }).length === 0 && (
                    <div className="p-4 text-center text-muted-foreground text-sm">
                      No employees found
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Show selected employee with option to change */
              (() => {
                const selectedEmp = [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote);
                const dept = departments.find(d => d.id === selectedEmp?.departmentId);
                if (!selectedEmp) return null;
                return (
                  <div className="space-y-2">
                    <Label>Selected Employee</Label>
                    <div className="flex items-center justify-between gap-2 p-3 border rounded-md bg-primary/5">
                      <div>
                        <p className="font-medium">{selectedEmp.displayName}</p>
                        <p className="text-xs text-muted-foreground">{selectedEmp.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <Badge variant="outline" className="text-xs">
                            {selectedEmp.currentRank && selectedEmp.currentRank !== "Entry" ? `${selectedEmp.currentRank} L${selectedEmp.currentLevel || 1}` : `Level ${selectedEmp.currentLevel || 1}`}
                          </Badge>
                          {dept && (
                            <p className="text-xs text-muted-foreground mt-1">{dept.name}</p>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedEmployeeToPromote("");
                            setEmployeeSearchQuery("");
                          }}
                          data-testid="button-change-employee"
                        >
                          Change
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })()
            )}

            {selectedEmployeeToPromote && (
              <>
                {/* Position Tier Selection */}
                <div className="space-y-2">
                  <Label htmlFor="change-tier">Position Type</Label>
                  <Select 
                    value={selectedTier} 
                    onValueChange={(v: RoleTier) => {
                      setSelectedTier(v);
                      const firstTitle = CORPORATE_TITLES[v][0];
                      setSelectedTitleKey(firstTitle?.key || "");
                      setSelectedLevel(1);
                      setSelectedCareerPath("");
                    }}
                  >
                    <SelectTrigger id="change-tier" data-testid="select-change-tier">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_TIERS.map((tier) => (
                        <SelectItem key={tier} value={tier}>
                          {tierLabels[tier]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Staff-specific fields: Department, Career Path, Rank, Level, House */}
                {selectedTier === "staff" && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="change-department">Department</Label>
                        <Select 
                          value={selectedDepartment || [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.departmentId || ""} 
                          onValueChange={(v) => {
                            setSelectedDepartment(v);
                            setSelectedCareerPath("");
                            setSelectedTitleKey("");
                          }}
                        >
                          <SelectTrigger id="change-department" data-testid="select-change-department">
                            <SelectValue placeholder="Select department" />
                          </SelectTrigger>
                          <SelectContent>
                            {departments.map((dept) => (
                              <SelectItem key={dept.id} value={dept.id}>
                                {dept.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="change-career-path">Career Path</Label>
                        <Select 
                          value={selectedCareerPath} 
                          onValueChange={(v) => {
                            setSelectedCareerPath(v);
                            const template = careerTemplates.find(t => t.id === v);
                            if (template) {
                              const ranks = template.ranks as Array<{ name: string }>;
                              setSelectedTitleKey(ranks[0]?.name || "");
                            }
                          }}
                        >
                          <SelectTrigger id="change-career-path" data-testid="select-change-career-path">
                            <SelectValue placeholder="Select career path" />
                          </SelectTrigger>
                          <SelectContent>
                            {careerTemplates
                              .filter(t => t.status === "active" || t.status === "draft")
                              .map((template) => (
                                <SelectItem key={template.id} value={template.id}>
                                  {template.name}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="change-title">Rank</Label>
                        <Select value={selectedTitleKey} onValueChange={setSelectedTitleKey}>
                          <SelectTrigger id="change-title" data-testid="select-change-title">
                            <SelectValue placeholder="Select rank" />
                          </SelectTrigger>
                          <SelectContent>
                            {selectedCareerPath ? (
                              (careerTemplates.find(t => t.id === selectedCareerPath)?.ranks as Array<{ name: string }> || [])
                                .map((rank, idx) => (
                                  <SelectItem key={idx} value={rank.name}>
                                    {rank.name}
                                  </SelectItem>
                                ))
                            ) : (
                              CORPORATE_TITLES.staff.map((title) => (
                                <SelectItem key={title.key} value={title.label}>
                                  {title.label}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="change-level">Level</Label>
                        <Select value={String(selectedLevel)} onValueChange={(v) => setSelectedLevel(Number(v))}>
                          <SelectTrigger id="change-level" data-testid="select-change-level">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[1, 2, 3, 4, 5].map((level) => (
                              <SelectItem key={level} value={String(level)}>
                                Level {level}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="change-house">House</Label>
                        <Select 
                          value={selectedHouse} 
                          onValueChange={setSelectedHouse}
                        >
                          <SelectTrigger id="change-house" data-testid="select-change-house">
                            <SelectValue placeholder="Select house" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No house</SelectItem>
                            {houses.map((house) => (
                              <SelectItem key={house.id} value={house.id}>
                                {house.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="change-leadership-title">Title (Optional)</Label>
                      <Select 
                        value={selectedLeadershipTitle || "none"} 
                        onValueChange={(v) => {
                          setSelectedLeadershipTitle(v === "none" ? "" : v);
                          if (v !== "Head of House") {
                            setSelectedHeadOfHouseId("");
                          }
                        }}
                      >
                        <SelectTrigger id="change-leadership-title" data-testid="select-leadership-title">
                          <SelectValue placeholder="Select title" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No Title</SelectItem>
                          <SelectItem value="Minister">Minister</SelectItem>
                          <SelectItem value="Head Master">Head Master</SelectItem>
                          <SelectItem value="Head of House">Head of House</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Leadership titles are displayed as special badges
                      </p>
                    </div>

                    {selectedLeadershipTitle === "Head of House" && (
                      <div className="space-y-2">
                        <Label htmlFor="select-head-of-house">Head of Which House?</Label>
                        <Select 
                          value={selectedHeadOfHouseId || "none"} 
                          onValueChange={(v) => setSelectedHeadOfHouseId(v === "none" ? "" : v)}
                        >
                          <SelectTrigger id="select-head-of-house" data-testid="select-head-of-house">
                            <SelectValue placeholder="Select house" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Select a house</SelectItem>
                            {houses.map((house) => (
                              <SelectItem key={house.id} value={house.id}>
                                {house.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          This person will be assigned as the head of the selected house
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* Non-staff fields: Department, Rank, Level */}
                {selectedTier !== "staff" && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="change-department">Department</Label>
                      <Select 
                        value={selectedDepartment || [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.departmentId || ""} 
                        onValueChange={setSelectedDepartment}
                      >
                        <SelectTrigger id="change-department" data-testid="select-change-department">
                          <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent>
                          {departments.map((dept) => (
                            <SelectItem key={dept.id} value={dept.id}>
                              {dept.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="change-title">Rank</Label>
                        <Select value={selectedTitleKey} onValueChange={(v) => {
                          setSelectedTitleKey(v);
                          if (v === "owner" || v === "board_member") {
                            setSelectedLevel(1);
                          }
                        }}>
                          <SelectTrigger id="change-title" data-testid="select-change-title">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CORPORATE_TITLES[selectedTier].map((title) => (
                              <SelectItem key={title.key} value={title.key}>
                                {title.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="change-level">Level</Label>
                        <Select value={String(selectedLevel)} onValueChange={(v) => setSelectedLevel(Number(v))}>
                          <SelectTrigger id="change-level" data-testid="select-change-level">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(selectedTitleKey === "owner" || selectedTitleKey === "board_member" 
                              ? [1] 
                              : [1, 2, 3, 4, 5]
                            ).map((level) => (
                              <SelectItem key={level} value={String(level)}>
                                Level {level}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Leadership Title for Management tier */}
                    {selectedTier === "management" && (
                      <>
                        <div className="space-y-2">
                          <Label htmlFor="change-leadership-title-mgmt">Title (Optional)</Label>
                          <Select 
                            value={selectedLeadershipTitle || "none"} 
                            onValueChange={(v) => {
                              setSelectedLeadershipTitle(v === "none" ? "" : v);
                              if (v !== "Head of House") {
                                setSelectedHeadOfHouseId("");
                              }
                            }}
                          >
                            <SelectTrigger id="change-leadership-title-mgmt" data-testid="select-leadership-title-mgmt">
                              <SelectValue placeholder="Select title" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No Title</SelectItem>
                              <SelectItem value="Minister">Minister</SelectItem>
                              <SelectItem value="Head Master">Head Master</SelectItem>
                              <SelectItem value="Head of House">Head of House</SelectItem>
                            </SelectContent>
                          </Select>
                          <p className="text-xs text-muted-foreground">
                            Leadership titles are displayed as special badges
                          </p>
                        </div>

                        {selectedLeadershipTitle === "Head of House" && (
                          <div className="space-y-2">
                            <Label htmlFor="select-head-of-house-mgmt">Head of Which House?</Label>
                            <Select 
                              value={selectedHeadOfHouseId || "none"} 
                              onValueChange={(v) => setSelectedHeadOfHouseId(v === "none" ? "" : v)}
                            >
                              <SelectTrigger id="select-head-of-house-mgmt" data-testid="select-head-of-house-mgmt">
                                <SelectValue placeholder="Select house" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">Select a house</SelectItem>
                                {houses.map((house) => (
                                  <SelectItem key={house.id} value={house.id}>
                                    {house.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                              This person will be assigned as the head of the selected house
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor="change-reason">Reason for Change (optional)</Label>
                  <Textarea
                    id="change-reason"
                    placeholder="Provide a reason for this position change..."
                    value={changeReason}
                    onChange={(e) => setChangeReason(e.target.value)}
                    className="min-h-[80px]"
                    data-testid="input-change-reason"
                  />
                </div>

                <div className="bg-muted/50 rounded-md p-3 text-sm">
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {[...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.displayName}
                    </span>{" "}
                    will be moved to{" "}
                    <span className="font-medium text-foreground">
                      {selectedTier === "staff" && selectedCareerPath 
                        ? `${selectedTitleKey} Level ${selectedLevel}`
                        : `${CORPORATE_TITLES[selectedTier].find(t => t.key === selectedTitleKey)?.label || selectedTitleKey} Level ${selectedLevel}`
                      }
                    </span>
                    {(selectedDepartment || [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.departmentId) && (
                      <>
                        {" in "}
                        <span className="font-medium text-foreground">
                          {departments.find(d => d.id === (selectedDepartment || [...employees, ...managers].find(e => e.id === selectedEmployeeToPromote)?.departmentId))?.name}
                        </span>
                      </>
                    )}
                    {selectedTier === "staff" && selectedCareerPath && (
                      <>
                        {" on the "}
                        <span className="font-medium text-foreground">
                          {careerTemplates.find(t => t.id === selectedCareerPath)?.name}
                        </span>
                        {" career path"}
                      </>
                    )}
                    {selectedTier === "staff" && selectedHouse && selectedHouse !== "none" && (
                      <>
                        {" in "}
                        <span className="font-medium text-foreground">
                          {houses.find(h => h.id === selectedHouse)?.name}
                        </span>
                        {" house"}
                      </>
                    )}.
                  </p>
                </div>
              </>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button 
                variant="outline" 
                onClick={() => setPromoteDialogOpen(false)}
                data-testid="button-cancel-change"
              >
                Cancel
              </Button>
              <Button 
                onClick={handlePromote}
                disabled={promoteMutation.isPending || !selectedEmployeeToPromote}
                data-testid="button-submit-change"
              >
                {promoteMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Shield className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-xl font-bold">{userStats.total}</p>
                <p className="text-xs text-muted-foreground">Total Employees</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <UserCheck className="h-4 w-4 text-blue-500" />
              </div>
              <div>
                <p className="text-xl font-bold">{userStats.employees}</p>
                <p className="text-xs text-muted-foreground">Staff</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <Shield className="h-4 w-4 text-purple-500" />
              </div>
              <div>
                <p className="text-xl font-bold">{userStats.managers}</p>
                <p className="text-xs text-muted-foreground">Managers</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Key className="h-4 w-4 text-amber-500" />
              </div>
              <div>
                <p className="text-xl font-bold">{userStats.owners}</p>
                <p className="text-xs text-muted-foreground">Owners</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>All Employees</CardTitle>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search employees..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-full sm:w-[250px]"
                  data-testid="input-search-employees"
                />
              </div>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-[130px]" data-testid="select-rank-filter">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Rank" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Ranks</SelectItem>
                  <SelectItem value="employee">Staff</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="owner">Owner</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Rank</TableHead>
                <TableHead>House</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>XP</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user) => {
                const initials = user.displayName
                  .split(" ")
                  .map(n => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2);

                return (
                  <TableRow 
                    key={user.id} 
                    data-testid={`user-row-${user.id}`}
                    className="cursor-pointer hover-elevate"
                    onClick={() => setLocation(`/users/${user.id}/edit`)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          {user.avatar && <AvatarImage src={user.avatar} alt={user.displayName} />}
                          <AvatarFallback className="bg-primary/10 text-primary text-sm">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{user.displayName}</p>
                          <p className="text-sm text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={roleColors[user.role]}>
                        {user.role}
                      </Badge>
                    </TableCell>
                    <TableCell>{getHouseName(user.id)}</TableCell>
                    <TableCell>
                      <span className="text-sm">
                        {user.currentRank && user.currentRank !== "Entry" ? `${user.currentRank} L${user.currentLevel}` : `Level ${user.currentLevel}`}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">
                        {(user.totalXpLifetime || 0).toLocaleString()}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-amber-600 dark:text-amber-400 gap-1"
                        onClick={(e) => {
                          e.stopPropagation();
                          setUserToSuspend(user);
                        }}
                        disabled={user.role === "owner"}
                        data-testid={`button-suspend-${user.id}`}
                      >
                        <UserMinus className="h-4 w-4" />
                        Suspend
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {filteredUsers.length === 0 && (
            <div className="text-center py-12">
              <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No employees found</h3>
              <p className="text-muted-foreground">
                Try adjusting your search or filter criteria
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!userToSuspend} onOpenChange={(open) => !open && setUserToSuspend(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Suspend Employee</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                Are you sure you want to suspend <strong>{userToSuspend?.displayName}</strong>?
              </p>
              <p className="text-amber-600 dark:text-amber-400 font-medium">
                The employee will not be able to log in, but all their data will be preserved:
              </p>
              <ul className="list-disc list-inside text-sm space-y-1">
                <li>XP and points history</li>
                <li>Badges and achievements</li>
                <li>Assignment progress</li>
                <li>House membership</li>
                <li>Career history and transitions</li>
              </ul>
              <p className="text-muted-foreground text-sm mt-2">
                You can reactivate this employee at any time from the Suspended Employees section.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-suspend">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-amber-600 hover:bg-amber-700 text-white"
              onClick={() => userToSuspend && suspendUserMutation.mutate(userToSuspend.id)}
              disabled={suspendUserMutation.isPending}
              data-testid="button-confirm-suspend"
            >
              {suspendUserMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Suspending...
                </>
              ) : (
                "Yes, Suspend"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Suspended Employees Section */}
      <Card>
        <CardHeader 
          className="cursor-pointer hover-elevate"
          onClick={() => setShowSuspended(!showSuspended)}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserX className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Suspended Employees</CardTitle>
              {suspendedUsers.length > 0 && (
                <Badge variant="secondary">{suspendedUsers.length}</Badge>
              )}
            </div>
            <ChevronRight className={`h-5 w-5 text-muted-foreground transition-transform ${showSuspended ? "rotate-90" : ""}`} />
          </div>
        </CardHeader>
        {showSuspended && (
          <CardContent>
            {loadingSuspended ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : suspendedUsers.length === 0 ? (
              <div className="text-center py-8">
                <UserCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No suspended employees</h3>
                <p className="text-muted-foreground">
                  When you suspend an employee, they will appear here for reactivation.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Suspended</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suspendedUsers.map((user) => (
                    <TableRow key={user.id} data-testid={`row-suspended-${user.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={user.avatar || undefined} />
                            <AvatarFallback>
                              {user.displayName.split(" ").map(n => n[0]).join("").toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-muted-foreground">{user.displayName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{user.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {user.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {user.suspendedAt ? new Date(user.suspendedAt).toLocaleDateString() : "N/A"}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-green-600 dark:text-green-400 gap-1"
                          onClick={() => reactivateUserMutation.mutate(user.id)}
                          disabled={reactivateUserMutation.isPending}
                          data-testid={`button-reactivate-${user.id}`}
                        >
                          <RotateCcw className="h-4 w-4" />
                          Reactivate
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
