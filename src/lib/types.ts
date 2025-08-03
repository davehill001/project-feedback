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
  type: 'tone' | 'spelling' | 'style' | 'format' | 'other';
  value: string;
  scope: 'task' | 'agent' | 'function' | 'company';
  businessId: string;
  agentId?: string;
  functionId?: string;
  taskId?: string;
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
}

export interface Log {
  id: string;
  userId: string;
  component: string;
  level: 'info' | 'warning' | 'error';
  message: string;
  details?: Record<string, unknown>;
  createdAt: Date;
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
  scope: 'task' | 'agent' | 'function' | 'company';
  confidence: number;
}

// Conflict resolution types
export interface RuleConflict {
  existingRule: Rule;
  newRule: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'>;
  conflictType: 'same-type-different-value' | 'same-value-different-scope' | 'scope-overlap';
}

export type ConflictResolution = 'replace' | 'apply-to-task-only' | 'cancel';

export type RuleScope = 'task' | 'agent' | 'function' | 'company';

// Enhanced feedback message types
export interface FeedbackMessage {
  id: string;
  type: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  parsedRule?: {
    type: string;
    value: string;
    scope: RuleScope;
    confidence: number;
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