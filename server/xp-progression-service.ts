import { 
  MANAGER_RANKS, 
  MANAGER_RANK_XP_THRESHOLDS,
  RANKS,
  RANK_XP_THRESHOLDS,
  type ManagerRank,
  type Rank
} from "@shared/schema";

export interface ProgressionState {
  currentRank: string;
  currentLevel: number;
  rankIndex: number;
  xpIntoCurrentRank: number;
  xpToNextLevel: number;
  xpProgress: number;
  isMaxLevel: boolean;
}

export function calculateManagerProgression(totalXp: number): ProgressionState {
  const ranks = MANAGER_RANKS;
  const thresholds = MANAGER_RANK_XP_THRESHOLDS;
  
  let currentRankIndex = 0;
  let currentLevel = 1;
  
  for (let rankIdx = ranks.length - 1; rankIdx >= 0; rankIdx--) {
    const rankName = ranks[rankIdx] as ManagerRank;
    const rankThresholds = thresholds[rankName];
    
    if (totalXp >= rankThresholds[0]) {
      currentRankIndex = rankIdx;
      
      for (let levelIdx = rankThresholds.length - 1; levelIdx >= 0; levelIdx--) {
        if (totalXp >= rankThresholds[levelIdx]) {
          currentLevel = Math.min(levelIdx + 1, 5);
          break;
        }
      }
      break;
    }
  }
  
  const currentRank = ranks[currentRankIndex] as ManagerRank;
  const rankThresholds = thresholds[currentRank];
  const rankStartXp = rankThresholds[0];
  const xpIntoCurrentRank = totalXp - rankStartXp;
  
  const isLastRank = currentRankIndex === ranks.length - 1;
  const isLastLevel = currentLevel >= 5;
  const isMaxLevel = isLastRank && isLastLevel;
  
  let xpToNextLevel = 0;
  let xpProgress = 100;
  
  if (!isMaxLevel) {
    const currentLevelThreshold = rankThresholds[currentLevel - 1];
    const nextLevelThreshold = currentLevel < rankThresholds.length 
      ? rankThresholds[currentLevel]
      : (isLastRank ? rankThresholds[rankThresholds.length - 1] + 100 : thresholds[ranks[currentRankIndex + 1] as ManagerRank][0]);
    
    xpToNextLevel = nextLevelThreshold - totalXp;
    const levelXpRange = nextLevelThreshold - currentLevelThreshold;
    const xpIntoLevel = totalXp - currentLevelThreshold;
    xpProgress = Math.min(100, Math.max(0, (xpIntoLevel / levelXpRange) * 100));
  }
  
  return {
    currentRank,
    currentLevel,
    rankIndex: currentRankIndex,
    xpIntoCurrentRank,
    xpToNextLevel,
    xpProgress,
    isMaxLevel
  };
}

export function calculateEmployeeProgression(totalXp: number): ProgressionState {
  const ranks = RANKS.filter(r => r !== "Owner");
  const thresholds = RANK_XP_THRESHOLDS;
  
  let currentRankIndex = 0;
  let currentLevel = 1;
  
  for (let rankIdx = ranks.length - 1; rankIdx >= 0; rankIdx--) {
    const rankName = ranks[rankIdx] as Rank;
    const rankThresholds = thresholds[rankName];
    
    if (totalXp >= rankThresholds[0]) {
      currentRankIndex = rankIdx;
      
      for (let levelIdx = rankThresholds.length - 1; levelIdx >= 0; levelIdx--) {
        if (totalXp >= rankThresholds[levelIdx]) {
          currentLevel = Math.min(levelIdx + 1, 5);
          break;
        }
      }
      break;
    }
  }
  
  const currentRank = ranks[currentRankIndex] as Rank;
  const rankThresholds = thresholds[currentRank];
  const rankStartXp = rankThresholds[0];
  const xpIntoCurrentRank = totalXp - rankStartXp;
  
  const isLastRank = currentRankIndex === ranks.length - 1;
  const isLastLevel = currentLevel >= 5;
  const isMaxLevel = isLastRank && isLastLevel;
  
  let xpToNextLevel = 0;
  let xpProgress = 100;
  
  if (!isMaxLevel) {
    const currentLevelThreshold = rankThresholds[currentLevel - 1];
    const nextLevelThreshold = currentLevel < rankThresholds.length 
      ? rankThresholds[currentLevel]
      : (isLastRank ? rankThresholds[rankThresholds.length - 1] + 100 : thresholds[ranks[currentRankIndex + 1] as Rank][0]);
    
    xpToNextLevel = nextLevelThreshold - totalXp;
    const levelXpRange = nextLevelThreshold - currentLevelThreshold;
    const xpIntoLevel = totalXp - currentLevelThreshold;
    xpProgress = Math.min(100, Math.max(0, (xpIntoLevel / levelXpRange) * 100));
  }
  
  return {
    currentRank,
    currentLevel,
    rankIndex: currentRankIndex,
    xpIntoCurrentRank,
    xpToNextLevel,
    xpProgress,
    isMaxLevel
  };
}

export function calculateProgression(totalXp: number, role: string): ProgressionState {
  if (role === "manager") {
    return calculateManagerProgression(totalXp);
  }
  return calculateEmployeeProgression(totalXp);
}

export function synchronizeUserProgression(
  currentData: { totalXpLifetime: number; currentRank: string; currentLevel: number; role: string }
): { currentRank: string; currentLevel: number; needsUpdate: boolean } {
  if (currentData.role === "owner") {
    return { currentRank: "Owner", currentLevel: currentData.currentLevel, needsUpdate: false };
  }
  
  const progression = calculateProgression(currentData.totalXpLifetime, currentData.role);
  
  const needsUpdate = 
    progression.currentRank !== currentData.currentRank || 
    progression.currentLevel !== currentData.currentLevel;
  
  return {
    currentRank: progression.currentRank,
    currentLevel: progression.currentLevel,
    needsUpdate
  };
}
