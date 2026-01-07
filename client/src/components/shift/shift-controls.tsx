import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlayCircle, StopCircle, Coffee, ArrowRightCircle, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, "0")}m ${secs.toString().padStart(2, "0")}s`;
  }
  return `${minutes}m ${secs.toString().padStart(2, "0")}s`;
}

export function ShiftControls() {
  const { toast } = useToast();
  const [elapsedTime, setElapsedTime] = useState(0);
  const [breakTime, setBreakTime] = useState(0);

  const { data, isLoading } = useQuery<CurrentShiftResponse>({
    queryKey: ["/api/shifts/current"],
    refetchInterval: 30000,
  });

  const currentShift = data?.shift;
  const activeBreak = data?.activeBreak;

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
      const summary = data.summary;
      const workHours = Math.floor(summary.actualWorkSeconds / 3600);
      const workMinutes = Math.floor((summary.actualWorkSeconds % 3600) / 60);
      toast({
        title: "Shift Ended",
        description: `Total work time: ${workHours}h ${workMinutes}m`,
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

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Clock className="w-5 h-5" />
          Shift Tracker
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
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
        ) : (
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">No active shift</p>
            <Button
              onClick={() => startShiftMutation.mutate()}
              disabled={startShiftMutation.isPending}
              className="w-full bg-green-600 hover:bg-green-700 text-white"
              size="lg"
              data-testid="button-start-shift"
            >
              <PlayCircle className="w-5 h-5 mr-2" />
              {startShiftMutation.isPending ? "Starting..." : "Start Shift"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
