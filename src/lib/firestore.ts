import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  limit,
  serverTimestamp,
  Timestamp,
  setDoc
} from 'firebase/firestore';
import { db } from './firebase';
import type { 
  Business, 
  MarketingFunction, 
  Agent, 
  Rule, 
  Task, 
  Artifact, 
  Log, 
  Metric, 
  Settings 
} from './types';

// Helper function to convert Firestore timestamps to Date objects
const convertTimestamps = (data: Record<string, unknown>): Record<string, unknown> => {
  const converted = { ...data };
  Object.keys(converted).forEach(key => {
    if (converted[key] instanceof Timestamp) {
      converted[key] = (converted[key] as Timestamp).toDate();
    }
  });
  return converted;
};

// Business CRUD operations
export const createBusiness = async (business: Omit<Business, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<string> => {
  const businessData = {
    name: business.name,
    context: business.context,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  if (business.id) {
    // Use the provided ID
    const docRef = doc(db, 'Businesses', business.id);
    await setDoc(docRef, businessData);
    return business.id;
  } else {
    // Generate a new ID
    const docRef = await addDoc(collection(db, 'Businesses'), businessData);
    return docRef.id;
  }
};

export const getBusiness = async (id: string): Promise<Business | null> => {
  const docRef = doc(db, 'Businesses', id);
  const docSnap = await getDoc(docRef);
  
  if (docSnap.exists()) {
    return convertTimestamps({ id: docSnap.id, ...docSnap.data() }) as unknown as Business;
  }
  return null;
};

export const updateBusiness = async (id: string, updates: Partial<Business>): Promise<void> => {
  const docRef = doc(db, 'Businesses', id);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: serverTimestamp()
  });
};

// Marketing Function operations
export const getMarketingFunction = async (): Promise<MarketingFunction | null> => {
  const q = query(collection(db, 'Functions'), where('name', '==', 'marketing'));
  const querySnapshot = await getDocs(q);
  
  if (!querySnapshot.empty) {
    const doc = querySnapshot.docs[0];
    return convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as MarketingFunction;
  }
  return null;
};

// Agent CRUD operations
export const createAgent = async (agent: Omit<Agent, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'Agents'), {
    ...agent,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return docRef.id;
};

export const getAgentsByBusiness = async (businessId: string): Promise<Agent[]> => {
  const q = query(
    collection(db, 'Agents'),
    where('businessId', '==', businessId),
    orderBy('createdAt', 'desc')
  );
  const querySnapshot = await getDocs(q);
  
  return querySnapshot.docs.map(doc => 
    convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Agent
  );
};

export const updateAgent = async (id: string, updates: Partial<Agent>): Promise<void> => {
  const docRef = doc(db, 'Agents', id);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: serverTimestamp()
  });
};

// Rule CRUD operations
export const createRule = async (rule: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'Rules'), {
    ...rule,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return docRef.id;
};

export const getRulesByScope = async (
  businessId: string, 
  scope: Rule['scope'], 
  scopeId?: string
): Promise<Rule[]> => {
  let q = query(
    collection(db, 'Rules'),
    where('businessId', '==', businessId),
    where('scope', '==', scope)
  );
  
  if (scopeId) {
    q = query(q, where(`${scope}Id`, '==', scopeId));
  }
  
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => 
    convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Rule
  );
};

export const updateRule = async (id: string, updates: Partial<Rule>): Promise<void> => {
  const docRef = doc(db, 'Rules', id);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: serverTimestamp()
  });
};

// Conflict detection and resolution
export const detectConflictingRules = async (
  businessId: string,
  newRule: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'>,
  scopeId?: string
): Promise<Rule[]> => {
  // Get existing rules of the same type and scope
  const existingRules = await getRulesByScope(businessId, newRule.scope, scopeId);
  
  // Filter for potential conflicts based on rule type
  const conflictingRules = existingRules.filter(existingRule => {
    // Same type of rule (tone, spelling, style, format, other)
    if (existingRule.type !== newRule.type) return false;
    
    // Different values indicate a potential conflict
    if (existingRule.value !== newRule.value) return true;
    
    // Same value but different scope might also be a conflict
    if (existingRule.scope !== newRule.scope) return true;
    
    return false;
  });
  
  return conflictingRules;
};

export const resolveRuleConflict = async (
  conflictResolution: 'replace' | 'apply-to-task-only' | 'cancel',
  newRule: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'>,
  conflictingRule?: Rule
): Promise<string | null> => {
  try {
    switch (conflictResolution) {
      case 'replace': {
        if (conflictingRule) {
          // Update the existing rule with the new value
          await updateRule(conflictingRule.id, {
            value: newRule.value,
            updatedAt: new Date()
          });
          return conflictingRule.id;
        } else {
          // Create new rule if no specific conflict
          return await createRule(newRule);
        }
      }
        
      case 'apply-to-task-only': {
        // Create a new rule with task scope only
        const taskOnlyRule = {
          ...newRule,
          scope: 'task' as const,
          taskId: newRule.taskId
        };
        return await createRule(taskOnlyRule);
      }
        
      case 'cancel':
        return null;
        
      default:
        throw new Error('Invalid conflict resolution option');
    }
  } catch (error) {
    console.error('Error resolving rule conflict:', error);
    throw error;
  }
};

