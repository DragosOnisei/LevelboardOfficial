import { useState, useEffect } from "react";
import { 
  Plus, Edit2, Trash2, Users, Play, Video, Tv, Music, 
  Palette, Settings, Monitor, Code, Briefcase, Building2, Clapperboard
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { HouseBadge, HouseColorDot } from "./house-badge";
import type { House, User } from "@shared/schema";

const COLORS = [
  { value: "blue", label: "Blue" },
  { value: "green", label: "Green" },
  { value: "red", label: "Red" },
  { value: "purple", label: "Purple" },
  { value: "orange", label: "Orange" },
  { value: "yellow", label: "Yellow" },
];

const ICONS = [
  { value: "users", label: "Users", icon: Users },
  { value: "play", label: "Play", icon: Play },
  { value: "video", label: "Video", icon: Video },
  { value: "tv", label: "TV", icon: Tv },
  { value: "music", label: "Music", icon: Music },
  { value: "palette", label: "Palette", icon: Palette },
  { value: "settings", label: "Settings", icon: Settings },
  { value: "monitor", label: "Monitor", icon: Monitor },
  { value: "code", label: "Code", icon: Code },
  { value: "briefcase", label: "Briefcase", icon: Briefcase },
  { value: "building", label: "Building", icon: Building2 },
  { value: "clapperboard", label: "Clapperboard", icon: Clapperboard },
];

interface CreateHouseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roleScope: "employee" | "manager";
  createdBy: string;
  editHouse?: House | null;
}

