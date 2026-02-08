import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RefreshCw, Search, Zap, Database, Loader2, ExternalLink, User, ChevronRight, Eye, EyeOff, X, RotateCcw } from "lucide-react";
import { SiNotion } from "react-icons/si";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface NotionProjectData {
  id: number;
  notionPageId: string;
  databaseId: string;
  title: string;
  currentStatus: string | null;
  editorName: string | null;
  editorUserId: number | null;
  xpValue: number | null;
  category: string | null;
  coverImageUrl: string | null;
  notionUrl: string | null;
  reEditCount: number;
  xpAwarded: boolean;
  xpAwardedAt: string | null;
  lastSyncAt: string | null;
}

interface NotionStatusEntry {
  id: number;
  status: string;
  enteredAt: string;
  leftAt: string | null;
  durationSeconds: number | null;
}

function formatDuration(seconds: number | null): string {
  if (!seconds || seconds <= 0) return "";
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours < 24) return `${hours}h ${mins}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

function formatElapsed(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${m}:${pad(s)}`;
}

function LiveTimer({ enteredAt }: { enteredAt: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = new Date(enteredAt).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [enteredAt]);
  return (
    <span className="font-mono text-xs font-medium text-green-400" data-testid="live-timer">
      {formatElapsed(elapsed)}
    </span>
  );
}

