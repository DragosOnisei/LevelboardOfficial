import { motion } from "framer-motion";
import { TrendingUp, Gift, Star, BookOpen, Award, Coins, Clock, Zap, Home } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ActivityItem {
  id: string;
  type: "xp_gain" | "level_up" | "badge_unlock" | "tutorial_complete" | "rank_up" | "xp" | "points" | "coins" | "shift" | "house";
  title: string;
  description: string;
  xpAmount?: number;
  amount?: number;
  unit?: string;
  positive?: boolean;
  timestamp: Date;
}

interface ActivityTimelineProps {
  activities: ActivityItem[];
  maxItems?: number;
}

function getActivityIcon(type: ActivityItem["type"]) {
  switch (type) {
    case "xp_gain":
    case "xp":
      return <TrendingUp className="h-4 w-4 text-blue-500" />;
    case "level_up":
      return <Star className="h-4 w-4 text-green-500" />;
    case "badge_unlock":
      return <Gift className="h-4 w-4 text-purple-500" />;
    case "tutorial_complete":
      return <BookOpen className="h-4 w-4 text-cyan-500" />;
    case "rank_up":
      return <Award className="h-4 w-4 text-yellow-500" />;
    case "coins":
      return <Coins className="h-4 w-4 text-amber-500" />;
    case "shift":
      return <Clock className="h-4 w-4 text-green-500" />;
    case "points":
      return <Zap className="h-4 w-4 text-orange-500" />;
    case "house":
      return <Home className="h-4 w-4 text-indigo-500" />;
    default:
      return <TrendingUp className="h-4 w-4 text-muted-foreground" />;
  }
}

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

export function ActivityTimeline({ activities, maxItems = 10 }: ActivityTimelineProps) {
  const displayedActivities = activities.slice(0, maxItems);

  return (
    <div className="space-y-1" data-testid="activity-timeline">
      {displayedActivities.map((activity, index) => (
        <motion.div
          key={activity.id}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.05, duration: 0.2 }}
          className="flex items-start gap-3 p-3 rounded-lg hover-elevate"
        >
          <div className="flex-shrink-0 mt-0.5 p-1.5 rounded-full bg-muted">
            {getActivityIcon(activity.type)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium truncate">{activity.title}</p>
              {(activity.amount !== undefined || activity.xpAmount !== undefined) && (
                <Badge 
                  variant="secondary" 
                  className={`flex-shrink-0 text-xs ${
                    activity.positive === false 
                      ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' 
                      : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                  }`}
                >
                  {activity.positive !== false ? '+' : '-'}
                  {activity.amount ?? activity.xpAmount} {activity.unit ?? 'XP'}
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground truncate">{activity.description}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {formatTimeAgo(activity.timestamp)}
            </p>
          </div>
        </motion.div>
      ))}
      {displayedActivities.length === 0 && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <TrendingUp className="h-8 w-8 text-muted-foreground/50 mb-2" />
          <p className="text-sm text-muted-foreground">No recent activity</p>
        </div>
      )}
    </div>
  );
}

// Demo activities for testing
export const demoActivities: ActivityItem[] = [
  {
    id: "1",
    type: "xp_gain",
    title: "Project Completed",
    description: "Finished editing the Q4 Marketing Video",
    xpAmount: 75,
    timestamp: new Date(Date.now() - 1000 * 60 * 15),
  },
  {
    id: "2",
    type: "tutorial_complete",
    title: "Tutorial Completed",
    description: "Color Grading Fundamentals",
    xpAmount: 50,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2),
  },
  {
    id: "3",
    type: "badge_unlock",
    title: "Badge Unlocked",
    description: "Earned 'Speed Demon' for fast delivery",
    xpAmount: 25,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5),
  },
  {
    id: "4",
    type: "level_up",
    title: "Level Up!",
    description: "Advanced to Level 3 in Junior rank",
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24),
  },
  {
    id: "5",
    type: "xp_gain",
    title: "House Points",
    description: "Received appreciation from Sarah Wilson",
    xpAmount: 20,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 26),
  },
];
