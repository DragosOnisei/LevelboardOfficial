import { useEffect, useState, createContext, useContext, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, TrendingUp, Star, Gift, Bell, CheckCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import confetti from "canvas-confetti";

type ToastType = "success" | "info" | "warning" | "level_up" | "rank_up" | "badge_unlock" | "xp_gain";

interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message: string;
  duration?: number;
}

interface ToastContextType {
  showToast: (toast: Omit<Toast, "id">) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

function getToastStyles(type: ToastType) {
  switch (type) {
    case "level_up":
      return {
        bg: "bg-gradient-to-r from-green-500/10 to-emerald-500/10 border-green-500/20",
        icon: <TrendingUp className="h-5 w-5 text-green-500" />,
      };
    case "rank_up":
      return {
        bg: "bg-gradient-to-r from-yellow-500/10 to-amber-500/10 border-yellow-500/20",
        icon: <Star className="h-5 w-5 text-yellow-500" />,
      };
    case "badge_unlock":
      return {
        bg: "bg-gradient-to-r from-purple-500/10 to-violet-500/10 border-purple-500/20",
        icon: <Gift className="h-5 w-5 text-purple-500" />,
      };
    case "xp_gain":
      return {
        bg: "bg-gradient-to-r from-blue-500/10 to-cyan-500/10 border-blue-500/20",
        icon: <TrendingUp className="h-5 w-5 text-blue-500" />,
      };
    case "success":
      return {
        bg: "bg-gradient-to-r from-green-500/10 to-emerald-500/10 border-green-500/20",
        icon: <CheckCircle className="h-5 w-5 text-green-500" />,
      };
    case "warning":
      return {
        bg: "bg-gradient-to-r from-orange-500/10 to-amber-500/10 border-orange-500/20",
        icon: <AlertTriangle className="h-5 w-5 text-orange-500" />,
      };
    default:
      return {
        bg: "bg-card border-border",
        icon: <Bell className="h-5 w-5 text-muted-foreground" />,
      };
  }
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const styles = getToastStyles(toast.type);

  useEffect(() => {
    // Trigger confetti for special events
    if (toast.type === "level_up" || toast.type === "rank_up") {
      confetti({
        particleCount: toast.type === "rank_up" ? 150 : 80,
        spread: 70,
        origin: { y: 0.3 },
        colors: toast.type === "rank_up" 
          ? ["#fbbf24", "#f59e0b", "#d97706"] 
          : ["#22c55e", "#16a34a", "#15803d"],
      });
    }
    if (toast.type === "badge_unlock") {
      confetti({
        particleCount: 60,
        spread: 50,
        origin: { y: 0.3 },
        colors: ["#a855f7", "#9333ea", "#7c3aed"],
      });
    }

    const timer = setTimeout(() => {
      onDismiss();
    }, toast.duration || 5000);

    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.9 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className={`relative flex items-start gap-3 p-4 rounded-lg border shadow-lg backdrop-blur-sm ${styles.bg}`}
    >
      <div className="flex-shrink-0 mt-0.5">{styles.icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{toast.title}</p>
        <p className="text-sm text-muted-foreground mt-0.5">{toast.message}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 flex-shrink-0"
        onClick={onDismiss}
      >
        <X className="h-4 w-4" />
      </Button>
    </motion.div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = (toast: Omit<Toast, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    setToasts(prev => [...prev, { ...toast, id }]);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm pointer-events-none">
        <AnimatePresence mode="popLayout">
          {toasts.map(toast => (
            <div key={toast.id} className="pointer-events-auto">
              <ToastItem toast={toast} onDismiss={() => dismissToast(toast.id)} />
            </div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToastNotification() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToastNotification must be used within a ToastProvider");
  }
  return context;
}
