import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  Link2, Plus, CheckCircle, AlertTriangle, RefreshCw,
  Settings, Trash2, Clock, Zap, Database, FileText, Eye, Loader2,
  Search
} from "lucide-react";
import { SiNotion, SiGoogle, SiTableau } from "react-icons/si";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";

interface NotionDatabase {
  id: string;
  name: string;
  selected: boolean;
}

interface NotionConfig {
  apiToken: string;
  databases: NotionDatabase[];
  statusProperty: string;
  editorProperty: string;
  xpProperty: string;
  completedStatus: string;
  completedStatuses: string[];
  reEditStatus: string;
  categoryProperty: string;
}

interface NotionProperty {
  name: string;
  type: string;
  options?: { name: string; color: string }[];
  groupedOptions?: Record<string, string[]>;
}

interface TableauConfig {
  serverUrl: string;
  dashboardUrl: string;
  embedToken: string;
  showToolbar: boolean;
  showTabs: boolean;
}

interface Integration {
  id: string;
  name: string;
  description: string;
  icon: typeof SiNotion;
  status: "connected" | "disconnected" | "error";
  lastSync?: string;
  eventsProcessed?: number;
  autoSync: boolean;
  config?: NotionConfig | TableauConfig;
}

const initialIntegrations: Integration[] = [
  {
    id: "google",
    name: "Google SSO",
    description: "Enable single sign-on with Google Workspace for your organization",
    icon: SiGoogle,
    status: "connected",
    lastSync: "Active",
    eventsProcessed: undefined,
    autoSync: true,
  },
  {
    id: "notion",
    name: "Notion",
    description: "Sync tasks and projects from Notion databases to award XP automatically",
    icon: SiNotion,
    status: "disconnected",
    autoSync: false,
  },
  {
    id: "tableau",
    name: "Tableau",
    description: "Visualize employee progress and team analytics with embedded Tableau dashboards",
    icon: SiTableau,
    status: "disconnected",
    autoSync: false,
  },
];

