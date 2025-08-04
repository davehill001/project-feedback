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
  setDoc,
  onSnapshot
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
  Settings,
  ArtifactVersion,
  Topic
} from './types';

// Helper function to convert Firestore timestamps to Date objects
const convertTimestamps = (data: Record<string, unknown>): Record<string, unknown> => {
  const converted = { ...data };
  
  const convertValue = (value: unknown): unknown => {
    if (value instanceof Timestamp) {
      return value.toDate();
    } else if (Array.isArray(value)) {
      return value.map(convertValue);
    } else if (value && typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      const convertedObj: Record<string, unknown> = {};
      Object.keys(obj).forEach(key => {
        convertedObj[key] = convertValue(obj[key]);
      });
      return convertedObj;
    }
    return value;
  };
  
  Object.keys(converted).forEach(key => {
    converted[key] = convertValue(converted[key]);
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

export const getAllRulesByBusiness = async (businessId: string): Promise<Rule[]> => {
  // Only log in development
  if (process.env.NODE_ENV === 'development') {
    console.log('Fetching all rules for business:', businessId);
  }
  
  const q = query(
    collection(db, 'Rules'),
    where('businessId', '==', businessId)
  );
  
  const querySnapshot = await getDocs(q);
  
  // Only log in development
  if (process.env.NODE_ENV === 'development') {
    console.log('Query snapshot size:', querySnapshot.size);
    console.log('Query snapshot empty:', querySnapshot.empty);
  }
  
  const rules = querySnapshot.docs.map(doc => {
    const data = doc.data();
    const converted = convertTimestamps({ id: doc.id, ...data });
    
    // Only log in development
    if (process.env.NODE_ENV === 'development') {
      console.log('Raw rule data:', { id: doc.id, ...data });
      console.log('Converted rule data:', converted);
    }
    
    return converted as unknown as Rule;
  });
  
  // Only log in development
  if (process.env.NODE_ENV === 'development') {
    console.log('Found rules in database:', rules.length, 'rules');
    console.log('Rule details:', rules.map(r => ({ id: r.id, type: r.type, scope: r.scope, value: r.value, businessId: r.businessId })));
  }
  
  return rules;
};

export const updateRule = async (id: string, updates: Partial<Rule>): Promise<void> => {
  const docRef = doc(db, 'Rules', id);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: serverTimestamp()
  });
};

export const deleteRule = async (id: string): Promise<void> => {
  const docRef = doc(db, 'Rules', id);
  await deleteDoc(docRef);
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

// New function to get a single artifact by ID
export const getArtifact = async (artifactId: string): Promise<Artifact | null> => {
  const docRef = doc(db, 'Artifacts', artifactId);
  const docSnap = await getDoc(docRef);
  
  if (docSnap.exists()) {
    return convertTimestamps({ id: docSnap.id, ...docSnap.data() }) as unknown as Artifact;
  }
  return null;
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

// Version history functions
export const saveArtifactVersion = async (artifact: Artifact, changeReason?: string): Promise<string> => {
  const version = {
    artifactId: artifact.id,
    content: artifact.content,
    title: artifact.title,
    rulesApplied: artifact.rulesApplied,
    createdAt: new Date(),
    version: Date.now(),
    changeReason,
  };
  
  const docRef = await addDoc(collection(db, 'ArtifactVersions'), version);
  return docRef.id;
};

export const getArtifactVersions = async (artifactId: string): Promise<ArtifactVersion[]> => {
  const q = query(
    collection(db, 'ArtifactVersions'),
    where('artifactId', '==', artifactId),
    orderBy('createdAt', 'desc')
  );
  
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => 
    convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as ArtifactVersion
  );
};

// Real-time listener for artifact updates
export const subscribeToArtifact = (
  artifactId: string, 
  onUpdate: (artifact: Artifact) => void,
  onError?: (error: Error) => void
) => {
  const docRef = doc(db, 'Artifacts', artifactId);
  
  return onSnapshot(
    docRef,
    (doc) => {
      if (doc.exists()) {
        const updatedArtifact = convertTimestamps({ 
          id: doc.id, 
          ...doc.data() 
        }) as unknown as Artifact;
        onUpdate(updatedArtifact);
      }
    },
    (error) => {
      console.error('Error listening to artifact updates:', error);
      onError?.(error);
    }
  );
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

// Enhanced logging function for OpenRouter API calls
export const logOpenRouterCall = async (
  userId: string,
  component: string,
  model: string,
  prompt: string,
  response: string,
  tokensUsed?: number,
  requestTimestamp: Date = new Date(),
  responseTimestamp: Date = new Date()
): Promise<void> => {
  try {
    await createLog({
      userId,
      component,
      level: 'info',
      message: `OpenRouter API call to ${model}`,
      details: {
        model,
        tokensUsed,
        duration: responseTimestamp.getTime() - requestTimestamp.getTime()
      },
      promptDetails: {
        model,
        prompt,
        response,
        tokensUsed,
        requestTimestamp,
        responseTimestamp
      }
    });
  } catch (error) {
    console.error('Failed to create OpenRouter log:', error);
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

// Topic CRUD operations
export const createTopic = async (topic: Omit<Topic, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'Topics'), {
    ...topic,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return docRef.id;
};

export const getTopic = async (id: string): Promise<Topic | null> => {
  const docRef = doc(db, 'Topics', id);
  const docSnap = await getDoc(docRef);
  
  if (docSnap.exists()) {
    return convertTimestamps({ id: docSnap.id, ...docSnap.data() }) as unknown as Topic;
  }
  return null;
};

export const getTopicsByBusiness = async (businessId: string): Promise<Topic[]> => {
  const q = query(
    collection(db, 'Topics'),
    where('businessId', '==', businessId),
    orderBy('name', 'asc')
  );
  
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => 
    convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Topic
  );
};

export const getTopicByName = async (businessId: string, name: string): Promise<Topic | null> => {
  const q = query(
    collection(db, 'Topics'),
    where('businessId', '==', businessId),
    where('name', '==', name.toLowerCase())
  );
  
  const querySnapshot = await getDocs(q);
  
  if (!querySnapshot.empty) {
    const doc = querySnapshot.docs[0];
    return convertTimestamps({ id: doc.id, ...doc.data() }) as unknown as Topic;
  }
  return null;
};

export const updateTopic = async (id: string, updates: Partial<Topic>): Promise<void> => {
  const docRef = doc(db, 'Topics', id);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: serverTimestamp()
  });
};

export const deleteTopic = async (id: string): Promise<void> => {
  const docRef = doc(db, 'Topics', id);
  await deleteDoc(docRef);
}; 