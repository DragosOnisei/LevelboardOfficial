import { useLocation, Link } from "wouter";
import { 
  LayoutDashboard, Users, Trophy, BookOpen, 
  Target, User, Award, BarChart3, Gift, ClipboardCheck,
  Building2, Link2, FileText, Shield, Bell, Palette, TrendingUp, Home, ClipboardList, ShoppingBag, Calculator, FolderKanban
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth-context";
import { RankBadge } from "@/components/game/rank-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTheme } from "@/lib/theme-provider";
import { useQuery } from "@tanstack/react-query";
import type { UserRole, Rank, Company } from "@shared/schema";
import logoLight from "@assets/LevelBoard_logo_-_BlackText_1766765178684.png";
import logoDark from "@assets/LevelBoard_logo_-_WhiteText_1766765178683.png";

interface NavItem {
  title: string;
  url: string;
  icon: typeof LayoutDashboard;
}

const employeeNavItems: NavItem[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Houses", url: "/houses", icon: Home },
  { title: "Skill Tree", url: "/skill-tree", icon: Target },
  { title: "Assignments", url: "/assignments", icon: ClipboardCheck },
  { title: "Career Path", url: "/career", icon: TrendingUp },
  { title: "Assessments", url: "/assessments", icon: ClipboardList },
  // MARKETPLACE_HIDDEN: { title: "Marketplace", url: "/marketplace", icon: ShoppingBag },
  { title: "Profile", url: "/profile", icon: User },
];

// Manager has two sections - regular items + manager-specific tools
const managerBaseItems: NavItem[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Houses", url: "/houses", icon: Home },
  { title: "Skill Tree", url: "/skill-tree", icon: Target },
  { title: "Assignments", url: "/assignments", icon: ClipboardCheck },
  { title: "Career Path", url: "/career", icon: TrendingUp },
  { title: "Assessments", url: "/assessments", icon: ClipboardList },
  // MARKETPLACE_HIDDEN: { title: "Marketplace", url: "/marketplace", icon: ShoppingBag },
];

const managerToolsItems: NavItem[] = [
  { title: "Team Members", url: "/team", icon: Users },
  { title: "Team Analytics", url: "/team-analytics", icon: BarChart3 },
  { title: "XP Rules", url: "/xp-rules", icon: Target },
  { title: "Reward Approvals", url: "/rewards", icon: Gift },
  { title: "Profile", url: "/profile", icon: User },
];

// Combined for backward compatibility
const managerNavItems: NavItem[] = [...managerBaseItems, ...managerToolsItems];

const ownerNavItems: NavItem[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Employee Management", url: "/users", icon: Shield },
  { title: "Career Paths", url: "/templates", icon: Award },
  { title: "Departments & Houses", url: "/departments", icon: Building2 },
  { title: "Assessments", url: "/assessments", icon: ClipboardList },
  // MARKETPLACE_HIDDEN: { title: "Marketplace", url: "/marketplace", icon: ShoppingBag },
  { title: "Global Rewards", url: "/rewards", icon: Gift },
  { title: "All Analytics", url: "/analytics", icon: BarChart3 },
  { title: "Audit Logs", url: "/audit-logs", icon: FileText },
  { title: "Integrations", url: "/integrations", icon: Link2 },
  { title: "Branding", url: "/branding", icon: Palette },
  { title: "Profile", url: "/profile", icon: User },
];

const hrNavItems: NavItem[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Employee Management", url: "/users", icon: Users },
  { title: "Departments", url: "/departments", icon: Building2 },
  { title: "Assessments", url: "/assessments", icon: ClipboardCheck },
  { title: "Career Paths", url: "/templates", icon: Award },
  // MARKETPLACE_HIDDEN: { title: "Marketplace", url: "/marketplace", icon: ShoppingBag },
  { title: "All Analytics", url: "/analytics", icon: BarChart3 },
  { title: "Profile", url: "/profile", icon: User },
];

const accountantNavItems: NavItem[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Employee Management", url: "/users", icon: Users },
  // MARKETPLACE_HIDDEN: { title: "Marketplace", url: "/marketplace", icon: ShoppingBag },
  { title: "Departments", url: "/departments", icon: Building2 },
  { title: "All Analytics", url: "/analytics", icon: BarChart3 },
  { title: "Profile", url: "/profile", icon: User },
];

const integrationsItems: NavItem[] = [
  { title: "Projects", url: "/project-tracking", icon: FolderKanban },
];

const navItemsByRole: Record<UserRole, NavItem[]> = {
  employee: employeeNavItems,
  manager: managerNavItems,
  hr: hrNavItems,
  accountant: accountantNavItems,
  owner: ownerNavItems,
};

interface CareerTemplate {
  id: string;
  name: string;
}

interface DashboardUser {
  careerPathId?: string | null;
}

interface DashboardStats {
  user: DashboardUser;
}

export function AppSidebar() {
  const [location] = useLocation();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { setOpenMobile, isMobile } = useSidebar();

  const { data: company } = useQuery<Company>({
    queryKey: ["/api/company"],
    enabled: !!user,
  });

  const { data: notionStatus } = useQuery<{ connected: boolean }>({
    queryKey: ["/api/notion/status"],
    enabled: !!user,
  });

  // Fetch dashboard stats to get the correct careerPathId
  const { data: dashboardStats } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats?role=employee"],
    enabled: !!user && user.role === "employee",
  });

  // Use careerPathId from dashboard stats (more accurate) or fall back to user
  const careerPathId = dashboardStats?.user?.careerPathId || user?.careerPathId;

  // Fetch career template for career path name
  const { data: careerTemplate } = useQuery<CareerTemplate>({
    queryKey: ["/api/career-templates", careerPathId],
    enabled: !!careerPathId,
  });

  const handleNavClick = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  if (!user) return null;

  const navItems = navItemsByRole[user.role as UserRole] || employeeNavItems;
  const initials = user.displayName
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const defaultLogo = theme === "dark" ? logoDark : logoLight;
  const companyLogo = company?.logo || null;
  const companyName = company?.name || "Levelboard";

  return (
    <Sidebar>
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          {companyLogo ? (
            <img 
              src={companyLogo} 
              alt={companyName} 
              className="h-9 w-9 object-contain rounded"
            />
          ) : (
            <img 
              src={defaultLogo} 
              alt={companyName} 
              className="h-9 w-9 object-contain"
            />
          )}
          <div className="flex flex-col">
            <span className="font-semibold text-sm">{companyName}</span>
            <span className="text-xs text-muted-foreground capitalize">{user.role === "hr" ? "HR" : user.role === "accountant" ? "Accountant" : user.role} Portal</span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {user.role === "manager" ? (
          <>
            <SidebarGroup>
              <SidebarGroupLabel>Navigation</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {managerBaseItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={location === item.url}
                        data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        <Link href={item.url} onClick={handleNavClick}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>Manager Tools</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {managerToolsItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={location === item.url}
                        data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        <Link href={item.url} onClick={handleNavClick}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            {notionStatus?.connected && (
              <SidebarGroup>
                <SidebarGroupLabel>Integrations</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {integrationsItems.map((item) => (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          asChild
                          isActive={location === item.url}
                          data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          <Link href={item.url} onClick={handleNavClick}>
                            <item.icon className="h-4 w-4" />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
          </>
        ) : (
          <>
            <SidebarGroup>
              <SidebarGroupLabel>Navigation</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={location === item.url}
                        data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        <Link href={item.url} onClick={handleNavClick}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            {notionStatus?.connected && (
              <SidebarGroup>
                <SidebarGroupLabel>Integrations</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {integrationsItems.map((item) => (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          asChild
                          isActive={location === item.url}
                          data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          <Link href={item.url} onClick={handleNavClick}>
                            <item.icon className="h-4 w-4" />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
          </>
        )}
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-sidebar-border">
        <Link href="/profile" onClick={handleNavClick}>
          <div 
            className="flex items-center gap-3 cursor-pointer rounded-md p-2 -m-2 hover-elevate"
            data-testid="link-sidebar-profile"
          >
            <Avatar className="h-9 w-9">
              {user.avatar && <AvatarImage src={user.avatar} alt={user.displayName} />}
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-medium">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-sm font-medium truncate">{user.displayName}</span>
              <span className="text-xs text-muted-foreground truncate">{careerTemplate?.name || user.titleLabel || "Employee"}</span>
            </div>
          </div>
        </Link>
      </SidebarFooter>
    </Sidebar>
  );
}
