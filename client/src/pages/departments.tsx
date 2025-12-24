import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Building2, Users, Plus, ChevronRight, Pencil, Trash2, 
  MoreVertical, UserPlus, Settings 
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import type { Department, Team, User } from "@shared/schema";

export default function DepartmentsPage() {
  const { toast } = useToast();
  const [isAddDeptOpen, setIsAddDeptOpen] = useState(false);
  const [isAddTeamOpen, setIsAddTeamOpen] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [newDeptName, setNewDeptName] = useState("");
  const [newTeamName, setNewTeamName] = useState("");

  const { data: departments = [], isLoading: depsLoading } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  const { data: teams = [], isLoading: teamsLoading } = useQuery<Team[]>({
    queryKey: ["/api/teams"],
  });

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const isLoading = depsLoading || teamsLoading;

  const getTeamsForDepartment = (deptId: string) => 
    teams.filter(t => t.departmentId === deptId);

  const getMembersForTeam = (teamId: string) =>
    users.filter(u => u.teamId === teamId);

  const handleAddDepartment = () => {
    if (!newDeptName.trim()) return;
    toast({
      title: "Department Created",
      description: `${newDeptName} has been added to your organization.`,
    });
    setNewDeptName("");
    setIsAddDeptOpen(false);
  };

  const handleAddTeam = () => {
    if (!newTeamName.trim() || !selectedDeptId) return;
    toast({
      title: "Team Created",
      description: `${newTeamName} has been added.`,
    });
    setNewTeamName("");
    setIsAddTeamOpen(false);
    setSelectedDeptId(null);
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            Departments & Teams
          </h1>
          <p className="text-muted-foreground">Manage your organization structure</p>
        </div>
        <Dialog open={isAddDeptOpen} onOpenChange={setIsAddDeptOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="button-add-department">
              <Plus className="h-4 w-4" />
              Add Department
            </Button>
          </DialogTrigger>
          <DialogContent aria-describedby="add-dept-description">
            <DialogHeader>
              <DialogTitle>Add Department</DialogTitle>
              <DialogDescription id="add-dept-description">
                Create a new department in your organization.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="dept-name">Department Name</Label>
                <Input
                  id="dept-name"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="e.g., Engineering"
                  data-testid="input-department-name"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddDeptOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddDepartment} data-testid="button-confirm-add-department">
                Create Department
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-primary/10">
                <Building2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{departments.length}</p>
                <p className="text-sm text-muted-foreground">Departments</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-blue-500/10">
                <Users className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{teams.length}</p>
                <p className="text-sm text-muted-foreground">Teams</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-green-500/10">
                <Users className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{users.filter(u => u.role === "employee").length}</p>
                <p className="text-sm text-muted-foreground">Total Employees</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Accordion type="multiple" className="space-y-4">
        {departments.map((dept, index) => {
          const deptTeams = getTeamsForDepartment(dept.id);
          const totalMembers = deptTeams.reduce(
            (sum, team) => sum + getMembersForTeam(team.id).length, 
            0
          );

          return (
            <motion.div
              key={dept.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <AccordionItem value={dept.id} className="border rounded-lg">
                <AccordionTrigger className="px-4 hover:no-underline">
                  <div className="flex items-center justify-between w-full pr-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10">
                        <Building2 className="h-4 w-4 text-primary" />
                      </div>
                      <div className="text-left">
                        <p className="font-medium">{dept.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {deptTeams.length} teams, {totalMembers} members
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{deptTeams.length} teams</Badge>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-8 w-8" data-testid={`button-dept-menu-${dept.id}`}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>
                            <Pencil className="h-4 w-4 mr-2" />
                            Edit Department
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => {
                              setSelectedDeptId(dept.id);
                              setIsAddTeamOpen(true);
                            }}
                          >
                            <UserPlus className="h-4 w-4 mr-2" />
                            Add Team
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive">
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  <div className="space-y-3 mt-2">
                    {deptTeams.length > 0 ? deptTeams.map((team) => {
                      const members = getMembersForTeam(team.id);
                      const manager = members.find(m => m.role === "manager");
                      return (
                        <Card key={team.id} className="bg-muted/30">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-blue-500/10">
                                  <Users className="h-4 w-4 text-blue-500" />
                                </div>
                                <div>
                                  <p className="font-medium">{team.name}</p>
                                  <p className="text-sm text-muted-foreground">
                                    {members.length} members
                                    {manager && ` | Manager: ${manager.displayName}`}
                                  </p>
                                </div>
                              </div>
                              <Button variant="ghost" size="sm" className="gap-1" data-testid={`button-view-team-${team.id}`}>
                                View <ChevronRight className="h-4 w-4" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    }) : (
                      <div className="text-center py-6 text-muted-foreground">
                        <p>No teams in this department yet.</p>
                        <Button 
                          variant="ghost" 
                          className="mt-2"
                          onClick={() => {
                            setSelectedDeptId(dept.id);
                            setIsAddTeamOpen(true);
                          }}
                          data-testid={`button-add-first-team-${dept.id}`}
                        >
                          Add the first team
                        </Button>
                      </div>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </motion.div>
          );
        })}
      </Accordion>

      {departments.length === 0 && (
        <Card className="p-12 text-center">
          <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No departments yet</h3>
          <p className="text-muted-foreground mb-4">
            Create your first department to start organizing your teams.
          </p>
          <Button onClick={() => setIsAddDeptOpen(true)} data-testid="button-add-first-department">
            <Plus className="h-4 w-4 mr-2" />
            Add Department
          </Button>
        </Card>
      )}

      <Dialog open={isAddTeamOpen} onOpenChange={setIsAddTeamOpen}>
        <DialogContent aria-describedby="add-team-description">
          <DialogHeader>
            <DialogTitle>Add Team</DialogTitle>
            <DialogDescription id="add-team-description">
              Create a new team within the selected department.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="team-name">Team Name</Label>
              <Input
                id="team-name"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="e.g., Video Production"
                data-testid="input-team-name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddTeamOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddTeam} data-testid="button-confirm-add-team">
              Create Team
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
