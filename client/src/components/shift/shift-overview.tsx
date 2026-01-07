import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Clock, Coffee, PlayCircle, PauseCircle, Users, Home, Palmtree, Thermometer, Laptop } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface ShiftUser {
  id: string;
  displayName: string;
  avatar: string | null;
  role: string;
  departmentId?: string;
  workStatus?: string;
}

interface ShiftData {
  id: string;
  shiftStartAt: string;
  status: string;
  totalBreakSeconds: number;
}

interface EmployeeShiftStatus {
  user: ShiftUser;
  status: "not_started" | "working" | "on_break" | "completed";
  shift: ShiftData | null;
  activeBreak: { breakStartAt: string } | null;
}

interface ManagerOverviewResponse {
  overview: EmployeeShiftStatus[];
}

interface DepartmentOverview {
  department: { id: string; name: string };
  employees: EmployeeShiftStatus[];
  summary: {
    total: number;
    working: number;
    onBreak: number;
    notStarted: number;
  };
}

interface OwnerOverviewResponse {
  departments: DepartmentOverview[];
}

function formatElapsedTime(startTime: string): string {
  const start = new Date(startTime).getTime();
  const now = Date.now();
  const seconds = Math.floor((now - start) / 1000);
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function StatusBadge({ status }: { status: EmployeeShiftStatus["status"] }) {
  switch (status) {
    case "working":
      return (
        <Badge variant="default" className="bg-green-500 hover:bg-green-600 text-white no-default-hover-elevate">
          <PlayCircle className="w-3 h-3 mr-1" />
          Working
        </Badge>
      );
    case "on_break":
      return (
        <Badge variant="default" className="bg-orange-500 hover:bg-orange-600 text-white no-default-hover-elevate">
          <Coffee className="w-3 h-3 mr-1" />
          On Break
        </Badge>
      );
    case "not_started":
      return (
        <Badge variant="secondary" className="no-default-hover-elevate">
          <PauseCircle className="w-3 h-3 mr-1" />
          Not Started
        </Badge>
      );
    default:
      return null;
  }
}

function WorkStatusIcon({ workStatus }: { workStatus?: string }) {
  const statusConfig: Record<string, { icon: typeof Home; color: string; label: string }> = {
    vacation: { icon: Palmtree, color: "text-amber-500", label: "On Vacation" },
    sick: { icon: Thermometer, color: "text-red-500", label: "Out Sick" },
    remote: { icon: Laptop, color: "text-blue-500", label: "Working Remote" },
    home: { icon: Home, color: "text-green-500", label: "At Home" },
  };
  
  const config = statusConfig[workStatus || "home"] || statusConfig.home;
  const Icon = config.icon;
  
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex cursor-default">
          <Icon className={`h-3.5 w-3.5 ${config.color}`} />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <p>{config.label}</p>
      </TooltipContent>
    </Tooltip>
  );
}

function EmployeeShiftCard({ employee }: { employee: EmployeeShiftStatus }) {
  const { user, status, shift } = employee;
  
  return (
    <Link href={`/profile/${user.id}`}>
      <div 
        className="flex items-center gap-3 p-3 rounded-lg border bg-card cursor-pointer hover-elevate"
        data-testid={`shift-employee-${user.id}`}
      >
        <Avatar className="h-10 w-10">
          <AvatarImage src={user.avatar || undefined} alt={user.displayName} />
          <AvatarFallback>
            {user.displayName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-medium truncate">{user.displayName}</p>
            <WorkStatusIcon workStatus={user.workStatus} />
          </div>
          {shift && (
            <p className="text-xs text-muted-foreground">
              Started {formatElapsedTime(shift.shiftStartAt)} ago
            </p>
          )}
        </div>
        
        <StatusBadge status={status} />
      </div>
    </Link>
  );
}

export function ManagerShiftOverview() {
  const { data, isLoading } = useQuery<ManagerOverviewResponse>({
    queryKey: ["/api/shifts/overview/manager"],
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="w-5 h-5" />
            Team Shift Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-16 bg-muted rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const overview = data?.overview || [];
  const working = overview.filter(e => e.status === "working").length;
  const onBreak = overview.filter(e => e.status === "on_break").length;
  const notStarted = overview.filter(e => e.status === "not_started").length;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="w-5 h-5" />
            Team Shift Status
          </CardTitle>
          <div className="flex gap-2">
            <Badge variant="outline" className="text-green-600 dark:text-green-400 border-green-600 dark:border-green-400">
              {working} Working
            </Badge>
            <Badge variant="outline" className="text-orange-600 dark:text-orange-400 border-orange-600 dark:border-orange-400">
              {onBreak} On Break
            </Badge>
            <Badge variant="outline">
              {notStarted} Not Started
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {overview.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            No team members found in your department
          </p>
        ) : (
          <div className="space-y-2">
            {overview.map(employee => (
              <EmployeeShiftCard key={employee.user.id} employee={employee} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function OwnerShiftOverview() {
  const { data, isLoading } = useQuery<OwnerOverviewResponse>({
    queryKey: ["/api/shifts/overview/owner"],
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Company Shift Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            {[1, 2].map(i => (
              <div key={i} className="space-y-2">
                <div className="h-6 w-32 bg-muted rounded" />
                <div className="h-16 bg-muted rounded-lg" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const departments = data?.departments || [];
  
  // Calculate totals
  const totalWorking = departments.reduce((sum, d) => sum + d.summary.working, 0);
  const totalOnBreak = departments.reduce((sum, d) => sum + d.summary.onBreak, 0);
  const totalNotStarted = departments.reduce((sum, d) => sum + d.summary.notStarted, 0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Company Shift Overview
          </CardTitle>
          <div className="flex gap-2 flex-wrap">
            <Badge variant="outline" className="text-green-600 dark:text-green-400 border-green-600 dark:border-green-400">
              {totalWorking} Working
            </Badge>
            <Badge variant="outline" className="text-orange-600 dark:text-orange-400 border-orange-600 dark:border-orange-400">
              {totalOnBreak} On Break
            </Badge>
            <Badge variant="outline">
              {totalNotStarted} Not Started
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {departments.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            No departments found
          </p>
        ) : (
          <div className="space-y-6">
            {departments.map(dept => (
              <div key={dept.department.id}>
                <h3 className="font-semibold text-sm mb-2">{dept.department.name}</h3>
                {dept.employees.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2">
                    No employees in this department
                  </p>
                ) : (
                  <div className="space-y-2">
                    {dept.employees.map(employee => (
                      <EmployeeShiftCard key={employee.user.id} employee={employee} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
