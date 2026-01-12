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
    
    if (!rankThresholds || rankThresholds.length === 0) continue;
    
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
  
  if (!rankThresholds || rankThresholds.length === 0) {
    return {
      currentRank,
      currentLevel: 1,
      rankIndex: currentRankIndex,
      xpIntoCurrentRank: totalXp,
      xpToNextLevel: 100,
      xpProgress: 0,
      isMaxLevel: false
    };
  }
  
  const rankStartXp = rankThresholds[0];
  const xpIntoCurrentRank = totalXp - rankStartXp;
  
  const isLastRank = currentRankIndex === ranks.length - 1;
  const isLastLevel = currentLevel >= 5;
  const isMaxLevel = isLastRank && isLastLevel;
  
  let xpToNextLevel = 0;
  let xpProgress = 100;
  
  if (!isMaxLevel) {
    const currentLevelThreshold = rankThresholds[currentLevel - 1] || 0;
    const nextRankThresholds = !isLastRank ? thresholds[ranks[currentRankIndex + 1] as ManagerRank] : null;
    const nextLevelThreshold = currentLevel < rankThresholds.length 
      ? rankThresholds[currentLevel]
      : (isLastRank ? rankThresholds[rankThresholds.length - 1] + 100 : (nextRankThresholds?.[0] || rankThresholds[rankThresholds.length - 1] + 100));
    
    xpToNextLevel = Math.max(0, nextLevelThreshold - totalXp);
    const levelXpRange = Math.max(1, nextLevelThreshold - currentLevelThreshold);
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

export function calculateOwnerProgression(currentLevel: number): ProgressionState {
  return {
    currentRank: "Owner",
    currentLevel: currentLevel || 1,
    rankIndex: 0,
    xpIntoCurrentRank: 0,
    xpToNextLevel: 0,
    xpProgress: 100,
    isMaxLevel: true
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
    
    if (!rankThresholds || rankThresholds.length === 0) continue;
    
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
  
  if (!rankThresholds || rankThresholds.length === 0) {
    return {
      currentRank,
      currentLevel: 1,
      rankIndex: currentRankIndex,
      xpIntoCurrentRank: totalXp,
      xpToNextLevel: 100,
      xpProgress: 0,
      isMaxLevel: false
    };
  }
  
  const rankStartXp = rankThresholds[0];
  const xpIntoCurrentRank = totalXp - rankStartXp;
  
  const isLastRank = currentRankIndex === ranks.length - 1;
  const isLastLevel = currentLevel >= 5;
  const isMaxLevel = isLastRank && isLastLevel;
  
  let xpToNextLevel = 0;
  let xpProgress = 100;
  
  if (!isMaxLevel) {
    const currentLevelThreshold = rankThresholds[currentLevel - 1] || 0;
    const nextRankThresholds = !isLastRank ? thresholds[ranks[currentRankIndex + 1] as Rank] : null;
    const nextLevelThreshold = currentLevel < rankThresholds.length 
      ? rankThresholds[currentLevel]
      : (isLastRank ? rankThresholds[rankThresholds.length - 1] + 100 : (nextRankThresholds?.[0] || rankThresholds[rankThresholds.length - 1] + 100));
    
    xpToNextLevel = Math.max(0, nextLevelThreshold - totalXp);
    const levelXpRange = Math.max(1, nextLevelThreshold - currentLevelThreshold);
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

export function calculateProgression(totalXp: number, role: string, currentLevel?: number): ProgressionState {
  if (role === "owner") {
    return calculateOwnerProgression(currentLevel || 1);
  }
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

export function getProgressionUpdates(
  newTotalXp: number,
  role: string,
  oldRank: string,
  oldLevel: number
): { currentRank: string; currentLevel: number; leveledUp: boolean; rankedUp: boolean } {
  if (role === "owner") {
    return { currentRank: "Owner", currentLevel: oldLevel, leveledUp: false, rankedUp: false };
  }
  
  const progression = calculateProgression(newTotalXp, role);
  const newRank = progression.currentRank;
  const newLevel = progression.currentLevel;
  
  return {
    currentRank: newRank,
    currentLevel: newLevel,
    leveledUp: newLevel !== oldLevel || newRank !== oldRank,
    rankedUp: newRank !== oldRank
  };
}
