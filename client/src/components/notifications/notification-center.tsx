import { useState } from "react";
import { Bell, Check, Gift, Star, TrendingUp, TrendingDown, AlertCircle, X, Home, FileText } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth-context";
import type { Notification } from "@shared/schema";

function getNotificationIcon(type: string) {
  switch (type) {
    case "level_up":
      return <TrendingUp className="h-4 w-4 text-green-500" />;
    case "rank_up":
      return <Star className="h-4 w-4 text-yellow-500" />;
    case "badge_unlock":
      return <Gift className="h-4 w-4 text-purple-500" />;
    case "xp_gain":
    case "points_earned":
      return <TrendingUp className="h-4 w-4 text-blue-500" />;
    case "points_deducted":
      return <TrendingDown className="h-4 w-4 text-red-500" />;
    case "approval_request":
      return <AlertCircle className="h-4 w-4 text-orange-500" />;
    case "house_assigned":
      return <Home className="h-4 w-4 text-cyan-500" />;
    case "document_assigned":
    case "document_submitted":
    case "document_signed":
    case "document_approved":
    case "document_rejected":
    case "document_reminder":
      return <FileText className="h-4 w-4 text-blue-500" />;
    case "rank_promotion_pending":
      return <Star className="h-4 w-4 text-amber-500" />;
    case "rank_promotion_request":
      return <AlertCircle className="h-4 w-4 text-amber-500" />;
    case "rank_promotion_approved":
      return <TrendingUp className="h-4 w-4 text-green-500" />;
    case "rank_promotion_rejected":
      return <AlertCircle className="h-4 w-4 text-red-500" />;
    default:
      return <Bell className="h-4 w-4 text-muted-foreground" />;
  }
}

function getNotificationRoute(notification: Notification): string | null {
  // If notification has a direct link, use it
  if (notification.link) {
    return notification.link;
  }
  
  const data = notification.data as Record<string, any> | null;
  
  switch (notification.type) {
    // Document notifications -> Profile Documents tab
    case "document_assigned":
    case "document_submitted":
    case "document_signed":
    case "document_approved":
    case "document_rejected":
    case "document_reminder":
      return "/profile?tab=documents";
    
    // Badge notifications -> Profile Badges tab
    case "badge_unlock":
      return "/profile?tab=badges";
    
    // Career/Position notifications -> Career Path page
    case "promotion":
    case "level_up":
    case "rank_up":
    case "position_update":
      return "/career";
    
    // Points notifications -> Houses page (house competition)
    case "points_earned":
    case "points_deducted":
    case "house_assigned":
      return "/houses";
    
    // XP/Welcome notifications -> Dashboard (main page)
    case "xp_gain":
    case "welcome":
      return "/";
    
    // Approval requests -> Dashboard pending approvals
    case "approval":
    case "approval_request":
      return "/#pending-approvals";
    
    // Marketplace order notifications -> Marketplace pending orders tab (for managers)
    case "marketplace_order":
      return "/marketplace?tab=pending";
    
    // Marketplace approval/rejection notifications -> My Orders tab (for employees)
    case "marketplace_order_approved":
    case "marketplace_order_rejected":
      return "/marketplace?tab=my-orders";
    
    // Time-off response notifications -> Profile time-off tab
    case "success":
    case "error":
      // These are typically time-off approval/denial notifications
      return "/profile?tab=time-off#request-history";
    
    // Shift/break reminder notifications -> Profile (shift tracker)
    case "shift_reminder":
      return "/profile";
    
    // Rank promotion notifications
    case "rank_promotion_pending":
      return "/career";
    case "rank_promotion_request":
      return "/#pending-approvals";
    case "rank_promotion_approved":
      return "/career";
    case "rank_promotion_rejected":
      return "/career";
    
    // System notifications - check if it's a position update by title
    case "system":
      // Position update notifications should go to career page
      if (notification.title === "Position Update") {
        return "/career";
      }
      return null;
    default:
      return null;
  }
}

