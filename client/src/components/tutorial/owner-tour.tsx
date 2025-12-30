import { useCallback } from "react";
import Joyride, { CallBackProps, STATUS, ACTIONS, EVENTS, Step, Styles } from "react-joyride";
import { 
  LayoutDashboard, Users, Trophy, Link2, 
  Sparkles, Target, Settings
} from "lucide-react";

const tourSteps: Step[] = [
  {
    target: "body",
    placement: "center",
    content: (
      <div className="text-center">
        <div className="flex justify-center mb-4">
          <div className="p-3 rounded-lg bg-primary/10">
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
        </div>
        <h2 className="text-xl font-bold mb-2">Welcome to Levelboard!</h2>
        <p className="text-muted-foreground">
          Let's take a quick tour to help you get started. We'll highlight key areas of the application.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-sidebar="sidebar"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <LayoutDashboard className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Navigation Sidebar</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Use the sidebar to navigate between dashboards, manage employees, view career paths, and access settings.
        </p>
      </div>
    ),
    disableBeacon: true,
    spotlightClicks: false,
  },
  {
    target: '[data-testid="nav-dashboard"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Target className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Your Command Center</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          The Dashboard gives you a bird's-eye view of your organization: departments, employees, XP distributed, and house competitions.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid*="employee-management"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Users className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Manage Your Team</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Invite new employees with secure links, assign them to departments and houses, and track their progression through career paths.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid*="career-paths"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Trophy className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Gamification System</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Employees earn XP by completing tasks. They level up, earn badges, and compete on leaderboards. Houses compete for points each month!
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-integrations"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Link2 className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Connect Your Tools</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Link Notion to automatically award XP when tasks are completed. Connect Tableau for advanced analytics dashboards.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-settings"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Settings className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Customize Settings</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Configure company branding, manage departments, set up houses for competition, and customize the gamification experience.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
];

const joyrideStyles: Partial<Styles> = {
  options: {
    arrowColor: "hsl(var(--card))",
    backgroundColor: "hsl(var(--card))",
    overlayColor: "rgba(0, 0, 0, 0.85)",
    primaryColor: "hsl(var(--primary))",
    textColor: "hsl(var(--card-foreground))",
    spotlightShadow: "0 0 20px rgba(124, 58, 237, 0.5)",
    zIndex: 1000,
  },
  spotlight: {
    borderRadius: 8,
  },
  tooltip: {
    borderRadius: 12,
    padding: 20,
  },
  tooltipContainer: {
    textAlign: "left",
  },
  tooltipTitle: {
    fontSize: 18,
    fontWeight: 600,
    marginBottom: 8,
  },
  tooltipContent: {
    fontSize: 14,
    lineHeight: 1.5,
  },
  buttonNext: {
    backgroundColor: "hsl(var(--primary))",
    borderRadius: 6,
    color: "hsl(var(--primary-foreground))",
    fontSize: 14,
    fontWeight: 500,
    padding: "8px 16px",
  },
  buttonBack: {
    color: "hsl(var(--muted-foreground))",
    fontSize: 14,
    marginRight: 8,
  },
  buttonSkip: {
    color: "hsl(var(--muted-foreground))",
    fontSize: 14,
  },
  buttonClose: {
    display: "none",
  },
};

interface OwnerTourProps {
  isOpen: boolean;
  onComplete: () => void;
}

export function OwnerTour({ isOpen, onComplete }: OwnerTourProps) {
  const handleJoyrideCallback = useCallback((data: CallBackProps) => {
    const { status, action, type } = data;
    const finishedStatuses: string[] = [STATUS.FINISHED, STATUS.SKIPPED];

    if (finishedStatuses.includes(status)) {
      onComplete();
    }

    if (type === EVENTS.STEP_AFTER && action === ACTIONS.CLOSE) {
      onComplete();
    }
  }, [onComplete]);

  if (!isOpen) return null;

  return (
    <Joyride
      steps={tourSteps}
      run={isOpen}
      continuous
      showSkipButton
      showProgress
      hideCloseButton={false}
      disableOverlayClose
      disableScrolling={false}
      scrollToFirstStep
      spotlightPadding={8}
      callback={handleJoyrideCallback}
      styles={joyrideStyles}
      locale={{
        back: "Back",
        close: "Close",
        last: "Get Started",
        next: "Next",
        skip: "Skip Tour",
      }}
      floaterProps={{
        disableAnimation: false,
      }}
    />
  );
}

export function useTourState() {
  const STORAGE_KEY = "levelboard_owner_tour_completed";
  
  const startTour = useCallback(() => {
    localStorage.setItem("levelboard_show_owner_tour", "true");
  }, []);

  const completeTour = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, "true");
    localStorage.removeItem("levelboard_show_owner_tour");
  }, []);

  const resetTour = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem("levelboard_show_owner_tour");
  }, []);

  const isTourCompleted = useCallback(() => {
    return localStorage.getItem(STORAGE_KEY) === "true";
  }, []);

  return {
    startTour,
    completeTour,
    resetTour,
    isTourCompleted,
  };
}
