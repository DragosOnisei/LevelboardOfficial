import { Badge } from "@/components/ui/badge";
import { 
  Users, Play, Video, Tv, Music, Palette, Settings, 
  Monitor, Code, Briefcase, Building2, Clapperboard
} from "lucide-react";
import type { House } from "@shared/schema";

const HOUSE_COLORS: Record<string, string> = {
  blue: "bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/30",
  green: "bg-green-500/20 text-green-700 dark:text-green-300 border-green-500/30",
  red: "bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/30",
  purple: "bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/30",
  orange: "bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/30",
  yellow: "bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 border-yellow-500/30",
};

const HOUSE_ICONS: Record<string, typeof Users> = {
  users: Users,
  play: Play,
  video: Video,
  tv: Tv,
  music: Music,
  palette: Palette,
  settings: Settings,
  monitor: Monitor,
  code: Code,
  briefcase: Briefcase,
  building: Building2,
  clapperboard: Clapperboard,
};

interface HouseBadgeProps {
  house: House;
  size?: "sm" | "default";
}

export function HouseBadge({ house, size = "default" }: HouseBadgeProps) {
  const colorClass = HOUSE_COLORS[house.color] || HOUSE_COLORS.blue;
  const IconComponent = HOUSE_ICONS[house.icon || "users"] || Users;
  
  return (
    <Badge 
      variant="outline" 
      className={`${colorClass} ${size === "sm" ? "text-xs py-0.5" : ""}`}
      data-testid={`badge-house-${house.id}`}
    >
      <IconComponent className={`${size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} mr-1`} />
      {house.name}
    </Badge>
  );
}

export function HouseColorDot({ color }: { color: string }) {
  const bgColors: Record<string, string> = {
    blue: "bg-blue-500",
    green: "bg-green-500",
    red: "bg-red-500",
    purple: "bg-purple-500",
    orange: "bg-orange-500",
    yellow: "bg-yellow-500",
  };
  
  return (
    <div className={`w-3 h-3 rounded-full ${bgColors[color] || bgColors.blue}`} />
  );
}

export { HOUSE_COLORS, HOUSE_ICONS };
