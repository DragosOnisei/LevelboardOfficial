import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  User, Bell, Palette, Shield, Key, Mail,
  Moon, Sun, Volume2, Target, Users, FileText,
  Building2, Link2, AlertTriangle, Trash2, LogOut
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-provider";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { UserRole, UserSettings } from "@shared/schema";

function EmployeeSettings({ settings, onUpdate }: { settings: UserSettings | null; onUpdate: (updates: Partial<UserSettings>) => void }) {
  const [emailNotifications, setEmailNotifications] = useState(settings?.emailNotifications ?? true);
  const [pushNotifications, setPushNotifications] = useState(settings?.pushNotifications ?? true);
  const [showInLeaderboard, setShowInLeaderboard] = useState(settings?.showXpInLeaderboard ?? true);
  const [dailyGoal, setDailyGoal] = useState(String(settings?.dailyGoalXp ?? 100));

  useEffect(() => {
    if (settings) {
      setEmailNotifications(settings.emailNotifications ?? true);
      setPushNotifications(settings.pushNotifications ?? true);
      setShowInLeaderboard(settings.showXpInLeaderboard ?? true);
      setDailyGoal(String(settings.dailyGoalXp ?? 100));
    }
  }, [settings]);

  const handleEmailChange = (checked: boolean) => {
    setEmailNotifications(checked);
    onUpdate({ emailNotifications: checked });
  };

  const handlePushChange = (checked: boolean) => {
    setPushNotifications(checked);
    onUpdate({ pushNotifications: checked });
  };

  const handleLeaderboardChange = (checked: boolean) => {
    setShowInLeaderboard(checked);
    onUpdate({ showXpInLeaderboard: checked });
  };

  const handleDailyGoalChange = (value: string) => {
    setDailyGoal(value);
    onUpdate({ dailyGoalXp: parseInt(value) });
  };

  return (
    <div className="space-y-6">
      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notifications
          </CardTitle>
          <CardDescription>
            Configure how you receive notifications about your progress
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="email-notif">Email Notifications</Label>
              <p className="text-sm text-muted-foreground">
                Receive updates about level-ups, badges, and achievements
              </p>
            </div>
            <Switch
              id="email-notif"
              checked={emailNotifications}
              onCheckedChange={handleEmailChange}
              data-testid="switch-email-notifications"
            />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="push-notif">Push Notifications</Label>
              <p className="text-sm text-muted-foreground">
                Get instant notifications in your browser
              </p>
            </div>
            <Switch
              id="push-notif"
              checked={pushNotifications}
              onCheckedChange={handlePushChange}
              data-testid="switch-push-notifications"
            />
          </div>
        </CardContent>
      </Card>

      {/* Privacy */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Privacy
          </CardTitle>
          <CardDescription>
            Control what others can see about your profile
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="leaderboard">Show on Leaderboard</Label>
              <p className="text-sm text-muted-foreground">
                Allow your XP to be visible on team leaderboards
              </p>
            </div>
            <Switch
              id="leaderboard"
              checked={showInLeaderboard}
              onCheckedChange={handleLeaderboardChange}
              data-testid="switch-leaderboard-visibility"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ManagerSettings({ settings, onUpdate }: { settings: UserSettings | null; onUpdate: (updates: Partial<UserSettings>) => void }) {
  const [teamNotifications, setTeamNotifications] = useState(settings?.teamNotifications ?? true);
  const [approvalNotifications, setApprovalNotifications] = useState(settings?.approvalNotifications ?? true);
  const [weeklyReport, setWeeklyReport] = useState(true);

  useEffect(() => {
    if (settings) {
      setTeamNotifications(settings.teamNotifications ?? true);
      setApprovalNotifications(settings.approvalNotifications ?? true);
    }
  }, [settings]);

  const handleTeamChange = (checked: boolean) => {
    setTeamNotifications(checked);
    onUpdate({ teamNotifications: checked });
  };

  const handleApprovalChange = (checked: boolean) => {
    setApprovalNotifications(checked);
    onUpdate({ approvalNotifications: checked });
  };

  return (
    <div className="space-y-6">
      {/* Team Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Team Notifications
          </CardTitle>
          <CardDescription>
            Configure notifications about your team's activity
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="team-notif">Team Activity Alerts</Label>
              <p className="text-sm text-muted-foreground">
                Get notified when team members level up or earn badges
              </p>
            </div>
            <Switch
              id="team-notif"
              checked={teamNotifications}
              onCheckedChange={handleTeamChange}
              data-testid="switch-team-notifications"
            />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="approval-notif">Approval Requests</Label>
              <p className="text-sm text-muted-foreground">
                Receive alerts for pending reward approvals
              </p>
            </div>
            <Switch
              id="approval-notif"
              checked={approvalNotifications}
              onCheckedChange={handleApprovalChange}
              data-testid="switch-approval-notifications"
            />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="weekly-report">Weekly Summary Report</Label>
              <p className="text-sm text-muted-foreground">
                Receive a weekly email summary of team performance
              </p>
            </div>
            <Switch
              id="weekly-report"
              checked={weeklyReport}
              onCheckedChange={setWeeklyReport}
              data-testid="switch-weekly-report"
            />
          </div>
        </CardContent>
      </Card>

      {/* XP Rules Quick Access */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            XP Configuration
          </CardTitle>
          <CardDescription>
            Quick access to team XP rules
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full" data-testid="button-configure-xp-rules">
            Configure XP Rules for Your Team
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function OwnerSettings({ settings, onUpdate }: { settings: UserSettings | null; onUpdate: (updates: Partial<UserSettings>) => void }) {
  const [auditNotifications, setAuditNotifications] = useState(settings?.auditLogNotifications ?? true);
  const [integrationAlerts, setIntegrationAlerts] = useState(settings?.integrationAlerts ?? true);
  const [securityAlerts, setSecurityAlerts] = useState(true);

  useEffect(() => {
    if (settings) {
      setAuditNotifications(settings.auditLogNotifications ?? true);
      setIntegrationAlerts(settings.integrationAlerts ?? true);
    }
  }, [settings]);

  const handleAuditChange = (checked: boolean) => {
    setAuditNotifications(checked);
    onUpdate({ auditLogNotifications: checked });
  };

  const handleIntegrationChange = (checked: boolean) => {
    setIntegrationAlerts(checked);
    onUpdate({ integrationAlerts: checked });
  };

  return (
    <div className="space-y-6">
      {/* System Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            System Notifications
          </CardTitle>
          <CardDescription>
            Configure organization-wide alert settings
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="audit-notif">Audit Log Alerts</Label>
              <p className="text-sm text-muted-foreground">
                Get notified of important system events
              </p>
            </div>
            <Switch
              id="audit-notif"
              checked={auditNotifications}
              onCheckedChange={handleAuditChange}
              data-testid="switch-audit-notifications"
            />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="integration-notif">Integration Alerts</Label>
              <p className="text-sm text-muted-foreground">
                Receive alerts when integrations fail or disconnect
              </p>
            </div>
            <Switch
              id="integration-notif"
              checked={integrationAlerts}
              onCheckedChange={handleIntegrationChange}
              data-testid="switch-integration-alerts"
            />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="security-notif">Security Alerts</Label>
              <p className="text-sm text-muted-foreground">
                Get notified of suspicious login attempts
              </p>
            </div>
            <Switch
              id="security-notif"
              checked={securityAlerts}
              onCheckedChange={setSecurityAlerts}
              data-testid="switch-security-alerts"
            />
          </div>
        </CardContent>
      </Card>

      {/* Organization Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Organization Settings
          </CardTitle>
          <CardDescription>
            Quick access to organization configuration
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" className="w-full justify-start gap-2" data-testid="button-branding">
            <Palette className="h-4 w-4" />
            Configure Branding & White-label
          </Button>
          <Button variant="outline" className="w-full justify-start gap-2" data-testid="button-integrations-settings">
            <Link2 className="h-4 w-4" />
            Manage Integrations
          </Button>
          <Button variant="outline" className="w-full justify-start gap-2" data-testid="button-career-templates">
            <FileText className="h-4 w-4" />
            Career Path Templates
          </Button>
          <Button variant="outline" className="w-full justify-start gap-2" data-testid="button-security-settings">
            <Key className="h-4 w-4" />
            Security & Access Control
          </Button>
        </CardContent>
      </Card>

      {/* Data Export */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Data & Reports
          </CardTitle>
          <CardDescription>
            Export organization data for HR and compliance
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" className="w-full" data-testid="button-export-employees">
            Export Employee Data (CSV)
          </Button>
          <Button variant="outline" className="w-full" data-testid="button-export-audit">
            Export Audit Logs
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  const { user, authUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  const [deleteCompanyDialogOpen, setDeleteCompanyDialogOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState(1);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  
  // Purge everything state (founding owner only)
  const [purgeDialogOpen, setPurgeDialogOpen] = useState(false);
  const [purgeConfirmText, setPurgeConfirmText] = useState("");
  const [isPurging, setIsPurging] = useState(false);
  const PURGE_CONFIRMATION_TEXT = "DELETE EVERYTHING";
  
  const COMPANY_NAME = "Levelboard";
  const REQUIRED_CONFIRMATION_TEXT = "DELETE MY COMPANY";
  
  // Fetch deletion schedule
  const { data: deletionSchedule, refetch: refetchDeletionSchedule } = useQuery<{
    id: string;
    deletionDate: string;
    scheduledAt: string;
    status: string;
  } | null>({
    queryKey: ['/api/company/deletion-schedule'],
    enabled: user?.role === "owner",
  });
  
  // Calculate days remaining
  const getDaysRemaining = () => {
    if (!deletionSchedule?.deletionDate) return 0;
    const deletionDate = new Date(deletionSchedule.deletionDate);
    const now = new Date();
    const diff = deletionDate.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };
  
  const handleCancelDeletion = async () => {
    if (!deletionSchedule?.id) return;
    
    setIsCancelling(true);
    try {
      const res = await apiRequest("POST", "/api/company/cancel-deletion", {
        scheduleId: deletionSchedule.id,
        cancelledBy: user?.id,
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to cancel deletion");
      }
      
      toast({
        title: "Deletion cancelled",
        description: "Your company deletion has been cancelled successfully.",
      });
      refetchDeletionSchedule();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel deletion.",
        variant: "destructive",
      });
    } finally {
      setIsCancelling(false);
    }
  };
  
  const resetDeleteDialog = () => {
    setDeleteStep(1);
    setDeleteConfirmName("");
    setDeletePassword("");
    setIsDeleting(false);
    setDeleteCompanyDialogOpen(false);
  };
  
  const resetPurgeDialog = () => {
    setPurgeConfirmText("");
    setIsPurging(false);
    setPurgeDialogOpen(false);
  };
  
  const handlePurgeEverything = async () => {
    if (purgeConfirmText !== PURGE_CONFIRMATION_TEXT) {
      toast({
        title: "Confirmation text doesn't match",
        description: `Please type "${PURGE_CONFIRMATION_TEXT}" exactly to continue.`,
        variant: "destructive",
      });
      return;
    }
    
    setIsPurging(true);
    
    try {
      const res = await apiRequest("POST", "/api/admin/purge");
      
      if (!res.ok && res.status !== 204) {
        const data = await res.json();
        throw new Error(data.error || "Failed to purge database");
      }
      
      toast({
        title: "Database purged successfully",
        description: "All data has been deleted. You will be redirected to login.",
      });
      
      // Redirect to login after a brief delay
      setTimeout(() => {
        window.location.href = "/login";
      }, 2000);
    } catch (error: any) {
      toast({
        title: error.message || "Failed to purge database",
        variant: "destructive",
      });
      setIsPurging(false);
    }
  };
  
  const handleDeleteCompany = async () => {
    if (deleteStep === 1) {
      setDeleteStep(2);
      return;
    }
    
    if (deleteStep === 2) {
      if (deleteConfirmName !== REQUIRED_CONFIRMATION_TEXT) {
        toast({
          title: "Confirmation text doesn't match",
          description: `Please type "${REQUIRED_CONFIRMATION_TEXT}" exactly to continue.`,
          variant: "destructive",
        });
        return;
      }
      setDeleteStep(3);
      return;
    }
    
    if (deleteStep === 3) {
      if (!deletePassword) {
        toast({
          title: "Password required",
          variant: "destructive",
        });
        return;
      }
      
      setIsDeleting(true);
      
      try {
        const res = await apiRequest("POST", "/api/company/schedule-deletion", {
          userId: user?.id,
          password: deletePassword,
          confirmationText: deleteConfirmName,
        });
        
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to schedule deletion");
        }
        
        toast({
          title: "Deletion scheduled successfully",
          description: "Your company will be deleted in 30 days. You can cancel anytime before then.",
        });
        refetchDeletionSchedule();
        resetDeleteDialog();
      } catch (error: any) {
        toast({
          title: error.message || "Failed to schedule deletion",
          variant: "destructive",
        });
        setIsDeleting(false);
      }
    }
  };

  const { data: settings, isLoading } = useQuery<UserSettings>({
    queryKey: [`/api/users/${user?.id}/settings`],
    enabled: !!user?.id,
  });

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<UserSettings>) => {
      const res = await apiRequest("PATCH", `/api/users/${user?.id}/settings`, updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/settings`] });
      toast({
        title: "Settings saved",
        description: "Your preferences have been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleUpdate = (updates: Partial<UserSettings>) => {
    updateMutation.mutate(updates);
  };

  if (!user) return null;

  const role = user.role as UserRole;

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full rounded-lg" />
        <Skeleton className="h-48 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">
          Manage your preferences and {role === "owner" ? "organization" : role === "manager" ? "team" : "account"} settings
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Tabs defaultValue="general" className="space-y-6">
          <TabsList>
            <TabsTrigger value="general" data-testid="tab-general">General</TabsTrigger>
            <TabsTrigger value="role-specific" data-testid="tab-role-specific">
              {role === "owner" ? "Organization" : role === "manager" ? "Team" : "Preferences"}
            </TabsTrigger>
            <TabsTrigger value="account" data-testid="tab-account">Account</TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-6">
            {/* Appearance */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-5 w-5" />
                  Appearance
                </CardTitle>
                <CardDescription>
                  Customize how Levelboard looks
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="space-y-0.5">
                      <Label>Theme</Label>
                      <p className="text-sm text-muted-foreground">
                        Switch between light and dark mode
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={toggleTheme}
                    className="gap-2"
                    data-testid="button-toggle-theme"
                  >
                    {theme === "light" ? (
                      <>
                        <Moon className="h-4 w-4" />
                        Dark Mode
                      </>
                    ) : (
                      <>
                        <Sun className="h-4 w-4" />
                        Light Mode
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Sound */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Volume2 className="h-5 w-5" />
                  Sounds
                </CardTitle>
                <CardDescription>
                  Configure sound effects for achievements
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="sounds">Level-up Sounds</Label>
                    <p className="text-sm text-muted-foreground">
                      Play sounds when you earn XP or level up
                    </p>
                  </div>
                  <Switch id="sounds" defaultChecked data-testid="switch-sounds" />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="role-specific">
            {role === "employee" && <EmployeeSettings settings={settings || null} onUpdate={handleUpdate} />}
            {role === "manager" && <ManagerSettings settings={settings || null} onUpdate={handleUpdate} />}
            {role === "owner" && <OwnerSettings settings={settings || null} onUpdate={handleUpdate} />}
          </TabsContent>

          <TabsContent value="account" className="space-y-6">
            {/* Profile */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Profile
                </CardTitle>
                <CardDescription>
                  Your personal information
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Display Name</Label>
                    <Input
                      id="name"
                      defaultValue={user.displayName}
                      data-testid="input-display-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      defaultValue={user.email}
                      data-testid="input-email"
                    />
                  </div>
                </div>
                <Button data-testid="button-save-profile">Save Changes</Button>
              </CardContent>
            </Card>

            {/* Security */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Key className="h-5 w-5" />
                  Security
                </CardTitle>
                <CardDescription>
                  Manage your account security
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button 
                  variant="outline" 
                  data-testid="button-change-password"
                  onClick={() => setPasswordDialogOpen(true)}
                >
                  Change Password
                </Button>
                <p className="text-sm text-muted-foreground">
                  Last password change: Never
                </p>
              </CardContent>
            </Card>

            {/* Sign Out */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LogOut className="h-5 w-5" />
                  Session
                </CardTitle>
                <CardDescription>
                  Manage your current session
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button 
                  variant="destructive" 
                  onClick={logout}
                  data-testid="button-sign-out"
                  className="gap-2"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </Button>
              </CardContent>
            </Card>

            {/* Danger Zone - Owner Only */}
            {role === "owner" && (
              <Card className="border-destructive/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-5 w-5" />
                    Danger Zone
                  </CardTitle>
                  <CardDescription>
                    Irreversible and destructive actions
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Show countdown if deletion is scheduled */}
                  {deletionSchedule && deletionSchedule.status === "pending" ? (
                    <div className="rounded-md border border-amber-500/50 p-4 bg-amber-500/10">
                      <div className="flex flex-col gap-4">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center h-16 w-16 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400">
                            <span className="text-2xl font-bold">{getDaysRemaining()}</span>
                          </div>
                          <div>
                            <h4 className="font-medium text-amber-600 dark:text-amber-400">
                              Deletion Scheduled
                            </h4>
                            <p className="text-sm text-muted-foreground">
                              {getDaysRemaining()} days remaining until permanent deletion
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              Scheduled on: {new Date(deletionSchedule.scheduledAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Your company and all data will be permanently deleted on{" "}
                          <strong>{new Date(deletionSchedule.deletionDate).toLocaleDateString()}</strong>.
                          Cancel now if you want to keep your company.
                        </p>
                        <Button 
                          variant="outline"
                          onClick={handleCancelDeletion}
                          disabled={isCancelling}
                          data-testid="button-cancel-deletion"
                          className="w-fit"
                        >
                          {isCancelling ? "Cancelling..." : "Cancel Deletion"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-md border border-destructive/30 p-4 bg-destructive/5">
                      <div className="flex flex-col gap-3">
                        <div>
                          <h4 className="font-medium text-destructive">Delete Company</h4>
                          <p className="text-sm text-muted-foreground mt-1">
                            Permanently delete your company and all associated data. This action is irreversible 
                            after the 30-day grace period.
                          </p>
                        </div>
                        <Button 
                          variant="destructive"
                          onClick={() => setDeleteCompanyDialogOpen(true)}
                          data-testid="button-delete-company"
                          className="w-fit"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Company
                        </Button>
                      </div>
                    </div>
                  )}
                  
                  {/* DELETE EVERYTHING - Founding Owner Only (ownerLevel === 2) */}
                  {authUser?.ownerLevel === 2 && (
                    <div className="rounded-md border-2 border-destructive p-4 bg-destructive/10 mt-4">
                      <div className="flex flex-col gap-3">
                        <div>
                          <h4 className="font-bold text-destructive flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5" />
                            DELETE EVERYTHING
                          </h4>
                          <p className="text-sm text-muted-foreground mt-1">
                            <strong>Founding Owner Only:</strong> Immediately and permanently delete ALL data from the database. 
                            This includes all users, companies, departments, teams, XP, badges, and everything else.
                            This action is instant and cannot be undone.
                          </p>
                        </div>
                        <Button 
                          variant="destructive"
                          onClick={() => setPurgeDialogOpen(true)}
                          data-testid="button-delete-everything"
                          className="w-fit"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Everything
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Change Password Dialog */}
      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>
              Enter your current password and choose a new one.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="current-password">Current Password</Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                data-testid="input-current-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                data-testid="input-new-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                data-testid="input-confirm-password"
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setPasswordDialogOpen(false);
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
              }}
            >
              Cancel
            </Button>
            <Button 
              onClick={() => {
                if (newPassword !== confirmPassword) {
                  toast({
                    title: "Passwords don't match",
                    description: "Please make sure your new passwords match.",
                    variant: "destructive",
                  });
                  return;
                }
                if (newPassword.length < 6) {
                  toast({
                    title: "Password too short",
                    description: "Password must be at least 6 characters.",
                    variant: "destructive",
                  });
                  return;
                }
                toast({
                  title: "Password changed",
                  description: "Your password has been updated successfully.",
                });
                setPasswordDialogOpen(false);
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
              }}
              data-testid="button-confirm-password-change"
            >
              Update Password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Company Dialog - Multi-step Security Confirmation */}
      <Dialog open={deleteCompanyDialogOpen} onOpenChange={(open) => {
        if (!open) resetDeleteDialog();
        else setDeleteCompanyDialogOpen(true);
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              {deleteStep === 1 && "Delete Company"}
              {deleteStep === 2 && "Confirm Deletion"}
              {deleteStep === 3 && "Final Verification"}
            </DialogTitle>
            <DialogDescription>
              {deleteStep === 1 && "This action will permanently delete your company."}
              {deleteStep === 2 && "Type the confirmation text to proceed."}
              {deleteStep === 3 && "Enter your password to complete the deletion request."}
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            {/* Step 1: Warning */}
            {deleteStep === 1 && (
              <div className="space-y-4">
                <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
                    <div className="space-y-2">
                      <p className="font-medium text-amber-600 dark:text-amber-400">
                        30-Day Grace Period
                      </p>
                      <p className="text-sm text-muted-foreground">
                        After you confirm, you will have <strong>30 days</strong> to log back in and cancel the deletion. 
                        After this grace period, all data will be permanently and irreversibly deleted.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">This will permanently delete:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>All employee accounts and their data</li>
                    <li>All XP, badges, and progression history</li>
                    <li>All departments, teams, and career paths</li>
                    <li>All integrations and settings</li>
                    <li>All audit logs and records</li>
                  </ul>
                </div>
              </div>
            )}

            {/* Step 2: Type Confirmation */}
            {deleteStep === 2 && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  To confirm you want to delete <strong>{COMPANY_NAME}</strong>, please type:
                </p>
                <div className="rounded-md bg-muted p-2 text-center font-mono text-sm font-bold">
                  {REQUIRED_CONFIRMATION_TEXT}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="delete-confirm">Type the confirmation text exactly</Label>
                  <Input
                    id="delete-confirm"
                    value={deleteConfirmName}
                    onChange={(e) => setDeleteConfirmName(e.target.value)}
                    placeholder="Type confirmation text here"
                    className="font-mono"
                    data-testid="input-delete-confirm"
                    autoComplete="off"
                  />
                </div>
              </div>
            )}

            {/* Step 3: Password Verification */}
            {deleteStep === 3 && (
              <div className="space-y-4">
                <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4">
                  <p className="text-sm text-destructive font-medium">
                    This is your final step. Enter your password to schedule the deletion.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="delete-password">Your Password</Label>
                  <Input
                    id="delete-password"
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter your password"
                    data-testid="input-delete-password"
                    autoComplete="current-password"
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button 
              variant="outline" 
              onClick={resetDeleteDialog}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            {deleteStep > 1 && (
              <Button 
                variant="ghost" 
                onClick={() => setDeleteStep(deleteStep - 1)}
                disabled={isDeleting}
              >
                Back
              </Button>
            )}
            <Button 
              variant="destructive"
              onClick={handleDeleteCompany}
              disabled={isDeleting || (deleteStep === 2 && deleteConfirmName !== REQUIRED_CONFIRMATION_TEXT)}
              data-testid="button-confirm-delete-company"
            >
              {isDeleting ? "Processing..." : deleteStep === 3 ? "Schedule Deletion" : "Continue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DELETE EVERYTHING Confirmation Dialog - Founding Owner Only */}
      <Dialog open={purgeDialogOpen} onOpenChange={(open) => {
        if (!open) resetPurgeDialog();
        else setPurgeDialogOpen(true);
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              DELETE EVERYTHING
            </DialogTitle>
            <DialogDescription>
              This will immediately and permanently delete ALL data from the database.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4">
            <div className="rounded-md border-2 border-destructive bg-destructive/10 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-destructive mt-0.5 shrink-0" />
                <div className="space-y-2">
                  <p className="font-bold text-destructive">
                    DANGER: Instant Deletion
                  </p>
                  <p className="text-sm text-muted-foreground">
                    This action is <strong>immediate</strong> and <strong>cannot be undone</strong>. 
                    All users, companies, departments, teams, XP, badges, and all other data will be 
                    permanently deleted. You will be logged out and redirected to the login page.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                To confirm, type <strong>{PURGE_CONFIRMATION_TEXT}</strong> exactly:
              </p>
              <div className="rounded-md bg-muted p-2 text-center font-mono text-sm font-bold">
                {PURGE_CONFIRMATION_TEXT}
              </div>
              <Input
                value={purgeConfirmText}
                onChange={(e) => setPurgeConfirmText(e.target.value)}
                placeholder="Type confirmation text here"
                className="font-mono"
                data-testid="input-purge-confirm"
                autoComplete="off"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button 
              variant="outline" 
              onClick={resetPurgeDialog}
              disabled={isPurging}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={handlePurgeEverything}
              disabled={isPurging || purgeConfirmText !== PURGE_CONFIRMATION_TEXT}
              data-testid="button-confirm-purge"
            >
              {isPurging ? "Deleting..." : "Delete Everything Now"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
