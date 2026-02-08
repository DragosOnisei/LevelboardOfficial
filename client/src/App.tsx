import { useState, useEffect } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-provider";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { ToastProvider } from "@/components/notifications/notification-toast";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Header } from "@/components/layout/header";
import { OwnerTour } from "@/components/tutorial/owner-tour";
import { ManagerTour } from "@/components/tutorial/manager-tour";
import { EmployeeTour } from "@/components/tutorial/employee-tour";
import { useTourStatus } from "@/hooks/use-tour-status";
import NotFound from "@/pages/not-found";
import LandingPage from "@/pages/landing";
import EmployeeDashboard from "@/pages/employee-dashboard";
import ManagerDashboard from "@/pages/manager-dashboard";
import OwnerDashboard from "@/pages/owner-dashboard";
import HRDashboard from "@/pages/hr-dashboard";
import AccountantDashboard from "@/pages/accountant-dashboard";
import TutorialsPage from "@/pages/tutorials";
import XpRulesPage from "@/pages/xp-rules";
import RewardsPage from "@/pages/rewards";
import DepartmentsPage from "@/pages/departments";
import AnalyticsPage from "@/pages/analytics";
import CareerTemplatesPage from "@/pages/career-templates";
import IntegrationsPage from "@/pages/integrations";
import BrandingPage from "@/pages/branding";
import AuditLogsPage from "@/pages/audit-logs";
import UserManagementPage from "@/pages/user-management";
import TeamAnalyticsPage from "@/pages/team-analytics";
import LeaderboardPage from "@/pages/leaderboard";
import AssignmentsPage from "@/pages/assignments";
import TeamMembersPage from "@/pages/team-members";
import HousesDashboard from "@/pages/houses";
import SkillTreePage from "@/pages/skill-tree";
import ProfilePage from "@/pages/profile";
import CareerOverviewPage from "@/pages/career-overview";
import CreateAssignmentPage from "@/pages/create-assignment";
import TakeAssignmentPage from "@/pages/take-assignment";
import AssignmentDetailsPage from "@/pages/assignment-details";
import EditAssignmentPage from "@/pages/edit-assignment";
import TutorialDetailPage from "@/pages/tutorial-detail";
import PlaceholderPage from "@/pages/placeholder-page";
import OnboardingPage from "@/pages/onboarding";
import InvitePage from "@/pages/invite";
import EditEmployeePage from "@/pages/edit-employee";
import AssessmentsPage from "@/pages/assessments";
import AssessmentQuestionsPage from "@/pages/assessment-questions";
import AssessmentFormPage from "@/pages/assessment-form";
import MarketplacePage from "@/pages/marketplace";
import CoinActivityPage from "@/pages/coin-activity";
import HousePointsLeaderboardPage from "@/pages/house-points-leaderboard";
import XPLeaderboardPage from "@/pages/xp-leaderboard";
import ProjectTrackingPage from "@/pages/project-tracking";
import type { UserRole } from "@shared/schema";

function DashboardRouter() {
  const { user } = useAuth();
  
  if (!user) return null;

  const role = user.role as UserRole;

  // Role-specific dashboard routing
  switch (role) {
    case "owner":
      return <OwnerDashboard />;
    case "hr":
      return <HRDashboard />;
    case "accountant":
      return <AccountantDashboard />;
    case "manager":
      return <ManagerDashboard />;
    default:
      return <EmployeeDashboard />;
  }
}

