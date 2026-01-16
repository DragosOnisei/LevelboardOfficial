import { useState, useEffect, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { PlayCircle, StopCircle, Coffee, ArrowRightCircle, Clock, History, TrendingUp, TrendingDown, Minus, Users, Coins, Flame } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import type { User } from "@shared/schema";

interface CompanySettings {
  coinRewardsEnabled?: boolean;
}

interface ShiftSession {
  id: string;
  userId: string;
  departmentId: string | null;
  sessionDate: string;
  shiftStartAt: string;
  shiftEndAt: string | null;
  totalBreakSeconds: number;
  expectedSeconds: number;
  overtimeSeconds: number;
  deficitSeconds: number;
  status: "active" | "on_break" | "completed";
  breaks?: BreakSession[];
  user?: User;
}

interface BreakSession {
  id: string;
  shiftSessionId: string;
  breakStartAt: string;
  breakEndAt: string | null;
}

interface CurrentShiftResponse {
  shift: ShiftSession | null;
  activeBreak: BreakSession | null;
  breaks?: BreakSession[];
}

interface ShiftHistoryResponse {
  shifts: ShiftSession[];
}

interface UserData {
  id: string;
  role: "employee" | "manager" | "owner";
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, "0")}m ${secs.toString().padStart(2, "0")}s`;
  }
  return `${minutes}m ${secs.toString().padStart(2, "0")}s`;
}

function formatDurationShort(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

interface ShiftControlsProps {
  userRole?: "employee" | "manager" | "owner";
  viewOnly?: boolean;
  targetUserId?: string;
  viewerRole?: "employee" | "manager" | "owner";
}

export function ShiftControls({ userRole = "employee", viewOnly = false, targetUserId, viewerRole }: ShiftControlsProps) {
  const { toast } = useToast();
  const [elapsedTime, setElapsedTime] = useState(0);
  const [breakTime, setBreakTime] = useState(0);
  const [activeTab, setActiveTab] = useState("controls");
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear().toString();
  const currentMonth = currentDate.getMonth().toString();
  
  const [selectedYear, setSelectedYear] = useState<string>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [staffSelectedYear, setStaffSelectedYear] = useState<string>(currentYear);
  const [staffSelectedMonth, setStaffSelectedMonth] = useState<string>(currentMonth);

  const isManagerOrOwner = userRole === "manager" || userRole === "owner";
  const canViewOthersShifts = viewerRole === "manager" || viewerRole === "owner";

  // Fetch company settings to check if coin rewards are enabled
  const { data: companySettings } = useQuery<CompanySettings>({
    queryKey: ["/api/company"],
    staleTime: 60000,
  });
  const coinRewardsEnabled = companySettings?.coinRewardsEnabled ?? false;

  // Constants for overtime calculation
  const EXPECTED_WORK_SECONDS = 28800; // 8 hours
  // Coins per overtime hour: 1 for normal days, 2 for weekends/holidays
  const today = new Date();
  const dayOfWeek = today.getDay();
  const isWeekendDay = dayOfWeek === 0 || dayOfWeek === 6;
  const COINS_PER_HOUR = isWeekendDay ? 2 : 1;

  // Fetch current shift - for own profile or target user if viewing another's profile
  const shiftQueryKey = viewOnly && targetUserId 
    ? ["/api/shifts/user", targetUserId, "current"] 
    : ["/api/shifts/current"];
  
  const { data, isLoading } = useQuery<CurrentShiftResponse>({
    queryKey: shiftQueryKey,
    ...(viewOnly && targetUserId && canViewOthersShifts ? {
      queryFn: async () => {
        const res = await fetch(`/api/shifts/user/${targetUserId}/current`);
        if (!res.ok) throw new Error("Failed to fetch shift");
        return res.json();
      }
    } : {}),
    refetchInterval: 30000,
    enabled: !viewOnly || (viewOnly && canViewOthersShifts),
  });

  // Fetch shift history - for own profile or target user if viewing another's profile
  const historyQueryKey = viewOnly && targetUserId 
    ? ["/api/shifts/user", targetUserId, "history"] 
    : ["/api/shifts/history"];
    
  const { data: historyData, isLoading: historyLoading } = useQuery<ShiftHistoryResponse>({
    queryKey: historyQueryKey,
    ...(viewOnly && targetUserId && canViewOthersShifts ? {
      queryFn: async () => {
        const res = await fetch(`/api/shifts/user/${targetUserId}/history`);
        if (!res.ok) throw new Error("Failed to fetch shift history");
        return res.json();
      }
    } : {}),
    enabled: activeTab === "my-activity" && (!viewOnly || (viewOnly && canViewOthersShifts)),
  });

  const { data: deptHistoryData, isLoading: deptHistoryLoading } = useQuery<ShiftHistoryResponse>({
    queryKey: ["/api/shifts/department-history"],
    enabled: activeTab === "staff-activity" && isManagerOrOwner && !viewOnly,
  });

  const currentShift = data?.shift;
  const activeBreak = data?.activeBreak;

  // Get unique years from shift history (My Activity)
  const years = useMemo(() => {
    if (!historyData?.shifts) return [];
    const yearSet = new Set<string>();
    historyData.shifts.forEach(shift => {
      if (shift.shiftStartAt) {
        yearSet.add(new Date(shift.shiftStartAt).getFullYear().toString());
      }
    });
    return Array.from(yearSet).sort((a, b) => parseInt(b) - parseInt(a));
  }, [historyData?.shifts]);

  // Get months for selected year (My Activity)
  const months = useMemo(() => {
    if (!historyData?.shifts || selectedYear === "all") return [];
    const monthSet = new Set<string>();
    historyData.shifts.forEach(shift => {
      if (shift.shiftStartAt) {
        const date = new Date(shift.shiftStartAt);
        if (date.getFullYear().toString() === selectedYear) {
          monthSet.add(date.getMonth().toString());
        }
      }
    });
    return Array.from(monthSet)
      .sort((a, b) => parseInt(b) - parseInt(a))
      .map(m => ({
        value: m,
        label: format(new Date(2024, parseInt(m), 1), "MMMM")
      }));
  }, [historyData?.shifts, selectedYear]);

  // Filter shifts by year and month (My Activity)
  const filteredShifts = useMemo(() => {
    if (!historyData?.shifts) return [];
    return historyData.shifts.filter(shift => {
      if (!shift.shiftStartAt) return false;
      const date = new Date(shift.shiftStartAt);
      
      if (selectedYear !== "all" && date.getFullYear().toString() !== selectedYear) {
        return false;
      }
      if (selectedMonth !== "all" && date.getMonth().toString() !== selectedMonth) {
        return false;
      }
      return true;
    });
  }, [historyData?.shifts, selectedYear, selectedMonth]);

  // Get unique years from staff shift history
  const staffYears = useMemo(() => {
    if (!deptHistoryData?.shifts) return [];
    const yearSet = new Set<string>();
    deptHistoryData.shifts.forEach(shift => {
      if (shift.shiftStartAt) {
        yearSet.add(new Date(shift.shiftStartAt).getFullYear().toString());
      }
    });
    return Array.from(yearSet).sort((a, b) => parseInt(b) - parseInt(a));
  }, [deptHistoryData?.shifts]);

  // Get months for selected year (Staff Activity)
  const staffMonths = useMemo(() => {
    if (!deptHistoryData?.shifts || staffSelectedYear === "all") return [];
    const monthSet = new Set<string>();
    deptHistoryData.shifts.forEach(shift => {
      if (shift.shiftStartAt) {
        const date = new Date(shift.shiftStartAt);
        if (date.getFullYear().toString() === staffSelectedYear) {
          monthSet.add(date.getMonth().toString());
        }
      }
    });
    return Array.from(monthSet)
      .sort((a, b) => parseInt(b) - parseInt(a))
      .map(m => ({
        value: m,
        label: format(new Date(2024, parseInt(m), 1), "MMMM")
      }));
  }, [deptHistoryData?.shifts, staffSelectedYear]);

  // Filter staff shifts by year and month
  const filteredStaffShifts = useMemo(() => {
    if (!deptHistoryData?.shifts) return [];
    return deptHistoryData.shifts.filter(shift => {
      if (!shift.shiftStartAt) return false;
      const date = new Date(shift.shiftStartAt);
      
      if (staffSelectedYear !== "all" && date.getFullYear().toString() !== staffSelectedYear) {
        return false;
      }
      if (staffSelectedMonth !== "all" && date.getMonth().toString() !== staffSelectedMonth) {
        return false;
      }
      return true;
    });
  }, [deptHistoryData?.shifts, staffSelectedYear, staffSelectedMonth]);

  useEffect(() => {
    if (!currentShift) {
      setElapsedTime(0);
      setBreakTime(0);
      return;
    }

    const updateTimers = () => {
      const now = Date.now();
      const shiftStart = new Date(currentShift.shiftStartAt).getTime();
      const elapsed = Math.floor((now - shiftStart) / 1000);
      setElapsedTime(elapsed);

      if (activeBreak) {
        const breakStart = new Date(activeBreak.breakStartAt).getTime();
        const breakElapsed = Math.floor((now - breakStart) / 1000);
        setBreakTime((currentShift.totalBreakSeconds || 0) + breakElapsed);
      } else {
        setBreakTime(currentShift.totalBreakSeconds || 0);
      }
    };

    updateTimers();
    const interval = setInterval(updateTimers, 1000);
    return () => clearInterval(interval);
  }, [currentShift, activeBreak]);

  const startShiftMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/shifts/start", {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts/current"] });
      queryClient.invalidateQueries({ queryKey: ["/api/shifts/history"] });
      queryClient.invalidateQueries({ queryKey: ["/api/shifts/department-history"] });
      toast({
        title: "Shift Started",
        description: "Your shift has been started. Have a productive day!",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const endShiftMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/shifts/end", {});
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts/current"] });
      queryClient.invalidateQueries({ queryKey: ["/api/shifts/history"] });
      queryClient.invalidateQueries({ queryKey: ["/api/shifts/department-history"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/coins/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/me"] });
      const summary = data.summary;
      const workHours = Math.floor(summary.actualWorkSeconds / 3600);
      const workMinutes = Math.floor((summary.actualWorkSeconds % 3600) / 60);
      const xpMessage = summary.xpAwarded > 0 ? ` (+${summary.xpAwarded} XP for full day!)` : "";
      const coinsMessage = summary.coinsAwarded > 0 ? ` (+${summary.coinsAwarded} coins for overtime!)` : "";
      const hasBonus = summary.isWeekend || summary.isHoliday;
      const bonusMessage = hasBonus && summary.coinsAwarded > 0 
        ? ` (2x ${summary.isHoliday ? 'Holiday' : 'Weekend'} Bonus!)` 
        : "";
      toast({
        title: summary.coinsAwarded > 0 ? "Overtime Rewarded!" : (summary.xpAwarded > 0 ? "Great Work!" : "Shift Ended"),
        description: `Total work time: ${workHours}h ${workMinutes}m${xpMessage}${coinsMessage}${bonusMessage}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const startBreakMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/shifts/break/start", {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts/current"] });
      toast({
        title: "Break Started",
        description: "Enjoy your break!",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const endBreakMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/shifts/break/end", {});
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts/current"] });
      const breakMinutes = Math.floor(data.breakDuration / 60);
      toast({
        title: "Break Ended",
        description: `Break duration: ${breakMinutes} minutes`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Shift Tracker
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse h-20 bg-muted rounded-md" />
        </CardContent>
      </Card>
    );
  }

  const workTime = elapsedTime - breakTime;
  const isOnBreak = currentShift?.status === "on_break";

  const renderShiftItem = (shift: ShiftSession, showUser: boolean = false) => {
    const shiftStart = new Date(shift.shiftStartAt);
    const shiftEnd = shift.shiftEndAt ? new Date(shift.shiftEndAt) : null;
    const totalSeconds = shiftEnd 
      ? Math.floor((shiftEnd.getTime() - shiftStart.getTime()) / 1000) 
      : 0;
    const workSeconds = totalSeconds - (shift.totalBreakSeconds || 0);
    
    return (
      <div 
        key={shift.id} 
        className="p-3 rounded-md border bg-muted/30 space-y-2"
        data-testid={`shift-history-${shift.id}`}
      >
        {showUser && shift.user && (
          <div className="flex items-center gap-2 pb-2 border-b border-border/50">
            <Avatar className="h-8 w-8">
              <AvatarImage src={shift.user.avatar || undefined} alt={shift.user.displayName} />
              <AvatarFallback className="text-xs">{getInitials(shift.user.displayName)}</AvatarFallback>
            </Avatar>
            <span className="font-medium">{shift.user.displayName}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">
            {format(shiftStart, "MMM d, yyyy")}
          </span>
          <span className="text-sm text-muted-foreground">
            {format(shiftStart, "h:mm a")} - {shiftEnd ? format(shiftEnd, "h:mm a") : "In Progress"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-4">
            <span>
              Work: <span className="font-mono text-green-600 dark:text-green-400">{formatDurationShort(workSeconds)}</span>
            </span>
            <span>
              Break: <span className="font-mono text-orange-600 dark:text-orange-400">{formatDurationShort(shift.totalBreakSeconds || 0)}</span>
            </span>
          </div>
          <div className="flex items-center gap-1">
            {shift.overtimeSeconds > 0 ? (
              <>
                <TrendingUp className="w-4 h-4 text-green-600 dark:text-green-400" />
                <span className="text-green-600 dark:text-green-400 font-medium">
                  +{formatDurationShort(shift.overtimeSeconds)}
                </span>
              </>
            ) : shift.deficitSeconds > 0 ? (
              <>
                <TrendingDown className="w-4 h-4 text-red-600 dark:text-red-400" />
                <span className="text-red-600 dark:text-red-400 font-medium">
                  -{formatDurationShort(shift.deficitSeconds)}
                </span>
              </>
            ) : (
              <>
                <Minus className="w-4 h-4 text-muted-foreground" />
                <span className="text-muted-foreground">On target</span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Clock className="w-5 h-5" />
          Shift Tracker
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full">
            <TabsTrigger value="controls" className="flex-1" data-testid="tab-shift-controls">
              <Clock className="w-4 h-4 mr-2" />
              {viewOnly ? "Status" : "Controls"}
            </TabsTrigger>
            <TabsTrigger value="my-activity" className="flex-1" data-testid="tab-my-activity">
              <History className="w-4 h-4 mr-2" />
              {viewOnly ? "Activity" : "My Activity"}
            </TabsTrigger>
            {isManagerOrOwner && !viewOnly && (
              <TabsTrigger value="staff-activity" className="flex-1" data-testid="tab-staff-activity">
                <Users className="w-4 h-4 mr-2" />
                Staff Activity
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="controls" className="space-y-4 mt-4">
            {currentShift ? (
              <>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-xs text-muted-foreground">Total Time</p>
                    <p className="text-lg font-mono font-semibold">{formatDuration(elapsedTime)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Work Time</p>
                    <p className="text-lg font-mono font-semibold text-green-600 dark:text-green-400">{formatDuration(workTime)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Break Time</p>
                    <p className="text-lg font-mono font-semibold text-orange-600 dark:text-orange-400">{formatDuration(breakTime)}</p>
                  </div>
                </div>

                {/* Overtime Mode Indicator */}
                {workTime > EXPECTED_WORK_SECONDS && coinRewardsEnabled && (
                  <div 
                    className="p-3 rounded-lg border border-amber-500/30 bg-gradient-to-r from-amber-500/10 to-orange-500/10"
                    data-testid="overtime-mode-indicator"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="default" className="bg-amber-500 hover:bg-amber-600 text-white no-default-hover-elevate">
                          <Flame className="w-3 h-3 mr-1" />
                          Overtime Mode
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          +{formatDurationShort(workTime - EXPECTED_WORK_SECONDS)} overtime
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                        <Coins className="w-4 h-4" />
                        <span className="font-mono font-semibold" data-testid="text-coin-counter">
                          {Math.floor(((workTime - EXPECTED_WORK_SECONDS) / 3600) * COINS_PER_HOUR)}
                        </span>
                        <span className="text-xs text-muted-foreground">coins</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Overtime mode without coins - just show overtime indicator */}
                {workTime > EXPECTED_WORK_SECONDS && !coinRewardsEnabled && (
                  <div 
                    className="p-3 rounded-lg border border-green-500/30 bg-green-500/10"
                    data-testid="overtime-indicator"
                  >
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-green-600 dark:text-green-400" />
                      <span className="text-sm font-medium text-green-600 dark:text-green-400">
                        +{formatDurationShort(workTime - EXPECTED_WORK_SECONDS)} overtime
                      </span>
                    </div>
                  </div>
                )}

                {!viewOnly && (
                  <>
                    <div className="flex gap-2">
                      {isOnBreak ? (
                        <Button
                          onClick={() => endBreakMutation.mutate()}
                          disabled={endBreakMutation.isPending}
                          className="flex-1 bg-amber-700 hover:bg-amber-800 text-white"
                          data-testid="button-end-break"
                        >
                          <ArrowRightCircle className="w-4 h-4 mr-2" />
                          {endBreakMutation.isPending ? "Ending..." : "End Break"}
                        </Button>
                      ) : (
                        <Button
                          onClick={() => startBreakMutation.mutate()}
                          disabled={startBreakMutation.isPending}
                          className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
                          data-testid="button-start-break"
                        >
                          <Coffee className="w-4 h-4 mr-2" />
                          {startBreakMutation.isPending ? "Starting..." : "Start Break"}
                        </Button>
                      )}
                      <Button
                        onClick={() => endShiftMutation.mutate()}
                        disabled={endShiftMutation.isPending || isOnBreak}
                        className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                        data-testid="button-end-shift"
                      >
                        <StopCircle className="w-4 h-4 mr-2" />
                        {endShiftMutation.isPending ? "Ending..." : "End Shift"}
                      </Button>
                    </div>

                    {isOnBreak && (
                      <p className="text-sm text-center text-muted-foreground">
                        End your break before ending your shift
                      </p>
                    )}
                  </>
                )}

                {viewOnly && (
                  <p className="text-sm text-center text-muted-foreground">
                    {isOnBreak ? "Currently on break" : "Shift in progress"}
                  </p>
                )}
              </>
            ) : (
              <div className="text-center space-y-4">
                <p className="text-muted-foreground">No active shift</p>
                {!viewOnly && (
                  <Button
                    onClick={() => startShiftMutation.mutate()}
                    disabled={startShiftMutation.isPending}
                    className="w-full bg-[#1a4b2c] hover:bg-[#153d24] text-white border border-[#315d41]"
                    size="lg"
                    data-testid="button-start-shift"
                  >
                    <PlayCircle className="w-5 h-5 mr-2" />
                    {startShiftMutation.isPending ? "Starting..." : "Start Shift"}
                  </Button>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="my-activity" className="space-y-4 mt-4">
            <div className="flex gap-2">
              <Select value={selectedYear} onValueChange={(v) => { setSelectedYear(v); setSelectedMonth("all"); }}>
                <SelectTrigger className="flex-1" data-testid="select-shift-year">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Years</SelectItem>
                  {years.map(year => (
                    <SelectItem key={year} value={year}>{year}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selectedMonth} onValueChange={setSelectedMonth} disabled={selectedYear === "all"}>
                <SelectTrigger className="flex-1" data-testid="select-shift-month">
                  <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Months</SelectItem>
                  {months.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {historyLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map(i => (
                  <div key={i} className="animate-pulse h-16 bg-muted rounded-md" />
                ))}
              </div>
            ) : filteredShifts.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No shift history found</p>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {filteredShifts.map(shift => renderShiftItem(shift, false))}
              </div>
            )}
          </TabsContent>

          {isManagerOrOwner && (
            <TabsContent value="staff-activity" className="space-y-4 mt-4">
              <div className="flex gap-2">
                <Select value={staffSelectedYear} onValueChange={(v) => { setStaffSelectedYear(v); setStaffSelectedMonth("all"); }}>
                  <SelectTrigger className="flex-1" data-testid="select-staff-shift-year">
                    <SelectValue placeholder="Year" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Years</SelectItem>
                    {staffYears.map(year => (
                      <SelectItem key={year} value={year}>{year}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={staffSelectedMonth} onValueChange={setStaffSelectedMonth} disabled={staffSelectedYear === "all"}>
                  <SelectTrigger className="flex-1" data-testid="select-staff-shift-month">
                    <SelectValue placeholder="Month" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Months</SelectItem>
                    {staffMonths.map(({ value, label }) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {deptHistoryLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="animate-pulse h-20 bg-muted rounded-md" />
                  ))}
                </div>
              ) : filteredStaffShifts.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">No staff shift history found</p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {filteredStaffShifts.map(shift => renderShiftItem(shift, true))}
                </div>
              )}
            </TabsContent>
          )}
        </Tabs>
      </CardContent>
    </Card>
  );
}
