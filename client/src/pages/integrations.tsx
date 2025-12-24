import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Link2, Plus, CheckCircle, AlertTriangle, RefreshCw,
  Settings, ExternalLink, Trash2, Clock, Zap
} from "lucide-react";
import { SiNotion, SiSlack, SiGoogle, SiZapier, SiJira } from "react-icons/si";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface Integration {
  id: string;
  name: string;
  description: string;
  icon: typeof SiNotion;
  status: "connected" | "disconnected" | "error";
  lastSync?: string;
  eventsProcessed?: number;
  autoSync: boolean;
}

const availableIntegrations: Integration[] = [
  {
    id: "notion",
    name: "Notion",
    description: "Sync tasks and projects from Notion databases to award XP automatically",
    icon: SiNotion,
    status: "connected",
    lastSync: "5 minutes ago",
    eventsProcessed: 156,
    autoSync: true,
  },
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
    id: "slack",
    name: "Slack",
    description: "Send notifications and celebrate achievements in Slack channels",
    icon: SiSlack,
    status: "disconnected",
    autoSync: false,
  },
  {
    id: "jira",
    name: "Jira",
    description: "Track story completions and award XP based on ticket resolutions",
    icon: SiJira,
    status: "disconnected",
    autoSync: false,
  },
  {
    id: "zapier",
    name: "Zapier",
    description: "Connect to 5000+ apps with custom automation workflows",
    icon: SiZapier,
    status: "disconnected",
    autoSync: false,
  },
];

export default function IntegrationsPage() {
  const { toast } = useToast();
  const [integrations, setIntegrations] = useState(availableIntegrations);
  const [configOpen, setConfigOpen] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState<Integration | null>(null);
  const [syncing, setSyncing] = useState<string | null>(null);

  const handleConnect = (integration: Integration) => {
    setIntegrations(integrations.map(i => 
      i.id === integration.id 
        ? { ...i, status: "connected", lastSync: "Just now", autoSync: true }
        : i
    ));
    toast({
      title: "Integration Connected",
      description: `${integration.name} has been successfully connected.`,
    });
  };

  const handleDisconnect = (integration: Integration) => {
    setIntegrations(integrations.map(i => 
      i.id === integration.id 
        ? { ...i, status: "disconnected", lastSync: undefined, eventsProcessed: undefined }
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
                        <div className="flex items-center gap-2">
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
                          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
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
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {integration.status === "connected" ? (
                        <>
                          <div className="flex items-center gap-2 mr-4">
                            <Switch
                              id={`auto-sync-${integration.id}`}
                              checked={integration.autoSync}
                              onCheckedChange={(checked) => handleToggleAutoSync(integration.id, checked)}
                            />
                            <Label htmlFor={`auto-sync-${integration.id}`} className="text-sm">
                              Auto-sync
                            </Label>
                          </div>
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
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedIntegration(integration);
                              setConfigOpen(true);
                            }}
                            data-testid={`button-configure-${integration.id}`}
                          >
                            <Settings className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive"
                            onClick={() => handleDisconnect(integration)}
                            data-testid={`button-disconnect-${integration.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <Button
                          onClick={() => handleConnect(integration)}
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

      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent aria-describedby="config-integration-description">
          <DialogHeader>
            <DialogTitle>Configure {selectedIntegration?.name}</DialogTitle>
            <DialogDescription id="config-integration-description">
              Adjust settings for this integration.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Sync Frequency</Label>
              <select className="w-full p-2 border rounded-md">
                <option value="5">Every 5 minutes</option>
                <option value="15">Every 15 minutes</option>
                <option value="30">Every 30 minutes</option>
                <option value="60">Every hour</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>XP Multiplier</Label>
              <Input type="number" defaultValue="1.0" step="0.1" min="0.1" max="5" />
              <p className="text-xs text-muted-foreground">
                Multiply XP earned from this integration by this factor
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="notifications" defaultChecked />
              <Label htmlFor="notifications">Send notifications for synced events</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfigOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => {
              toast({ title: "Settings Saved", description: "Integration settings have been updated." });
              setConfigOpen(false);
            }}>
              Save Settings
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
