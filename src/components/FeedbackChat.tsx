import React, { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Send, MessageSquare, RefreshCw, CheckCircle, AlertCircle, FileText, X, Save, ArrowRight, ChevronRight } from 'lucide-react';
import { parseFeedback, generateClarificationPrompt } from '@/lib/openrouter';
import { createRule, updateArtifact, detectConflictingRules, resolveRuleConflict, logEvent, createUserMetric } from '@/lib/firestore';
import { generateContent, generateTitle } from '@/lib/openrouter';
import type { Artifact, Rule, FeedbackMessage, RuleConflict, ConflictResolution, RuleScope } from '@/lib/types';

const feedbackSchema = z.object({
  message: z.string().min(1, 'Please enter your feedback'),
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

const FeedbackChat: React.FC<FeedbackChatProps> = ({ 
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
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessingFeedback, setIsProcessingFeedback] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [showContentReference, setShowContentReference] = useState(false);
  const [hasExistingSession, setHasExistingSession] = useState(false);
  const [selectedScope, setSelectedScope] = useState<RuleScope>('task');
  const [conflicts, setConflicts] = useState<RuleConflict[]>([]);
  const [showConflictResolution, setShowConflictResolution] = useState(false);
  const [showScopeSelection, setShowScopeSelection] = useState(false);
  const [pendingRule, setPendingRule] = useState<FeedbackMessage | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<FeedbackForm>({
    resolver: zodResolver(feedbackSchema),
  });

  const feedbackMessage = watch('message');

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  // Additional auto-scroll for integrated mode with better timing
  useEffect(() => {
    if (isIntegrated && scrollAreaRef.current) {
      const scrollToBottom = () => {
        if (scrollAreaRef.current) {
          scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
        }
      };
      
      // Scroll immediately
      scrollToBottom();
      
      // Also scroll after a short delay to ensure content is rendered
      const timeoutId = setTimeout(scrollToBottom, 100);
      
      // Additional scroll after a longer delay for complex content
      const timeoutId2 = setTimeout(scrollToBottom, 300);
      
      return () => {
        clearTimeout(timeoutId);
        clearTimeout(timeoutId2);
      };
    }
  }, [messages, isIntegrated]);

  // Force scroll to bottom when processing feedback or regenerating
  useEffect(() => {
    if (isIntegrated && scrollAreaRef.current && (isProcessingFeedback || isRegenerating)) {
      const scrollToBottom = () => {
        if (scrollAreaRef.current) {
          scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
        }
      };
      
      // Scroll immediately and after a delay
      scrollToBottom();
      const timeoutId = setTimeout(scrollToBottom, 200);
      
      return () => clearTimeout(timeoutId);
    }
  }, [isProcessingFeedback, isRegenerating, isIntegrated]);

  // Load existing chat session or create new one
  useEffect(() => {
    const chatKey = `feedback-chat-${artifact.id}`;
    const existingSession = localStorage.getItem(chatKey);
    
    if (existingSession) {
      try {
        const parsedMessages = JSON.parse(existingSession);
        // Convert timestamp strings back to Date objects
        const restoredMessages = parsedMessages.map((msg: Omit<FeedbackMessage, 'timestamp'> & { timestamp: string }) => ({
          ...msg,
          timestamp: new Date(msg.timestamp)
        }));
        setMessages(restoredMessages);
        setHasExistingSession(true);
      } catch (error) {
        console.error('Error restoring chat session:', error);
        initializeNewChat();
      }
    } else {
      initializeNewChat();
    }
  }, [artifact.id]);

  const initializeNewChat = () => {
    const initialMessages: FeedbackMessage[] = [
      {
        id: 'welcome',
        type: 'system',
        content: `I'm here to help improve your content. You can provide feedback like:
• "Make the tone more casual"
• "Use Australian spelling"
• "Make it shorter and more direct"
• "Add more technical details"

What would you like to change about this content?`,
        timestamp: new Date(),
      },
    ];
    setMessages(initialMessages);
    setHasExistingSession(false);
  };

  const saveChatSession = (updatedMessages: FeedbackMessage[]) => {
    const chatKey = `feedback-chat-${artifact.id}`;
    localStorage.setItem(chatKey, JSON.stringify(updatedMessages));
  };

  const clearChatSession = () => {
    const chatKey = `feedback-chat-${artifact.id}`;
    localStorage.removeItem(chatKey);
  };

  const addMessage = (message: Omit<FeedbackMessage, 'id' | 'timestamp'>) => {
    const newMessage: FeedbackMessage = {
      ...message,
      id: Date.now().toString(),
      timestamp: new Date(),
    };
    const updatedMessages = [...messages, newMessage];
    setMessages(updatedMessages);
    saveChatSession(updatedMessages);
  };

  const handleStartNewChat = () => {
    clearChatSession();
    initializeNewChat();
    toast({
      title: 'New Chat Started',
      description: 'Previous conversation cleared. Starting fresh.',
    });
  };

  const detectConflicts = async (parsedRule: FeedbackMessage['parsedRule']) => {
    if (!user || !parsedRule) return [];
    
    try {
      const newRule = {
        type: parsedRule.type as Rule['type'],
        value: parsedRule.value,
        scope: selectedScope,
        businessId: user.uid,
        agentId: artifact.agentId,
        taskId: artifact.taskId,
      };
      
      const conflictingRules = await detectConflictingRules(user.uid, newRule);
      
      return conflictingRules.map(existingRule => ({
        existingRule,
        newRule,
        conflictType: existingRule.value !== newRule.value ? 'same-type-different-value' : 'same-value-different-scope'
      } as RuleConflict));
    } catch (error) {
      console.error('Error detecting conflicts:', error);
      return [];
    }
  };

  const handleFeedbackSubmit = async (data: FeedbackForm) => {
    if (!user) return;

    setIsLoading(true);
    try {
      // Add user message first
      const userMessage: FeedbackMessage = {
        id: Date.now().toString(),
        type: 'user',
        content: data.message,
        timestamp: new Date(),
      };
      
      const updatedMessages = [...messages, userMessage];
      setMessages(updatedMessages);
      saveChatSession(updatedMessages);

      // Log feedback submission
      await logEvent(user.uid, 'FeedbackChat', 'info', 'Feedback submitted', {
        artifactId: artifact.id,
        feedbackLength: data.message.length,
        messageCount: updatedMessages.length
      });
      
      // Create feedback metric
      await createUserMetric(user.uid, 'feedback', 1, {
        artifactId: artifact.id,
        feedbackLength: data.message.length
      });

      // Prepare conversation history for AI context (including the new user message)
      const conversationHistory = updatedMessages
        .filter(msg => msg.type !== 'system') // Exclude system messages from history
        .map(msg => ({
          role: msg.type as 'user' | 'assistant',
          content: msg.content
        }));

      // Parse the feedback with conversation history
      setIsProcessingFeedback(true);
      const parsedResult = await parseFeedback(data.message, conversationHistory);
      
      // Check if feedback needs clarification with conversation history
      const clarificationPrompt = await generateClarificationPrompt(data.message, conversationHistory);
      
      if (clarificationPrompt !== 'CLEAR') {
        // Ask for clarification
        const clarificationMessage: FeedbackMessage = {
          id: (Date.now() + 1).toString(),
          type: 'assistant',
          content: clarificationPrompt,
          timestamp: new Date(),
        };
        const messagesWithClarification = [...updatedMessages, clarificationMessage];
        setMessages(messagesWithClarification);
        saveChatSession(messagesWithClarification);
      } else if (parsedResult.confidence > 0.7) {
        // High confidence - check for conflicts and show scope selection
        const detectedConflicts = await detectConflicts(parsedResult);
        
        if (detectedConflicts.length > 0) {
          // Show conflict resolution
          setConflicts(detectedConflicts);
          setPendingRule({
            id: 'pending',
            type: 'assistant',
            content: `I found a potential conflict with existing rules. How would you like to handle this?`,
            timestamp: new Date(),
            parsedRule: parsedResult,
            conflicts: detectedConflicts,
          });
          
          const conflictMessage: FeedbackMessage = {
            id: (Date.now() + 1).toString(),
            type: 'assistant',
            content: `I found a potential conflict with existing rules. How would you like to handle this?`,
            timestamp: new Date(),
            parsedRule: parsedResult,
            conflicts: detectedConflicts,
          };
          const messagesWithConflict = [...updatedMessages, conflictMessage];
          setMessages(messagesWithConflict);
          saveChatSession(messagesWithConflict);
        } else {
          // Show scope selection
          setSelectedScope(parsedResult.scope);
          setPendingRule({
            id: 'pending',
            type: 'assistant',
            content: `I think you want to change the ${parsedResult.type} to "${parsedResult.value}". What scope should this apply to?`,
            timestamp: new Date(),
            parsedRule: parsedResult,
          });
          
          const scopeMessage: FeedbackMessage = {
            id: (Date.now() + 1).toString(),
            type: 'assistant',
            content: `I think you want to change the ${parsedResult.type} to "${parsedResult.value}". What scope should this apply to?`,
            timestamp: new Date(),
            parsedRule: parsedResult,
          };
          const messagesWithScope = [...updatedMessages, scopeMessage];
          setMessages(messagesWithScope);
          saveChatSession(messagesWithScope);
        }
      } else {
        // Low confidence - ask for more specific feedback
        const lowConfidenceMessage: FeedbackMessage = {
          id: (Date.now() + 1).toString(),
          type: 'assistant',
          content: `I'm not quite sure what you mean. Could you be more specific? For example:
• "Make the tone more friendly" instead of "make it better"
• "Use shorter sentences" instead of "fix it"
• "Add more examples" instead of "improve it"`,
          timestamp: new Date(),
        };
        const messagesWithLowConfidence = [...updatedMessages, lowConfidenceMessage];
        setMessages(messagesWithLowConfidence);
        saveChatSession(messagesWithLowConfidence);
      }

      reset();
    } catch (error) {
      console.error('Error processing feedback:', error);
      const errorMessage: FeedbackMessage = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: 'Sorry, I had trouble processing your feedback. Please try again with more specific instructions.',
        timestamp: new Date(),
      };
      const messagesWithError = [...messages, errorMessage];
      setMessages(messagesWithError);
      saveChatSession(messagesWithError);
      
      toast({
        title: 'Error',
        description: 'Failed to process feedback. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
      setIsProcessingFeedback(false);
    }
  };

  const handleScopeSelection = (scope: RuleScope) => {
    setSelectedScope(scope);
    
    if (pendingRule?.parsedRule) {
      const updatedRule = {
        ...pendingRule.parsedRule,
        scope
      };
      
      const scopeMessage: FeedbackMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: `Perfect! I'll apply the ${updatedRule.type} rule "${updatedRule.value}" at the ${scope} level.`,
        timestamp: new Date(),
        parsedRule: updatedRule,
        scopeSelection: scope,
      };
      
      const updatedMessages = [...messages, scopeMessage];
      setMessages(updatedMessages);
      saveChatSession(updatedMessages);
      
      setPendingRule(null);
    }
  };

  const handleConflictResolution = async (resolution: ConflictResolution) => {
    if (!user || !pendingRule?.parsedRule) return;
    
    try {
      const newRule = {
        type: pendingRule.parsedRule.type as Rule['type'],
        value: pendingRule.parsedRule.value,
        scope: selectedScope,
        businessId: user.uid,
        agentId: artifact.agentId,
        taskId: artifact.taskId,
      };
      
      const conflictingRule = conflicts[0]?.existingRule;
      const ruleId = await resolveRuleConflict(resolution, newRule, conflictingRule);
      
      if (ruleId) {
        const successMessage: FeedbackMessage = {
          id: Date.now().toString(),
          type: 'assistant',
          content: `Rule applied! The ${newRule.type} "${newRule.value}" will now be used at the ${selectedScope} level.`,
          timestamp: new Date(),
          conflictResolution: resolution,
        };
        
        const messagesWithSuccess = [...messages, successMessage];
        setMessages(messagesWithSuccess);
        saveChatSession(messagesWithSuccess);
        
        toast({
          title: 'Rule Applied!',
          description: `Your feedback has been saved and will improve future content generation.`,
        });
        
        // Ask if user wants to regenerate
        const regenerateMessage: FeedbackMessage = {
          id: (Date.now() + 1).toString(),
          type: 'assistant',
          content: `Would you like me to regenerate this content with your new rule applied?`,
          timestamp: new Date(),
        };
        
        const messagesWithRegenerate = [...messagesWithSuccess, regenerateMessage];
        setMessages(messagesWithRegenerate);
        saveChatSession(messagesWithRegenerate);
      } else {
        const noChangeMessage: FeedbackMessage = {
          id: Date.now().toString(),
          type: 'assistant',
          content: 'No changes made. How else can I help you?',
          timestamp: new Date(),
        };
        
        const messagesWithNoChange = [...messages, noChangeMessage];
        setMessages(messagesWithNoChange);
        saveChatSession(messagesWithNoChange);
      }
      
      setConflicts([]);
      setPendingRule(null);
    } catch (error) {
      console.error('Error resolving conflict:', error);
      toast({
        title: 'Error',
        description: 'Failed to apply rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleApplyRule = async (message: FeedbackMessage) => {
    if (!user || !message.parsedRule) return;

    try {
      // Save the rule
      await createRule({
        type: message.parsedRule.type as Rule['type'],
        value: message.parsedRule.value,
        scope: message.scopeSelection || message.parsedRule.scope,
        businessId: user.uid,
        agentId: artifact.agentId,
        taskId: artifact.taskId,
      });

      // Log rule application
      await logEvent(user.uid, 'FeedbackChat', 'info', 'Rule applied successfully', {
        artifactId: artifact.id,
        ruleType: message.parsedRule.type,
        ruleValue: message.parsedRule.value,
        scope: message.scopeSelection || message.parsedRule.scope
      });
      
      // Create feedback metric for rule application
      await createUserMetric(user.uid, 'feedback', 1, {
        artifactId: artifact.id,
        ruleType: message.parsedRule.type,
        ruleValue: message.parsedRule.value,
        scope: message.scopeSelection || message.parsedRule.scope,
        action: 'rule_applied'
      });

      const successMessage: FeedbackMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: `Rule applied! The ${message.parsedRule.type} "${message.parsedRule.value}" will now be used for ${message.scopeSelection || message.parsedRule.scope} level content.`,
        timestamp: new Date(),
      };

      const messagesWithSuccess = [...messages, successMessage];
      setMessages(messagesWithSuccess);
      saveChatSession(messagesWithSuccess);

      toast({
        title: 'Rule Applied!',
        description: `Your feedback has been saved and will improve future content generation.`,
      });

      // Ask if user wants to regenerate
      const regenerateMessage: FeedbackMessage = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: `Would you like me to regenerate this content with your new rule applied?`,
        timestamp: new Date(),
      };

      const messagesWithRegenerate = [...messagesWithSuccess, regenerateMessage];
      setMessages(messagesWithRegenerate);
      saveChatSession(messagesWithRegenerate);
    } catch (error) {
      console.error('Error saving rule:', error);
      toast({
        title: 'Error',
        description: 'Failed to save rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleKeepRule = async (message: FeedbackMessage) => {
    if (!user || !message.parsedRule) return;

    try {
      // Save the rule without regenerating
      await createRule({
        type: message.parsedRule.type as Rule['type'],
        value: message.parsedRule.value,
        scope: message.scopeSelection || message.parsedRule.scope,
        businessId: user.uid,
        agentId: artifact.agentId,
        taskId: artifact.taskId,
      });

      const keepMessage: FeedbackMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: `Rule saved for future use! The ${message.parsedRule.type} "${message.parsedRule.value}" will be applied to future ${message.scopeSelection || message.parsedRule.scope} level content.`,
        timestamp: new Date(),
      };

      const messagesWithKeep = [...messages, keepMessage];
      setMessages(messagesWithKeep);
      saveChatSession(messagesWithKeep);

      toast({
        title: 'Rule Saved!',
        description: `Your feedback has been saved for future content generation.`,
      });
    } catch (error) {
      console.error('Error saving rule:', error);
      toast({
        title: 'Error',
        description: 'Failed to save rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleRejectRule = async (message: FeedbackMessage) => {
    const rejectMessage: FeedbackMessage = {
      id: Date.now().toString(),
      type: 'assistant',
      content: 'No problem! Could you clarify what you\'d like to change instead?',
      timestamp: new Date(),
    };

    const messagesWithReject = [...messages, rejectMessage];
    setMessages(messagesWithReject);
    saveChatSession(messagesWithReject);
  };

  const handleRegenerate = async () => {
    if (!user) return;

    setIsRegenerating(true);
    try {
      const regeneratingMessage: FeedbackMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: 'Regenerating content with your new rules applied...',
        timestamp: new Date(),
      };

      const messagesWithRegenerating = [...messages, regeneratingMessage];
      setMessages(messagesWithRegenerating);
      saveChatSession(messagesWithRegenerating);

      // Get updated rules
      const updatedRules = artifact.rulesApplied || [];
      
      // Generate new content
      const ruleStrings = updatedRules.map(rule => `${rule.type}: ${rule.value}`);
      const content = await generateContent(
        'Regenerate the previous content with the updated rules',
        'your business',
        ruleStrings,
        'content generation'
      );

      const title = await generateTitle(content);

      // Update the artifact
      await updateArtifact(artifact.id, {
        content,
        title,
        status: 'preview',
        updatedAt: new Date(),
      });

      const successMessage: FeedbackMessage = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: 'Content regenerated! The new version should better match your preferences.',
        timestamp: new Date(),
      };

      const messagesWithSuccess = [...messagesWithRegenerating, successMessage];
      setMessages(messagesWithSuccess);
      saveChatSession(messagesWithSuccess);

      toast({
        title: 'Content Regenerated!',
        description: 'Your content has been updated with the new rules.',
      });

      // Clear chat session after successful regeneration
      clearChatSession();

      // Notify parent to refresh
      onRegenerate(artifact.id);
    } catch (error) {
      console.error('Error regenerating content:', error);
      const errorMessage: FeedbackMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: 'Sorry, I had trouble regenerating the content. Please try again.',
        timestamp: new Date(),
      };

      const messagesWithError = [...messages, errorMessage];
      setMessages(messagesWithError);
      saveChatSession(messagesWithError);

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
    const leaveMessage: FeedbackMessage = {
      id: Date.now().toString(),
      type: 'assistant',
      content: 'No problem! The rule has been saved for future use. Is there anything else you\'d like to adjust?',
      timestamp: new Date(),
    };

    const messagesWithLeave = [...messages, leaveMessage];
    setMessages(messagesWithLeave);
    saveChatSession(messagesWithLeave);
  };

  return (
    <>
      {/* Collapsed state - show minimal content */}
      {isCollapsed ? (
        <div className="h-full flex flex-col">
          <div className="p-2 border-b">
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleCollapse}
              className="w-full justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center text-xs text-muted-foreground">
              <div className="mb-2">
                <MessageSquare className="w-4 h-4 mx-auto" />
              </div>
              <div className="rotate-90 whitespace-nowrap">
                Feedback Chat
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {!isIntegrated ? (
        <Card className="w-full h-[600px] flex flex-col">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" />
                  Feedback Chat
                </CardTitle>
                {hasExistingSession && (
                  <Badge variant="secondary" className="text-xs">
                    Continuing conversation
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" className="flex items-center gap-1">
                      <FileText className="w-4 h-4" />
                      View Content
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Original Content Reference</DialogTitle>
                    </DialogHeader>
                    <div className="prose prose-sm max-w-none">
                      <h3>{artifact.title}</h3>
                      <div className="whitespace-pre-wrap">{artifact.content}</div>
                    </div>
                  </DialogContent>
                </Dialog>
                <Button variant="outline" size="sm" onClick={handleStartNewChat}>
                  New Chat
                </Button>
                <Button variant="outline" size="sm" onClick={onClose}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <CardDescription>
              Provide feedback to improve future content generation
              {hasExistingSession && ' - Continuing previous conversation'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col p-0">
            <div className="flex-1 flex flex-col">
              <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
                <div className="space-y-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${
                        message.type === 'user' ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`max-w-[80%] rounded-lg p-3 ${
                          message.type === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : message.type === 'system'
                            ? 'bg-muted text-muted-foreground'
                            : 'bg-background border'
                        }`}
                      >
                        <p className="text-sm">{message.content}</p>
                        
                        {/* Show parsed rule if available */}
                        {message.parsedRule && (
                          <div className="mt-2 pt-2 border-t border-muted">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {message.parsedRule.type}: {message.parsedRule.value}
                              </Badge>
                              <Badge variant="secondary" className="text-xs">
                                {message.scopeSelection || message.parsedRule.scope}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {Math.round(message.parsedRule.confidence * 100)}% confidence
                              </Badge>
                            </div>
                            
                            {/* Conflict resolution UI */}
                            {message.conflicts && message.conflicts.length > 0 && (
                              <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded">
                                <p className="text-xs text-yellow-800 mb-2">
                                  Conflict detected with existing rule: {message.conflicts[0].existingRule.value}
                                </p>
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleConflictResolution('replace')}
                                    className="text-xs"
                                  >
                                    Replace Existing
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleConflictResolution('apply-to-task-only')}
                                    className="text-xs"
                                  >
                                    Apply to Task Only
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleConflictResolution('cancel')}
                                    className="text-xs"
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            )}
                            
                            {/* Scope selection UI */}
                            {!message.conflicts && (
                              <div className="mt-2">
                                <Label className="text-xs">Apply to:</Label>
                                <Select
                                  value={message.scopeSelection || message.parsedRule.scope}
                                  onValueChange={(value: RuleScope) => handleScopeSelection(value)}
                                >
                                  <SelectTrigger className="w-full mt-1">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="task">This task only</SelectItem>
                                    <SelectItem value="agent">This agent</SelectItem>
                                    <SelectItem value="function">All marketing content</SelectItem>
                                    <SelectItem value="company">All company content</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            )}
                            
                            {/* Rule action buttons */}
                            {!message.conflicts && (
                              <div className="flex gap-2 mt-2">
                                <Button
                                  size="sm"
                                  onClick={() => handleApplyRule(message)}
                                  className="flex items-center gap-1"
                                >
                                  <CheckCircle className="w-3 h-3" />
                                  Apply
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleKeepRule(message)}
                                  className="flex items-center gap-1"
                                >
                                  <Save className="w-3 h-3" />
                                  Keep Rule
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleRejectRule(message)}
                                  className="flex items-center gap-1"
                                >
                                  <X className="w-3 h-3" />
                                  Not Correct
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                        
                        {/* Regeneration options */}
                        {message.content.includes('Would you like me to regenerate') && (
                          <div className="mt-2 pt-2 border-t border-muted">
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={handleRegenerate}
                                className="flex items-center gap-1"
                              >
                                <RefreshCw className="w-3 h-3" />
                                Yes, Regenerate
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={handleLeaveAsIs}
                                className="flex items-center gap-1"
                              >
                                <ArrowRight className="w-3 h-3" />
                                No, Leave as Is
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  
                  {/* Loading indicator */}
                  {(isProcessingFeedback || isRegenerating) && (
                    <div className="flex justify-start">
                      <div className="bg-muted rounded-lg p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                          <span className="text-sm text-muted-foreground">
                            {isProcessingFeedback ? 'Processing feedback...' : 'Regenerating content...'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>

              {/* Input Area */}
              <div className="flex-shrink-0 p-4 border-t">
                <form onSubmit={handleSubmit(handleFeedbackSubmit)} className="flex gap-2">
                  <div className="flex-1">
                    <Input
                      {...register('message')}
                      placeholder="Type your feedback here..."
                      disabled={isLoading || isProcessingFeedback || isRegenerating}
                      className="w-full"
                    />
                    {errors.message && (
                      <p className="text-xs text-red-500 mt-1">{errors.message.message}</p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isLoading || isProcessingFeedback || isRegenerating || !feedbackMessage}
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="h-full flex flex-col overflow-hidden" style={{ maxHeight: '100%' }}>
          {/* Integrated Mode Header */}
          <div className="flex-shrink-0 p-3 border-b">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-sm">Feedback Chat</h3>
                {hasExistingSession && (
                  <Badge variant="secondary" className="text-xs">
                    Continuing conversation
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleStartNewChat}>
                  New Chat
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Provide feedback to improve future content generation
              {hasExistingSession && ' - Continuing previous conversation'}
            </p>
          </div>

          {/* Messages Area - Scrollable conversation above input */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <div 
              className="h-full overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100"
              ref={scrollAreaRef}
            >
              <div className="p-3 space-y-3">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${
                      message.type === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-lg p-2 ${
                        message.type === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : message.type === 'system'
                          ? 'bg-muted text-muted-foreground'
                          : 'bg-background border'
                      }`}
                    >
                      <p className="text-xs">{message.content}</p>
                      
                      {/* Show parsed rule if available */}
                      {message.parsedRule && (
                        <div className="mt-2 pt-2 border-t border-muted">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              {message.parsedRule.type}: {message.parsedRule.value}
                            </Badge>
                            <Badge variant="secondary" className="text-xs">
                              {message.scopeSelection || message.parsedRule.scope}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {Math.round(message.parsedRule.confidence * 100)}% confidence
                            </Badge>
                          </div>
                          
                          {/* Conflict resolution UI */}
                          {message.conflicts && message.conflicts.length > 0 && (
                            <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded">
                              <p className="text-xs text-yellow-800 mb-2">
                                Conflict detected with existing rule: {message.conflicts[0].existingRule.value}
                              </p>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleConflictResolution('replace')}
                                  className="text-xs"
                                >
                                  Replace Existing
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleConflictResolution('apply-to-task-only')}
                                  className="text-xs"
                                >
                                  Apply to Task Only
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleConflictResolution('cancel')}
                                  className="text-xs"
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          )}
                          
                          {/* Scope selection UI */}
                          {!message.conflicts && (
                            <div className="mt-2">
                              <Label className="text-xs">Apply to:</Label>
                              <Select
                                value={message.scopeSelection || message.parsedRule.scope}
                                onValueChange={(value: RuleScope) => handleScopeSelection(value)}
                              >
                                <SelectTrigger className="w-full mt-1">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="task">This task only</SelectItem>
                                  <SelectItem value="agent">This agent</SelectItem>
                                  <SelectItem value="function">All marketing content</SelectItem>
                                  <SelectItem value="company">All company content</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                          
                          {/* Rule action buttons */}
                          {!message.conflicts && (
                            <div className="flex gap-2 mt-2">
                              <Button
                                size="sm"
                                onClick={() => handleApplyRule(message)}
                                className="flex items-center gap-1"
                              >
                                <CheckCircle className="w-3 h-3" />
                                Apply
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleKeepRule(message)}
                                className="flex items-center gap-1"
                              >
                                <Save className="w-3 h-3" />
                                Keep Rule
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleRejectRule(message)}
                                className="flex items-center gap-1"
                              >
                                <X className="w-3 h-3" />
                                Not Correct
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {/* Regeneration options */}
                      {message.content.includes('Would you like me to regenerate') && (
                        <div className="mt-2 pt-2 border-t border-muted">
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={handleRegenerate}
                              className="flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Yes, Regenerate
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={handleLeaveAsIs}
                              className="flex items-center gap-1"
                            >
                              <ArrowRight className="w-3 h-3" />
                              No, Leave as Is
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                
                {/* Loading indicator */}
                {(isProcessingFeedback || isRegenerating) && (
                  <div className="flex justify-start">
                    <div className="bg-muted rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                        <span className="text-sm text-muted-foreground">
                          {isProcessingFeedback ? 'Processing feedback...' : 'Regenerating content...'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Input Area - Always visible at bottom */}
          <div className="flex-shrink-0 p-3 border-t bg-background">
            <form onSubmit={handleSubmit(handleFeedbackSubmit)} className="flex gap-2">
              <div className="flex-1">
                <Input
                  {...register('message')}
                  placeholder="Type your feedback here..."
                  disabled={isLoading || isProcessingFeedback || isRegenerating}
                  className="w-full text-sm"
                />
                {errors.message && (
                  <p className="text-xs text-red-500 mt-1">{errors.message.message}</p>
                )}
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={isLoading || isProcessingFeedback || isRegenerating || !feedbackMessage}
              >
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </div>
        </div>
      )}
        </>
      )}
    </>
  );
};

export default FeedbackChat; 