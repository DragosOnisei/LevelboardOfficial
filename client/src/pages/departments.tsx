import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Building2, Users, Plus, Pencil, Trash2, 
  MoreVertical, UserPlus, Home, Trophy
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import type { Department, House } from "@shared/schema";

export default function DepartmentsPage() {
  const { toast } = useToast();
  const [isAddDeptOpen, setIsAddDeptOpen] = useState(false);
  const [isAddHouseOpen, setIsAddHouseOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");
  const [newHouseName, setNewHouseName] = useState("");

  const { data: departments = [], isLoading: depsLoading } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  const { data: houses = [], isLoading: housesLoading } = useQuery<House[]>({
    queryKey: ["/api/houses"],
  });

  const { data: users = [] } = useQuery<{ id: string; role: string }[]>({
    queryKey: ["/api/users"],
  });

  const isLoading = depsLoading || housesLoading;

  const handleAddDepartment = () => {
    if (!newDeptName.trim()) return;
    toast({
      title: "Department Created",
      description: `${newDeptName} has been added to your organization.`,
    });
    setNewDeptName("");
    setIsAddDeptOpen(false);
  };

  const handleAddHouse = () => {
    if (!newHouseName.trim()) return;
    toast({
      title: "House Created",
      description: `${newHouseName} has been added.`,
    });
    setNewHouseName("");
    setIsAddHouseOpen(false);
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
            Departments & Houses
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
                <p className="text-2xl font-bold">{houses.length}</p>
                <p className="text-sm text-muted-foreground">Houses</p>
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

      {/* Departments Section */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Building2 className="h-5 w-5 text-muted-foreground" />
          Departments
        </h2>
        {departments.length > 0 ? (
          <div className="space-y-3">
            {departments.map((dept, index) => (
              <motion.div
                key={dept.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10">
                          <Building2 className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{dept.name}</p>
                          {dept.description && (
                            <p className="text-sm text-muted-foreground">{dept.description}</p>
                          )}
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" data-testid={`button-dept-menu-${dept.id}`}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>
                            <Pencil className="h-4 w-4 mr-2" />
                            Edit Department
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive">
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <Building2 className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-medium mb-1">No departments yet</h3>
            <p className="text-sm text-muted-foreground mb-3">
              Create departments to organize your company structure.
            </p>
            <Button onClick={() => setIsAddDeptOpen(true)} data-testid="button-add-first-department-inline">
              <Plus className="h-4 w-4 mr-2" />
              Add Department
            </Button>
          </Card>
        )}
      </div>

      {/* Houses Section (Harry Potter-style competition groups) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500" />
            Houses
            <span className="text-sm font-normal text-muted-foreground">(Competition Groups)</span>
          </h2>
          <Button variant="outline" size="sm" onClick={() => setIsAddHouseOpen(true)} data-testid="button-add-house">
            <Plus className="h-4 w-4 mr-2" />
            Add House
          </Button>
        </div>
        {houses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {houses.map((house, index) => {
              const houseColors: Record<string, string> = {
                blue: "bg-blue-500/10 text-blue-500",
                green: "bg-green-500/10 text-green-500",
                purple: "bg-purple-500/10 text-purple-500",
                orange: "bg-orange-500/10 text-orange-500",
                red: "bg-red-500/10 text-red-500",
                teal: "bg-teal-500/10 text-teal-500",
                pink: "bg-pink-500/10 text-pink-500",
                amber: "bg-amber-500/10 text-amber-500",
              };
              const colorClass = houseColors[house.color || "blue"] || houseColors.blue;
              
              return (
                <motion.div
                  key={house.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="hover-elevate">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${colorClass.split(" ")[0]}`}>
                            <Home className={`h-5 w-5 ${colorClass.split(" ")[1]}`} />
                          </div>
                          <div>
                            <p className="font-medium">{house.name}</p>
                            {house.description && (
                              <p className="text-sm text-muted-foreground">{house.description}</p>
                            )}
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" data-testid={`button-house-menu-${house.id}`}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>
                              <Pencil className="h-4 w-4 mr-2" />
                              Edit House
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <UserPlus className="h-4 w-4 mr-2" />
                              Add Members
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive">
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <Trophy className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-medium mb-1">No houses yet</h3>
            <p className="text-sm text-muted-foreground mb-3">
              Create houses for friendly competition. Points earned by members aggregate to their house.
            </p>
            <Button variant="outline" onClick={() => setIsAddHouseOpen(true)} data-testid="button-add-first-house">
              <Plus className="h-4 w-4 mr-2" />
              Create First House
            </Button>
          </Card>
        )}
      </div>

      <Dialog open={isAddHouseOpen} onOpenChange={setIsAddHouseOpen}>
        <DialogContent aria-describedby="add-house-description">
          <DialogHeader>
            <DialogTitle>Add House</DialogTitle>
            <DialogDescription id="add-house-description">
              Create a new house for friendly competition. Members earn points that aggregate to their house.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="house-name">House Name</Label>
              <Input
                id="house-name"
                value={newHouseName}
                onChange={(e) => setNewHouseName(e.target.value)}
                placeholder="e.g., Phoenix House"
                data-testid="input-house-name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddHouseOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddHouse} data-testid="button-confirm-add-house">
              Create House
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
