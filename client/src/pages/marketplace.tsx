import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ShoppingBag, Coins, Package, Plus, Edit, Trash2, 
  CheckCircle, XCircle, Clock, ShoppingCart, Gift,
  Image as ImageIcon, Upload, X
} from "lucide-react";
import Cropper from "react-easy-crop";
import type { Area, Point } from "react-easy-crop";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import type { MarketplaceItem, MarketplaceOrderWithDetails, User } from "@shared/schema";
import { format } from "date-fns";

const CATEGORIES = [
  { value: "electronics", label: "Electronics" },
  { value: "office", label: "Office Supplies" },
  { value: "accessories", label: "Accessories" },
  { value: "gift_cards", label: "Gift Cards" },
  { value: "experience", label: "Experiences" },
  { value: "other", label: "Other" },
];

async function getCroppedImg(imageSrc: string, pixelCrop: Area, targetWidth = 400, targetHeight = 300): Promise<string> {
  const image = new Image();
  image.src = imageSrc;
  await new Promise((resolve) => { image.onload = resolve; });
  
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");
  
  if (!ctx) throw new Error("No 2d context");
  
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    targetWidth,
    targetHeight
  );
  
  return canvas.toDataURL("image/jpeg", 0.9);
}

const itemFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
  coinCost: z.coerce.number().min(1, "Cost must be at least 1 coin"),
  category: z.string().optional(),
  stockQuantity: z.coerce.number().min(0).optional().nullable(),
});

type ItemFormData = z.infer<typeof itemFormSchema>;

