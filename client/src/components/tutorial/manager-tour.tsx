import { useCallback } from "react";
import Joyride, { CallBackProps, STATUS, ACTIONS, EVENTS, Step, Styles } from "react-joyride";
import { 
  LayoutDashboard, Users, Trophy, BarChart3, 
  Sparkles, Gift, Award, Zap, TrendingUp, Target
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
        <h2 className="text-xl font-bold mb-2">Welcome, Manager!</h2>
        <p className="text-muted-foreground">
          Congratulations on your new role! As a manager, you have special powers to lead and reward your team. Let's explore what you can do.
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
          <h3 className="font-semibold">Manager Navigation</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Your sidebar now includes powerful management tools: Team Analytics, Leaderboards, XP Rules, and Reward Approvals.
        </p>
      </div>
    ),
    disableBeacon: true,
    spotlightClicks: false,
  },
  {
    target: '[data-testid="manager-stats-section"]',
    placement: "bottom",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Team Overview</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Track your team's performance at a glance: team members, active members, XP earned this month, and pending reward approvals.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="manager-leaderboard-section"]',
    placement: "left",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Trophy className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Team Leaderboard</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          See how your team members rank against each other. Use this to identify top performers and those who might need extra support.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="manager-award-button"]',
    placement: "bottom",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Zap className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Award House Points</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Your most powerful tool! Award House Points to team members for great work. House Points contribute to House competitions for rewards and bonuses.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="manager-approvals-section"]',
    placement: "top",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Gift className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Reward Approvals</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Review and approve reward requests from your team. When employees earn enough points, they can request rewards that need your approval.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-xp-rules"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Target className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">XP Rules</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Define how your team earns XP. Set up rules for tutorials, assignments, and other activities to automate the progression system.
        </p>
      </div>
    ),
    disableBeacon: true,
  },
  {
    target: '[data-testid="nav-team-analytics"]',
    placement: "right",
    content: (
      <div>
        <div className="flex items-center gap-2 mb-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Team Analytics</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Dive deep into your team's performance. Track XP trends, completion rates, and engagement metrics over time.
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
            <Award className="h-6 w-6 text-primary" />
          </div>
        </div>
        <h2 className="text-xl font-bold mb-2">You're Ready to Lead!</h2>
        <p className="text-muted-foreground">
          Use your manager powers wisely. Recognize great work, support your team's growth, and help your House win the competition!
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

interface ManagerTourProps {
  isOpen: boolean;
  onComplete: () => void;
}

export function ManagerTour({ isOpen, onComplete }: ManagerTourProps) {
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
        last: "Start Managing",
        next: "Next",
        skip: "Skip Tour",
      }}
    />
  );
}
