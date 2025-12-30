import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  LayoutDashboard, Users, Trophy, Bell, Link2, 
  ChevronRight, X, Sparkles, Target, Settings
} from "lucide-react";

interface TourStep {
  id: string;
  title: string;
  description: string;
  icon: typeof LayoutDashboard;
  position: "center" | "bottom-left" | "bottom-right" | "top-center";
  highlightSelector?: string;
}

const tourSteps: TourStep[] = [
  {
    id: "welcome",
    title: "Welcome to Levelboard!",
    description: "Let's take a quick tour to help you get started. You can skip this anytime.",
    icon: Sparkles,
    position: "center",
  },
  {
    id: "sidebar",
    title: "Navigation Sidebar",
    description: "Use the sidebar to navigate between dashboards, manage employees, view career paths, and access settings.",
    icon: LayoutDashboard,
    position: "bottom-right",
    highlightSelector: "[data-testid='sidebar-nav']",
  },
  {
    id: "dashboard",
    title: "Your Command Center",
    description: "The Owner Dashboard gives you a bird's-eye view of your organization: total employees, XP distributed, badges earned, and more.",
    icon: Target,
    position: "center",
  },
  {
    id: "employees",
    title: "Manage Your Team",
    description: "Invite new employees, assign them to departments and houses, and track their progression through career paths.",
    icon: Users,
    position: "center",
  },
  {
    id: "gamification",
    title: "Gamification System",
    description: "Employees earn XP by completing tasks. They level up, earn badges, and compete on leaderboards. Houses compete for points each month!",
    icon: Trophy,
    position: "center",
  },
  {
    id: "integrations",
    title: "Connect Your Tools",
    description: "Link Notion to automatically award XP when tasks are completed. Connect Tableau for advanced analytics dashboards.",
    icon: Link2,
    position: "center",
  },
];

interface OwnerTourProps {
  isOpen: boolean;
  onComplete: () => void;
}

export function OwnerTour({ isOpen, onComplete }: OwnerTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const handleNext = useCallback(() => {
    if (currentStep < tourSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onComplete();
    }
  }, [currentStep, onComplete]);

  const handleSkip = useCallback(() => {
    onComplete();
  }, [onComplete]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isOpen) return;
    if (e.key === "Escape") {
      handleSkip();
    } else if (e.key === "ArrowRight" || e.key === "Enter") {
      handleNext();
    }
  }, [isOpen, handleNext, handleSkip]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  if (!mounted || !isOpen) return null;

  const step = tourSteps[currentStep];
  const Icon = step.icon;
  const isLastStep = currentStep === tourSteps.length - 1;
  const progress = ((currentStep + 1) / tourSteps.length) * 100;

  const content = (
    <AnimatePresence mode="wait">
      <motion.div
        key="tour-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
        style={{ backgroundColor: "rgba(0, 0, 0, 0.85)" }}
      >
        <motion.div
          key={step.id}
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -20 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="w-full max-w-md"
        >
          <Card className="border-primary/20 shadow-2xl">
            <CardContent className="p-0">
              <div className="h-1 bg-muted rounded-t-lg overflow-hidden">
                <motion.div
                  className="h-full bg-primary"
                  initial={{ width: `${((currentStep) / tourSteps.length) * 100}%` }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
              
              <div className="p-6 sm:p-8">
                <div className="flex items-start justify-between mb-4">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleSkip}
                    className="text-muted-foreground -mt-2 -mr-2"
                    data-testid="button-tour-close"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold mb-2">
                  {step.title}
                </h2>
                <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                  {step.description}
                </p>

                <div className="flex items-center justify-center gap-1.5 mt-6 mb-6">
                  {tourSteps.map((_, index) => (
                    <div
                      key={index}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        index === currentStep
                          ? "w-6 bg-primary"
                          : index < currentStep
                          ? "w-1.5 bg-primary/50"
                          : "w-1.5 bg-muted"
                      }`}
                    />
                  ))}
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3">
                  <Button
                    variant="ghost"
                    onClick={handleSkip}
                    className="w-full sm:w-auto"
                    data-testid="button-tour-skip"
                  >
                    Skip Tour
                  </Button>
                  <Button
                    onClick={handleNext}
                    className="w-full sm:flex-1"
                    data-testid="button-tour-next"
                  >
                    {isLastStep ? "Get Started" : "Next"}
                    {!isLastStep && <ChevronRight className="h-4 w-4 ml-1" />}
                  </Button>
                </div>

                <p className="text-xs text-muted-foreground text-center mt-4">
                  Step {currentStep + 1} of {tourSteps.length}
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );

  return createPortal(content, document.body);
}

export function useTourState() {
  const STORAGE_KEY = "levelboard_owner_tour_completed";
  
  const [showTour, setShowTour] = useState(false);
  const [tourCompleted, setTourCompleted] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem(STORAGE_KEY) === "true";
    }
    return false;
  });

  const startTour = useCallback(() => {
    setShowTour(true);
  }, []);

  const completeTour = useCallback(() => {
    setShowTour(false);
    setTourCompleted(true);
    localStorage.setItem(STORAGE_KEY, "true");
  }, []);

  const resetTour = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setTourCompleted(false);
  }, []);

  return {
    showTour,
    tourCompleted,
    startTour,
    completeTour,
    resetTour,
  };
}
