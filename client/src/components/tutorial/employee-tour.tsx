import { useCallback } from "react";
import Joyride, { CallBackProps, STATUS, ACTIONS, EVENTS, Step, Styles } from "react-joyride";
import { 
  LayoutDashboard, Trophy, Target, Star, 
  Sparkles, TrendingUp, Award, Users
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
          Use the sidebar to navigate between your dashboard, view your career path, check the leaderboard, and access your profile.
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
          <h3 className="font-semibold">Your Dashboard</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          This is your personal command center. Track your XP progress, see your current rank, and view your recent achievements.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="xp-progress-bar"]',
    placement: "bottom",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">XP Progress</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Watch your XP bar fill up as you complete tasks and earn rewards. Level up to unlock new titles and badges!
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
    target: '[data-testid="nav-leaderboard"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Trophy className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Leaderboard</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          See how you rank against your teammates. Compete for the top spots and help your House win monthly competitions!
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="house-points"]',
    placement: "bottom",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Users className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">House Competition</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          You're part of a House that competes with others. Your XP contributes to your House's total score in monthly and quarterly competitions!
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
          Start completing tasks to earn XP and climb the ranks. Good luck on your journey!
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