function Router() {
  return (
    <Switch>
      {/* Main Dashboard - renders based on role */}
      <Route path="/" component={DashboardRouter} />
      
      {/* Employee Routes */}
      <Route path="/career" component={CareerOverviewPage} />
      <Route path="/skill-tree" component={SkillTreePage} />
      <Route path="/tutorial/:skillId" component={TutorialDetailPage} />
      <Route path="/tutorials" component={TutorialsPage} />
      <Route path="/assignments/create" component={CreateAssignmentPage} />
      <Route path="/assignments/:id/edit" component={EditAssignmentPage} />
      <Route path="/assignments/:id/take" component={TakeAssignmentPage} />
      <Route path="/assignments/:id/details" component={AssignmentDetailsPage} />
      <Route path="/assignments" component={AssignmentsPage} />
      <Route path="/assessments/questions" component={AssessmentQuestionsPage} />
      <Route path="/assessments/:assignmentId" component={AssessmentFormPage} />
      <Route path="/assessments" component={AssessmentsPage} />
      <Route path="/houses" component={HousesDashboard} />
      <Route path="/team" component={TeamMembersPage} />
      <Route path="/profile/:userId" component={ProfilePage} />
      <Route path="/profile" component={ProfilePage} />
      {/* MARKETPLACE_HIDDEN: <Route path="/marketplace" component={MarketplacePage} /> */}
      <Route path="/coins" component={CoinActivityPage} />
      
      {/* Manager Routes */}
      <Route path="/team-analytics" component={TeamAnalyticsPage} />
      <Route path="/leaderboard" component={LeaderboardPage} />
      <Route path="/house-points-leaderboard" component={HousePointsLeaderboardPage} />
      <Route path="/xp-leaderboard" component={XPLeaderboardPage} />
      <Route path="/xp-rules" component={XpRulesPage} />
      <Route path="/rewards" component={RewardsPage} />
      
      {/* Owner Routes */}
      <Route path="/departments" component={DepartmentsPage} />
      <Route path="/analytics" component={AnalyticsPage} />
      <Route path="/templates" component={CareerTemplatesPage} />
      <Route path="/career-templates" component={CareerTemplatesPage} />
      <Route path="/integrations" component={IntegrationsPage} />
      <Route path="/project-tracking" component={ProjectTrackingPage} />
      <Route path="/branding" component={BrandingPage} />
      <Route path="/audit-logs" component={AuditLogsPage} />
      <Route path="/users" component={UserManagementPage} />
      <Route path="/users/:userId/edit" component={EditEmployeePage} />
      
      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function AppContent() {
  const { isLoading, isAuthenticated, authUser, user } = useAuth();
  const [location, setLocation] = useLocation();
  const [showOwnerTour, setShowOwnerTour] = useState(false);
  const [showManagerTour, setShowManagerTour] = useState(false);
  const [showEmployeeTour, setShowEmployeeTour] = useState(false);
  
  const { 
    tourStatus, 
    isLoading: tourStatusLoading,
    markEmployeeTourCompleted, 
    markManagerTourCompleted, 
    markOwnerTourCompleted 
  } = useTourStatus(isAuthenticated && !!authUser?.email);
  
  // Check if we should show the owner tour after onboarding
  useEffect(() => {
    const shouldShowTour = localStorage.getItem("levelboard_show_owner_tour");
    const isOwner = authUser?.ownerLevel && authUser.ownerLevel > 0;
    
    // Only proceed if user data is fully loaded (not just authenticated)
    if (!authUser || isLoading || tourStatusLoading) return;
    
    if (shouldShowTour === "true" && isAuthenticated && isOwner) {
      // Clear the trigger flag
      localStorage.removeItem("levelboard_show_owner_tour");
      // Only show tour if it hasn't been completed before (check database)
      if (!tourStatus.ownerTourCompleted) {
        // Show tour after a brief delay for UI to settle
        setTimeout(() => setShowOwnerTour(true), 800);
      }
    }
  }, [isAuthenticated, authUser, isLoading, tourStatus, tourStatusLoading]);

  // Handle ?invitation_accepted=true from OAuth callback (auto-accepted invitation)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("invitation_accepted") === "true") {
      // Set the employee tour flag
      localStorage.setItem("levelboard_show_employee_tour", "true");
      // Clean up the pending invitation token
      localStorage.removeItem("levelboard_pending_invitation");
      // Remove query param from URL without reload
      window.history.replaceState({}, "", "/");
    }
  }, []);

  // Detect promotions and trigger appropriate tours
  useEffect(() => {
    if (!user || isLoading) return;
    
    const storedRole = localStorage.getItem("levelboard_user_role");
    const currentRole = user.role;
    
    // Store the role if not already stored
    if (!storedRole) {
      localStorage.setItem("levelboard_user_role", currentRole);
      return;
    }
    
    // Check for promotion (role change)
    if (storedRole !== currentRole) {
      // Update stored role
      localStorage.setItem("levelboard_user_role", currentRole);
      
      // Trigger appropriate tour based on new role
      if (currentRole === "manager" && storedRole === "employee") {
        // Promoted from employee to manager
        localStorage.setItem("levelboard_show_manager_tour", "true");
      } else if (currentRole === "owner" && (storedRole === "employee" || storedRole === "manager")) {
        // Promoted to owner
        localStorage.setItem("levelboard_show_owner_tour", "true");
      }
    }
  }, [user, isLoading]);

  // Check if we should show the manager tour after promotion
  useEffect(() => {
    const shouldShowManagerTour = localStorage.getItem("levelboard_show_manager_tour");
    
    // Only proceed if user data is fully loaded and user is a manager
    if (!user || isLoading || tourStatusLoading) return;
    const isManager = user.role === "manager";
    
    if (shouldShowManagerTour === "true" && isAuthenticated && isManager) {
      // Clear the trigger flag
      localStorage.removeItem("levelboard_show_manager_tour");
      // Only show tour if it hasn't been completed before (check database)
      if (!tourStatus.managerTourCompleted) {
        // Show tour after a brief delay for UI to settle
        setTimeout(() => setShowManagerTour(true), 800);
      }
    }
  }, [isAuthenticated, user, isLoading, tourStatus, tourStatusLoading]);

  // Check if we should show the employee tour after invitation acceptance
  useEffect(() => {
    const shouldShowEmployeeTour = localStorage.getItem("levelboard_show_employee_tour");
    
    // Only proceed if user data is fully loaded and user is an employee (not owner)
    if (!authUser || isLoading || tourStatusLoading) return;
    const isEmployee = !authUser.ownerLevel || authUser.ownerLevel === 0;
    
    if (shouldShowEmployeeTour === "true" && isAuthenticated && isEmployee) {
      // Clear the trigger flag
      localStorage.removeItem("levelboard_show_employee_tour");
      // Only show tour if it hasn't been completed before (check database)
      if (!tourStatus.employeeTourCompleted) {
        // Show tour after a brief delay for UI to settle
        setTimeout(() => setShowEmployeeTour(true), 800);
      }
    }
  }, [isAuthenticated, authUser, isLoading, tourStatus, tourStatusLoading]);

  const handleOwnerTourComplete = () => {
    setShowOwnerTour(false);
    markOwnerTourCompleted();
  };

  const handleEmployeeTourComplete = () => {
    setShowEmployeeTour(false);
    markEmployeeTourCompleted();
  };

  const handleManagerTourComplete = () => {
    setShowManagerTour(false);
    markManagerTourCompleted();
  };
  
  // Fetch company branding colors
  const { data: company } = useQuery<{
    primaryColor?: string | null;
    accentColor?: string | null;
  }>({
    queryKey: ["/api/company"],
    enabled: isAuthenticated,
  });

  // Apply company colors globally
  useEffect(() => {
    if (company?.primaryColor || company?.accentColor) {
      const root = document.documentElement;
      const hexToHsl = (hex: string): string => {
        const r = parseInt(hex.slice(1, 3), 16) / 255;
        const g = parseInt(hex.slice(3, 5), 16) / 255;
        const b = parseInt(hex.slice(5, 7), 16) / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h = 0, s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          switch (max) {
            case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
            case g: h = ((b - r) / d + 2) / 6; break;
            case b: h = ((r - g) / d + 4) / 6; break;
          }
        }
        return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
      };
      if (company.primaryColor) {
        root.style.setProperty("--primary", hexToHsl(company.primaryColor));
      }
      if (company.accentColor) {
        root.style.setProperty("--accent", hexToHsl(company.accentColor));
      }
    }
  }, [company?.primaryColor, company?.accentColor]);
  
  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3.5rem",
  } as React.CSSProperties;

  // Show invite page regardless of auth status (before auth checks)
  if (location.startsWith("/invite/")) {
    return <InvitePage />;
  }

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  // Show landing page if not authenticated
  if (!isAuthenticated) {
    return <LandingPage />;
  }

  // Check for pending invitation from localStorage OR from API response
  // API response is the fallback when localStorage is lost (different browser, cleared, etc.)
  const localStorageInvitation = localStorage.getItem("levelboard_pending_invitation");
  const apiInvitationToken = (authUser as any)?.pendingInvitationToken;
  const pendingInvitation = localStorageInvitation || apiInvitationToken;
  
  if (pendingInvitation && !location.startsWith("/invite/")) {
    // Redirect to the invite page to complete acceptance
    setLocation(`/invite/${pendingInvitation}`);
    return null;
  }

  // Redirect to onboarding if not completed (only for owners, not invited employees)
  const needsOnboarding = authUser && !authUser.onboardingComplete;
  if (needsOnboarding && location !== "/onboarding" && !pendingInvitation) {
    setLocation("/onboarding");
    return null;
  }

  // Show onboarding page without sidebar layout
  if (location === "/onboarding") {
    return <OnboardingPage />;
  }

  return (
    <>
      <SidebarProvider style={sidebarStyle}>
        <div className="flex h-screen w-full">
          <AppSidebar />
          <div className="flex flex-col flex-1 overflow-hidden">
            <Header />
            <main className="flex-1 overflow-y-auto">
              <Router />
            </main>
          </div>
        </div>
      </SidebarProvider>
      <OwnerTour isOpen={showOwnerTour} onComplete={handleOwnerTourComplete} />
      <ManagerTour isOpen={showManagerTour} onComplete={handleManagerTourComplete} />
      <EmployeeTour isOpen={showEmployeeTour} onComplete={handleEmployeeTourComplete} />
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <TooltipProvider>
            <ToastProvider>
              <Toaster />
              <AppContent />
            </ToastProvider>
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
