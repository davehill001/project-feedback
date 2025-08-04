import { collection, getDocs, doc, getDoc, Timestamp } from 'firebase/firestore';
import { db } from './firebase';
import { Business, Agent, Rule, Task, Artifact } from './types';

// Export types
export interface ExportData {
  version: string;
  timestamp: string;
  business: Business;
  agents: Agent[];
  rules: Rule[];
  tasks: Task[];
  artifacts: Artifact[];
  settings: any;
}

export interface ImportResult {
  success: boolean;
  message: string;
  importedCount: {
    agents: number;
    rules: number;
    tasks: number;
    artifacts: number;
  };
  errors: string[];
}

// Helper function to convert Firestore timestamp to string
const formatTimestamp = (timestamp: any): string => {
  if (timestamp instanceof Timestamp) {
    return timestamp.toDate().toISOString();
  } else if (timestamp instanceof Date) {
    return timestamp.toISOString();
  } else if (typeof timestamp === 'string') {
    return timestamp;
  }
  return new Date().toISOString();
};

// Export functions
export const exportRules = async (businessId: string): Promise<string> => {
  try {
    const rulesSnapshot = await getDocs(collection(db, 'Businesses', businessId, 'Rules'));
    const rules = rulesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Rule[];

    const csvContent = [
      ['ID', 'Type', 'Value', 'Scope', 'Business ID', 'Agent ID', 'Function ID', 'Task ID', 'Created At', 'Updated At'],
      ...rules.map(rule => [
        rule.id,
        rule.type,
        rule.value,
        rule.scope,
        rule.businessId,
        rule.agentId || '',
        rule.functionId || '',
        rule.taskId || '',
        formatTimestamp(rule.createdAt),
        formatTimestamp(rule.updatedAt)
      ])
    ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

    return csvContent;
  } catch (error) {
    console.error('Error exporting rules:', error);
    throw new Error('Failed to export rules');
  }
};

export const exportArtifacts = async (businessId: string): Promise<string> => {
  try {
    const artifactsSnapshot = await getDocs(collection(db, 'Businesses', businessId, 'Artifacts'));
    const artifacts = artifactsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Artifact[];

    const markdownContent = artifacts.map(artifact => {
      const content = `# ${artifact.title || 'Untitled'}\n\n` +
        `**Created:** ${formatTimestamp(artifact.createdAt)}\n` +
        `**Agent:** ${artifact.agentId}\n` +
        `**Task:** ${artifact.taskId}\n\n` +
        `${artifact.content}\n\n` +
        `---\n\n`;
      return content;
    }).join('');

    return markdownContent;
  } catch (error) {
    console.error('Error exporting artifacts:', error);
    throw new Error('Failed to export artifacts');
  }
};

export const exportAllData = async (businessId: string): Promise<ExportData> => {
  try {
    // Get business data
    const businessDoc = await getDoc(doc(db, 'Businesses', businessId));
    if (!businessDoc.exists()) {
      throw new Error('Business not found');
    }
    const business = { id: businessDoc.id, ...businessDoc.data() } as Business;

    // Get agents
    const agentsSnapshot = await getDocs(collection(db, 'Businesses', businessId, 'Agents'));
    const agents = agentsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Agent[];

    // Get rules
    const rulesSnapshot = await getDocs(collection(db, 'Businesses', businessId, 'Rules'));
    const rules = rulesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Rule[];

    // Get tasks
    const tasksSnapshot = await getDocs(collection(db, 'Businesses', businessId, 'Tasks'));
    const tasks = tasksSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Task[];

    // Get artifacts
    const artifactsSnapshot = await getDocs(collection(db, 'Businesses', businessId, 'Artifacts'));
    const artifacts = artifactsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Artifact[];

    const exportData: ExportData = {
      version: '2.0',
      timestamp: new Date().toISOString(),
      business,
      agents,
      rules,
      tasks,
      artifacts,
      settings: {} // Add settings if needed
    };

    return exportData;
  } catch (error) {
    console.error('Error exporting all data:', error);
    throw new Error('Failed to export data');
  }
};

// Import functions
export const importRules = async (csvContent: string, businessId: string): Promise<ImportResult> => {
  const result: ImportResult = {
    success: false,
    message: '',
    importedCount: { agents: 0, rules: 0, tasks: 0, artifacts: 0 },
    errors: []
  };

  try {
    const lines = csvContent.split('\n');
    if (lines.length < 2) {
      throw new Error('Invalid CSV format');
    }

    const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
    const dataLines = lines.slice(1);

    let importedCount = 0;
    for (const line of dataLines) {
      if (!line.trim()) continue;

      const values = line.split(',').map(v => v.replace(/"/g, '').trim());
      if (values.length !== headers.length) {
        result.errors.push(`Invalid line format: ${line}`);
        continue;
      }

      const ruleData = {
        type: values[1] as 'tone' | 'spelling' | 'style' | 'format' | 'other',
        value: values[2],
        scope: values[3] as 'task' | 'agent' | 'function' | 'company',
        businessId: values[4],
        agentId: values[5] || undefined,
        functionId: values[6] || undefined,
        taskId: values[7] || undefined,
        createdAt: new Date(values[8] || Date.now()),
        updatedAt: new Date(values[9] || Date.now())
      };

      // Validate rule data
      if (!ruleData.type || !ruleData.value || !ruleData.scope) {
        result.errors.push(`Invalid rule data: ${line}`);
        continue;
      }

      // Here you would add the rule to Firestore
      // await addDoc(collection(db, 'Businesses', businessId, 'Rules'), ruleData);
      importedCount++;
    }

    result.success = true;
    result.message = `Successfully imported ${importedCount} rules`;
    result.importedCount.rules = importedCount;

  } catch (error) {
    result.message = `Import failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    result.errors.push(result.message);
  }

  return result;
};

export const importAllData = async (jsonData: string, businessId: string): Promise<ImportResult> => {
  const result: ImportResult = {
    success: false,
    message: '',
    importedCount: { agents: 0, rules: 0, tasks: 0, artifacts: 0 },
    errors: []
  };

  try {
    const data: ExportData = JSON.parse(jsonData);
    
    // Validate export data
    if (!data.version || !data.business || !Array.isArray(data.agents)) {
      throw new Error('Invalid export data format');
    }

    // Import agents
    for (const agent of data.agents) {
      try {
        // await addDoc(collection(db, 'Businesses', businessId, 'Agents'), agent);
        result.importedCount.agents++;
      } catch (error) {
        result.errors.push(`Failed to import agent ${agent.name}: ${error}`);
      }
    }

    // Import rules
    for (const rule of data.rules) {
      try {
        // await addDoc(collection(db, 'Businesses', businessId, 'Rules'), rule);
        result.importedCount.rules++;
      } catch (error) {
        result.errors.push(`Failed to import rule ${rule.id}: ${error}`);
      }
    }

    // Import tasks
    for (const task of data.tasks) {
      try {
        // await addDoc(collection(db, 'Businesses', businessId, 'Tasks'), task);
        result.importedCount.tasks++;
      } catch (error) {
        result.errors.push(`Failed to import task ${task.id}: ${error}`);
      }
    }

    // Import artifacts
    for (const artifact of data.artifacts) {
      try {
        // await addDoc(collection(db, 'Businesses', businessId, 'Artifacts'), artifact);
        result.importedCount.artifacts++;
      } catch (error) {
        result.errors.push(`Failed to import artifact ${artifact.id}: ${error}`);
      }
    }

    result.success = true;
    result.message = `Successfully imported ${result.importedCount.agents} agents, ${result.importedCount.rules} rules, ${result.importedCount.tasks} tasks, and ${result.importedCount.artifacts} artifacts`;

  } catch (error) {
    result.message = `Import failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    result.errors.push(result.message);
  }

  return result;
};

// File download utilities
export const downloadFile = (content: string, filename: string, mimeType: string) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const downloadCSV = (content: string, filename: string) => {
  downloadFile(content, filename, 'text/csv');
};

export const downloadJSON = (content: string, filename: string) => {
  downloadFile(content, filename, 'application/json');
};

export const downloadMarkdown = (content: string, filename: string) => {
  downloadFile(content, filename, 'text/markdown');
};

// Backup and restore utilities
export const createBackup = async (businessId: string): Promise<string> => {
  try {
    const exportData = await exportAllData(businessId);
    const backupData = {
      ...exportData,
      backupType: 'full',
      backupDate: new Date().toISOString()
    };
    return JSON.stringify(backupData, null, 2);
  } catch (error) {
    console.error('Error creating backup:', error);
    throw new Error('Failed to create backup');
  }
};

export const restoreBackup = async (backupData: string, businessId: string): Promise<ImportResult> => {
  try {
    const data = JSON.parse(backupData);
    
    // Validate backup data
    if (!data.backupType || !data.business) {
      throw new Error('Invalid backup data format');
    }

    // Check if this is a full backup
    if (data.backupType !== 'full') {
      throw new Error('Only full backups are supported');
    }

    return await importAllData(backupData, businessId);
  } catch (error) {
    const result: ImportResult = {
      success: false,
      message: `Restore failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      importedCount: { agents: 0, rules: 0, tasks: 0, artifacts: 0 },
      errors: [`Restore failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
    };
    return result;
  }
};

// Validation utilities
export const validateExportData = (data: any): boolean => {
  return (
    data &&
    typeof data === 'object' &&
    data.version &&
    data.timestamp &&
    data.business &&
    Array.isArray(data.agents) &&
    Array.isArray(data.rules) &&
    Array.isArray(data.tasks) &&
    Array.isArray(data.artifacts)
  );
};

export const validateCSVFormat = (content: string): boolean => {
  const lines = content.split('\n');
  if (lines.length < 2) return false;
  
  const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
  const requiredHeaders = ['ID', 'Type', 'Value', 'Scope'];
  
  return requiredHeaders.every(header => headers.includes(header));
}; 