import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { useDebounce } from '@/hooks/useDebounce';
import { 
  createRule, 
  updateArtifact, 
  logEvent, 
  createUserMetric,
  saveArtifactVersion 
} from '@/lib/firestore';
import { 
  parseFeedback, 
  generateClarificationPrompt, 
  generateContent
} from '@/lib/openrouter';
import { getAggregatedRules, rulesToStrings, getRulesSummary } from '@/lib/ruleAggregation';
import { 
  Artifact, 
  Rule, 
  FeedbackMessage, 
  RuleScope, 
  ConflictResolution,
  RuleConflict 
} from '@/lib/types';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Send, MessageCircle, RefreshCw, X, ChevronDown, ChevronUp } from 'lucide-react';
import { ScopeSelection } from './ScopeSelection';

const feedbackSchema = z.object({
  message: z.string().min(1, 'Please enter your feedback').max(500, 'Feedback is too long'),
});

type FeedbackForm = z.infer<typeof feedbackSchema>;

interface FeedbackChatProps {
  artifact: Artifact;
  onClose: () => void;
  onRegenerate: (artifactId: string) => void;
  isIntegrated?: boolean; // New prop for integrated mode
  isMobile?: boolean; // New prop for mobile layout
  isCollapsed?: boolean; // New prop for collapsed state
  onToggleCollapse?: () => void; // New prop for collapse toggle
}

