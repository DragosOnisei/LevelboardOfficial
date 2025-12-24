import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { RoleSwitcher } from "@/components/role-switcher";
import { Separator } from "@/components/ui/separator";

export function Header() {
  return (
    <header className="flex items-center justify-between gap-4 p-3 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex items-center gap-2">
        <SidebarTrigger data-testid="button-sidebar-toggle" />
        <Separator orientation="vertical" className="h-6" />
        <span className="text-sm text-muted-foreground hidden sm:inline">
          Welcome back
        </span>
      </div>
      <div className="flex items-center gap-1">
        <RoleSwitcher />
        <NotificationCenter />
        <ThemeToggle />
      </div>
    </header>
  );
}
