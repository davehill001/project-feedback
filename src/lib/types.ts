// Firestore Collection Types

export interface Business {
  id: string;
  name: string;
  context: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingFunction {
  id: string;
  name: string;
  rules: Rule[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  businessId: string;
  functionId: string;
  rules: Rule[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Rule {
  id: string;
  type: 'tone' | 'spelling' | 'style' | 'format' | 'structure' | 'other';
  value: string;
  instruction?: string; // Enhanced instruction for better AI guidance
  intent?: 'positive' | 'negative' | 'clarification' | 'preference';
  examples?: string[]; // Specific examples if provided
  scope: 'task' | 'agent' | 'function' | 'company' | 'topic';
  businessId: string;
  agentId?: string;
  functionId?: string;
  taskId?: string;
  topicId?: string; // New field for topic rules
  createdAt: Date;
  updatedAt: Date;
}

export interface Topic {
  id: string;
  name: string; // e.g., "dogs", "atlassian", "agile"
  businessId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  businessId: string;
  agentId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

export interface Artifact {
  id: string;
  title: string;
  content: string;
  taskId: string;
  businessId: string;
  agentId: string;
  status: 'preview' | 'finalized';
  rulesApplied: Rule[];
  createdAt: Date;
  updatedAt: Date;
  version?: number;
  lastRegeneratedAt?: Date;
  regenerationCount?: number;
}

export interface Log {
  id: string;
  userId: string;
  component: string;
  level: 'info' | 'warning' | 'error';
  message: string;
  details?: Record<string, unknown>;
  createdAt: Date;
  // Enhanced fields for OpenRouter logging
  promptDetails?: {
    model: string;
    prompt: string;
    response: string;
    tokensUsed?: number;
    requestTimestamp: Date;
    responseTimestamp: Date;
  };
}

export interface Metric {
  id: string;
  userId: string;
  type: 'task' | 'feedback' | 'artifact' | 'onboarding' | 'login';
  value: number;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface Settings {
  id: string;
  userId: string;
  openRouterApiKey: string;
  createdAt: Date;
  updatedAt: Date;
}

// Version history types
export interface ArtifactVersion {
  id: string;
  artifactId: string;
  content: string;
  title: string;
  rulesApplied: Rule[];
  createdAt: Date;
  version: number;
  changeReason?: string;
}

// API Response Types
export interface OnboardingStep {
  step: number;
  title: string;
  description: string;
  fields: OnboardingField[];
}

export interface OnboardingField {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'select';
  placeholder: string;
  required: boolean;
  options?: string[];
}

export interface FeedbackParseResult {
  type: string;
  value: string;
  intent: 'positive' | 'negative' | 'clarification' | 'preference';
  instruction: string; // The complete instruction for the AI
  examples?: string[]; // Specific examples if provided
  scope: 'task' | 'agent' | 'function' | 'company' | 'topic';
}

// Conflict resolution types
export interface RuleConflict {
  existingRule: Rule;
  newRule: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'>;
  conflictType: 'same-type-different-value' | 'same-value-different-scope' | 'scope-overlap';
}

export type ConflictResolution = 'replace' | 'apply-to-task-only' | 'cancel';

export type RuleScope = 'task' | 'agent' | 'function' | 'company' | 'topic';

// Enhanced feedback message types
export interface FeedbackMessage {
  id: string;
  type: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  parsedRule?: {
    type: string;
    value: string;
    intent: 'positive' | 'negative' | 'clarification' | 'preference';
    instruction: string;
    examples?: string[];
    scope: RuleScope;
  };
  conflicts?: RuleConflict[];
  scopeSelection?: RuleScope;
  conflictResolution?: ConflictResolution;
}

// UI Types
export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'default' | 'success' | 'error' | 'warning';
  action?: {
    label: string;
    onClick: () => void;
  };
} 