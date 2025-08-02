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
import { Send, MessageSquare, RefreshCw, CheckCircle, AlertCircle, FileText, X } from 'lucide-react';
import { parseFeedback, generateClarificationPrompt } from '@/lib/openrouter';
import { createRule, updateArtifact } from '@/lib/firestore';
import { generateContent, generateTitle } from '@/lib/openrouter';
import type { Artifact, Rule } from '@/lib/types';

const feedbackSchema = z.object({
  message: z.string().min(1, 'Please enter your feedback'),
});

type FeedbackForm = z.infer<typeof feedbackSchema>;

interface FeedbackMessage {
  id: string;
  type: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  parsedRule?: {
    type: string;
    value: string;
    scope: 'task' | 'agent' | 'function' | 'company';
    confidence: number;
  };
}

interface FeedbackChatProps {
  artifact: Artifact;
  onClose: () => void;
  onRegenerate: (artifactId: string) => void;
}

const FeedbackChat: React.FC<FeedbackChatProps> = ({ 
  artifact, 
  onClose, 
  onRegenerate 
}) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<FeedbackMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessingFeedback, setIsProcessingFeedback] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [showContentReference, setShowContentReference] = useState(false);
  const [hasExistingSession, setHasExistingSession] = useState(false);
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

  const handleFeedbackSubmit = async (data: FeedbackForm) => {
    if (!user) return;

    setIsLoading(true);
    try {
      // Add user message
      addMessage({
        type: 'user',
        content: data.message,
      });

      // Prepare conversation history for AI context
      const conversationHistory = messages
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
        addMessage({
          type: 'assistant',
          content: clarificationPrompt,
        });
      } else if (parsedResult.confidence > 0.7) {
        // High confidence - show rule for confirmation
        addMessage({
          type: 'assistant',
          content: `I think you want to change the ${parsedResult.type} to "${parsedResult.value}". This would apply at the ${parsedResult.scope} level. Is this correct?`,
          parsedRule: parsedResult,
        });
      } else {
        // Low confidence - ask for more specific feedback
        addMessage({
          type: 'assistant',
          content: `I'm not quite sure what you mean. Could you be more specific? For example:
• "Make the tone more friendly" instead of "make it better"
• "Use shorter sentences" instead of "fix it"
• "Add more examples" instead of "improve it"`,
        });
      }

      reset();
    } catch (error) {
      console.error('Error processing feedback:', error);
      addMessage({
        type: 'assistant',
        content: 'Sorry, I had trouble processing your feedback. Please try again with more specific instructions.',
      });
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

  const handleConfirmRule = async (message: FeedbackMessage) => {
    if (!user || !message.parsedRule) return;

    try {
      // Save the rule
      await createRule({
        type: message.parsedRule.type as Rule['type'],
        value: message.parsedRule.value,
        scope: message.parsedRule.scope,
        businessId: user.uid,
        agentId: artifact.agentId,
        taskId: artifact.taskId,
      });

      addMessage({
        type: 'assistant',
        content: `Rule applied! The ${message.parsedRule.type} "${message.parsedRule.value}" will now be used for ${message.parsedRule.scope} level content.`,
      });

      toast({
        title: 'Rule Applied!',
        description: `Your feedback has been saved and will improve future content generation.`,
      });

      // Ask if user wants to regenerate
      addMessage({
        type: 'assistant',
        content: `Would you like me to regenerate this content with your new rule applied?`,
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
    addMessage({
      type: 'assistant',
      content: 'No problem! Could you clarify what you\'d like to change instead?',
    });
  };

  const handleRegenerate = async () => {
    if (!user) return;

    setIsRegenerating(true);
    try {
      addMessage({
        type: 'assistant',
        content: 'Regenerating content with your new rules applied...',
      });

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

      addMessage({
        type: 'assistant',
        content: 'Content regenerated! The new version should better match your preferences.',
      });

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
      addMessage({
        type: 'assistant',
        content: 'Sorry, I had trouble regenerating the content. Please try again.',
      });
      toast({
        title: 'Error',
        description: 'Failed to regenerate content. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  return (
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
        {/* Messages Area */}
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
                          {message.parsedRule.scope}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {Math.round(message.parsedRule.confidence * 100)}% confidence
                        </Badge>
                      </div>
                      
                      <div className="flex gap-2 mt-2">
                        <Button
                          size="sm"
                          onClick={() => handleConfirmRule(message)}
                          className="flex items-center gap-1"
                        >
                          <CheckCircle className="w-3 h-3" />
                          Confirm Rule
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
      </CardContent>
    </Card>
  );
};

export default FeedbackChat; 