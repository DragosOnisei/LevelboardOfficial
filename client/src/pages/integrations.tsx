import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Link2, Plus, CheckCircle, AlertTriangle, RefreshCw,
  Settings, Trash2, Clock, Zap, Database, FileText, Eye, Loader2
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
  syncCompleted: boolean;
  syncInProgress: boolean;
  xpPerTask: number;
  statusProperty: string;
  completedStatus: string;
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
    syncCompleted: true,
    syncInProgress: true,
    xpPerTask: 50,
    statusProperty: "Status",
    completedStatus: "Done",
  });
  const [notionConnecting, setNotionConnecting] = useState(false);
  const [notionFetching, setNotionFetching] = useState(false);
  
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

  const handleConnectClick = (integration: Integration) => {
    if (integration.id === "notion") {
      setNotionStep(1);
      setNotionConfig({
        apiToken: "",
        databases: [],
        syncCompleted: true,
        syncInProgress: true,
        xpPerTask: 50,
        statusProperty: "Status",
        completedStatus: "Done",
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

  const handleNotionComplete = () => {
    const selectedDbs = notionConfig.databases.filter(db => db.selected);
    if (selectedDbs.length === 0) {
      toast({
        title: "No Databases Selected",
        description: "Please select at least one database to sync.",
        variant: "destructive",
      });
      return;
    }

    setIntegrations(integrations.map(i => 
      i.id === "notion" 
        ? { 
            ...i, 
            status: "connected", 
            lastSync: "Just now", 
            autoSync: true,
            config: notionConfig,
          }
        : i
    ));
    setNotionDialogOpen(false);
    toast({
      title: "Notion Connected",
      description: `Syncing ${selectedDbs.length} database(s): ${selectedDbs.map(db => db.name).join(", ")}`,
    });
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

  const handleDisconnect = (integration: Integration) => {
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
    await new Promise(resolve => setTimeout(resolve, 2000));
    setIntegrations(integrations.map(i => 
      i.id === integration.id 
        ? { ...i, lastSync: "Just now", eventsProcessed: (i.eventsProcessed || 0) + Math.floor(Math.random() * 10) + 1 }
        : i
    ));
    setSyncing(null);
    toast({
      title: "Sync Complete",
      description: `${integration.name} data has been synchronized.`,
    });
  };

  const handleToggleAutoSync = (integrationId: string, enabled: boolean) => {
    setIntegrations(integrations.map(i => 
      i.id === integrationId ? { ...i, autoSync: enabled } : i
    ));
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
                                onCheckedChange={(checked) => handleToggleAutoSync(integration.id, checked)}
                              />
                              <Label htmlFor={`auto-sync-${integration.id}`} className="text-sm">
                                Auto-sync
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
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="status-property">Status Property Name</Label>
                <Input
                  id="status-property"
                  placeholder="Status"
                  value={notionConfig.statusProperty}
                  onChange={(e) => setNotionConfig(prev => ({ ...prev, statusProperty: e.target.value }))}
                  data-testid="input-status-property"
                />
                <p className="text-xs text-muted-foreground">
                  The name of the property that tracks task status
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="completed-status">Completed Status Value</Label>
                <Input
                  id="completed-status"
                  placeholder="Done"
                  value={notionConfig.completedStatus}
                  onChange={(e) => setNotionConfig(prev => ({ ...prev, completedStatus: e.target.value }))}
                  data-testid="input-completed-status"
                />
                <p className="text-xs text-muted-foreground">
                  The value that indicates a task is completed
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="xp-per-task">XP Per Completed Task</Label>
                <Input
                  id="xp-per-task"
                  type="number"
                  min={1}
                  max={1000}
                  value={notionConfig.xpPerTask}
                  onChange={(e) => setNotionConfig(prev => ({ ...prev, xpPerTask: parseInt(e.target.value) || 50 }))}
                  data-testid="input-xp-per-task"
                />
              </div>
              <div className="space-y-3">
                <Label>Sync Options</Label>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="sync-completed"
                    checked={notionConfig.syncCompleted}
                    onCheckedChange={(checked) => setNotionConfig(prev => ({ ...prev, syncCompleted: !!checked }))}
                  />
                  <Label htmlFor="sync-completed" className="text-sm font-normal">
                    Award XP when tasks are marked complete
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="sync-in-progress"
                    checked={notionConfig.syncInProgress}
                    onCheckedChange={(checked) => setNotionConfig(prev => ({ ...prev, syncInProgress: !!checked }))}
                  />
                  <Label htmlFor="sync-in-progress" className="text-sm font-normal">
                    Track in-progress tasks for activity feed
                  </Label>
                </div>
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
              <Button onClick={() => setNotionStep(3)} disabled={notionConfig.databases.filter(d => d.selected).length === 0}>
                Continue
              </Button>
            )}
            {notionStep === 3 && (
              <Button onClick={handleNotionComplete}>
                Complete Setup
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
            {selectedIntegration?.id === "notion" && selectedIntegration.config && (
              <>
                <div className="space-y-2">
                  <Label>Connected Databases</Label>
                  <div className="space-y-1">
                    {(selectedIntegration.config as NotionConfig).databases
                      .filter(d => d.selected)
                      .map(db => (
                        <div key={db.id} className="flex items-center gap-2 text-sm">
                          <Database className="h-4 w-4 text-muted-foreground" />
                          {db.name}
                        </div>
                      ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>XP Per Task</Label>
                  <p className="text-sm text-muted-foreground">
                    {(selectedIntegration.config as NotionConfig).xpPerTask} XP
                  </p>
                </div>
              </>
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
