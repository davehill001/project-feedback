import { getMetricsByUser, createUserMetric, logEvent } from './firestore';

export interface TrialStatus {
  isActive: boolean;
  startDate: Date;
  endDate: Date;
  tasksUsed: number;
  tasksLimit: number;
  daysRemaining: number;
  usagePercentage: number;
}

export interface TrialStats {
  totalTasks: number;
  totalFeedback: number;
  totalArtifacts: number;
  averageTasksPerDay: number;
  retentionScore: number;
}

// Trial configuration
const TRIAL_DURATION_DAYS = 30;
const TRIAL_TASK_LIMIT = 10;

/**
 * Get trial status for a user
 */
export const getTrialStatus = async (userId: string): Promise<TrialStatus> => {
  try {
    // Get user metrics to calculate trial usage
    const metrics = await getMetricsByUser(userId);
    const taskMetrics = metrics.filter(m => m.type === 'task');
    const tasksUsed = taskMetrics.reduce((sum, m) => sum + m.value, 0);

    // For MVP, we'll use a simple trial calculation
    // In production, you'd store trial start/end dates in user profile
    const now = new Date();
    const trialStart = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000)); // 7 days ago for demo
    const trialEnd = new Date(trialStart.getTime() + (TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000));
    
    const daysRemaining = Math.max(0, Math.ceil((trialEnd.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
    const isActive = now < trialEnd && tasksUsed < TRIAL_TASK_LIMIT;
    const usagePercentage = Math.min((tasksUsed / TRIAL_TASK_LIMIT) * 100, 100);

    return {
      isActive,
      startDate: trialStart,
      endDate: trialEnd,
      tasksUsed,
      tasksLimit: TRIAL_TASK_LIMIT,
      daysRemaining,
      usagePercentage
    };
  } catch (error) {
    console.error('Error getting trial status:', error);
    // Return default trial status
    return {
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + (TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000)),
      tasksUsed: 0,
      tasksLimit: TRIAL_TASK_LIMIT,
      daysRemaining: TRIAL_DURATION_DAYS,
      usagePercentage: 0
    };
  }
};

/**
 * Check if user can perform an action (e.g., create task)
 */
export const canPerformAction = async (userId: string, actionType: 'task' | 'feedback' | 'artifact'): Promise<boolean> => {
  try {
    const trialStatus = await getTrialStatus(userId);
    
    if (!trialStatus.isActive) {
      return false;
    }

    // Check task limits
    if (actionType === 'task' && trialStatus.tasksUsed >= trialStatus.tasksLimit) {
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error checking action permission:', error);
    return true; // Allow action if we can't check
  }
};

/**
 * Record trial usage
 */
export const recordTrialUsage = async (
  userId: string, 
  actionType: 'task' | 'feedback' | 'artifact',
  metadata?: Record<string, unknown>
): Promise<void> => {
  try {
    // Create usage metric
    await createUserMetric(userId, actionType, 1, metadata);
    
    // Log trial usage
    await logEvent(userId, 'Trial', 'info', `Trial ${actionType} used`, {
      actionType,
      ...metadata
    });
  } catch (error) {
    console.error('Error recording trial usage:', error);
  }
};

/**
 * Get trial statistics
 */
export const getTrialStats = async (userId: string): Promise<TrialStats> => {
  try {
    const metrics = await getMetricsByUser(userId);
    
    const totalTasks = metrics.filter(m => m.type === 'task').reduce((sum, m) => sum + m.value, 0);
    const totalFeedback = metrics.filter(m => m.type === 'feedback').reduce((sum, m) => sum + m.value, 0);
    const totalArtifacts = metrics.filter(m => m.type === 'artifact').reduce((sum, m) => sum + m.value, 0);
    
    // Calculate average tasks per day (assuming 7 days of trial)
    const averageTasksPerDay = totalTasks / 7;
    
    // Simple retention score based on usage
    const retentionScore = Math.min((totalTasks / TRIAL_TASK_LIMIT) * 100, 100);
    
    return {
      totalTasks,
      totalFeedback,
      totalArtifacts,
      averageTasksPerDay,
      retentionScore
    };
  } catch (error) {
    console.error('Error getting trial stats:', error);
    return {
      totalTasks: 0,
      totalFeedback: 0,
      totalArtifacts: 0,
      averageTasksPerDay: 0,
      retentionScore: 0
    };
  }
};

/**
 * Check if trial is expiring soon
 */
export const isTrialExpiringSoon = async (userId: string, daysThreshold: number = 3): Promise<boolean> => {
  try {
    const trialStatus = await getTrialStatus(userId);
    return trialStatus.daysRemaining <= daysThreshold;
  } catch (error) {
    console.error('Error checking trial expiration:', error);
    return false;
  }
};

/**
 * Get trial upgrade recommendations
 */
export const getTrialUpgradeRecommendations = async (userId: string): Promise<string[]> => {
  try {
    const trialStats = await getTrialStats(userId);
    const recommendations: string[] = [];
    
    if (trialStats.totalTasks >= TRIAL_TASK_LIMIT * 0.8) {
      recommendations.push('You\'re approaching your trial task limit. Upgrade to continue creating content.');
    }
    
    if (trialStats.averageTasksPerDay > 2) {
      recommendations.push('You\'re a power user! Upgrade for unlimited tasks and advanced features.');
    }
    
    if (trialStats.totalFeedback > 5) {
      recommendations.push('You\'re actively improving your AI. Upgrade to unlock advanced feedback features.');
    }
    
    return recommendations;
  } catch (error) {
    console.error('Error getting upgrade recommendations:', error);
    return [];
  }
}; 