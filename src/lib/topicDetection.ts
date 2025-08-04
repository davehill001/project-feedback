import { Rule, Topic } from './types';
import { getTopicByName, getTopicsByBusiness } from './firestore';

/**
 * Extract topics from task description using simple keyword extraction (MVP)
 * Later can be enhanced with AI for more sophisticated detection
 */
export const extractTopicsFromTask = (taskDescription: string): string[] => {
  if (!taskDescription) return [];
  
  // Convert to lowercase for consistent matching
  const description = taskDescription.toLowerCase();
  
  // Simple keyword extraction for MVP
  // Look for common patterns that indicate topics
  const topics: string[] = [];
  
  // Extract words that might be topics (nouns, proper nouns)
  // This is a simple implementation - can be enhanced with AI later
  const words = description.split(/\s+/);
  
  // Common topic indicators
  const topicIndicators = [
    'about', 'on', 'regarding', 'concerning', 'related to', 'focused on',
    'write about', 'create content about', 'blog about', 'article about'
  ];
  
  // Look for topic indicators and extract the following words
  for (let i = 0; i < words.length - 1; i++) {
    const word = words[i];
    if (topicIndicators.includes(word)) {
      // Extract the next few words as potential topics
      const potentialTopics = words.slice(i + 1, i + 4).join(' ').trim();
      if (potentialTopics) {
        // Clean up the topic (remove punctuation, etc.)
        const cleanTopic = potentialTopics.replace(/[^\w\s]/g, '').trim();
        if (cleanTopic && cleanTopic.length > 1) {
          topics.push(cleanTopic);
        }
      }
    }
  }
  
  // Also look for capitalized words (potential proper nouns)
  const capitalizedWords = words.filter(word => 
    word.length > 2 && word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase()
  );
  
  // Add unique capitalized words as potential topics
  capitalizedWords.forEach(word => {
    const cleanWord = word.replace(/[^\w]/g, '').toLowerCase();
    if (cleanWord && cleanWord.length > 2 && !topics.includes(cleanWord)) {
      topics.push(cleanWord);
    }
  });
  
  // Remove duplicates and return
  return [...new Set(topics)];
};

/**
 * Get topic rules for a given business, agent, and topics
 */
export const getTopicRules = async (
  businessId: string,
  agentId: string,
  topics: string[]
): Promise<Rule[]> => {
  if (!topics.length) return [];
  
  try {
    // Get all rules for the business
    const { getAllRulesByBusiness } = await import('./firestore');
    const businessRules = await getAllRulesByBusiness(businessId);
    
    // Filter for topic rules that match the provided topics
    const topicRules = businessRules.filter(rule => {
      if (rule.scope !== 'topic' || !rule.topicId) return false;
      
      // For MVP, we'll do exact matching
      // Later can be enhanced with fuzzy matching
      return topics.some(topic => {
        // Check if the topic name matches any of the provided topics
        // This is a simple implementation - can be enhanced later
        return topic.toLowerCase().includes(rule.topicId!.toLowerCase()) ||
               rule.topicId!.toLowerCase().includes(topic.toLowerCase());
      });
    });
    
    return topicRules;
  } catch (error) {
    console.error('Error getting topic rules:', error);
    return [];
  }
};

/**
 * Create a topic if it doesn't exist and return the topic ID
 */
export const ensureTopicExists = async (
  businessId: string,
  topicName: string
): Promise<string> => {
  try {
    // Check if topic already exists
    const existingTopic = await getTopicByName(businessId, topicName);
    if (existingTopic) {
      return existingTopic.id;
    }
    
    // Create new topic
    const { createTopic } = await import('./firestore');
    const topicId = await createTopic({
      name: topicName.toLowerCase(),
      businessId
    });
    
    return topicId;
  } catch (error) {
    console.error('Error ensuring topic exists:', error);
    throw error;
  }
};

/**
 * Get all topics for a business
 */
export const getTopicsForBusiness = async (businessId: string): Promise<Topic[]> => {
  try {
    return await getTopicsByBusiness(businessId);
  } catch (error) {
    console.error('Error getting topics for business:', error);
    return [];
  }
};

/**
 * Enhanced topic detection with AI (future enhancement)
 * This is a placeholder for when we want to implement AI-powered topic detection
 */
export const extractTopicsWithAI = async (taskDescription: string): Promise<string[]> => {
  // TODO: Implement AI-powered topic extraction
  // This would use the AI to extract more sophisticated topics
  // For now, fall back to simple extraction
  return extractTopicsFromTask(taskDescription);
}; 