const FeedbackChat: React.FC<FeedbackChatProps> = React.memo(({ 
  artifact, 
  onClose, 
  onRegenerate,
  isIntegrated = false,
  isMobile = false,
  isCollapsed = false,
  onToggleCollapse
}) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<FeedbackMessage[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [appliedRules, setAppliedRules] = useState<string>('');
  const [ruleConflicts, setRuleConflicts] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Debounce artifact properties to prevent rapid API calls
  const debouncedBusinessId = useDebounce(artifact?.businessId, 500);
  const debouncedAgentId = useDebounce(artifact?.agentId, 500);
  const debouncedTaskId = useDebounce(artifact?.taskId, 500);
  const debouncedArtifactId = useDebounce(artifact?.id, 500);

  // Memoize artifact properties to prevent unnecessary re-renders
  const artifactKey = useMemo(() => {
    return `${artifact?.businessId}-${artifact?.agentId}-${artifact?.taskId}`;
  }, [artifact?.businessId, artifact?.agentId, artifact?.taskId]);

  // Check if component should be active (not collapsed and visible)
  const isComponentActive = !isCollapsed && artifact;

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch
  } = useForm<FeedbackForm>({
    resolver: zodResolver(feedbackSchema)
  });

  const message = watch('message');

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    const scrollToBottom = () => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    };

    scrollToBottom();
  }, [messages]);

  // Load applied rules when artifact changes
  useEffect(() => {
    let isMounted = true;
    
    const loadAppliedRules = async () => {
      if (!user || !debouncedBusinessId || !debouncedAgentId || !isComponentActive) return;
      
      try {
        const { appliedRules, conflicts } = await getAggregatedRules(
          debouncedBusinessId, 
          debouncedAgentId, 
          debouncedTaskId,
          null // No task description available for display rules
        );
        
        // Only update state if component is still mounted
        if (isMounted) {
          // Update applied rules summary
          setAppliedRules(getRulesSummary(appliedRules));
          
          // Update conflict messages
          const conflictMessages = conflicts.map(conflict => conflict.message);
          setRuleConflicts(conflictMessages);
        }
        
      } catch (error) {
        if (isMounted) {
          console.error('Error loading applied rules:', error);
          setAppliedRules('Error loading rules');
          setRuleConflicts([]);
        }
      }
    };

    // Only load rules if we have the necessary artifact properties and component is active
    if (debouncedBusinessId && debouncedAgentId && isComponentActive) {
      loadAppliedRules();
    }
    
    // Cleanup function
    return () => {
      isMounted = false;
    };
  }, [user, debouncedBusinessId, debouncedAgentId, debouncedTaskId, isComponentActive, artifactKey]); // Use debounced values and component state

  // Initialize chat with welcome message
  useEffect(() => {
    if (messages.length === 0 && debouncedArtifactId) {
      initializeNewChat();
    }
  }, [debouncedArtifactId]); // Use debounced artifact ID

  const initializeNewChat = () => {
    // Try to load existing chat session first
    const savedChat = localStorage.getItem(`feedback-chat-${artifact.id}`);
    
    if (savedChat) {
      try {
        const parsedMessages = JSON.parse(savedChat);
        if (Array.isArray(parsedMessages) && parsedMessages.length > 0) {
          console.log('Loading saved chat session with', parsedMessages.length, 'messages');
          setMessages(parsedMessages);
          return;
        }
      } catch (error) {
        console.error('Error loading saved chat session:', error);
        localStorage.removeItem(`feedback-chat-${artifact.id}`);
      }
    }
    
    // If no saved chat or error loading, create new welcome message
    const welcomeMessage: FeedbackMessage = {
      id: Date.now().toString(),
      type: 'assistant',
      content: `Hi! I'm here to help you improve this content. You can provide feedback like:
• "Make the tone more friendly"
• "Use Australian spelling"
• "Make it shorter and more concise"
• "Add more examples"

What would you like to change?`,
      timestamp: new Date(),
    };
    setMessages([welcomeMessage]);
  };

  const saveChatSession = (updatedMessages: FeedbackMessage[]) => {
    try {
      // Save chat session to localStorage for persistence
      const chatKey = `feedback-chat-${artifact.id}`;
      localStorage.setItem(chatKey, JSON.stringify(updatedMessages));
      console.log('Saved chat session with', updatedMessages.length, 'messages');
    } catch (error) {
      console.error('Error saving chat session:', error);
      // If localStorage is full or unavailable, try to clear old sessions
      try {
        const keys = Object.keys(localStorage);
        const feedbackKeys = keys.filter(key => key.startsWith('feedback-chat-'));
        if (feedbackKeys.length > 10) {
          // Remove oldest sessions
          feedbackKeys.slice(0, 5).forEach(key => localStorage.removeItem(key));
          // Try saving again
          localStorage.setItem(`feedback-chat-${artifact.id}`, JSON.stringify(updatedMessages));
        }
      } catch (clearError) {
        console.error('Error clearing old chat sessions:', clearError);
      }
    }
  };

  const clearChatSession = () => {
    localStorage.removeItem(`feedback-chat-${artifact.id}`);
  };

  const addMessage = (message: Omit<FeedbackMessage, 'id' | 'timestamp'>) => {
    const newMessage: FeedbackMessage = {
      ...message,
      id: Date.now().toString(),
      timestamp: new Date(),
    };
    
    const updatedMessages = [...messages, newMessage];
    setMessages(updatedMessages);
    
    // Save chat session with a small delay to ensure state is updated
    setTimeout(() => {
      saveChatSession(updatedMessages);
    }, 100);
  };

  const handleStartNewChat = () => {
    setMessages([]);
    clearChatSession();
    initializeNewChat();
  };

  const detectConflicts = async (parsedRule: FeedbackMessage['parsedRule']) => {
    if (!parsedRule || !user) return [];
    
    try {
      // Create a temporary rule object for conflict detection
      const tempRule: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'> = {
        type: parsedRule.type as Rule['type'],
        value: parsedRule.value,
        scope: parsedRule.scope,
        businessId: artifact.businessId,
        agentId: artifact.agentId,
        taskId: artifact.taskId,
      };
      
      // Use the existing conflict detection from firestore
      const { detectConflictingRules } = await import('@/lib/firestore');
      const conflictingRules = await detectConflictingRules(artifact.businessId, tempRule, artifact.taskId);
      
      // Convert to RuleConflict format
      return conflictingRules.map(existingRule => ({
        existingRule,
        newRule: tempRule,
        conflictType: existingRule.value !== tempRule.value ? 'same-type-different-value' as const : 'same-value-different-scope' as const
      }));
    } catch (error) {
      console.error('Error detecting conflicts:', error);
      return [];
    }
  };

  const handleFeedbackSubmit = async (data: FeedbackForm) => {
    if (!user) {
      toast({
        title: 'Error',
        description: 'Please log in to provide feedback.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // Add user message
      addMessage({
        type: 'user',
        content: data.message,
      });

      // Log feedback submission
      await logEvent(user.uid, 'FeedbackChat', 'info', 'Feedback submitted', {
        artifactId: artifact.id,
        feedbackLength: data.message.length,
      });

      // Parse feedback using AI
      const conversationHistory = messages.map(msg => ({
        role: msg.type as 'user' | 'assistant' | 'system',
        content: msg.content
      }));

      console.log('Processing feedback:', data.message);
      console.log('Conversation history length:', conversationHistory.length);

      const parsedResult = await parseFeedback(data.message, conversationHistory, user.uid);
      console.log('Parsed result:', parsedResult);

      // Check if feedback needs clarification
      const clarificationPrompt = await generateClarificationPrompt(data.message, conversationHistory, user.uid);
      console.log('Clarification prompt:', clarificationPrompt);

      if (clarificationPrompt !== 'CLEAR' && clarificationPrompt.trim() !== 'CLEAR') {
        console.log('Adding clarification message');
        // Add clarification message
        addMessage({
          type: 'assistant',
          content: clarificationPrompt,
        });
      } else {
        console.log('Processing clear feedback');
        
        // Extract topics from feedback for better scope guessing
        const { extractTopicsFromTask } = await import('@/lib/topicDetection');
        const extractedTopics = extractTopicsFromTask(data.message);
        console.log('Extracted topics from feedback:', extractedTopics);
        
        // Create parsed rule object
        const parsedRule = {
          type: parsedResult.type,
          value: parsedResult.value,
          scope: parsedResult.scope,
          confidence: parsedResult.confidence,
        };

        // If topics were detected and scope is not already topic, suggest topic scope
        if (extractedTopics.length > 0 && parsedResult.scope !== 'topic') {
          parsedRule.scope = 'topic';
          setSelectedTopic(extractedTopics[0]); // Set the first detected topic
        }

        // Detect conflicts
        const conflicts = await detectConflicts(parsedRule);
        console.log('Detected conflicts:', conflicts.length);

        // Create scope-specific message
        let scopeMessage = `${parsedResult.scope} level content`;
        if (parsedRule.scope === 'topic' && extractedTopics.length > 0) {
          scopeMessage = `content about ${extractedTopics[0]}`;
        }

        // Add assistant message with parsed rule
        addMessage({
          type: 'assistant',
          content: `I understand you want to change the ${parsedResult.type} to "${parsedResult.value}". This will apply to ${scopeMessage}.`,
          parsedRule,
          conflicts: conflicts.length > 0 ? conflicts : undefined,
        });

        // Log rule parsing
        await logEvent(user.uid, 'FeedbackChat', 'info', 'Feedback parsed to rule', {
          artifactId: artifact.id,
          ruleType: parsedResult.type,
          ruleValue: parsedResult.value,
          ruleScope: parsedRule.scope,
          confidence: parsedResult.confidence,
          conflicts: conflicts.length,
          extractedTopics,
        });
      }

      // Create feedback metric
      await createUserMetric(user.uid, 'feedback', 1, {
        artifactId: artifact.id,
        feedbackLength: data.message.length,
      });

    } catch (error) {
      console.error('Error processing feedback:', error);
      
      addMessage({
        type: 'assistant',
        content: 'Sorry, I had trouble understanding your feedback. Could you please rephrase it?',
      });

      toast({
        title: 'Error',
        description: 'Failed to process feedback. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
      reset();
    }
  };

  const handleScopeSelection = (scope: RuleScope) => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.parsedRule) {
      const updatedMessage: FeedbackMessage = {
        ...lastMessage,
        scopeSelection: scope,
        parsedRule: {
          ...lastMessage.parsedRule,
          scope,
        },
      };
      
      setMessages(prev => prev.map((msg, index) => 
        index === prev.length - 1 ? updatedMessage : msg
      ));
    }
  };

  const handleTopicChange = (topic: string) => {
    setSelectedTopic(topic);
  };

  const handleConflictResolution = async (resolution: ConflictResolution) => {
    const lastMessage = messages[messages.length - 1];
    if (!lastMessage || !lastMessage.parsedRule) return;

    try {
      const updatedMessage: FeedbackMessage = {
        ...lastMessage,
        conflictResolution: resolution,
      };
      
      setMessages(prev => prev.map((msg, index) => 
        index === prev.length - 1 ? updatedMessage : msg
      ));

      // Apply the rule based on resolution
      await handleApplyRule(updatedMessage);
    } catch (error) {
      console.error('Error resolving conflict:', error);
      toast({
        title: 'Error',
        description: 'Failed to resolve rule conflict. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleApplyRule = async (message: FeedbackMessage) => {
    if (!message.parsedRule || !user) return;

    try {
      // Create the rule
      const ruleData: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'> = {
        type: message.parsedRule.type as Rule['type'],
        value: message.parsedRule.value,
        scope: message.scopeSelection || message.parsedRule.scope,
        businessId: artifact.businessId,
        agentId: artifact.agentId,
        taskId: artifact.taskId,
      };

      // Handle topic scope
      if (ruleData.scope === 'topic' && selectedTopic) {
        const { ensureTopicExists } = await import('@/lib/topicDetection');
        const topicId = await ensureTopicExists(artifact.businessId, selectedTopic);
        ruleData.topicId = topicId;
      }

      // Handle conflict resolution
      if (message.conflictResolution === 'apply-to-task-only') {
        ruleData.scope = 'task';
        ruleData.taskId = artifact.taskId;
      }

      const ruleId = await createRule(ruleData);

      // Add success message
      const scopeLabel = ruleData.scope === 'topic' && selectedTopic 
        ? `topic (${selectedTopic})` 
        : ruleData.scope;
      addMessage({
        type: 'assistant',
        content: `✅ Rule applied: ${message.parsedRule.type} = "${message.parsedRule.value}" (${scopeLabel} level)`,
      });

      // Log rule creation
      await logEvent(user.uid, 'FeedbackChat', 'info', 'Rule created', {
        artifactId: artifact.id,
        ruleId,
        ruleType: ruleData.type,
        ruleValue: ruleData.value,
        ruleScope: ruleData.scope,
        topicId: ruleData.topicId,
      });

      // Show regeneration prompt
      addMessage({
        type: 'assistant',
        content: 'Would you like me to regenerate the content with this new rule applied?',
      });

    } catch (error) {
      console.error('Error applying rule:', error);
      
      addMessage({
        type: 'assistant',
        content: '❌ Sorry, I had trouble applying that rule. Please try again.',
      });

      toast({
        title: 'Error',
        description: 'Failed to apply rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleKeepRule = async (message: FeedbackMessage) => {
    if (!message.parsedRule || !user) return;

    try {
      // Create the rule
      const ruleData: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'> = {
        type: message.parsedRule.type as Rule['type'],
        value: message.parsedRule.value,
        scope: message.scopeSelection || message.parsedRule.scope,
        businessId: artifact.businessId,
        agentId: artifact.agentId,
        taskId: artifact.taskId,
      };

      // Handle topic scope
      if (ruleData.scope === 'topic' && selectedTopic) {
        const { ensureTopicExists } = await import('@/lib/topicDetection');
        const topicId = await ensureTopicExists(artifact.businessId, selectedTopic);
        ruleData.topicId = topicId;
      }

      const ruleId = await createRule(ruleData);

      // Add success message
      const scopeLabel = ruleData.scope === 'topic' && selectedTopic 
        ? `topic (${selectedTopic})` 
        : ruleData.scope;
      addMessage({
        type: 'assistant',
        content: `✅ Rule saved: ${message.parsedRule.type} = "${message.parsedRule.value}" (${scopeLabel} level)`,
      });

      // Log rule creation
      await logEvent(user.uid, 'FeedbackChat', 'info', 'Rule created', {
        artifactId: artifact.id,
        ruleId,
        ruleType: ruleData.type,
        ruleValue: ruleData.value,
        ruleScope: ruleData.scope,
        topicId: ruleData.topicId,
      });

    } catch (error) {
      console.error('Error keeping rule:', error);
      
      addMessage({
        type: 'assistant',
        content: '❌ Sorry, I had trouble saving that rule. Please try again.',
      });

      toast({
        title: 'Error',
        description: 'Failed to save rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleRejectRule = async (message: FeedbackMessage) => {
    addMessage({
      type: 'assistant',
      content: 'No problem! The rule has been discarded. Is there anything else you\'d like to change?',
    });
  };

  const handleRegenerate = async () => {
    if (!user) return;

    setIsRegenerating(true);

    try {
      // Add regeneration message
      const regenerationMessage: FeedbackMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: '🔄 Regenerating content with your new rules applied...',
        timestamp: new Date(),
      };
      
      setMessages(prev => [...prev, regenerationMessage]);

      // Save current version before regenerating
      try {
        await saveArtifactVersion(artifact, 'Regenerated with new rules');
      } catch (versionError) {
        console.warn('Failed to save artifact version:', versionError);
        // Continue with regeneration even if version saving fails
      }
      
      // Add a small delay to ensure the newly created rule is available in the database
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Get aggregated rules for regeneration
      const { appliedRules, conflicts } = await getAggregatedRules(
        artifact.businessId, 
        artifact.agentId, 
        artifact.taskId,
        null // No task description available for regeneration
      );
      
      console.log('Regenerating with rules:', appliedRules);
      console.log('Rule conflicts:', conflicts);
      console.log('Artifact details:', {
        businessId: artifact.businessId,
        agentId: artifact.agentId,
        taskId: artifact.taskId
      });
      
      // Generate new content based on the existing content
      const ruleStrings = rulesToStrings(appliedRules);
      console.log('Rule strings for generation:', ruleStrings);
      
      // Check if we have actual content to regenerate or if it's placeholder text
      const hasRealContent = artifact.content && 
        !artifact.content.includes('There is no previous content to regenerate') &&
        !artifact.content.includes('This is the beginning of our conversation') &&
        artifact.content.length > 100; // Ensure it's substantial content
      
      let content: string;
      
      if (hasRealContent) {
        // Use the existing content as the base for regeneration
        const regenerationTask = `Please regenerate the following content with the updated rules applied. Keep the same topic and structure, but apply the new rules to improve the content:

${artifact.content}`;
        
        content = await generateContent(
          regenerationTask,
          'your business',
          ruleStrings,
          'content generation',
          'FAST',
          user.uid
        );
      } else {
        // Generate new content since there's no real content to regenerate
        const newContentTask = `Create engaging content about the benefits of practicing gratitude in daily life. Make it informative, inspiring, and well-structured.`;
        
        content = await generateContent(
          newContentTask,
          'your business',
          ruleStrings,
          'content generation',
          'FAST',
          user.uid
        );
      }

      // Extract title from the generated content instead of generating separately
      const titleMatch = content.match(/^#\s+(.+)$/m);
      const title = titleMatch ? titleMatch[1].trim() : 'Untitled';

      // Update the artifact with version tracking and rules applied
      await updateArtifact(artifact.id, {
        content,
        title,
        status: 'preview',
        updatedAt: new Date(),
        lastRegeneratedAt: new Date(),
        regenerationCount: (artifact.regenerationCount || 0) + 1,
        version: (artifact.version || 0) + 1,
        rulesApplied: appliedRules, // Include the rules that were applied
      });

      // Show success message
      const successMessage: FeedbackMessage = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: '✅ Content regenerated! Check the content panel to see your changes.',
        timestamp: new Date(),
      };
      
      setMessages(prev => [...prev, successMessage]);

      // Notify parent to refresh
      onRegenerate(artifact.id);
      
      // Clear chat session after a delay to prevent layout changes
      setTimeout(() => {
        clearChatSession();
        // Optionally reset to welcome message
        setMessages([{
          id: Date.now().toString(),
          type: 'assistant',
          content: 'Content has been regenerated! You can continue providing feedback or start a new conversation.',
          timestamp: new Date(),
        }]);
      }, 2000); // 2 second delay
      
      // Auto-switch to content tab on mobile after regeneration
      if (isMobile) {
        // This will be handled by the parent component
        // The SideBySideViewer will auto-switch to content tab
      }
    } catch (error) {
      console.error('Error regenerating content:', error);
      const errorMessage: FeedbackMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: '❌ Sorry, I had trouble regenerating the content. Please try again.',
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, errorMessage]);

      toast({
        title: 'Error',
        description: 'Failed to regenerate content. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleLeaveAsIs = () => {
    addMessage({
      type: 'assistant',
      content: 'No problem! The content remains unchanged. Is there anything else you\'d like to adjust?',
    });
  };

  const renderMessage = (message: FeedbackMessage) => {
    const isUser = message.type === 'user';
    
    return (
      <div key={message.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
        <div className={`max-w-[80%] ${isUser ? 'bg-primary text-primary-foreground' : 'bg-muted'} rounded-lg px-3 py-2`}>
          <p className="text-sm">{message.content}</p>
          
          {/* Show parsed rule if available */}
          {message.parsedRule && (
            <div className="mt-2 p-2 bg-background/50 rounded text-xs">
              <p><strong>Rule:</strong> {message.parsedRule.type} = "{message.parsedRule.value}"</p>
              <p><strong>Scope:</strong> {message.parsedRule.scope}</p>
              <p><strong>Confidence:</strong> {Math.round(message.parsedRule.confidence * 100)}%</p>
            </div>
          )}
          
          {/* Scope Selection UI */}
          {message.parsedRule && !message.scopeSelection && (
            <div className="mt-3">
              <ScopeSelection
                businessId={artifact.businessId}
                selectedScope={message.parsedRule.scope}
                selectedTopic={selectedTopic}
                onScopeChange={handleScopeSelection}
                onTopicChange={handleTopicChange}
                className="max-w-full"
              />
            </div>
          )}
          
          {/* Show conflicts if available */}
          {message.conflicts && message.conflicts.length > 0 && (
            <div className="mt-2 p-2 bg-yellow-100 border border-yellow-200 rounded text-xs">
              <p className="font-medium text-yellow-800">⚠️ Rule Conflicts Detected:</p>
              {message.conflicts.map((conflict, index) => (
                <p key={index} className="text-yellow-700">
                  {conflict.existingRule.type}: "{conflict.existingRule.value}" vs "{conflict.newRule.value}"
                </p>
              ))}
            </div>
          )}
          
          {/* Action buttons for parsed rules */}
          {message.parsedRule && !message.conflicts && message.scopeSelection && (
            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                onClick={() => handleApplyRule(message)}
                className="text-xs"
              >
                Apply Rule
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleKeepRule(message)}
                className="text-xs"
              >
                Keep Rule
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleRejectRule(message)}
                className="text-xs"
              >
                Reject
              </Button>
            </div>
          )}
          
          {/* Regeneration prompt */}
          {message.content.includes('Would you like me to regenerate') && (
            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                onClick={handleRegenerate}
                disabled={isRegenerating}
                className="text-xs"
              >
                {isRegenerating ? 'Regenerating...' : 'Yes, Regenerate'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleLeaveAsIs}
                className="text-xs"
              >
                No, Leave as Is
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const cardTitle = isIntegrated ? 'Feedback' : 'Content Feedback';
  const cardClassName = isIntegrated ? 'h-full flex flex-col overflow-hidden' : 'w-full max-w-md';

  return (
    <Card className={`${cardClassName} min-h-[400px]`}>
      <CardHeader className="pb-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageCircle className="w-5 h-5" />
            {cardTitle}
          </CardTitle>
          <div className="flex items-center gap-2">
            {onToggleCollapse && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onToggleCollapse}
                className="h-8 w-8 p-0"
              >
                {isCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </Button>
            )}
            {!isIntegrated && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="h-8 w-8 p-0"
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
        
      </CardHeader>

      <CardContent className="flex-1 flex flex-col min-h-0">
        {/* Messages */}
        <ScrollArea className="flex-1 mb-4 min-h-0" ref={scrollAreaRef}>
          <div className="space-y-4">
            {messages.map(renderMessage)}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input Form */}
        <form onSubmit={handleSubmit(handleFeedbackSubmit)} className="space-y-2 flex-shrink-0">
          <div className="flex gap-2">
            <Textarea
              {...register('message')}
              placeholder="Type your feedback here..."
              className="flex-1 min-h-[60px] resize-none"
              disabled={isSubmitting || isRegenerating}
            />
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || isRegenerating || !message?.trim()}
              className="self-end"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
          {errors.message && (
            <p className="text-sm text-destructive">{errors.message.message}</p>
          )}
        </form>

        {/* New Chat Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={handleStartNewChat}
          className="mt-2 flex-shrink-0"
        >
          Start New Chat
        </Button>
      </CardContent>
    </Card>
  );
});

export default FeedbackChat; 