function ItemCard({ 
  item, 
  balance, 
  canManage, 
  onPurchase, 
  onEdit, 
  onDelete 
}: { 
  item: MarketplaceItem; 
  balance: number;
  canManage: boolean;
  onPurchase: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const canAfford = balance >= item.coinCost;
  const inStock = item.stockQuantity === null || item.stockQuantity > 0;
  
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className="h-full flex flex-col overflow-hidden">
        <div className="relative aspect-[4/3] bg-muted flex items-center justify-center">
          {item.imageUrl ? (
            <img 
              src={item.imageUrl} 
              alt={item.name} 
              className="w-full h-full object-cover"
            />
          ) : (
            <>
              <Package className="h-12 w-12 text-muted-foreground/30" />
              {item.category && (
                <Badge variant="secondary" className="absolute top-2 right-2 text-xs">
                  {CATEGORIES.find(c => c.value === item.category)?.label || item.category}
                </Badge>
              )}
            </>
          )}
        </div>
        <CardContent className="flex-1 flex flex-col p-4">
          <h3 className="font-semibold" data-testid={`text-item-name-${item.id}`}>
            {item.name}
          </h3>
          {item.description && (
            <p className="text-sm text-muted-foreground mt-1">
              {item.description}
            </p>
          )}
          <div className="mt-auto pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <Coins className="h-4 w-4 text-amber-500" />
                <span className="font-bold text-lg" data-testid={`text-item-price-${item.id}`}>
                  {item.coinCost.toLocaleString()}
                </span>
              </div>
              {item.stockQuantity !== null && (
                <span className="text-xs text-muted-foreground">
                  {item.stockQuantity} left
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-3">
              <Button
                className="flex-1"
                disabled={!canAfford || !inStock}
                onClick={onPurchase}
                data-testid={`button-purchase-${item.id}`}
              >
                <ShoppingCart className="h-4 w-4 mr-1" />
                {!inStock ? "Out of Stock" : !canAfford ? "Not Enough Coins" : "Purchase"}
              </Button>
              {canManage && (
                <>
                  <Button variant="outline" size="icon" onClick={onEdit} data-testid={`button-edit-${item.id}`}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={onDelete} data-testid={`button-delete-${item.id}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function OrderCard({ 
  order, 
  isManager, 
  onApprove, 
  onReject, 
  onFulfill,
  isPending 
}: { 
  order: MarketplaceOrderWithDetails;
  isManager: boolean;
  onApprove: () => void;
  onReject: () => void;
  onFulfill: () => void;
  isPending: boolean;
}) {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">Approved</Badge>;
      case "rejected":
        return <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">Rejected</Badge>;
      case "fulfilled":
        return <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">Fulfilled</Badge>;
      case "cancelled":
        return <Badge variant="secondary">Cancelled</Badge>;
      default:
        return <Badge variant="secondary">Pending</Badge>;
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card>
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded bg-muted flex items-center justify-center flex-shrink-0">
              {order.itemImageUrl ? (
                <img src={order.itemImageUrl} alt={order.itemNameSnapshot} className="w-full h-full object-cover rounded" />
              ) : (
                <Package className="h-6 w-6 text-muted-foreground/50" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-semibold" data-testid={`text-order-name-${order.id}`}>
                    {order.itemNameSnapshot}
                  </h3>
                  {isManager && order.userName && (
                    <div className="flex items-center gap-2 mt-1">
                      <Avatar className="h-5 w-5">
                        {order.userAvatar && <AvatarImage src={order.userAvatar} />}
                        <AvatarFallback className="text-xs">
                          {order.userName.split(" ").map(n => n[0]).join("").slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm text-muted-foreground">{order.userName}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {getStatusBadge(order.status)}
                  <div className="flex items-center gap-1 text-sm">
                    <Coins className="h-3 w-3 text-amber-500" />
                    <span>{order.totalCoinCost.toLocaleString()}</span>
                  </div>
                </div>
              </div>
              
              <div className="mt-2 text-xs text-muted-foreground">
                Ordered: {order.submittedAt ? format(new Date(order.submittedAt), "MMM d, yyyy 'at' h:mm a") : "Recently"}
              </div>
              
              {order.notes && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Note: {order.notes}
                </p>
              )}
              
              {order.reviewerNotes && (
                <p className="mt-1 text-sm text-muted-foreground italic">
                  {order.status === "rejected" ? "Rejection reason: " : "Reviewer notes: "}{order.reviewerNotes}
                </p>
              )}

              {isManager && order.status === "pending" && (
                <div className="flex items-center gap-2 mt-3">
                  <Button
                    size="sm"
                    onClick={onReject}
                    disabled={isPending}
                    className="bg-red-600 hover:bg-red-700 text-white border-red-600 focus-visible:ring-red-500"
                    data-testid={`button-reject-order-${order.id}`}
                  >
                    <XCircle className="h-4 w-4 mr-1" />
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={onApprove}
                    disabled={isPending}
                    data-testid={`button-approve-order-${order.id}`}
                  >
                    <CheckCircle className="h-4 w-4 mr-1" />
                    Approve
                  </Button>
                </div>
              )}
              
              {isManager && order.status === "approved" && (
                <div className="flex items-center gap-2 mt-3">
                  <Button
                    size="sm"
                    onClick={onFulfill}
                    disabled={isPending}
                    data-testid={`button-fulfill-order-${order.id}`}
                  >
                    <Gift className="h-4 w-4 mr-1" />
                    Mark Fulfilled
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function ItemFormDialog({ 
  open, 
  onOpenChange, 
  item,
  onSubmit,
  isSubmitting
}: { 
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: MarketplaceItem | null;
  onSubmit: (data: ItemFormData) => void;
  isSubmitting: boolean;
}) {
  const form = useForm<ItemFormData>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: {
      name: item?.name || "",
      description: item?.description || "",
      imageUrl: item?.imageUrl || "",
      coinCost: item?.coinCost || 100,
      category: item?.category || "",
      stockQuantity: item?.stockQuantity ?? null,
    },
  });
  
  const dropzoneRef = useRef<HTMLDivElement>(null);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(item?.imageUrl || null);
  
  const onCropComplete = useCallback((_: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);
  
  const handleImageSelect = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    setImageToCrop(url);
    setCropDialogOpen(true);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };
  
  const handleCropConfirm = async () => {
    if (!imageToCrop || !croppedAreaPixels) return;
    try {
      const croppedImage = await getCroppedImg(imageToCrop, croppedAreaPixels, 400, 300);
      form.setValue("imageUrl", croppedImage);
      setPreviewImage(croppedImage);
      setCropDialogOpen(false);
      URL.revokeObjectURL(imageToCrop);
      setImageToCrop(null);
    } catch (error) {
      console.error("Failed to crop image:", error);
    }
  };
  
  const handleCropCancel = () => {
    setCropDialogOpen(false);
    if (imageToCrop) {
      URL.revokeObjectURL(imageToCrop);
      setImageToCrop(null);
    }
  };
  
  const removeImage = () => {
    form.setValue("imageUrl", "");
    setPreviewImage(null);
  };
  
  const handleSubmit = form.handleSubmit((data) => {
    onSubmit(data);
  });
  
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{item ? "Edit Item" : "Add New Item"}</DialogTitle>
            <DialogDescription>
              {item ? "Update the marketplace item details." : "Create a new item for the marketplace."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={handleSubmit} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Item name" {...field} data-testid="input-item-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe the item..." 
                        className="resize-none" 
                        {...field} 
                        data-testid="input-item-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="imageUrl"
                render={() => (
                  <FormItem>
                    <FormLabel>Product Image</FormLabel>
                    {previewImage ? (
                      <div className="relative w-full aspect-[4/3] rounded-lg overflow-hidden border bg-muted">
                        <img 
                          src={previewImage} 
                          alt="Product preview" 
                          className="w-full h-full object-cover"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-2 right-2 h-8 w-8"
                          onClick={removeImage}
                          data-testid="button-remove-image"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div
                        ref={dropzoneRef}
                        className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors hover-elevate border-muted-foreground/25"
                        onClick={() => {
                          const input = document.createElement("input");
                          input.type = "file";
                          input.accept = "image/*";
                          input.onchange = (e) => {
                            const file = (e.target as HTMLInputElement).files?.[0];
                            if (file) handleImageSelect(file);
                          };
                          input.click();
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dropzoneRef.current) {
                            dropzoneRef.current.classList.add("border-primary", "bg-primary/5");
                          }
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dropzoneRef.current) {
                            dropzoneRef.current.classList.remove("border-primary", "bg-primary/5");
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dropzoneRef.current) {
                            dropzoneRef.current.classList.remove("border-primary", "bg-primary/5");
                          }
                          const file = e.dataTransfer.files?.[0];
                          if (file) handleImageSelect(file);
                        }}
                        data-testid="dropzone-item-image"
                      >
                        <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                        <p className="text-sm font-medium">Drop image here or click to upload</p>
                        <p className="text-xs text-muted-foreground mt-1">Recommended: 400x300px (4:3 ratio)</p>
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="coinCost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Price (Coins)</FormLabel>
                      <FormControl>
                        <Input type="number" min={1} {...field} data-testid="input-item-cost" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-item-category">
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {CATEGORIES.map(cat => (
                            <SelectItem key={cat.value} value={cat.value}>
                              {cat.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <FormField
                control={form.control}
                name="stockQuantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stock Quantity (leave empty for unlimited)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        min={0} 
                        placeholder="Unlimited"
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value === "" ? null : parseInt(e.target.value))}
                        data-testid="input-item-stock"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} data-testid="button-save-item">
                  {isSubmitting ? "Saving..." : item ? "Update Item" : "Create Item"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      
      <Dialog open={cropDialogOpen} onOpenChange={setCropDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Crop Product Image</DialogTitle>
            <DialogDescription>Adjust the crop area to fit the product thumbnail (4:3 ratio).</DialogDescription>
          </DialogHeader>
          <div className="relative w-full h-64 bg-muted rounded-lg overflow-hidden">
            {imageToCrop && (
              <Cropper
                image={imageToCrop}
                crop={crop}
                zoom={zoom}
                aspect={4 / 3}
                onCropChange={setCrop}
                onCropComplete={onCropComplete}
                onZoomChange={setZoom}
              />
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">Zoom</span>
            <Slider
              value={[zoom]}
              min={1}
              max={3}
              step={0.1}
              onValueChange={(value) => setZoom(value[0])}
              className="flex-1"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCropCancel}>Cancel</Button>
            <Button onClick={handleCropConfirm} data-testid="button-confirm-crop">
              Apply Crop
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function MarketplacePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Read tab from URL query parameters for notification navigation
  const urlParams = new URLSearchParams(window.location.search);
  const tabFromUrl = urlParams.get('tab');
  const isManager = user?.role === "manager" || user?.role === "owner";
  
  // Determine valid tabs based on role
  const validManagerTabs = ['shop', 'pending', 'approved', 'fulfilled'];
  const validEmployeeTabs = ['shop', 'my-orders'];
  const validTabs = isManager ? validManagerTabs : validEmployeeTabs;
  const initialTab = tabFromUrl && validTabs.includes(tabFromUrl) ? tabFromUrl : 'shop';
  
  const [activeTab, setActiveTab] = useState(initialTab);
  const [purchaseItem, setPurchaseItem] = useState<MarketplaceItem | null>(null);
  const [editItem, setEditItem] = useState<MarketplaceItem | null>(null);
  const [deleteItem, setDeleteItem] = useState<MarketplaceItem | null>(null);
  const [rejectOrder, setRejectOrder] = useState<MarketplaceOrderWithDetails | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showRewardDialog, setShowRewardDialog] = useState(false);
  const [rewardEmployeeId, setRewardEmployeeId] = useState("");
  const [rewardAmount, setRewardAmount] = useState("");
  const [rewardReason, setRewardReason] = useState("");
  
  const isOwner = user?.role === "owner";
  
  const { data: balanceData, isLoading: balanceLoading } = useQuery<{ balance: number }>({
    queryKey: ["/api/coins/balance"],
    enabled: !!user,
  });
  const balance = balanceData?.balance ?? 0;
  
  const { data: items = [], isLoading: itemsLoading } = useQuery<MarketplaceItem[]>({
    queryKey: ["/api/marketplace/items"],
    enabled: !!user,
  });
  
  const { data: orders = [], isLoading: ordersLoading } = useQuery<MarketplaceOrderWithDetails[]>({
    queryKey: ["/api/marketplace/orders"],
    enabled: !!user,
  });
  
  const { data: employees = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
    enabled: isOwner,
  });
  
  const rewardCoinsMutation = useMutation({
    mutationFn: async ({ employeeId, amount, reason }: { employeeId: string; amount: number; reason: string }) => {
      const res = await apiRequest("POST", "/api/coins/reward", { employeeId, amount, reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coins/balance"] });
      setShowRewardDialog(false);
      setRewardEmployeeId("");
      setRewardAmount("");
      setRewardReason("");
      toast({ title: "Coins Rewarded", description: "Coins have been added to the employee's balance." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to reward coins.", variant: "destructive" });
    },
  });
  
  const createItemMutation = useMutation({
    mutationFn: async (data: ItemFormData) => {
      const res = await apiRequest("POST", "/api/marketplace/items", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/items"] });
      setShowAddDialog(false);
      toast({ title: "Item Created", description: "The marketplace item has been added." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create item.", variant: "destructive" });
    },
  });
  
  const updateItemMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ItemFormData }) => {
      const res = await apiRequest("PATCH", `/api/marketplace/items/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/items"] });
      setEditItem(null);
      toast({ title: "Item Updated", description: "The marketplace item has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update item.", variant: "destructive" });
    },
  });
  
  const deleteItemMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/marketplace/items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/items"] });
      setDeleteItem(null);
      toast({ title: "Item Deleted", description: "The marketplace item has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete item.", variant: "destructive" });
    },
  });
  
  const purchaseMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const res = await apiRequest("POST", "/api/marketplace/orders", { 
        itemId,
        quantity: 1,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coins/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/me"] });
      setPurchaseItem(null);
      toast({ 
        title: "Order Placed!", 
        description: "Your purchase is pending approval." 
      });
    },
    onError: (error: any) => {
      toast({ 
        title: "Purchase Failed", 
        description: error.message || "Could not complete purchase.", 
        variant: "destructive" 
      });
    },
  });
  
  const approveOrderMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const res = await apiRequest("PATCH", `/api/marketplace/orders/${orderId}/approve`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/orders"] });
      toast({ title: "Order Approved", description: "The order has been approved." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to approve order.", variant: "destructive" });
    },
  });
  
  const rejectOrderMutation = useMutation({
    mutationFn: async ({ orderId, reason }: { orderId: string; reason?: string }) => {
      const res = await apiRequest("PATCH", `/api/marketplace/orders/${orderId}/reject`, { notes: reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/coins/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/me"] });
      setRejectOrder(null);
      setRejectReason("");
      toast({ title: "Order Rejected", description: "The order has been rejected and coins refunded." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to reject order.", variant: "destructive" });
    },
  });
  
  const fulfillOrderMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const res = await apiRequest("PATCH", `/api/marketplace/orders/${orderId}/fulfill`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace/orders"] });
      toast({ title: "Order Fulfilled", description: "The order has been marked as fulfilled." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to fulfill order.", variant: "destructive" });
    },
  });
  
  const canManageItem = (item: MarketplaceItem) => {
    if (isOwner) return true;
    if (isManager) return true;
    return false;
  };
  
  const activeItems = items.filter(item => item.isActive);
  const pendingOrders = orders.filter(o => o.status === "pending");
  const approvedOrders = orders.filter(o => o.status === "approved");
  const fulfilledOrders = orders.filter(o => o.status === "fulfilled");
  const myOrders = orders.filter(o => o.userId === user?.id);
  
  const isLoading = balanceLoading || itemsLoading;
  
  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }
  
  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold">Marketplace</h1>
          <p className="text-muted-foreground">
            Redeem your coins for rewards
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isOwner && (
            <Button className="bg-accent text-accent-foreground border-accent-border" onClick={() => setShowRewardDialog(true)} data-testid="button-reward-coins">
              <Gift className="h-4 w-4 mr-1" />
              Reward Coins
            </Button>
          )}
          {isManager && (
            <Button onClick={() => setShowAddDialog(true)} data-testid="button-add-item">
              <Plus className="h-4 w-4 mr-1" />
              Add Item
            </Button>
          )}
        </div>
      </motion.div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="shop" data-testid="tab-shop">
            <ShoppingBag className="h-4 w-4 mr-1" />
            Shop
          </TabsTrigger>
          {isManager ? (
            <>
              <TabsTrigger value="pending" data-testid="tab-pending-orders">
                <Clock className="h-4 w-4 mr-1" />
                Pending Orders
                {pendingOrders.length > 0 && (
                  <Badge variant="secondary" className="ml-2">{pendingOrders.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="approved" data-testid="tab-approved-orders">
                <CheckCircle className="h-4 w-4 mr-1" />
                Approved
                {approvedOrders.length > 0 && (
                  <Badge variant="secondary" className="ml-2">{approvedOrders.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="fulfilled" data-testid="tab-fulfilled-orders">
                <Gift className="h-4 w-4 mr-1" />
                Fulfilled
                {fulfilledOrders.length > 0 && (
                  <Badge variant="secondary" className="ml-2">{fulfilledOrders.length}</Badge>
                )}
              </TabsTrigger>
            </>
          ) : (
            <TabsTrigger value="my-orders" data-testid="tab-my-orders">
              <Package className="h-4 w-4 mr-1" />
              My Orders
              {myOrders.length > 0 && (
                <Badge variant="secondary" className="ml-2">{myOrders.length}</Badge>
              )}
            </TabsTrigger>
          )}
        </TabsList>
        
        <TabsContent value="shop" className="mt-6">
          {activeItems.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <ShoppingBag className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Items Available</h3>
                <p className="text-muted-foreground">
                  {isManager ? "Add items to the marketplace to get started." : "Check back later for new rewards."}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              <AnimatePresence mode="popLayout">
                {activeItems.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    balance={balance}
                    canManage={canManageItem(item)}
                    onPurchase={() => setPurchaseItem(item)}
                    onEdit={() => setEditItem(item)}
                    onDelete={() => setDeleteItem(item)}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </TabsContent>
        
        {isManager ? (
          <>
            <TabsContent value="pending" className="mt-6 space-y-4">
              <AnimatePresence mode="popLayout">
                {pendingOrders.length > 0 ? pendingOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    isManager={true}
                    onApprove={() => approveOrderMutation.mutate(order.id)}
                    onReject={() => setRejectOrder(order)}
                    onFulfill={() => fulfillOrderMutation.mutate(order.id)}
                    isPending={approveOrderMutation.isPending || rejectOrderMutation.isPending}
                  />
                )) : (
                  <Card className="text-center py-12">
                    <CardContent>
                      <CheckCircle className="h-12 w-12 mx-auto text-green-500/50 mb-4" />
                      <h3 className="text-lg font-semibold mb-2">All Caught Up!</h3>
                      <p className="text-muted-foreground">
                        No pending orders to review.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </AnimatePresence>
            </TabsContent>
            
            <TabsContent value="approved" className="mt-6 space-y-4">
              <AnimatePresence mode="popLayout">
                {approvedOrders.length > 0 ? approvedOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    isManager={true}
                    onApprove={() => {}}
                    onReject={() => {}}
                    onFulfill={() => fulfillOrderMutation.mutate(order.id)}
                    isPending={fulfillOrderMutation.isPending}
                  />
                )) : (
                  <Card className="text-center py-12">
                    <CardContent>
                      <Package className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                      <h3 className="text-lg font-semibold mb-2">No Approved Orders</h3>
                      <p className="text-muted-foreground">
                        Approved orders awaiting fulfillment will appear here.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </AnimatePresence>
            </TabsContent>
            
            <TabsContent value="fulfilled" className="mt-6 space-y-4">
              <AnimatePresence mode="popLayout">
                {fulfilledOrders.length > 0 ? fulfilledOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    isManager={true}
                    onApprove={() => {}}
                    onReject={() => {}}
                    onFulfill={() => {}}
                    isPending={false}
                  />
                )) : (
                  <Card className="text-center py-12">
                    <CardContent>
                      <Gift className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                      <h3 className="text-lg font-semibold mb-2">No Fulfilled Orders</h3>
                      <p className="text-muted-foreground">
                        Completed orders will appear here.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </AnimatePresence>
            </TabsContent>
          </>
        ) : (
          <TabsContent value="my-orders" className="mt-6 space-y-4">
            <AnimatePresence mode="popLayout">
              {myOrders.length > 0 ? myOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  isManager={false}
                  onApprove={() => {}}
                  onReject={() => {}}
                  onFulfill={() => {}}
                  isPending={false}
                />
              )) : (
                <Card className="text-center py-12">
                  <CardContent>
                    <Package className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Orders Yet</h3>
                    <p className="text-muted-foreground">
                      Your purchases will appear here.
                    </p>
                  </CardContent>
                </Card>
              )}
            </AnimatePresence>
          </TabsContent>
        )}
      </Tabs>
      
      <Dialog open={!!purchaseItem} onOpenChange={() => setPurchaseItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Purchase</DialogTitle>
            <DialogDescription>
              Are you sure you want to purchase this item?
            </DialogDescription>
          </DialogHeader>
          {purchaseItem && (
            <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
              <div className="w-16 h-16 rounded bg-background flex items-center justify-center flex-shrink-0">
                {purchaseItem.imageUrl ? (
                  <img src={purchaseItem.imageUrl} alt={purchaseItem.name} className="w-full h-full object-cover rounded" />
                ) : (
                  <Package className="h-6 w-6 text-muted-foreground/50" />
                )}
              </div>
              <div className="flex-1">
                <h4 className="font-semibold">{purchaseItem.name}</h4>
                <div className="flex items-center gap-1 mt-1">
                  <Coins className="h-4 w-4 text-amber-500" />
                  <span className="font-bold">{purchaseItem.coinCost.toLocaleString()}</span>
                  <span className="text-sm text-muted-foreground">coins</span>
                </div>
              </div>
            </div>
          )}
          <div className="text-sm text-muted-foreground">
            Your order will be submitted for approval. Coins will be deducted from your balance immediately.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPurchaseItem(null)}>
              Cancel
            </Button>
            <Button 
              onClick={() => purchaseItem && purchaseMutation.mutate(purchaseItem.id)}
              disabled={purchaseMutation.isPending}
              data-testid="button-confirm-purchase"
            >
              {purchaseMutation.isPending ? "Processing..." : "Confirm Purchase"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <ItemFormDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        onSubmit={(data) => createItemMutation.mutate(data)}
        isSubmitting={createItemMutation.isPending}
      />
      
      <ItemFormDialog
        open={!!editItem}
        onOpenChange={() => setEditItem(null)}
        item={editItem}
        onSubmit={(data) => editItem && updateItemMutation.mutate({ id: editItem.id, data })}
        isSubmitting={updateItemMutation.isPending}
      />
      
      <AlertDialog open={!!deleteItem} onOpenChange={() => setDeleteItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Item</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteItem?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteItem && deleteItemMutation.mutate(deleteItem.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={!!rejectOrder} onOpenChange={() => { setRejectOrder(null); setRejectReason(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Order</DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting this order. The employee will be notified and their coins will be refunded.
            </DialogDescription>
          </DialogHeader>
          {rejectOrder && (
            <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
              <div className="flex-1">
                <h4 className="font-semibold">{rejectOrder.itemNameSnapshot}</h4>
                <p className="text-sm text-muted-foreground">
                  Ordered by {rejectOrder.userName}
                </p>
                <div className="flex items-center gap-1 mt-1">
                  <Coins className="h-4 w-4 text-amber-500" />
                  <span className="font-bold">{rejectOrder.totalCoinCost.toLocaleString()}</span>
                  <span className="text-sm text-muted-foreground">coins</span>
                </div>
              </div>
            </div>
          )}
          <div className="space-y-2">
            <label className="text-sm font-medium">Reason for rejection (optional)</label>
            <Textarea
              placeholder="Enter reason for rejection..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="resize-none"
              rows={3}
              data-testid="input-reject-reason"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejectOrder(null); setRejectReason(""); }}>
              Cancel
            </Button>
            <Button 
              onClick={() => rejectOrder && rejectOrderMutation.mutate({ orderId: rejectOrder.id, reason: rejectReason || undefined })}
              disabled={rejectOrderMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white border-red-600"
              data-testid="button-confirm-reject"
            >
              {rejectOrderMutation.isPending ? "Rejecting..." : "Reject Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Dialog open={showRewardDialog} onOpenChange={setShowRewardDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reward Coins</DialogTitle>
            <DialogDescription>
              Give coins to an employee as a reward
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reward-employee">Employee</Label>
              <Select value={rewardEmployeeId} onValueChange={setRewardEmployeeId}>
                <SelectTrigger data-testid="select-reward-employee">
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  {employees
                    .filter(e => e.id !== user?.id)
                    .map((emp) => (
                      <SelectItem key={emp.id} value={emp.id} data-testid={`option-employee-${emp.id}`}>
                        {emp.displayName || emp.username}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reward-amount">Coins to Award</Label>
              <Input
                id="reward-amount"
                type="number"
                min={1}
                placeholder="Enter amount"
                value={rewardAmount}
                onChange={(e) => setRewardAmount(e.target.value)}
                data-testid="input-reward-amount"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reward-reason">Reason (Optional)</Label>
              <Textarea
                id="reward-reason"
                placeholder="e.g., Great work on the project!"
                value={rewardReason}
                onChange={(e) => setRewardReason(e.target.value)}
                data-testid="input-reward-reason"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRewardDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const amount = parseInt(rewardAmount);
                if (rewardEmployeeId && amount > 0) {
                  rewardCoinsMutation.mutate({ employeeId: rewardEmployeeId, amount, reason: rewardReason });
                }
              }}
              disabled={!rewardEmployeeId || !rewardAmount || parseInt(rewardAmount) <= 0 || rewardCoinsMutation.isPending}
              data-testid="button-confirm-reward"
            >
              {rewardCoinsMutation.isPending ? "Rewarding..." : "Reward Coins"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