export default function IntegrationsPage() {
  const { toast } = useToast();
  const [integrations, setIntegrations] = useState(initialIntegrations);
  const [syncing, setSyncing] = useState<string | null>(null);
  
  const [notionDialogOpen, setNotionDialogOpen] = useState(false);
  const [notionStep, setNotionStep] = useState(1);
  const [notionConfig, setNotionConfig] = useState<NotionConfig>({
    apiToken: "",
    databases: [],
    statusProperty: "Video Status",
    editorProperty: "Editor(s)",
    xpProperty: "+XP (AUTO)",
    completedStatus: "APPROVED",
    completedStatuses: [],
    reEditStatus: "RE-EDIT",
    categoryProperty: "Platform",
  });
  const [notionConnecting, setNotionConnecting] = useState(false);
  const [notionFetching, setNotionFetching] = useState(false);
  const [notionProperties, setNotionProperties] = useState<NotionProperty[]>([]);
  const [notionPropertiesLoading, setNotionPropertiesLoading] = useState(false);
  const [notionSaving, setNotionSaving] = useState(false);
  
  const [tableauDialogOpen, setTableauDialogOpen] = useState(false);
  const [tableauConfig, setTableauConfig] = useState<TableauConfig>({
    serverUrl: "",
    dashboardUrl: "",
    embedToken: "",
    showToolbar: true,
    showTabs: false,
  });
  const [tableauConnecting, setTableauConnecting] = useState(false);
  
  const [configOpen, setConfigOpen] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState<Integration | null>(null);

  const refreshNotionConfig = () => {
    fetch("/api/notion/config", { credentials: "include" })
      .then(res => res.json())
      .then(data => {
        if (data.connected && data.config) {
          setIntegrations(prev => prev.map(i => 
            i.id === "notion" 
              ? { ...i, status: "connected", lastSync: data.config.lastSyncAt ? new Date(data.config.lastSyncAt).toLocaleString() : "Never", autoSync: data.config.autoSyncEnabled ?? false }
              : i
          ));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshNotionConfig();
    const interval = setInterval(refreshNotionConfig, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleConnectClick = (integration: Integration) => {
    if (integration.id === "notion") {
      setNotionStep(1);
      setNotionConfig({
        apiToken: "",
        databases: [],
        statusProperty: "Video Status",
        editorProperty: "Editor(s)",
        xpProperty: "+XP (AUTO)",
        completedStatus: "APPROVED",
        completedStatuses: [],
        reEditStatus: "RE-EDIT",
        categoryProperty: "Platform",
      });
      setNotionDialogOpen(true);
    } else if (integration.id === "tableau") {
      setTableauConfig({
        serverUrl: "",
        dashboardUrl: "",
        embedToken: "",
        showToolbar: true,
        showTabs: false,
      });
      setTableauDialogOpen(true);
    }
  };

  const handleNotionTestConnection = async () => {
    if (!notionConfig.apiToken.trim()) {
      toast({
        title: "API Token Required",
        description: "Please enter your Notion API token to continue.",
        variant: "destructive",
      });
      return;
    }

    setNotionConnecting(true);
    
    try {
      setNotionStep(2);
      setNotionFetching(true);

      const response = await fetch("/api/notion/databases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ apiToken: notionConfig.apiToken }),
      });

      const data = await response.json();

      if (!response.ok) {
        setNotionStep(1);
        setNotionFetching(false);
        toast({
          title: "Connection Failed",
          description: data.error || "Could not connect to Notion. Please check your API token.",
          variant: "destructive",
        });
        setNotionConnecting(false);
        return;
      }

      const databases = (data.databases || []).map((db: { id: string; name: string }) => ({
        id: db.id,
        name: db.name,
        selected: false,
      }));

      if (databases.length === 0) {
        setNotionStep(1);
        setNotionFetching(false);
        toast({
          title: "No Databases Found",
          description: "No databases were found. Make sure you've shared your databases with this integration in Notion.",
          variant: "destructive",
        });
        setNotionConnecting(false);
        return;
      }

      setNotionConfig(prev => ({ ...prev, databases }));
      setNotionFetching(false);
      toast({
        title: "Connection Successful",
        description: `Found ${databases.length} database(s) in your Notion workspace.`,
      });
    } catch (error) {
      setNotionStep(1);
      setNotionFetching(false);
      toast({
        title: "Connection Error",
        description: "Something went wrong connecting to Notion. Please try again.",
        variant: "destructive",
      });
    }
    setNotionConnecting(false);
  };

  const handleNotionDatabaseToggle = (dbId: string) => {
    setNotionConfig(prev => ({
      ...prev,
      databases: prev.databases.map(db =>
        db.id === dbId ? { ...db, selected: !db.selected } : db
      ),
    }));
  };

  const handleNotionFetchProperties = async () => {
    const selectedDb = notionConfig.databases.find(d => d.selected);
    if (!selectedDb) return;
    
    setNotionPropertiesLoading(true);
    try {
      const response = await fetch("/api/notion/database-properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ apiToken: notionConfig.apiToken, databaseId: selectedDb.id }),
      });
      const data = await response.json();
      if (data.properties) {
        setNotionProperties(data.properties);
        
        const statusProp = data.properties.find((p: NotionProperty) => p.type === "status") || 
                            data.properties.find((p: NotionProperty) => p.name.toLowerCase().includes("status"));
        const editorProp = data.properties.find((p: NotionProperty) => p.type === "people" && p.name.toLowerCase().includes("editor")) ||
                            data.properties.find((p: NotionProperty) => p.type === "people");
        const xpProp = data.properties.find((p: NotionProperty) => p.name.toLowerCase().includes("xp")) ||
                        data.properties.find((p: NotionProperty) => p.type === "number" || p.type === "formula");
        const categoryProp = data.properties.find((p: NotionProperty) => p.name.toLowerCase() === "platform") ||
                             data.properties.find((p: NotionProperty) => p.type === "multi_select");
        
        let completedStatus = "APPROVED";
        let reEditStatus = "RE-EDIT";
        if (statusProp?.options) {
          const approvedOpt = statusProp.options.find((o: any) => o.name.toUpperCase().includes("APPROVED"));
          if (approvedOpt) completedStatus = approvedOpt.name;
          const reEditOpt = statusProp.options.find((o: any) => o.name.toUpperCase().includes("RE-EDIT"));
          if (reEditOpt) reEditStatus = reEditOpt.name;
        }
        
        let completedStatuses: string[] = [];
        if (statusProp?.groupedOptions?.["Complete"]) {
          completedStatuses = statusProp.groupedOptions["Complete"];
        }
        
        setNotionConfig(prev => ({
          ...prev,
          statusProperty: statusProp?.name || prev.statusProperty,
          editorProperty: editorProp?.name || prev.editorProperty,
          xpProperty: xpProp?.name || prev.xpProperty,
          categoryProperty: categoryProp?.name || prev.categoryProperty,
          completedStatus,
          completedStatuses,
          reEditStatus,
        }));
      }
      setNotionStep(3);
    } catch (error) {
      toast({ title: "Error", description: "Failed to fetch database properties", variant: "destructive" });
    }
    setNotionPropertiesLoading(false);
  };

  const handleNotionComplete = async () => {
    const selectedDbs = notionConfig.databases.filter(db => db.selected);
    if (selectedDbs.length === 0) {
      toast({ title: "No Databases Selected", description: "Please select at least one database to sync.", variant: "destructive" });
      return;
    }

    setNotionSaving(true);
    try {
      const response = await fetch("/api/notion/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          apiToken: notionConfig.apiToken,
          selectedDatabaseIds: selectedDbs.map(db => db.id),
          selectedDatabaseNames: selectedDbs.map(db => db.name),
          statusProperty: notionConfig.statusProperty,
          editorProperty: notionConfig.editorProperty,
          xpProperty: notionConfig.xpProperty,
          completedStatus: notionConfig.completedStatus,
          completedStatuses: notionConfig.completedStatuses,
          reEditStatus: notionConfig.reEditStatus,
          categoryProperty: notionConfig.categoryProperty === "none" ? "" : notionConfig.categoryProperty,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to save configuration");
      }

      setIntegrations(integrations.map(i => 
        i.id === "notion" 
          ? { ...i, status: "connected", lastSync: "Just now", autoSync: true }
          : i
      ));
      setNotionDialogOpen(false);
      toast({
        title: "Notion Connected",
        description: `Configuration saved. Syncing ${selectedDbs.length} database(s): ${selectedDbs.map(db => db.name).join(", ")}`,
      });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to save Notion configuration", variant: "destructive" });
    }
    setNotionSaving(false);
  };

  const handleTableauConnect = async () => {
    if (!tableauConfig.serverUrl.trim() || !tableauConfig.dashboardUrl.trim()) {
      toast({
        title: "Required Fields Missing",
        description: "Please enter both server URL and dashboard URL.",
        variant: "destructive",
      });
      return;
    }

    setTableauConnecting(true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    setIntegrations(integrations.map(i => 
      i.id === "tableau" 
        ? { 
            ...i, 
            status: "connected", 
            lastSync: "Just now", 
            autoSync: false,
            config: tableauConfig,
          }
        : i
    ));
    setTableauDialogOpen(false);
    setTableauConnecting(false);
    toast({
      title: "Tableau Connected",
      description: "Dashboard embedding is now configured.",
    });
  };

  const handleDisconnect = async (integration: Integration) => {
    if (integration.id === "notion") {
      try {
        await fetch("/api/notion/config", { method: "DELETE", credentials: "include" });
      } catch (e) {}
    }
    setIntegrations(integrations.map(i => 
      i.id === integration.id 
        ? { ...i, status: "disconnected", lastSync: undefined, eventsProcessed: undefined, config: undefined }
        : i
    ));
    toast({
      title: "Integration Disconnected",
      description: `${integration.name} has been disconnected.`,
    });
  };

  const handleSync = async (integration: Integration) => {
    setSyncing(integration.id);
    try {
      const response = await fetch("/api/notion/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await response.json();
      if (response.ok) {
        setIntegrations(integrations.map(i => 
          i.id === integration.id 
            ? { ...i, lastSync: "Just now", eventsProcessed: data.totalSynced }
            : i
        ));
        toast({
          title: "Sync Complete",
          description: data.message || `Synced ${data.totalSynced} projects.`,
        });
      } else {
        throw new Error(data.error);
      }
    } catch (error: any) {
      toast({ title: "Sync Failed", description: error.message || "Failed to sync with Notion", variant: "destructive" });
    }
    setSyncing(null);
  };

  const handleToggleAutoSync = async (integrationId: string, enabled: boolean) => {
    if (integrationId === "notion") {
      try {
        const response = await fetch("/api/notion/auto-sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ enabled }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setIntegrations(integrations.map(i => 
          i.id === integrationId ? { ...i, autoSync: enabled } : i
        ));
        toast({
          title: enabled ? "Auto-Sync Enabled" : "Auto-Sync Disabled",
          description: enabled 
            ? "Notion will sync modified projects every minute automatically." 
            : "Automatic syncing has been turned off.",
        });
      } catch (error: any) {
        toast({ title: "Error", description: error.message || "Failed to toggle auto-sync", variant: "destructive" });
      }
    } else {
      setIntegrations(integrations.map(i => 
        i.id === integrationId ? { ...i, autoSync: enabled } : i
      ));
    }
  };

  const connectedCount = integrations.filter(i => i.status === "connected").length;

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Link2 className="h-6 w-6 text-primary" />
            Integrations
          </h1>
          <p className="text-muted-foreground">Connect external services to automate XP and tracking</p>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-green-500/10">
                <CheckCircle className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{connectedCount}</p>
                <p className="text-sm text-muted-foreground">Connected</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-blue-500/10">
                <Zap className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {integrations.reduce((sum, i) => sum + (i.eventsProcessed || 0), 0)}
                </p>
                <p className="text-sm text-muted-foreground">Events Processed</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-muted">
                <Link2 className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold">{integrations.length - connectedCount}</p>
                <p className="text-sm text-muted-foreground">Available</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4">
        {integrations.map((integration, index) => {
          const Icon = integration.icon;
          return (
            <motion.div
              key={integration.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card>
                <CardContent className="p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="p-3 rounded-lg bg-muted">
                        <Icon className="h-6 w-6" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-medium">{integration.name}</h3>
                          {integration.status === "connected" && (
                            <Badge variant="secondary" className="gap-1">
                              <CheckCircle className="h-3 w-3 text-green-500" />
                              Connected
                            </Badge>
                          )}
                          {integration.status === "error" && (
                            <Badge variant="destructive" className="gap-1">
                              <AlertTriangle className="h-3 w-3" />
                              Error
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {integration.description}
                        </p>
                        {integration.status === "connected" && integration.lastSync && (
                          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Last sync: {integration.lastSync}
                            </span>
                            {integration.eventsProcessed !== undefined && (
                              <span className="flex items-center gap-1">
                                <Zap className="h-3 w-3" />
                                {integration.eventsProcessed} events
                              </span>
                            )}
                            {integration.id === "notion" && integration.config && (
                              <span className="flex items-center gap-1">
                                <Database className="h-3 w-3" />
                                {(integration.config as NotionConfig).databases.filter(d => d.selected).length} databases
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {integration.status === "connected" ? (
                        <>
                          {integration.id !== "google" && (
                            <div className="flex items-center gap-2">
                              <Switch
                                id={`auto-sync-${integration.id}`}
                                checked={integration.autoSync}
                                onCheckedChange={(checked) => handleToggleAutoSync(integration.id, checked as boolean)}
                                data-testid={`switch-auto-sync-${integration.id}`}
                              />
                              <Label htmlFor={`auto-sync-${integration.id}`} className="text-sm" data-testid={`label-auto-sync-${integration.id}`}>
                                {integration.autoSync ? "Auto-sync (1 min)" : "Auto-sync"}
                              </Label>
                            </div>
                          )}
                          {integration.id === "notion" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleSync(integration)}
                              disabled={syncing === integration.id}
                              data-testid={`button-sync-${integration.id}`}
                            >
                              <RefreshCw className={`h-4 w-4 mr-2 ${syncing === integration.id ? "animate-spin" : ""}`} />
                              {syncing === integration.id ? "Syncing..." : "Sync Now"}
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => {
                              setSelectedIntegration(integration);
                              setConfigOpen(true);
                            }}
                            data-testid={`button-configure-${integration.id}`}
                          >
                            <Settings className="h-4 w-4" />
                          </Button>
                          {integration.id !== "google" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive"
                              onClick={() => handleDisconnect(integration)}
                              data-testid={`button-disconnect-${integration.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </>
                      ) : (
                        <Button
                          onClick={() => handleConnectClick(integration)}
                          data-testid={`button-connect-${integration.id}`}
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Connect
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {integrations.find(i => i.id === "notion")?.status === "connected" && (
        <NotionProjectsTracker syncing={syncing === "notion"} />
      )}

      <Dialog open={notionDialogOpen} onOpenChange={setNotionDialogOpen}>
        <DialogContent className="max-w-lg" aria-describedby="notion-dialog-description">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SiNotion className="h-5 w-5" />
              Connect Notion
            </DialogTitle>
            <DialogDescription id="notion-dialog-description">
              {notionStep === 1 && "Enter your Notion API token to connect your workspace."}
              {notionStep === 2 && "Select which databases to sync for XP tracking."}
              {notionStep === 3 && "Configure how tasks are tracked and XP is awarded."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-2 mb-4">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className={`flex-1 h-1 rounded-full ${
                  step <= notionStep ? "bg-primary" : "bg-muted"
                }`}
              />
            ))}
          </div>

          {notionStep === 1 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notion-token">Notion API Token</Label>
                <Input
                  id="notion-token"
                  type="password"
                  placeholder="ntn_xxxxxxxxxxxxxxxxxxxxx"
                  value={notionConfig.apiToken}
                  onChange={(e) => setNotionConfig(prev => ({ ...prev, apiToken: e.target.value }))}
                  data-testid="input-notion-token"
                />
                <p className="text-xs text-muted-foreground">
                  Get your API token from{" "}
                  <a 
                    href="https://www.notion.so/my-integrations" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary underline"
                  >
                    Notion Integrations
                  </a>
                </p>
              </div>
              <div className="p-4 bg-muted rounded-lg space-y-2">
                <p className="text-sm font-medium">How to get your API token:</p>
                <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                  <li>Go to notion.so/my-integrations</li>
                  <li>Click "New integration"</li>
                  <li>Give it a name (e.g., "Levelboard")</li>
                  <li>Copy the Internal Integration Token</li>
                  <li>Share your databases with the integration</li>
                </ol>
              </div>
            </div>
          )}

          {notionStep === 2 && (
            <div className="space-y-4">
              {notionFetching ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-muted-foreground">Fetching databases...</span>
                </div>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Select the databases you want to sync. Tasks completed in these databases will award XP.
                  </p>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notionConfig.databases.map((db) => (
                      <div
                        key={db.id}
                        className="flex items-center gap-3 p-3 rounded-lg border hover-elevate cursor-pointer"
                        onClick={() => handleNotionDatabaseToggle(db.id)}
                        data-testid={`checkbox-database-${db.id}`}
                      >
                        <Checkbox
                          checked={db.selected}
                          onCheckedChange={() => handleNotionDatabaseToggle(db.id)}
                        />
                        <Database className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{db.name}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {notionConfig.databases.filter(d => d.selected).length} database(s) selected
                  </p>
                </>
              )}
            </div>
          )}

          {notionStep === 3 && (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                <p className="text-sm text-green-400 font-medium flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  Properties auto-detected from your database
                </p>
              </div>

              <div className="space-y-2">
                <Label>Status Property</Label>
                <Select 
                  value={notionConfig.statusProperty} 
                  onValueChange={(v) => setNotionConfig(prev => ({ ...prev, statusProperty: v }))}
                >
                  <SelectTrigger data-testid="select-status-property">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {notionProperties.filter(p => p.type === "status" || p.type === "select").map(p => (
                      <SelectItem key={p.name} value={p.name}>{p.name} ({p.type})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Tracks project workflow stages (EDITING, CHECK, etc.)</p>
              </div>

              <div className="space-y-2">
                <Label>Completed Status Value</Label>
                <Select 
                  value={notionConfig.completedStatus} 
                  onValueChange={(v) => setNotionConfig(prev => ({ ...prev, completedStatus: v }))}
                >
                  <SelectTrigger data-testid="select-completed-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(notionProperties.find(p => p.name === notionConfig.statusProperty)?.options || []).map(o => (
                      <SelectItem key={o.name} value={o.name}>{o.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">When a project reaches this status, XP is awarded</p>
              </div>

              <div className="space-y-2">
                <Label>Re-Edit Status Value</Label>
                <Select 
                  value={notionConfig.reEditStatus} 
                  onValueChange={(v) => setNotionConfig(prev => ({ ...prev, reEditStatus: v }))}
                >
                  <SelectTrigger data-testid="select-reedit-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(notionProperties.find(p => p.name === notionConfig.statusProperty)?.options || []).map(o => (
                      <SelectItem key={o.name} value={o.name}>{o.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Tracks how many times a project goes through re-editing</p>
              </div>

              <div className="space-y-2">
                <Label>Editor Property</Label>
                <Select 
                  value={notionConfig.editorProperty} 
                  onValueChange={(v) => setNotionConfig(prev => ({ ...prev, editorProperty: v }))}
                >
                  <SelectTrigger data-testid="select-editor-property">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {notionProperties.filter(p => p.type === "people").map(p => (
                      <SelectItem key={p.name} value={p.name}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Maps Notion editors to employees for XP awards</p>
              </div>

              <div className="space-y-2">
                <Label>XP Property</Label>
                <Select 
                  value={notionConfig.xpProperty} 
                  onValueChange={(v) => setNotionConfig(prev => ({ ...prev, xpProperty: v }))}
                >
                  <SelectTrigger data-testid="select-xp-property">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {notionProperties.filter(p => p.type === "number" || p.type === "formula").map(p => (
                      <SelectItem key={p.name} value={p.name}>{p.name} ({p.type})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">The XP value awarded to the editor when project is completed</p>
              </div>

              <div className="space-y-2">
                <Label>Category Property (Optional)</Label>
                <Select 
                  value={notionConfig.categoryProperty} 
                  onValueChange={(v) => setNotionConfig(prev => ({ ...prev, categoryProperty: v }))}
                >
                  <SelectTrigger data-testid="select-category-property">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {notionProperties.filter(p => p.type === "select" || p.type === "multi_select").map(p => (
                      <SelectItem key={p.name} value={p.name}>{p.name} ({p.type})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Group projects by category (e.g., META, YOUTUBE)</p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            {notionStep > 1 && (
              <Button variant="outline" onClick={() => setNotionStep(notionStep - 1)}>
                Back
              </Button>
            )}
            {notionStep === 1 && (
              <Button onClick={handleNotionTestConnection} disabled={notionConnecting}>
                {notionConnecting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  "Test Connection"
                )}
              </Button>
            )}
            {notionStep === 2 && (
              <Button onClick={handleNotionFetchProperties} disabled={notionConfig.databases.filter(d => d.selected).length === 0 || notionPropertiesLoading}>
                {notionPropertiesLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Detecting Properties...
                  </>
                ) : "Continue"}
              </Button>
            )}
            {notionStep === 3 && (
              <Button onClick={handleNotionComplete} disabled={notionSaving}>
                {notionSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : "Complete Setup"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={tableauDialogOpen} onOpenChange={setTableauDialogOpen}>
        <DialogContent className="max-w-lg" aria-describedby="tableau-dialog-description">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SiTableau className="h-5 w-5" />
              Connect Tableau
            </DialogTitle>
            <DialogDescription id="tableau-dialog-description">
              Configure Tableau dashboard embedding for analytics visualization.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tableau-server">Tableau Server URL</Label>
              <Input
                id="tableau-server"
                placeholder="https://your-server.tableau.com"
                value={tableauConfig.serverUrl}
                onChange={(e) => setTableauConfig(prev => ({ ...prev, serverUrl: e.target.value }))}
                data-testid="input-tableau-server"
              />
              <p className="text-xs text-muted-foreground">
                Your Tableau Cloud or Server URL
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tableau-dashboard">Dashboard URL</Label>
              <Input
                id="tableau-dashboard"
                placeholder="https://your-server.tableau.com/views/Dashboard/View"
                value={tableauConfig.dashboardUrl}
                onChange={(e) => setTableauConfig(prev => ({ ...prev, dashboardUrl: e.target.value }))}
                data-testid="input-tableau-dashboard"
              />
              <p className="text-xs text-muted-foreground">
                The full URL to the dashboard you want to embed
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tableau-token">Embed Token (Optional)</Label>
              <Input
                id="tableau-token"
                type="password"
                placeholder="Optional authentication token"
                value={tableauConfig.embedToken}
                onChange={(e) => setTableauConfig(prev => ({ ...prev, embedToken: e.target.value }))}
                data-testid="input-tableau-token"
              />
              <p className="text-xs text-muted-foreground">
                Required if your dashboard requires authentication
              </p>
            </div>
            <div className="space-y-3">
              <Label>Display Options</Label>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="show-toolbar"
                  checked={tableauConfig.showToolbar}
                  onCheckedChange={(checked) => setTableauConfig(prev => ({ ...prev, showToolbar: !!checked }))}
                />
                <Label htmlFor="show-toolbar" className="text-sm font-normal">
                  Show toolbar
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="show-tabs"
                  checked={tableauConfig.showTabs}
                  onCheckedChange={(checked) => setTableauConfig(prev => ({ ...prev, showTabs: !!checked }))}
                />
                <Label htmlFor="show-tabs" className="text-sm font-normal">
                  Show sheet tabs
                </Label>
              </div>
            </div>
            <div className="p-4 bg-muted rounded-lg space-y-2">
              <p className="text-sm font-medium">How to embed Tableau:</p>
              <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                <li>Open your dashboard in Tableau Cloud or Server</li>
                <li>Click Share and copy the embed URL</li>
                <li>For public dashboards, no token is needed</li>
                <li>For private dashboards, generate an embed token</li>
              </ol>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTableauDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleTableauConnect} disabled={tableauConnecting}>
              {tableauConnecting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Connecting...
                </>
              ) : (
                "Connect"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent aria-describedby="config-integration-description">
          <DialogHeader>
            <DialogTitle>Configure {selectedIntegration?.name}</DialogTitle>
            <DialogDescription id="config-integration-description">
              Adjust settings for this integration.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedIntegration?.id === "notion" && (
              <div className="space-y-2">
                <Label>Notion Integration Status</Label>
                <p className="text-sm text-muted-foreground">
                  Notion integration is active and syncing databases.
                </p>
              </div>
            )}
            {selectedIntegration?.id === "tableau" && selectedIntegration.config && (
              <>
                <div className="space-y-2">
                  <Label>Dashboard URL</Label>
                  <p className="text-sm text-muted-foreground break-all">
                    {(selectedIntegration.config as TableauConfig).dashboardUrl || "Not configured"}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Display Settings</Label>
                  <p className="text-sm text-muted-foreground">
                    Toolbar: {(selectedIntegration.config as TableauConfig).showToolbar ? "Visible" : "Hidden"}, 
                    Tabs: {(selectedIntegration.config as TableauConfig).showTabs ? "Visible" : "Hidden"}
                  </p>
                </div>
              </>
            )}
            {selectedIntegration?.id === "google" && (
              <div className="space-y-2">
                <Label>Google SSO Status</Label>
                <p className="text-sm text-muted-foreground">
                  Single sign-on is active and configured for your organization.
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfigOpen(false)}>
              Close
            </Button>
            {selectedIntegration?.id !== "google" && (
              <Button onClick={() => {
                if (selectedIntegration?.id === "notion") {
                  setConfigOpen(false);
                  setNotionStep(1);
                  setNotionDialogOpen(true);
                } else if (selectedIntegration?.id === "tableau") {
                  setConfigOpen(false);
                  setTableauDialogOpen(true);
                }
              }}>
                Reconfigure
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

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

function StatusSummary({ entries }: { entries: NotionStatusEntry[] }) {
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
              <span className="font-medium">
                {s.hasActive && s.activeEnteredAt
                  ? <><span>{s.totalSeconds > 0 ? formatDuration(s.totalSeconds) + " + " : ""}</span><LiveTimer enteredAt={s.activeEnteredAt} /></>
                  : formatDuration(s.totalSeconds)}
              </span>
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
  return "bg-muted text-muted-foreground";
}

function NotionProjectsTracker({ syncing }: { syncing: boolean }) {
  const [projects, setProjects] = useState<NotionProjectData[]>([]);
  const [completedStatuses, setCompletedStatuses] = useState<string[]>([]);
  const [databases, setDatabases] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const [projectHistory, setProjectHistory] = useState<Record<string, NotionStatusEntry[]>>({});
  const [historyLoading, setHistoryLoading] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeStatusTab, setActiveStatusTab] = useState<string>("QUEUE");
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
  }, [syncing]);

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

  if (loading) {
    return (
      <Card className="mt-6" data-testid="card-loading-projects">
        <CardContent className="py-8 flex items-center justify-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="text-muted-foreground" data-testid="text-loading-projects">Loading Notion projects...</span>
        </CardContent>
      </Card>
    );
  }

  if (projects.length === 0) {
    return (
      <Card className="mt-6" data-testid="card-empty-projects">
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

  const statusOrder = ["QUEUE", "EDITING", "CHECK", "IN REVIEW", "D-CHECK", "RE-EDIT", "APPROVED", "M-CHECK"];
  const statusCounts: Record<string, number> = {};
  const statusProjectsMap: Record<string, NotionProjectData[]> = {};
  for (const p of filtered) {
    const s = p.currentStatus || "Unknown";
    statusCounts[s] = (statusCounts[s] || 0) + 1;
    if (!statusProjectsMap[s]) statusProjectsMap[s] = [];
    statusProjectsMap[s].push(p);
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
                    <span className="font-medium text-xs">
                      {entry.leftAt ? formatDuration(entry.durationSeconds) : <LiveTimer enteredAt={entry.enteredAt} />}
                    </span>
                  </div>
                ))}
                <StatusSummary entries={projectHistory[project.notionPageId] || []} />
              </div>
            )}
          </motion.div>
        )}
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-6 space-y-4"
    >
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <SiNotion className="h-5 w-5" />
          Project Tracking
        </h2>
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
    </motion.div>
  );
}
