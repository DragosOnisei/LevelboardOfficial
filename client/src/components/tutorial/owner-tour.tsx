import { useCallback } from "react";
import Joyride, { CallBackProps, STATUS, ACTIONS, EVENTS, Step, Styles } from "react-joyride";
import { 
  LayoutDashboard, Users, Trophy, Link2, 
  Sparkles, Target, Settings, Building2, Palette,
  FileText, Shield, Crown, Award, BarChart3
} from "lucide-react";

const tourSteps: Step[] = [
  {
    target: "body",
    placement: "center",
    content: (
      <div className="text-center">
        <div className="flex justify-center mb-4">
          <div className="p-3 rounded-lg bg-primary/10">
            <Crown className="h-6 w-6 text-primary" />
          </div>
        </div>
        <h2 className="text-xl font-bold mb-2">Welcome to Levelboard!</h2>
        <p className="text-muted-foreground">
          As an Owner, you have full control over your organization's gamification system. Let's explore your powerful command center.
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
          <h3 className="font-semibold">Owner Navigation</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Your sidebar gives you access to every aspect of your organization: employees, career paths, departments, analytics, and system settings.
        </p>
      </div>
    ),
    disableBeacon: true,
    spotlightClicks: false,
  },
  {
    target: '[data-testid="nav-employee-management"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Shield className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Employee Management</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Invite new employees with secure links, promote team members to manager, change their career paths, and manage their positions. You control the org chart!
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-career-paths"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Trophy className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Career Paths & Templates</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Define career progression paths for different roles. When employees change departments, their progress is preserved so they can return anytime!
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-departments-&-houses"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Building2 className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Departments & Houses</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Create departments to organize your company structure. Set up Houses (like Hogwarts!) for monthly and quarterly competitions between teams.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-global-rewards"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Award className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Global Rewards</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Set up company-wide rewards that employees can earn. Define point thresholds, approval workflows, and reward fulfillment processes.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-all-analytics"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">All Analytics</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          View comprehensive analytics across your entire organization. Track XP trends, employee engagement, and progression metrics.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-audit-logs"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <FileText className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Audit Logs</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Track every important action in your organization. See who awarded points, approved rewards, and made changes to the system.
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
          Link Notion to automatically award XP when tasks are completed. Connect Tableau for advanced analytics dashboards. More integrations coming soon!
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-branding"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Palette className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Company Branding</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Customize Levelboard with your company's logo and colors. Make the platform feel like a natural extension of your brand.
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
          <h3 className="font-semibold">System Settings</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Configure notifications, appearance preferences, and advanced system options. Control how Levelboard works for your entire organization.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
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
        <h2 className="text-xl font-bold mb-2">You're All Set!</h2>
        <p className="text-muted-foreground">
          Start by inviting your team members and setting up departments. Watch as your organization transforms with gamified employee progression!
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