export function CreateHouseDialog({ 
  open, 
  onOpenChange, 
  roleScope, 
  createdBy,
  editHouse 
}: CreateHouseDialogProps) {
  const { toast } = useToast();
  const [name, setName] = useState(editHouse?.name || "");
  const [description, setDescription] = useState(editHouse?.description || "");
  const [color, setColor] = useState(editHouse?.color || "blue");
  const [icon, setIcon] = useState(editHouse?.icon || "users");

  // Update form when editHouse changes
  useEffect(() => {
    if (editHouse) {
      setName(editHouse.name || "");
      setDescription(editHouse.description || "");
      setColor(editHouse.color || "blue");
      setIcon(editHouse.icon || "users");
    } else {
      setName("");
      setDescription("");
      setColor("blue");
      setIcon("users");
    }
  }, [editHouse]);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (editHouse) {
        const res = await apiRequest("PATCH", `/api/houses/${editHouse.id}`, {
          name, description, color, icon
        });
        return res.json();
      } else {
        const res = await apiRequest("POST", "/api/houses", {
          name, roleScope, description, color, icon, createdBy
        });
        return res.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses"] });
      queryClient.invalidateQueries({ queryKey: ["/api/houses/leaderboard"] });
      onOpenChange(false);
      setName("");
      setDescription("");
      setColor("blue");
      setIcon("users");
      toast({
        title: editHouse ? "House Updated" : "House Created",
        description: `${name} has been ${editHouse ? 'updated' : 'created'} successfully.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: `Failed to ${editHouse ? 'update' : 'create'} house.`,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!name.trim()) {
      toast({
        title: "Error",
        description: "House name is required.",
        variant: "destructive",
      });
      return;
    }
    createMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle data-testid="dialog-title-house">
            {editHouse ? "Edit House" : "Create New House"}
          </DialogTitle>
          <DialogDescription>
            Create a house where employees can earn points for their team.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">House Name</Label>
            <Input
              id="name"
              placeholder="e.g., House YouTube, House UGC"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="input-house-name"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              placeholder="Describe this house..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              data-testid="input-house-description"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Color</Label>
              <Select value={color} onValueChange={setColor}>
                <SelectTrigger data-testid="select-house-color">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COLORS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      <div className="flex items-center gap-2">
                        <HouseColorDot color={c.value} />
                        {c.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Icon</Label>
              <Select value={icon} onValueChange={setIcon}>
                <SelectTrigger data-testid="select-house-icon">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ICONS.map((i) => (
                    <SelectItem key={i.value} value={i.value}>
                      <div className="flex items-center gap-2">
                        <i.icon className="h-4 w-4" />
                        {i.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {name && (
            <div className="mt-2">
              <Label className="text-muted-foreground text-xs">Preview</Label>
              <div className="mt-1">
                <HouseBadge house={{ 
                  id: "preview", 
                  name, 
                  roleScope, 
                  description, 
                  color, 
                  icon, 
                  createdBy,
                  createdAt: new Date() 
                }} />
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={createMutation.isPending}
            data-testid="button-save-house"
          >
            {createMutation.isPending ? "Saving..." : (editHouse ? "Update" : "Create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface AssignHouseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User;
  roleScope: "employee" | "manager";
  assignedBy: string;
}

export function AssignHouseDialog({
  open,
  onOpenChange,
  user,
  roleScope,
  assignedBy,
}: AssignHouseDialogProps) {
  const { toast } = useToast();
  const [selectedHouseId, setSelectedHouseId] = useState<string>("");

  const { data: houses = [] } = useQuery<House[]>({
    queryKey: ["/api/houses", roleScope],
    queryFn: async () => {
      const res = await fetch(`/api/houses?roleScope=${roleScope}`);
      return res.json();
    },
  });

  const { data: currentHouse } = useQuery<House | null>({
    queryKey: ["/api/users", user.id, "house", roleScope],
    queryFn: async () => {
      const res = await fetch(`/api/users/${user.id}/house?roleScope=${roleScope}`);
      return res.json();
    },
  });

  const assignMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/houses/${selectedHouseId}/assign`, {
        userId: user.id,
        assignedBy,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses"] });
      queryClient.invalidateQueries({ queryKey: ["/api/houses/leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", user.id, "house"] });
      onOpenChange(false);
      setSelectedHouseId("");
      toast({
        title: "House Assigned",
        description: `${user.displayName} has been assigned to the house.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to assign house.",
        variant: "destructive",
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async () => {
      if (!currentHouse) return;
      const res = await apiRequest("DELETE", `/api/houses/${currentHouse.id}/members/${user.id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses"] });
      queryClient.invalidateQueries({ queryKey: ["/api/houses/leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", user.id, "house"] });
      onOpenChange(false);
      toast({
        title: "Removed from House",
        description: `${user.displayName} has been removed from the house.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove from house.",
        variant: "destructive",
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle data-testid="dialog-title-assign-house">
            Assign House
          </DialogTitle>
          <DialogDescription>
            Assign {user.displayName} to a house.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {currentHouse && (
            <div className="flex items-center justify-between p-3 rounded-md bg-muted">
              <div>
                <p className="text-sm text-muted-foreground">Current House</p>
                <HouseBadge house={currentHouse} />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => removeMutation.mutate()}
                disabled={removeMutation.isPending}
                data-testid="button-remove-from-house"
              >
                Remove
              </Button>
            </div>
          )}
          <div className="grid gap-2">
            <Label>Select House</Label>
            <Select value={selectedHouseId} onValueChange={setSelectedHouseId}>
              <SelectTrigger data-testid="select-assign-house">
                <SelectValue placeholder="Choose a house..." />
              </SelectTrigger>
              <SelectContent>
                {houses.map((house) => (
                  <SelectItem key={house.id} value={house.id}>
                    <div className="flex items-center gap-2">
                      <HouseColorDot color={house.color} />
                      {house.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {houses.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-2">
              No houses created yet. Create a house first.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={() => assignMutation.mutate()} 
            disabled={!selectedHouseId || assignMutation.isPending}
            data-testid="button-assign-house"
          >
            {assignMutation.isPending ? "Assigning..." : "Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ManageHousesListProps {
  roleScope: "employee" | "manager";
  createdBy: string;
}

export function ManageHousesList({ roleScope, createdBy }: ManageHousesListProps) {
  const { toast } = useToast();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editHouse, setEditHouse] = useState<House | null>(null);

  const { data: houses = [] } = useQuery<House[]>({
    queryKey: ["/api/houses", roleScope],
    queryFn: async () => {
      const res = await fetch(`/api/houses?roleScope=${roleScope}`);
      return res.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (houseId: string) => {
      const res = await apiRequest("DELETE", `/api/houses/${houseId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/houses"] });
      queryClient.invalidateQueries({ queryKey: ["/api/houses/leaderboard"] });
      toast({
        title: "House Deleted",
        description: "The house has been deleted.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete house.",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button 
          size="sm" 
          onClick={() => setCreateDialogOpen(true)}
          data-testid="button-create-house"
        >
          <Plus className="h-4 w-4 mr-1" />
          Create House
        </Button>
      </div>
      
      {houses.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>No houses created yet.</p>
          <p className="text-sm">Create a house to start organizing team members.</p>
        </div>
      ) : (
        <div className="grid gap-2">
          {houses.map((house) => (
            <div 
              key={house.id} 
              className="flex items-center justify-between p-3 rounded-md border"
              data-testid={`house-item-${house.id}`}
            >
              <div className="flex items-center gap-3">
                <HouseBadge house={house} />
                {house.description && (
                  <span className="text-sm text-muted-foreground">
                    {house.description}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setEditHouse(house);
                    setCreateDialogOpen(true);
                  }}
                  data-testid={`button-edit-house-${house.id}`}
                >
                  <Edit2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteMutation.mutate(house.id)}
                  disabled={deleteMutation.isPending}
                  data-testid={`button-delete-house-${house.id}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CreateHouseDialog
        open={createDialogOpen}
        onOpenChange={(open) => {
          setCreateDialogOpen(open);
          if (!open) setEditHouse(null);
        }}
        roleScope={roleScope}
        createdBy={createdBy}
        editHouse={editHouse}
      />
    </div>
  );
}