function StatusSummary({ entries, completedStatuses }: { entries: NotionStatusEntry[]; completedStatuses: string[] }) {
  const summary: Record<string, { count: number; totalSeconds: number; hasActive: boolean; activeEnteredAt: string | null }> = {};
  for (const e of entries) {
    if (!summary[e.status]) summary[e.status] = { count: 0, totalSeconds: 0, hasActive: false, activeEnteredAt: null };
    summary[e.status].count++;
    if (e.durationSeconds) summary[e.status].totalSeconds += e.durationSeconds;
    if (!e.leftAt) {
      summary[e.status].hasActive = true;
      summary[e.status].activeEnteredAt = e.enteredAt;
    }
  }
  const statuses = Object.keys(summary);
  if (statuses.length === 0) return null;
  const isCompleted = (s: string) => completedStatuses.includes(s);
  return (
    <div className="mt-3 pt-3 border-t border-border/50">
      <p className="text-xs font-medium text-muted-foreground mb-2">Summary</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {statuses.map(status => {
          const s = summary[status];
          return (
            <div key={status} className="flex items-center gap-1.5 text-xs">
              <Badge variant="outline" className={`text-xs px-1.5 py-0 ${getStatusColor(status)}`}>{status}</Badge>
              <span className="text-muted-foreground">{s.count}x</span>
              {!isCompleted(status) && (
                <span className="font-medium">
                  {s.hasActive && s.activeEnteredAt
                    ? <><span>{s.totalSeconds > 0 ? formatDuration(s.totalSeconds) + " + " : ""}</span><LiveTimer enteredAt={s.activeEnteredAt} /></>
                    : formatDuration(s.totalSeconds)}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function getStatusColor(status: string): string {
  const s = status.toUpperCase();
  if (s === "EDITING") return "bg-purple-500/20 text-purple-400 border-purple-500/30";
  if (s === "CHECK") return "bg-orange-500/20 text-orange-400 border-orange-500/30";
  if (s === "IN REVIEW") return "bg-blue-500/20 text-blue-400 border-blue-500/30";
  if (s === "D-CHECK") return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
  if (s === "RE-EDIT") return "bg-red-500/20 text-red-400 border-red-500/30";
  if (s === "APPROVED") return "bg-green-500/20 text-green-400 border-green-500/30";
  if (s === "M-CHECK") return "bg-cyan-500/20 text-cyan-400 border-cyan-500/30";
  if (s === "QUEUE") return "bg-gray-500/20 text-gray-400 border-gray-500/30";
  if (s === "VIDEOS") return "bg-pink-500/20 text-pink-400 border-pink-500/30";
  if (s === "COMPLETED") return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
  return "bg-muted text-muted-foreground";
}

function getStatusDotColor(status: string): string {
  const s = status.toUpperCase();
  if (s === "EDITING") return "bg-purple-400";
  if (s === "CHECK") return "bg-orange-400";
  if (s === "IN REVIEW") return "bg-blue-400";
  if (s === "D-CHECK") return "bg-yellow-400";
  if (s === "RE-EDIT") return "bg-red-400";
  if (s === "APPROVED") return "bg-green-400";
  if (s === "M-CHECK") return "bg-cyan-400";
  if (s === "QUEUE") return "bg-gray-400";
  if (s === "VIDEOS") return "bg-pink-400";
  if (s === "COMPLETED") return "bg-emerald-400";
  return "bg-muted-foreground";
}

export default function ProjectTrackingPage() {
  const { toast } = useToast();
  const [syncing, setSyncing] = useState(false);
  const [projects, setProjects] = useState<NotionProjectData[]>([]);
  const [completedStatuses, setCompletedStatuses] = useState<string[]>([]);
  const [databases, setDatabases] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const [projectHistory, setProjectHistory] = useState<Record<string, NotionStatusEntry[]>>({});
  const [historyLoading, setHistoryLoading] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);

  const todoStatuses = ["VIDEOS", "QUEUE"];

  const getStatusGroup = (status: string | null) => {
    if (!status) return "Unknown";
    if (completedStatuses.includes(status)) return "Complete";
    if (todoStatuses.includes(status)) return "To-do";
    return "In Progress";
  };

  const fetchProjects = async () => {
    try {
      const res = await fetch("/api/notion/projects", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setProjects(data);
        } else {
          setProjects(data.projects || []);
          const statuses = data.completedStatuses || [];
          if (statuses.length === 0 && data.completedStatus) {
            setCompletedStatuses([data.completedStatus]);
          } else {
            setCompletedStatuses(statuses);
          }
          setDatabases(data.databases || []);
        }
        setProjectHistory({});
      }
    } catch (e) {}
    setLoading(false);
  };

  useEffect(() => {
    fetchProjects();
    const interval = setInterval(fetchProjects, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/notion/sync", {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        toast({ title: "Sync Complete", description: "Projects synced from Notion successfully." });
        await fetchProjects();
      } else {
        toast({ title: "Sync Failed", description: "Failed to sync projects from Notion.", variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Sync Error", description: "Something went wrong during sync.", variant: "destructive" });
    }
    setSyncing(false);
  };

  const fetchHistory = async (pageId: string) => {
    if (projectHistory[pageId]) {
      setExpandedProject(expandedProject === pageId ? null : pageId);
      return;
    }
    setHistoryLoading(pageId);
    setExpandedProject(pageId);
    try {
      const res = await fetch(`/api/notion/projects/${pageId}/history`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setProjectHistory(prev => ({ ...prev, [pageId]: data }));
      }
    } catch (e) {}
    setHistoryLoading(null);
  };

  const filtered = projects.filter(p =>
    searchQuery === "" || p.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalProjects = filtered.length;
  const completedCount = filtered.filter(p => completedStatuses.includes(p.currentStatus || "")).length;
  const todoCount = filtered.filter(p => getStatusGroup(p.currentStatus) === "To-do").length;
  const inProgressCount = filtered.filter(p => getStatusGroup(p.currentStatus) === "In Progress").length;

  const statusOrder = ["VIDEOS", "QUEUE", "EDITING", "CHECK", "IN REVIEW", "D-CHECK", "RE-EDIT", "APPROVED", "M-CHECK"];

  const statusProjectsMap: Record<string, NotionProjectData[]> = {};
  const completedProjects: NotionProjectData[] = [];
  for (const p of filtered) {
    const s = p.currentStatus || "Unknown";
    if (completedStatuses.includes(s)) {
      completedProjects.push(p);
    } else {
      if (!statusProjectsMap[s]) statusProjectsMap[s] = [];
      statusProjectsMap[s].push(p);
    }
  }

  const renderProjectCard = (project: NotionProjectData) => {
    const isExpanded = expandedProject === project.notionPageId;
    return (
      <div key={project.notionPageId} className="mb-3">
        <Card
          className="hover-elevate cursor-pointer overflow-visible"
          onClick={() => fetchHistory(project.notionPageId)}
          data-testid={`card-project-${project.notionPageId}`}
        >
          {project.coverImageUrl ? (
            <div className="w-full overflow-hidden rounded-t-md" style={{ aspectRatio: "16/10" }}>
              <img
                src={project.coverImageUrl}
                alt=""
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          ) : (
            <div className="w-full rounded-t-md bg-gradient-to-br from-muted/80 to-muted/40 flex items-center justify-center" style={{ aspectRatio: "16/10" }}>
              <Database className="h-5 w-5 text-muted-foreground/30" />
            </div>
          )}
          <div className="p-2 space-y-1">
            <p className="text-xs font-medium truncate" data-testid={`text-project-title-${project.notionPageId}`}>
              {project.title}
            </p>
            {project.editorName && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <User className="h-3 w-3 flex-shrink-0" />
                <span className="truncate" data-testid={`text-editor-${project.notionPageId}`}>{project.editorName}</span>
              </div>
            )}
            {project.category && (
              <Badge variant="secondary" className="text-xs" data-testid={`badge-category-${project.notionPageId}`}>
                {project.category}
              </Badge>
            )}
            {(project.xpValue != null && project.xpValue > 0) && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Zap className="h-3 w-3 flex-shrink-0" />
                <span data-testid={`text-xp-${project.notionPageId}`}>{project.xpValue} XP</span>
              </div>
            )}
            {project.notionUrl && (
              <a
                href={project.notionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-muted-foreground"
                onClick={(e) => e.stopPropagation()}
                data-testid={`link-review-${project.notionPageId}`}
              >
                <ExternalLink className="h-3 w-3 flex-shrink-0" />
                <span>Review</span>
              </a>
            )}
            {project.reEditCount > 0 && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <RotateCcw className="h-3 w-3 flex-shrink-0" />
                <span data-testid={`text-reedit-${project.notionPageId}`}>Re-edit: {project.reEditCount}x</span>
              </div>
            )}
          </div>
        </Card>
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-1 rounded-xl border bg-card p-3 overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-xs font-medium text-muted-foreground">Status Timeline</p>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={(e) => { e.stopPropagation(); setExpandedProject(null); }}
                  data-testid={`button-close-history-${project.notionPageId}`}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
              {historyLoading === project.notionPageId ? (
                <div className="flex items-center gap-2 py-1">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm text-muted-foreground">Loading history...</span>
                </div>
              ) : (projectHistory[project.notionPageId]?.length || 0) === 0 ? (
                <p className="text-sm text-muted-foreground py-1">No status history recorded yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {projectHistory[project.notionPageId]?.map((entry) => (
                    <div key={entry.id} className="flex items-center gap-2 text-xs">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                      <Badge variant="outline" className={`text-xs px-1.5 py-0 ${getStatusColor(entry.status)}`} data-testid={`badge-status-${entry.status}-${entry.id}`}>
                        {entry.status}
                      </Badge>
                      <span className="text-muted-foreground text-xs truncate">
                        {new Date(entry.enteredAt).toLocaleString()}
                      </span>
                      {!completedStatuses.includes(entry.status) && (
                        <span className="font-medium text-xs flex-shrink-0">
                          {entry.leftAt ? formatDuration(entry.durationSeconds) : <LiveTimer enteredAt={entry.enteredAt} />}
                        </span>
                      )}
                    </div>
                  ))}
                  <StatusSummary entries={projectHistory[project.notionPageId] || []} completedStatuses={completedStatuses} />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  const renderKanbanColumn = (status: string, columnProjects: NotionProjectData[]) => (
    <div
      key={status}
      className="min-w-0 flex flex-col rounded-xl bg-muted/30 border border-border/50"
      data-testid={`column-${status}`}
    >
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border/50 sticky top-0 z-10 bg-muted/30 rounded-t-xl">
        <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${getStatusDotColor(status)}`} />
        <span className="text-sm font-medium truncate">{status}</span>
        <span className="text-xs text-muted-foreground ml-auto flex-shrink-0">{columnProjects.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto p-1.5 space-y-0" style={{ maxHeight: "calc(100vh - 320px)" }}>
        {columnProjects.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">No projects</p>
        ) : (
          columnProjects.map(renderProjectCard)
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="p-6 space-y-6 overflow-y-auto h-full">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-semibold flex items-center gap-2" data-testid="text-page-title">
            <SiNotion className="h-5 w-5" />
            Project Tracking
          </h2>
        </div>
        <Card data-testid="card-loading-projects">
          <CardContent className="py-8 flex items-center justify-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <span className="text-muted-foreground" data-testid="text-loading-projects">Loading Notion projects...</span>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="p-6 space-y-6 overflow-y-auto h-full">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-semibold flex items-center gap-2" data-testid="text-page-title">
            <SiNotion className="h-5 w-5" />
            Project Tracking
          </h2>
          <Button onClick={handleSync} disabled={syncing} data-testid="button-sync-now">
            <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? "animate-spin" : ""}`} />
            Sync Now
          </Button>
        </div>
        <Card data-testid="card-empty-projects">
          <CardContent className="py-8 text-center">
            <Database className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground" data-testid="text-empty-projects">No projects synced yet. Click "Sync Now" to fetch projects from Notion.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4 h-full flex flex-col">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold flex items-center gap-2" data-testid="text-page-title">
          <SiNotion className="h-5 w-5" />
          Project Tracking
        </h2>
        <Button onClick={handleSync} disabled={syncing} data-testid="button-sync-now">
          <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? "animate-spin" : ""}`} />
          Sync Now
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card data-testid="card-stat-todo">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-2xl font-bold text-yellow-500" data-testid="text-todo-count">{todoCount}</p>
            <p className="text-xs text-muted-foreground">To-Do</p>
          </CardContent>
        </Card>
        <Card data-testid="card-stat-in-progress">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-2xl font-bold text-blue-500" data-testid="text-in-progress-count">{inProgressCount}</p>
            <p className="text-xs text-muted-foreground">In Progress</p>
          </CardContent>
        </Card>
        <Card data-testid="card-stat-completed">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-2xl font-bold text-green-500" data-testid="text-completed-count">{completedCount}</p>
            <p className="text-xs text-muted-foreground">Completed</p>
          </CardContent>
        </Card>
        <Card data-testid="card-stat-total-projects">
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-2xl font-bold" data-testid="text-total-projects">{totalProjects}</p>
            <p className="text-xs text-muted-foreground">Total Projects</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search projects by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-projects"
          />
        </div>
        <Button
          variant={showCompleted ? "default" : "outline"}
          onClick={() => setShowCompleted(!showCompleted)}
          data-testid="button-toggle-completed"
        >
          {showCompleted ? <EyeOff className="h-4 w-4 mr-2" /> : <Eye className="h-4 w-4 mr-2" />}
          Completed ({completedCount})
        </Button>
      </div>

      <div className="flex-1 overflow-y-hidden pb-2">
        <div className="grid gap-2 h-full" style={{ gridTemplateColumns: `repeat(${statusOrder.length + (showCompleted ? 1 : 0)}, minmax(0, 1fr))` }}>
          {statusOrder.map(status =>
            renderKanbanColumn(status, statusProjectsMap[status] || [])
          )}
          {showCompleted && renderKanbanColumn("COMPLETED", completedProjects)}
        </div>
      </div>
    </div>
  );
}