// Task CRUD operations
export const createTask = async (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'Tasks'), {
    ...task,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return docRef.id;
};

export const getTasksByBusiness = async (businessId: string): Promise<Task[]> => {
  const q = query(
    collection(db, 'Tasks'),
    where('businessId', '==', businessId),
    orderBy('createdAt', 'desc')
  );
  const querySnapshot = await getDocs(q);
  
  return querySnapshot.docs.map(doc => 
    convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Task
  );
};

export const updateTask = async (id: string, updates: Partial<Task>): Promise<void> => {
  const docRef = doc(db, 'Tasks', id);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: serverTimestamp()
  });
};

// Artifact CRUD operations
export const createArtifact = async (artifact: Omit<Artifact, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'Artifacts'), {
    ...artifact,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return docRef.id;
};

export const getArtifactsByBusiness = async (businessId: string, limitCount?: number): Promise<Artifact[]> => {
  let q = query(
    collection(db, 'Artifacts'),
    where('businessId', '==', businessId),
    orderBy('createdAt', 'desc')
  );
  
  if (limitCount) {
    q = query(q, limit(limitCount));
  }
  
  try {
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => 
      convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Artifact
    );
  } catch (error) {
    // If the composite index is not ready, fall back to a simple query
    if (error instanceof Error && error.message.includes('index')) {
      console.warn('Composite index not ready, falling back to simple query');
      const fallbackQuery = query(
        collection(db, 'Artifacts'),
        where('businessId', '==', businessId)
      );
      
      const fallbackSnapshot = await getDocs(fallbackQuery);
      const artifacts = fallbackSnapshot.docs.map(doc => 
        convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Artifact
      );
      
      // Sort client-side as fallback
      return artifacts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limitCount || 10);
    }
    
    throw error;
  }
};

export const searchArtifacts = async (businessId: string, keywords: string[]): Promise<Artifact[]> => {
  // For MVP, we'll use a simple approach. In post-MVP, this could use Algolia
  const q = query(
    collection(db, 'Artifacts'),
    where('businessId', '==', businessId),
    orderBy('createdAt', 'desc')
  );
  
  const querySnapshot = await getDocs(q);
  const artifacts = querySnapshot.docs.map(doc => 
    convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Artifact
  );
  
  // Simple client-side search for MVP
  return artifacts.filter(artifact => 
    keywords.some(keyword => 
      artifact.title.toLowerCase().includes(keyword.toLowerCase()) ||
      artifact.content.toLowerCase().includes(keyword.toLowerCase())
    )
  );
};

export const updateArtifact = async (id: string, updates: Partial<Artifact>): Promise<void> => {
  const docRef = doc(db, 'Artifacts', id);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: serverTimestamp()
  });
};

// Log operations
export const createLog = async (log: Omit<Log, 'id' | 'createdAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'Logs'), {
    ...log,
    createdAt: serverTimestamp()
  });
  return docRef.id;
};

// Helper function to create logs with consistent structure
export const logEvent = async (
  userId: string,
  component: string,
  level: Log['level'],
  message: string,
  details?: Record<string, unknown>
): Promise<void> => {
  try {
    await createLog({
      userId,
      component,
      level,
      message,
      details
    });
  } catch (error) {
    console.error('Failed to create log:', error);
  }
};

// Helper function to create metrics for tracking user actions
export const createUserMetric = async (
  userId: string,
  type: Metric['type'],
  value: number = 1,
  metadata?: Record<string, unknown>
): Promise<void> => {
  try {
    await createMetric({
      userId,
      type,
      value,
      metadata
    });
  } catch (error) {
    console.error('Failed to create metric:', error);
  }
};

export const getLogsByUser = async (userId: string, limitCount: number = 50): Promise<Log[]> => {
  const q = query(
    collection(db, 'Logs'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => 
    convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Log
  );
};

// Metric operations
export const createMetric = async (metric: Omit<Metric, 'id' | 'createdAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'Metrics'), {
    ...metric,
    createdAt: serverTimestamp()
  });
  return docRef.id;
};

export const getMetricsByUser = async (userId: string): Promise<Metric[]> => {
  const q = query(
    collection(db, 'Metrics'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => 
    convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Metric
  );
};

// Settings operations
export const getSettings = async (userId: string): Promise<Settings | null> => {
  const q = query(collection(db, 'Settings'), where('userId', '==', userId));
  const querySnapshot = await getDocs(q);
  
  if (!querySnapshot.empty) {
    const doc = querySnapshot.docs[0];
    return convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Settings;
  }
  return null;
};

export const updateSettings = async (userId: string, updates: Partial<Settings>): Promise<void> => {
  const settings = await getSettings(userId);
  
  if (settings) {
    const docRef = doc(db, 'Settings', settings.id);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
  } else {
    // Create new settings if they don't exist
    await addDoc(collection(db, 'Settings'), {
      userId,
      ...updates,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
}; 