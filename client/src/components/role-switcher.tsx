import { User, Users, Crown, Briefcase, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth-context";
import type { UserRole } from "@shared/schema";

const roleIcons: Record<UserRole, typeof User> = {
  employee: User,
  manager: Users,
  hr: Briefcase,
  accountant: Calculator,
  owner: Crown,
};

const roleLabels: Record<UserRole, string> = {
  employee: "Employee View",
  manager: "Manager View",
  hr: "HR View",
  accountant: "Accountant View",
  owner: "Owner View",
};

export function RoleSwitcher() {
  const { user, switchRole } = useAuth();

  if (!user) return null;

  const CurrentIcon = roleIcons[user.role as UserRole] || User;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2" data-testid="button-role-switcher">
          <CurrentIcon className="h-4 w-4" />
          <span className="hidden sm:inline capitalize">{user.role}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Switch Role (Demo)</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {(Object.keys(roleLabels) as UserRole[]).map((role) => {
          const Icon = roleIcons[role];
          const isActive = user.role === role;
          return (
            <DropdownMenuItem
              key={role}
              onClick={() => switchRole(role)}
              className={isActive ? "bg-accent" : ""}
              data-testid={`role-option-${role}`}
            >
              <Icon className="h-4 w-4 mr-2" />
              {roleLabels[role]}
              {isActive && (
                <span className="ml-auto text-xs text-muted-foreground">Active</span>
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
