import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { RefreshCw, Search, Zap, Database, Loader2 } from "lucide-react";
import { SiNotion } from "react-icons/si";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  const [activeStatusTab, setActiveStatusTab] = useState<string>("VIDEOS");
  const [activeDbTab, setActiveDbTab] = useState<string>("all");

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

  const renderContent = () => {
    if (loading) {
      return (
        <Card data-testid="card-loading-projects">
          <CardContent className="py-8 flex items-center justify-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <span className="text-muted-foreground" data-testid="text-loading-projects">Loading Notion projects...</span>
          </CardContent>
        </Card>
      );
    }

    if (projects.length === 0) {
      return (
        <Card data-testid="card-empty-projects">
          <CardContent className="py-8 text-center">
            <Database className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground" data-testid="text-empty-projects">No projects synced yet. Click "Sync Now" to fetch projects from Notion.</p>
          </CardContent>
        </Card>
      );
    }

    const dbFilteredProjects = activeDbTab === "all"
      ? projects
      : projects.filter(p => p.databaseId === activeDbTab);

    const filtered = dbFilteredProjects.filter(p =>
      searchQuery === "" || p.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const totalProjects = filtered.length;
    const completedCount = filtered.filter(p => completedStatuses.includes(p.currentStatus || "")).length;
    const todoCount = filtered.filter(p => getStatusGroup(p.currentStatus) === "To-do").length;
    const inProgressCount = filtered.filter(p => getStatusGroup(p.currentStatus) === "In Progress").length;

    const statusOrder = ["VIDEOS", "QUEUE", "EDITING", "CHECK", "IN REVIEW", "D-CHECK", "RE-EDIT", "APPROVED", "M-CHECK", "COMPLETED"];
    const statusCounts: Record<string, number> = {};
    const statusProjectsMap: Record<string, NotionProjectData[]> = {};
    for (const p of filtered) {
      const s = p.currentStatus || "Unknown";
      statusCounts[s] = (statusCounts[s] || 0) + 1;
      if (!statusProjectsMap[s]) statusProjectsMap[s] = [];
      statusProjectsMap[s].push(p);
      if (completedStatuses.includes(s)) {
        statusCounts["COMPLETED"] = (statusCounts["COMPLETED"] || 0) + 1;
        if (!statusProjectsMap["COMPLETED"]) statusProjectsMap["COMPLETED"] = [];
        statusProjectsMap["COMPLETED"].push(p);
      }
    }
    const allStatuses = statusOrder;
    const activeProjects = activeStatusTab === "all" ? filtered : (statusProjectsMap[activeStatusTab] || []);

    const renderProjectRow = (project: NotionProjectData) => {
      const isExpanded = expandedProject === project.notionPageId;
      return (
        <div key={project.notionPageId}>
          <div
            className="flex items-center gap-3 px-3 py-2 border-b cursor-pointer hover-elevate"
            onClick={() => fetchHistory(project.notionPageId)}
            data-testid={`project-row-${project.notionPageId}`}
          >
            <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium truncate" data-testid={`text-project-title-${project.notionPageId}`}>{project.title}</span>
              {project.category && (
                <Badge variant="secondary" className="text-xs" data-testid={`badge-category-${project.notionPageId}`}>{project.category}</Badge>
              )}
              {project.reEditCount > 0 && (
                <Badge variant="outline" className="text-xs text-red-400 border-red-500/30" data-testid={`badge-reedit-${project.notionPageId}`}>
                  {project.reEditCount}x
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {project.editorName && (
                <span className="text-xs text-muted-foreground hidden sm:inline" data-testid={`text-editor-${project.notionPageId}`}>{project.editorName}</span>
              )}
              {project.xpAwarded && (
                <Badge variant="secondary" className="text-xs gap-1" data-testid={`badge-xp-${project.notionPageId}`}>
                  <Zap className="h-3 w-3" />
                  {project.xpValue}
                </Badge>
              )}
            </div>
          </div>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="px-4 py-3 border-b bg-muted/30"
            >
              {historyLoading === project.notionPageId ? (
                <div className="flex items-center gap-2 py-1">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm text-muted-foreground">Loading history...</span>
                </div>
              ) : (projectHistory[project.notionPageId]?.length || 0) === 0 ? (
                <p className="text-sm text-muted-foreground py-1">No status history recorded yet.</p>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground mb-2">Status Timeline</p>
                  {projectHistory[project.notionPageId]?.map((entry) => (
                    <div key={entry.id} className="flex items-center gap-3 text-sm">
                      <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
                      <Badge variant="outline" className={`text-xs min-w-[80px] justify-center ${getStatusColor(entry.status)}`} data-testid={`badge-status-${entry.status}-${entry.id}`}>
                        {entry.status}
                      </Badge>
                      <span className="text-muted-foreground text-xs">
                        {new Date(entry.enteredAt).toLocaleString()}
                      </span>
                      {!completedStatuses.includes(entry.status) && (
                        <span className="font-medium text-xs">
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
        </div>
      );
    };

    return (
      <>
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

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search projects by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-projects"
          />
        </div>

        {databases.length > 1 && (
          <Tabs value={activeDbTab} onValueChange={setActiveDbTab}>
            <TabsList className="flex-wrap">
              <TabsTrigger value="all" data-testid="tab-all-databases">All</TabsTrigger>
              {databases.map(db => (
                <TabsTrigger key={db.id} value={db.id} data-testid={`tab-database-${db.id}`}>
                  {db.name}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}

        <Tabs value={activeStatusTab} onValueChange={setActiveStatusTab} defaultValue={statusOrder[0]}>
          <TabsList className="grid w-full h-auto gap-1" style={{ gridTemplateColumns: `repeat(${allStatuses.length}, 1fr)` }}>
            {allStatuses.map(status => (
              <TabsTrigger key={status} value={status} data-testid={`tab-status-${status}`} className="px-2 py-2 text-xs sm:text-sm">
                {status} <span className="ml-1 text-muted-foreground">{statusCounts[status] || 0}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={activeStatusTab} className="mt-3">
            <Card>
              <div className="divide-y">
                {activeProjects.length === 0 ? (
                  <div className="py-6 text-center text-sm text-muted-foreground" data-testid="text-no-projects-status">
                    No projects in this status
                  </div>
                ) : (
                  activeProjects.map(renderProjectRow)
                )}
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </>
    );
  };

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold flex items-center gap-2" data-testid="text-page-title">
          <SiNotion className="h-5 w-5" />
          Project Tracking
        </h2>
        <Button
          onClick={handleSync}
          disabled={syncing}
          data-testid="button-sync-now"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? "animate-spin" : ""}`} />
          Sync Now
        </Button>
      </div>
      {renderContent()}
    </div>
  );
}
