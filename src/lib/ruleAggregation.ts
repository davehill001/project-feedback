import { Rule, RuleConflict } from './types';
import { getRulesByScope } from './firestore';

export interface AggregatedRulesResult {
  rules: Rule[];
  conflicts: AggregatedRuleConflict[];
  appliedRules: Rule[];
}

export interface AggregatedRuleConflict {
  ruleType: string;
  rules: Rule[];
  resolution: 'highest-scope-wins' | 'user-choice' | 'manual-resolution';
  message: string;
}

/**
 * Get aggregated rules from all scopes following the hierarchy:
 * task > agent > function > company
 */
export const getAggregatedRules = async (
  businessId: string, 
  agentId: string, 
  taskId?: string
): Promise<AggregatedRulesResult> => {
  const allRules: Rule[] = [];
  const conflicts: AggregatedRuleConflict[] = [];
  
  try {
    // Get all rules for the business to avoid timing issues with newly created rules
    const { getAllRulesByBusiness } = await import('./firestore');
    const businessRules = await getAllRulesByBusiness(businessId);
    
    console.log('All business rules:', businessRules.length, 'rules');
    console.log('Rule details:', businessRules.map(r => ({ id: r.id, type: r.type, scope: r.scope, value: r.value, agentId: r.agentId, taskId: r.taskId })));
    
    // Filter rules by scope locally
    const companyRules = businessRules.filter(rule => rule.scope === 'company');
    const functionRules = businessRules.filter(rule => rule.scope === 'function');
    const agentRules = businessRules.filter(rule => rule.scope === 'agent' && rule.agentId === agentId);
    const taskRules = taskId ? businessRules.filter(rule => rule.scope === 'task' && rule.taskId === taskId) : [];
    
    console.log('Filtered rules by scope:', {
      company: companyRules.length,
      function: functionRules.length,
      agent: agentRules.length,
      task: taskRules.length
    });
    
    // Combine all rules
    allRules.push(...companyRules, ...functionRules, ...agentRules, ...taskRules);
    
    // Resolve conflicts by scope priority
    const { appliedRules, detectedConflicts } = resolveRuleConflicts(allRules);
    
    console.log('Final applied rules:', appliedRules.length, 'rules');
    console.log('Applied rule details:', appliedRules.map(r => ({ type: r.type, scope: r.scope, value: r.value })));
    
    return {
      rules: allRules,
      conflicts: detectedConflicts,
      appliedRules
    };
  } catch (error) {
    console.error('Error aggregating rules:', error);
    // Return empty result on error
    return {
      rules: [],
      conflicts: [],
      appliedRules: []
    };
  }
};

/**
 * Resolve rule conflicts by scope priority
 * Higher priority scopes override lower priority ones
 */
const resolveRuleConflicts = (rules: Rule[]): { appliedRules: Rule[], detectedConflicts: AggregatedRuleConflict[] } => {
  const ruleMap = new Map<string, Rule>();
  const conflicts: AggregatedRuleConflict[] = [];
  
  // Define scope priority (higher index = higher priority)
  const scopePriority = ['company', 'function', 'agent', 'task'];
  
  // Process rules in priority order
  scopePriority.forEach(scope => {
    const scopeRules = rules.filter(rule => rule.scope === scope);
    
    scopeRules.forEach(rule => {
      const key = rule.type; // Use type as key for conflict detection
      
      if (ruleMap.has(key)) {
        const existingRule = ruleMap.get(key)!;
        
        // Check if there's a conflict (different values)
        if (existingRule.value !== rule.value) {
          conflicts.push({
            ruleType: rule.type,
            rules: [existingRule, rule],
            resolution: 'highest-scope-wins',
            message: `${rule.type} rule conflict: "${existingRule.value}" (${existingRule.scope}) vs "${rule.value}" (${rule.scope}) - using "${rule.value}"`
          });
        }
      }
      
      // Always update with the rule from higher priority scope
      ruleMap.set(key, rule);
    });
  });
  
  return {
    appliedRules: Array.from(ruleMap.values()),
    detectedConflicts: conflicts
  };
};

/**
 * Validate a rule structure
 */
export const validateRule = (rule: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'>): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];
  
  // Check required fields
  if (!rule.type) errors.push('Rule type is required');
  if (!rule.value) errors.push('Rule value is required');
  if (!rule.scope) errors.push('Rule scope is required');
  if (!rule.businessId) errors.push('Business ID is required');
  
  // Validate scope-specific requirements
  if (rule.scope === 'agent' && !rule.agentId) {
    errors.push('Agent ID is required for agent-scoped rules');
  }
  if (rule.scope === 'task' && !rule.taskId) {
    errors.push('Task ID is required for task-scoped rules');
  }
  if (rule.scope === 'function' && !rule.functionId) {
    errors.push('Function ID is required for function-scoped rules');
  }
  
  // Validate rule types
  const validTypes = ['tone', 'spelling', 'style', 'format', 'other'];
  if (!validTypes.includes(rule.type)) {
    errors.push(`Invalid rule type. Must be one of: ${validTypes.join(', ')}`);
  }
  
  // Validate rule scopes
  const validScopes = ['task', 'agent', 'function', 'company'];
  if (!validScopes.includes(rule.scope)) {
    errors.push(`Invalid rule scope. Must be one of: ${validScopes.join(', ')}`);
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Convert rules to strings for AI generation
 */
export const rulesToStrings = (rules: Rule[]): string[] => {
  return rules.map(rule => `${rule.type}: ${rule.value}`);
};

/**
 * Get a human-readable summary of applied rules
 */
export const getRulesSummary = (rules: Rule[]): string => {
  if (rules.length === 0) return 'No rules applied';
  
  const ruleGroups = rules.reduce((acc, rule) => {
    if (!acc[rule.type]) acc[rule.type] = [];
    acc[rule.type].push(rule.value);
    return acc;
  }, {} as Record<string, string[]>);
  
  const summaries = Object.entries(ruleGroups).map(([type, values]) => {
    const uniqueValues = [...new Set(values)];
    return `${type}: ${uniqueValues.join(', ')}`;
  });
  
  return summaries.join('; ');
};

/**
 * Detect potential conflicts before applying new rules
 */
export const detectPotentialConflicts = async (
  businessId: string,
  newRule: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'>,
  agentId: string,
  taskId?: string
): Promise<AggregatedRuleConflict[]> => {
  const { rules } = await getAggregatedRules(businessId, agentId, taskId);
  const conflicts: AggregatedRuleConflict[] = [];
  
  // Find existing rules of the same type
  const existingRules = rules.filter(rule => rule.type === newRule.type);
  
  existingRules.forEach(existingRule => {
    // Check for value conflicts
    if (existingRule.value !== newRule.value) {
      conflicts.push({
        ruleType: newRule.type,
        rules: [existingRule, newRule as Rule],
        resolution: 'highest-scope-wins',
        message: `${newRule.type} rule conflict: "${existingRule.value}" (${existingRule.scope}) vs "${newRule.value}" (${newRule.scope})`
      });
    }
  });
  
  return conflicts;
}; 