function formatTimeAgo(date: Date | string | null): string {
  if (!date) return "Just now";
  const now = new Date();
  const dateObj = typeof date === "string" ? new Date(date) : date;
  const diff = now.getTime() - dateObj.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

interface NotificationItemProps {
  notification: Notification;
  onMarkRead: (id: string) => void;
  onDismiss: (id: string) => void;
  onClick: (notification: Notification) => void;
}

function NotificationItem({ notification, onMarkRead, onDismiss, onClick }: NotificationItemProps) {
  const route = getNotificationRoute(notification);
  const isClickable = route !== null;
  
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`group relative flex gap-3 p-4 rounded-lg transition-colors ${
        notification.read 
          ? "bg-transparent" 
          : "bg-accent/50"
      } ${isClickable ? "cursor-pointer hover-elevate" : ""}`}
      onClick={() => isClickable && onClick(notification)}
      data-testid={`notification-item-${notification.id}`}
    >
      <div className="flex-shrink-0 mt-0.5">
        {getNotificationIcon(notification.type)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium">{notification.title}</p>
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatTimeAgo(notification.createdAt)}
          </span>
        </div>
        <p className="text-sm text-muted-foreground mt-0.5 line-clamp-4">
          {notification.message}
        </p>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {!notification.read && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={(e) => { e.stopPropagation(); onMarkRead(notification.id); }}
            data-testid={`button-mark-read-${notification.id}`}
          >
            <Check className="h-3 w-3" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={(e) => { e.stopPropagation(); onDismiss(notification.id); }}
          data-testid={`button-dismiss-${notification.id}`}
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
    </motion.div>
  );
}

export function NotificationCenter() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [, setLocation] = useLocation();

  const { data: notifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: [`/api/notifications?userId=${user?.id}`],
    enabled: !!user,
    refetchInterval: isOpen ? 5000 : 30000, // Refetch every 5s when open, 30s when closed
    staleTime: 0, // Always treat as stale to ensure fresh data
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("PATCH", `/api/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/notifications?userId=${user?.id}`] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/notifications/mark-all-read", { userId: user?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/notifications?userId=${user?.id}`] });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/notifications/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/notifications?userId=${user?.id}`] });
    },
  });

  const deleteAllMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/notifications/delete-all", { userId: user?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/notifications?userId=${user?.id}`] });
    },
  });

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAsRead = (id: string) => {
    markReadMutation.mutate(id);
  };

  const markAllAsRead = () => {
    markAllReadMutation.mutate();
  };

  const deleteAll = () => {
    deleteAllMutation.mutate();
  };

  const dismissNotification = (id: string) => {
    dismissMutation.mutate(id);
  };

  const handleNotificationClick = (notification: Notification) => {
    const route = getNotificationRoute(notification);
    if (route) {
      if (!notification.read) {
        markReadMutation.mutate(notification.id);
      }
      setIsOpen(false);
      
      // Parse route for path and hash
      const [path, hash] = route.split('#');
      
      // Navigate to the path
      setLocation(path || '/');
      
      // If there's a hash, scroll to the element after navigation
      if (hash) {
        setTimeout(() => {
          const element = document.getElementById(hash);
          if (element) {
            // Scroll to center the element
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            // Add highlight animation
            element.classList.add('highlight-flash');
            setTimeout(() => {
              element.classList.remove('highlight-flash');
            }, 2000);
          }
        }, 600);
      }
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          data-testid="button-notification-center"
        >
          <Bell className="h-5 w-5" />
          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[11px] font-medium leading-none"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </motion.div>
            )}
          </AnimatePresence>
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md p-0">
        <SheetHeader className="p-6 pb-4 pr-16 border-b">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="text-lg font-semibold">Notifications</SheetTitle>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={markAllAsRead}
                  disabled={markAllReadMutation.isPending}
                  data-testid="button-mark-all-read"
                >
                  Mark all as read
                </Button>
              )}
              {notifications.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={deleteAll}
                  disabled={deleteAllMutation.isPending}
                  data-testid="button-delete-all"
                >
                  Delete all
                </Button>
              )}
            </div>
          </div>
        </SheetHeader>
        <ScrollArea className="h-[calc(100vh-100px)]">
          <div className="p-4 space-y-1">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary" />
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                {notifications.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center justify-center py-12 text-center"
                  >
                    <Bell className="h-12 w-12 text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground">No notifications yet</p>
                    <p className="text-sm text-muted-foreground/70">
                      We'll notify you when something happens
                    </p>
                  </motion.div>
                ) : (
                  notifications.map(notification => (
                    <NotificationItem
                      key={notification.id}
                      notification={notification}
                      onMarkRead={markAsRead}
                      onDismiss={dismissNotification}
                      onClick={handleNotificationClick}
                    />
                  ))
                )}
              </AnimatePresence>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
