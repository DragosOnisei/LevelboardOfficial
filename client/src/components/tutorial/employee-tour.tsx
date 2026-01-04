import { useCallback } from "react";
import Joyride, { CallBackProps, STATUS, ACTIONS, EVENTS, Step, Styles } from "react-joyride";
import { 
  LayoutDashboard, Trophy, Target, Star, 
  Sparkles, TrendingUp, Award, Users, BarChart3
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
        <h2 className="text-xl font-bold mb-2">Welcome to the Team!</h2>
        <p className="text-muted-foreground">
          Let's take a quick tour to help you get started with Levelboard. We'll show you how to track your progress and earn rewards.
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
          <h3 className="font-semibold">Your Navigation</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Use the sidebar to navigate between your dashboard, house, skill tree, assignments, career path, and more. Everything you need is just a click away.
        </p>
      </div>
    ),
    disableBeacon: true,
    spotlightClicks: false,
  },
  {
    target: '[data-testid="stats-section"]',
    placement: "bottom",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Your Stats at a Glance</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Track your lifetime points, XP earned, tutorials completed, and current quests. These cards give you a quick overview of your progress.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="quest-section"]',
    placement: "top",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Target className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Active Quests</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Complete quests to earn XP and unlock achievements. Each quest has multiple objectives that guide your learning journey.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="badges-section"]',
    placement: "left",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Award className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Earn Badges</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Complete challenges and hit milestones to earn special badges. Show off your achievements to your team!
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="activity-section"]',
    placement: "top",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Recent Activity</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Keep track of your recent achievements, XP gains, and completed tutorials. Your progress is always visible here.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-house"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Users className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Your House</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          You're part of a House that competes with others. Visit the House page to see your housemates and how your House is performing!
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
            <Star className="h-6 w-6 text-primary" />
          </div>
        </div>
        <h2 className="text-xl font-bold mb-2">You're All Set!</h2>
        <p className="text-muted-foreground">
          Start completing tutorials and quests to earn XP and climb the ranks. Your progress contributes to your House's score. Good luck!
        </p>
      </div>
    ),
    disableBeacon: true,
  },
];

const joyrideStyles: Partial<Styles> = {
  options: {
    zIndex: 10000,
    primaryColor: "hsl(var(--primary))",
    backgroundColor: "hsl(var(--card))",
    textColor: "hsl(var(--card-foreground))",
    arrowColor: "hsl(var(--card))",
    overlayColor: "rgba(0, 0, 0, 0.5)",
  },
  tooltip: {
    borderRadius: "8px",
    padding: "16px",
    maxWidth: "360px",
  },
  tooltipContent: {
    padding: "8px 0",
  },
  buttonNext: {
    backgroundColor: "hsl(var(--primary))",
    color: "hsl(var(--primary-foreground))",
    borderRadius: "6px",
    padding: "8px 16px",
    fontSize: "14px",
    fontWeight: 500,
  },
  buttonBack: {
    color: "hsl(var(--muted-foreground))",
    marginRight: "8px",
  },
  buttonSkip: {
    color: "hsl(var(--muted-foreground))",
  },
  spotlight: {
    borderRadius: "8px",
  },
};

interface EmployeeTourProps {
  isOpen: boolean;
  onComplete: () => void;
}

export function EmployeeTour({ isOpen, onComplete }: EmployeeTourProps) {
  const handleJoyrideCallback = useCallback((data: CallBackProps) => {
    const { status, action, type } = data;
    
    if ([STATUS.FINISHED, STATUS.SKIPPED].includes(status as any)) {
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
      showProgress
      showSkipButton
      hideCloseButton={false}
      disableScrolling={false}
      spotlightClicks={false}
      callback={handleJoyrideCallback}
      styles={joyrideStyles}
      locale={{
        back: "Back",
        close: "Close",
        last: "Get Started",
        next: "Next",
        skip: "Skip Tour",
      }}
    />
  );
}
