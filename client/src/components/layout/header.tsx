import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth-context";
import { LogOut, Coins } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";

interface UserProfile {
  coins?: number;
}

export function Header() {
  const { user, logout } = useAuth();
  
  const { data: userProfile } = useQuery<UserProfile>({
    queryKey: ["/api/me"],
    enabled: !!user,
  });
  
  const coins = userProfile?.coins ?? 0;
  
  return (
    <header className="flex items-center justify-between gap-4 p-3 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex items-center gap-2">
        <SidebarTrigger data-testid="button-sidebar-toggle" />
        <Separator orientation="vertical" className="h-6" />
        <span className="text-sm text-muted-foreground hidden sm:inline">
          {user ? `Welcome, ${user.displayName.split(" ")[0]}` : "Welcome back"}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Link href="/coins">
              <div 
                className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 cursor-pointer hover-elevate"
                data-testid="display-coins"
              >
                <Coins className="h-4 w-4" />
                <span className="text-sm font-medium">{coins.toLocaleString()}</span>
              </div>
            </Link>
          </TooltipTrigger>
          <TooltipContent>View Coin Activity</TooltipContent>
        </Tooltip>
        <NotificationCenter />
        <ThemeToggle />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={logout}
              data-testid="button-sign-out-header"
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Sign Out</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
