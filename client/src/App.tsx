import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-provider";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { ToastProvider } from "@/components/notifications/notification-toast";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Header } from "@/components/layout/header";
import NotFound from "@/pages/not-found";
import EmployeeDashboard from "@/pages/employee-dashboard";
import ManagerDashboard from "@/pages/manager-dashboard";
import OwnerDashboard from "@/pages/owner-dashboard";
import SettingsPage from "@/pages/settings";
import PlaceholderPage from "@/pages/placeholder-page";
import type { UserRole } from "@shared/schema";

function DashboardRouter() {
  const { user } = useAuth();
  
  if (!user) return null;

  const role = user.role as UserRole;

  // Role-specific dashboard routing
  switch (role) {
    case "owner":
      return <OwnerDashboard />;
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
      
      {/* Settings - renders role-specific content */}
      <Route path="/settings" component={SettingsPage} />
      
      {/* Employee Routes */}
      <Route path="/skill-tree">
        <PlaceholderPage title="Skill Tree" description="Explore and unlock skill nodes in your specialization paths" />
      </Route>
      <Route path="/tutorials">
        <PlaceholderPage title="Tutorials" description="Learn new skills and earn XP through guided tutorials" />
      </Route>
      <Route path="/assessments">
        <PlaceholderPage title="Assessments" description="Complete self-assessments and view your progress" />
      </Route>
      <Route path="/team">
        <PlaceholderPage title="Team Directory" description="View your team members and their badges" />
      </Route>
      <Route path="/profile">
        <PlaceholderPage title="My Profile" description="View and edit your profile information" />
      </Route>
      
      {/* Manager Routes */}
      <Route path="/team-analytics">
        <PlaceholderPage title="Team Analytics" description="Deep dive into your team's performance metrics" />
      </Route>
      <Route path="/leaderboard">
        <PlaceholderPage title="Leaderboard" description="View team rankings by XP, contributions, and quality" />
      </Route>
      <Route path="/xp-rules">
        <PlaceholderPage title="XP Rules" description="Configure XP awards for your team's activities" />
      </Route>
      <Route path="/rewards">
        <PlaceholderPage title="Reward Approvals" description="Review and approve pending reward requests" />
      </Route>
      
      {/* Owner Routes */}
      <Route path="/departments">
        <PlaceholderPage title="Departments & Teams" description="Manage your organization structure" />
      </Route>
      <Route path="/analytics">
        <PlaceholderPage title="Organization Analytics" description="View analytics across all departments and teams" />
      </Route>
      <Route path="/templates">
        <PlaceholderPage title="Career Templates" description="Configure career paths and progression rules" />
      </Route>
      <Route path="/integrations">
        <PlaceholderPage title="Integrations" description="Connect external services like Notion" />
      </Route>
      <Route path="/branding">
        <PlaceholderPage title="Branding" description="Configure your organization's white-label settings" />
      </Route>
      <Route path="/audit-logs">
        <PlaceholderPage title="Audit Logs" description="View all system activity and changes" />
      </Route>
      <Route path="/users">
        <PlaceholderPage title="User Management" description="Manage users and their permissions" />
      </Route>
      
      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function AppLayout() {
  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3.5rem",
  } as React.CSSProperties;

  return (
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
              <AppLayout />
            </ToastProvider>
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
