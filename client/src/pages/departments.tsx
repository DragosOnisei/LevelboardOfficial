import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { 
  Building2, Users, Plus, Pencil, Trash2, 
  MoreVertical, UserPlus, Home, Trophy, ExternalLink
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Department, House, User } from "@shared/schema";

const HOUSE_COLORS = [
  { value: "blue", label: "Blue", class: "bg-blue-500" },
  { value: "green", label: "Green", class: "bg-green-500" },
  { value: "purple", label: "Purple", class: "bg-purple-500" },
  { value: "orange", label: "Orange", class: "bg-orange-500" },
  { value: "red", label: "Red", class: "bg-red-500" },
  { value: "teal", label: "Teal", class: "bg-teal-500" },
  { value: "pink", label: "Pink", class: "bg-pink-500" },
  { value: "amber", label: "Amber", class: "bg-amber-500" },
];

export default function DepartmentsPage() {
  const { toast } = useToast();
  const [isAddDeptOpen, setIsAddDeptOpen] = useState(false);
  const [isAddHouseOpen, setIsAddHouseOpen] = useState(false);
  const [isEditHouseOpen, setIsEditHouseOpen] = useState(false);
  const [isDeleteHouseOpen, setIsDeleteHouseOpen] = useState(false);
  const [isDeleteDeptOpen, setIsDeleteDeptOpen] = useState(false);
  const [isManageMembersOpen, setIsManageMembersOpen] = useState(false);
  const [selectedHouse, setSelectedHouse] = useState<House | null>(null);
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [newDeptName, setNewDeptName] = useState("");
  const [newHouseName, setNewHouseName] = useState("");
  const [newHouseColor, setNewHouseColor] = useState("blue");
  const [editHouseName, setEditHouseName] = useState("");
  const [editHouseDescription, setEditHouseDescription] = useState("");
  const [editHouseColor, setEditHouseColor] = useState("blue");

  const { data: departments = [], isLoading: depsLoading } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  const { data: houses = [], isLoading: housesLoading } = useQuery<House[]>({
    queryKey: ["/api/houses"],
  });

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: houseMembersRaw = [] } = useQuery<{ user: User }[]>({
    queryKey: ["/api/houses", selectedHouse?.id, "members"],
    enabled: !!selectedHouse && isManageMembersOpen,
  });

  const houseMembers = houseMembersRaw.map((m) => m.user).filter(Boolean);

  const isLoading = depsLoading || housesLoading;

  const updateHouseMutation = useMutation({
    mutationFn: async (data: { id: string; name: string; description: string; color: string }) => {
      return apiRequest("PATCH", `/api/houses/${data.id}`, {
        name: data.name,
        description: data.description,
        color: data.color,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses"] });
      toast({ title: "House Updated", description: "House details have been saved." });
      setIsEditHouseOpen(false);
      setSelectedHouse(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update house.", variant: "destructive" });
    },
  });

  const deleteHouseMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/houses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses"] });
      toast({ title: "House Deleted", description: "The house has been removed." });
      setIsDeleteHouseOpen(false);
      setSelectedHouse(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete house.", variant: "destructive" });
    },
  });

  const deleteDeptMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/departments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/departments"] });
      toast({ title: "Department Deleted", description: "The department has been removed." });
      setIsDeleteDeptOpen(false);
      setSelectedDept(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete department.", variant: "destructive" });
    },
  });

  const assignMemberMutation = useMutation({
    mutationFn: async ({ houseId, userId }: { houseId: string; userId: string }) => {
      return apiRequest("POST", `/api/houses/${houseId}/assign`, { userId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses", selectedHouse?.id, "members"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Member Added", description: "Employee has been assigned to this house." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to assign member.", variant: "destructive" });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: async ({ houseId, userId }: { houseId: string; userId: string }) => {
      return apiRequest("DELETE", `/api/houses/${houseId}/members/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses", selectedHouse?.id, "members"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Member Removed", description: "Employee has been removed from this house." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove member.", variant: "destructive" });
    },
  });

  const handleAddDepartment = () => {
    if (!newDeptName.trim()) return;
    toast({
      title: "Department Created",
      description: `${newDeptName} has been added to your organization.`,
    });
    setNewDeptName("");
    setIsAddDeptOpen(false);
  };

  const createHouseMutation = useMutation({
    mutationFn: async (data: { name: string; roleScope: string; color?: string }) => {
      const res = await apiRequest("POST", "/api/houses", data);
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses"] });
      toast({ title: "House Created", description: `${variables.name} has been added.` });
      setNewHouseName("");
      setNewHouseColor("blue");
      setIsAddHouseOpen(false);
    },
    onError: (error: any) => {
      let message = "Failed to create house.";
      try {
        if (error?.message) message = error.message;
      } catch {}
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const handleAddHouse = () => {
    if (!newHouseName.trim()) return;
    createHouseMutation.mutate({ name: newHouseName.trim(), roleScope: "employee", color: newHouseColor });
  };

  const openEditHouse = (house: House) => {
    setSelectedHouse(house);
    setEditHouseName(house.name);
    setEditHouseDescription(house.description || "");
    setEditHouseColor(house.color || "blue");
    setIsEditHouseOpen(true);
  };

  const openDeleteHouse = (house: House) => {
    setSelectedHouse(house);
    setIsDeleteHouseOpen(true);
  };

  const openManageMembers = (house: House) => {
    setSelectedHouse(house);
    setIsManageMembersOpen(true);
  };

  const handleUpdateHouse = () => {
    if (!selectedHouse || !editHouseName.trim()) return;
    updateHouseMutation.mutate({
      id: selectedHouse.id,
      name: editHouseName,
      description: editHouseDescription,
      color: editHouseColor,
    });
  };

  const handleDeleteHouse = () => {
    if (!selectedHouse) return;
    deleteHouseMutation.mutate(selectedHouse.id);
  };

  const availableEmployees = users.filter(
    (u) => u.role === "employee" && !houseMembers.some((m) => m.id === u.id)
  );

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
        <div className="flex items-center gap-2 flex-wrap">
          <Button className="gap-2" onClick={() => { createHouseMutation.reset(); setNewHouseName(""); setNewHouseColor("blue"); setIsAddHouseOpen(true); }} data-testid="button-add-house">
            <Plus className="h-4 w-4" />
            Add House
          </Button>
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
        </div>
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
                          <DropdownMenuItem className="text-destructive" onClick={() => { setSelectedDept(dept); setIsDeleteDeptOpen(true); }}>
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

      {/* Houses Section */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Trophy className="h-5 w-5 text-amber-500" />
          Houses
        </h2>
        {houses.length > 0 ? (
          <div className="space-y-3">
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
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="hover-elevate">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <Link 
                          href={`/houses?house=${house.id}`}
                          className="flex items-center gap-3 flex-1 cursor-pointer"
                          data-testid={`link-house-${house.id}`}
                        >
                          <div className={`p-2 rounded-lg ${colorClass.split(" ")[0]}`}>
                            <Home className={`h-4 w-4 ${colorClass.split(" ")[1]}`} />
                          </div>
                          <div className="flex-1">
                            <p className="font-medium flex items-center gap-2">
                              {house.name}
                              <ExternalLink className="h-3 w-3 text-muted-foreground" />
                            </p>
                            {house.description && (
                              <p className="text-sm text-muted-foreground">{house.description}</p>
                            )}
                          </div>
                        </Link>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" data-testid={`button-house-menu-${house.id}`}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEditHouse(house)}>
                              <Pencil className="h-4 w-4 mr-2" />
                              Edit House
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openManageMembers(house)}>
                              <UserPlus className="h-4 w-4 mr-2" />
                              Add Members
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={() => openDeleteHouse(house)}>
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
              Create houses for friendly competition. House Points earned by members aggregate to their house.
            </p>
            <Button onClick={() => { createHouseMutation.reset(); setNewHouseName(""); setNewHouseColor("blue"); setIsAddHouseOpen(true); }} data-testid="button-add-first-house">
              <Plus className="h-4 w-4 mr-2" />
              Add House
            </Button>
          </Card>
        )}
      </div>

      <Dialog open={isAddHouseOpen} onOpenChange={setIsAddHouseOpen}>
        <DialogContent aria-describedby="add-house-description">
          <DialogHeader>
            <DialogTitle>Add House</DialogTitle>
            <DialogDescription id="add-house-description">
              Create a new house for friendly competition. Members earn House Points that aggregate to their house.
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
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex gap-2 flex-wrap">
                {HOUSE_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    className={`w-8 h-8 rounded-full ${c.class} ${newHouseColor === c.value ? "ring-2 ring-offset-2 ring-primary" : ""}`}
                    onClick={() => setNewHouseColor(c.value)}
                    data-testid={`color-new-house-${c.value}`}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddHouseOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddHouse} disabled={createHouseMutation.isPending} data-testid="button-confirm-add-house">
              {createHouseMutation.isPending ? "Creating..." : "Create House"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit House Dialog */}
      <Dialog open={isEditHouseOpen} onOpenChange={setIsEditHouseOpen}>
        <DialogContent aria-describedby="edit-house-description">
          <DialogHeader>
            <DialogTitle>Edit House</DialogTitle>
            <DialogDescription id="edit-house-description">
              Update the house name, description, and color.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-house-name">House Name</Label>
              <Input
                id="edit-house-name"
                value={editHouseName}
                onChange={(e) => setEditHouseName(e.target.value)}
                placeholder="e.g., Phoenix House"
                data-testid="input-edit-house-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-house-description">Description</Label>
              <Textarea
                id="edit-house-description"
                value={editHouseDescription}
                onChange={(e) => setEditHouseDescription(e.target.value)}
                placeholder="A brief description of the house"
                data-testid="input-edit-house-description"
              />
            </div>
            <div className="space-y-2">
              <Label>House Color</Label>
              <Select value={editHouseColor} onValueChange={setEditHouseColor}>
                <SelectTrigger data-testid="select-house-color">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HOUSE_COLORS.map((color) => (
                    <SelectItem key={color.value} value={color.value}>
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${color.class}`} />
                        {color.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditHouseOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleUpdateHouse} 
              disabled={updateHouseMutation.isPending}
              data-testid="button-save-house"
            >
              {updateHouseMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Department Dialog */}
      <Dialog open={isDeleteDeptOpen} onOpenChange={setIsDeleteDeptOpen}>
        <DialogContent aria-describedby="delete-dept-description">
          <DialogHeader>
            <DialogTitle>Delete Department</DialogTitle>
            <DialogDescription id="delete-dept-description">
              Are you sure you want to delete "{selectedDept?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDeptOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedDept && deleteDeptMutation.mutate(String(selectedDept.id))}
              disabled={deleteDeptMutation.isPending}
              data-testid="button-confirm-delete-dept"
            >
              {deleteDeptMutation.isPending ? "Deleting..." : "Delete Department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete House Dialog */}
      <Dialog open={isDeleteHouseOpen} onOpenChange={setIsDeleteHouseOpen}>
        <DialogContent aria-describedby="delete-house-description">
          <DialogHeader>
            <DialogTitle>Delete House</DialogTitle>
            <DialogDescription id="delete-house-description">
              Are you sure you want to delete "{selectedHouse?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteHouseOpen(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleDeleteHouse}
              disabled={deleteHouseMutation.isPending}
              data-testid="button-confirm-delete-house"
            >
              {deleteHouseMutation.isPending ? "Deleting..." : "Delete House"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Members Dialog */}
      <Dialog open={isManageMembersOpen} onOpenChange={setIsManageMembersOpen}>
        <DialogContent className="max-w-lg" aria-describedby="manage-members-description">
          <DialogHeader>
            <DialogTitle>Manage Members - {selectedHouse?.name}</DialogTitle>
            <DialogDescription id="manage-members-description">
              Add or remove employees from this house.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-[400px] overflow-y-auto">
            {/* Current Members */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Current Members ({houseMembers.length})</Label>
              {houseMembers.length > 0 ? (
                <div className="space-y-2">
                  {houseMembers.map((member) => (
                    <div key={member.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-sm font-medium">{member.displayName?.charAt(0) || "?"}</span>
                        </div>
                        <span className="text-sm">{member.displayName || member.email}</span>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => selectedHouse && removeMemberMutation.mutate({ houseId: selectedHouse.id, userId: member.id })}
                        disabled={removeMemberMutation.isPending}
                        data-testid={`button-remove-member-${member.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No members in this house yet.</p>
              )}
            </div>

            {/* Add Members */}
            {availableEmployees.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">Add Employees</Label>
                <div className="space-y-2">
                  {availableEmployees.map((employee) => (
                    <div key={employee.id} className="flex items-center justify-between p-2 rounded-lg border">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                          <span className="text-sm font-medium">{employee.displayName?.charAt(0) || "?"}</span>
                        </div>
                        <span className="text-sm">{employee.displayName || employee.email}</span>
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => selectedHouse && assignMemberMutation.mutate({ houseId: selectedHouse.id, userId: employee.id })}
                        disabled={assignMemberMutation.isPending}
                        data-testid={`button-add-member-${employee.id}`}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Add
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsManageMembersOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
