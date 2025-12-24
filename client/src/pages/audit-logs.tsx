import { useState } from "react";
import { motion } from "framer-motion";
import { 
  FileText, Search, Filter, Download, Calendar, 
  User, Shield, Activity, ChevronDown, ExternalLink
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { format } from "date-fns";

interface AuditLogEntry {
  id: string;
  timestamp: Date;
  action: string;
  category: "user" | "system" | "security" | "integration" | "config";
  actor: string;
  target?: string;
  details: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
}

const sampleLogs: AuditLogEntry[] = [
  {
    id: "1",
    timestamp: new Date(Date.now() - 1000 * 60 * 5),
    action: "User Login",
    category: "security",
    actor: "alex.chen@company.com",
    details: "Successful login via Google SSO",
    ipAddress: "192.168.1.100",
  },
  {
    id: "2",
    timestamp: new Date(Date.now() - 1000 * 60 * 15),
    action: "XP Awarded",
    category: "user",
    actor: "System",
    target: "Jordan Lee",
    details: "Awarded 75 XP for completing tutorial: Advanced Color Grading",
    metadata: { xpAmount: 75, source: "tutorial" },
  },
  {
    id: "3",
    timestamp: new Date(Date.now() - 1000 * 60 * 30),
    action: "Reward Approved",
    category: "user",
    actor: "Sarah Wilson",
    target: "Alex Chen",
    details: "Approved gift card reward request",
    metadata: { rewardType: "gift_card", amount: 50 },
  },
  {
    id: "4",
    timestamp: new Date(Date.now() - 1000 * 60 * 45),
    action: "Integration Sync",
    category: "integration",
    actor: "Notion Integration",
    details: "Synced 24 completed tasks from Notion workspace",
    metadata: { tasksProcessed: 24, xpAwarded: 360 },
  },
  {
    id: "5",
    timestamp: new Date(Date.now() - 1000 * 60 * 60),
    action: "User Promoted",
    category: "user",
    actor: "Sarah Wilson",
    target: "Alex Chen",
    details: "Promoted from Junior L3 to Junior L4",
    metadata: { oldRank: "Junior L3", newRank: "Junior L4" },
  },
  {
    id: "6",
    timestamp: new Date(Date.now() - 1000 * 60 * 90),
    action: "XP Rule Created",
    category: "config",
    actor: "James Founder",
    details: "Created new XP rule: Peer Recognition Bonus",
    metadata: { ruleName: "Peer Recognition Bonus", xpAmount: 25 },
  },
  {
    id: "7",
    timestamp: new Date(Date.now() - 1000 * 60 * 120),
    action: "Badge Unlocked",
    category: "user",
    actor: "System",
    target: "Casey Brown",
    details: "Earned 'Quick Learner' badge",
    metadata: { badgeName: "Quick Learner", badgeRarity: "rare" },
  },
  {
    id: "8",
    timestamp: new Date(Date.now() - 1000 * 60 * 180),
    action: "Team Created",
    category: "config",
    actor: "James Founder",
    details: "Created new team: Motion Graphics",
    metadata: { teamName: "Motion Graphics", department: "Creative" },
  },
  {
    id: "9",
    timestamp: new Date(Date.now() - 1000 * 60 * 240),
    action: "Permission Changed",
    category: "security",
    actor: "James Founder",
    target: "Mike Ross",
    details: "Granted manager role for team: Video Production",
    metadata: { role: "manager", team: "Video Production" },
  },
  {
    id: "10",
    timestamp: new Date(Date.now() - 1000 * 60 * 300),
    action: "Password Reset",
    category: "security",
    actor: "taylor.swift@company.com",
    details: "Password reset requested and completed",
    ipAddress: "192.168.1.105",
  },
];

const categoryColors: Record<string, string> = {
  user: "bg-blue-500/10 text-blue-600",
  system: "bg-slate-500/10 text-slate-600",
  security: "bg-amber-500/10 text-amber-600",
  integration: "bg-purple-500/10 text-purple-600",
  config: "bg-green-500/10 text-green-600",
};

const categoryIcons: Record<string, typeof User> = {
  user: User,
  system: Activity,
  security: Shield,
  integration: ExternalLink,
  config: FileText,
};

export default function AuditLogsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [timeRange, setTimeRange] = useState("24h");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const filteredLogs = sampleLogs.filter(log => {
    const matchesSearch = 
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.actor.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.details.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.target && log.target.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesCategory = categoryFilter === "all" || log.category === categoryFilter;
    
    return matchesSearch && matchesCategory;
  });

  const logStats = {
    total: sampleLogs.length,
    security: sampleLogs.filter(l => l.category === "security").length,
    user: sampleLogs.filter(l => l.category === "user").length,
    config: sampleLogs.filter(l => l.category === "config").length,
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            Audit Logs
          </h1>
          <p className="text-muted-foreground">Track all system activity and changes</p>
        </div>
        <Button variant="outline" className="gap-2" data-testid="button-export-logs">
          <Download className="h-4 w-4" />
          Export Logs
        </Button>
      </motion.div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Activity className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-xl font-bold">{logStats.total}</p>
                <p className="text-xs text-muted-foreground">Total Events</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Shield className="h-4 w-4 text-amber-500" />
              </div>
              <div>
                <p className="text-xl font-bold">{logStats.security}</p>
                <p className="text-xs text-muted-foreground">Security Events</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <User className="h-4 w-4 text-blue-500" />
              </div>
              <div>
                <p className="text-xl font-bold">{logStats.user}</p>
                <p className="text-xs text-muted-foreground">User Events</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <FileText className="h-4 w-4 text-green-500" />
              </div>
              <div>
                <p className="text-xl font-bold">{logStats.config}</p>
                <p className="text-xs text-muted-foreground">Config Changes</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Activity Log</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search logs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-full sm:w-[250px]"
                  data-testid="input-search-logs"
                />
              </div>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[140px]" data-testid="select-category">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="security">Security</SelectItem>
                  <SelectItem value="integration">Integration</SelectItem>
                  <SelectItem value="config">Config</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
              <Select value={timeRange} onValueChange={setTimeRange}>
                <SelectTrigger className="w-[130px]" data-testid="select-time-range">
                  <Calendar className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1h">Last hour</SelectItem>
                  <SelectItem value="24h">Last 24 hours</SelectItem>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[180px]">Timestamp</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Target</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.map((log) => {
                const CategoryIcon = categoryIcons[log.category];
                return (
                  <Collapsible key={log.id} asChild open={expandedRow === log.id}>
                    <>
                      <TableRow 
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => setExpandedRow(expandedRow === log.id ? null : log.id)}
                        data-testid={`log-row-${log.id}`}
                      >
                        <TableCell className="text-sm text-muted-foreground">
                          {format(log.timestamp, "MMM d, h:mm a")}
                        </TableCell>
                        <TableCell className="font-medium">{log.action}</TableCell>
                        <TableCell>
                          <Badge variant="secondary" className={categoryColors[log.category]}>
                            <CategoryIcon className="h-3 w-3 mr-1" />
                            {log.category}
                          </Badge>
                        </TableCell>
                        <TableCell>{log.actor}</TableCell>
                        <TableCell>{log.target || "-"}</TableCell>
                        <TableCell>
                          <CollapsibleTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <ChevronDown className={`h-4 w-4 transition-transform ${expandedRow === log.id ? "rotate-180" : ""}`} />
                            </Button>
                          </CollapsibleTrigger>
                        </TableCell>
                      </TableRow>
                      <CollapsibleContent asChild>
                        <TableRow className="bg-muted/30">
                          <TableCell colSpan={6} className="py-4">
                            <div className="space-y-2 text-sm">
                              <p><span className="text-muted-foreground">Details:</span> {log.details}</p>
                              {log.ipAddress && (
                                <p><span className="text-muted-foreground">IP Address:</span> {log.ipAddress}</p>
                              )}
                              {log.metadata && (
                                <div>
                                  <span className="text-muted-foreground">Metadata:</span>
                                  <pre className="mt-1 p-2 rounded bg-muted text-xs overflow-x-auto">
                                    {JSON.stringify(log.metadata, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      </CollapsibleContent>
                    </>
                  </Collapsible>
                );
              })}
            </TableBody>
          </Table>

          {filteredLogs.length === 0 && (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No logs found</h3>
              <p className="text-muted-foreground">
                Try adjusting your search or filter criteria
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
