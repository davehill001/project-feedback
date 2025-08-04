// Simple test file to verify topic detection functionality
// This is for demonstration purposes - not a formal test suite

import { extractTopicsFromTask, getTopicRules, ensureTopicExists } from './topicDetection';

// Test the topic extraction function
export const testTopicExtraction = () => {
  console.log('Testing topic extraction...');
  
  const testCases = [
    'write a blog about dogs',
    'create content on atlassian software',
    'make an article regarding agile methodology',
    'write about cats and dogs',
    'create a post on microsoft products',
    'write a blog post about artificial intelligence and machine learning'
  ];
  
  testCases.forEach((description, index) => {
    const topics = extractTopicsFromTask(description);
    console.log(`Test ${index + 1}: "${description}"`);
    console.log(`  Extracted topics:`, topics);
    console.log('');
  });
};

// Test topic rule matching
export const testTopicRuleMatching = async (businessId: string) => {
  console.log('Testing topic rule matching...');
  
  // This would require actual database data
  // For now, just demonstrate the function signature
  const topics = ['dogs', 'cats'];
  const topicRules = await getTopicRules(businessId, 'test-agent-id', topics);
  console.log(`Found ${topicRules.length} topic rules for topics:`, topics);
};

// Test topic creation
export const testTopicCreation = async (businessId: string) => {
  console.log('Testing topic creation...');
  
  try {
    const topicId = await ensureTopicExists(businessId, 'dogs');
    console.log(`Created/found topic 'dogs' with ID:`, topicId);
    
    const topicId2 = await ensureTopicExists(businessId, 'cats');
    console.log(`Created/found topic 'cats' with ID:`, topicId2);
  } catch (error) {
    console.error('Error testing topic creation:', error);
  }
};

// Run all tests
export const runTopicDetectionTests = async (businessId: string) => {
  console.log('=== Topic Detection Tests ===');
  
  testTopicExtraction();
  await testTopicRuleMatching(businessId);
  await testTopicCreation(businessId);
  
  console.log('=== Tests Complete ===');
}; 