import { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { 
  Shield, Search, Filter, Mail, Key,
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
import type { User, Department, House, CareerTemplate } from "@shared/schema";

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
        <Button 
          className="gap-2" 
          onClick={() => setIsInviteOpen(true)}
          data-testid="button-invite-employee"
        >
          <UserPlus className="h-4 w-4" />
          Invite Employee
        </Button>
      </motion.div>

      <InviteEmployeeWizard open={isInviteOpen} onOpenChange={setIsInviteOpen} />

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
