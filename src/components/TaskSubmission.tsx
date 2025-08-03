import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { createTask, createArtifact, getAgentsByBusiness, getRulesByScope, logEvent, createUserMetric } from '@/lib/firestore';
import { generateContent, generateTitle } from '@/lib/openrouter';
import type { Agent, Rule } from '@/lib/types';

const taskSchema = z.object({
  description: z.string()
    .min(10, 'Please provide a more detailed task description (at least 10 characters)')
    .max(200, 'Task description is too long (maximum 200 characters)'),
});

type TaskForm = z.infer<typeof taskSchema>;

interface TaskSubmissionProps {
  onTaskComplete?: (artifactId: string) => void;
}

const TaskSubmission: React.FC<TaskSubmissionProps> = ({ onTaskComplete }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoadingAgents, setIsLoadingAgents] = useState(true);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [retryCount, setRetryCount] = useState(0);
  const maxRetries = 3;

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
  });

  const description = watch('description');

  // Load agents on component mount
  React.useEffect(() => {
    const loadAgents = async () => {
      if (!user) return;
      
      try {
        setIsLoadingAgents(true);
        const userAgents = await getAgentsByBusiness(user.uid);
        setAgents(userAgents);
        
        // Auto-select first agent if available
        if (userAgents.length > 0 && !selectedAgentId) {
          setSelectedAgentId(userAgents[0].id);
        }
      } catch (error) {
        console.error('Error loading agents:', error);
        toast({
          title: 'Error',
          description: 'Failed to load agents. Please try again.',
          variant: 'destructive',
        });
      } finally {
        setIsLoadingAgents(false);
      }
    };

    loadAgents();
  }, [user, toast, selectedAgentId]);

  const onSubmit = async (data: TaskForm) => {
    if (!user || !selectedAgentId) {
      toast({
        title: 'Error',
        description: 'Please select an agent to continue.',
        variant: 'destructive',
      });
      return;
    }
    
    setIsLoading(true);
    setRetryCount(0);
    
    try {
      console.log('Submitting task:', { ...data, agentId: selectedAgentId });
      
      // Log task submission
      await logEvent(user.uid, 'TaskSubmission', 'info', 'Task submitted', {
        taskDescription: data.description,
        agentId: selectedAgentId,
        taskLength: data.description.length
      });
      
      // Create task metric
      await createUserMetric(user.uid, 'task', 1, {
        agentId: selectedAgentId,
        taskLength: data.description.length
      });
      
      // Create the task
      const taskId = await createTask({
        title: data.description.substring(0, 100), // Use first 100 chars as title
        description: data.description,
        businessId: user.uid,
        agentId: selectedAgentId,
        status: 'processing',
      });
      
      console.log('Task created with ID:', taskId);
      
      // Get the selected agent
      const selectedAgent = agents.find(agent => agent.id === selectedAgentId);
      if (!selectedAgent) {
        throw new Error('Selected agent not found');
      }
      
      // Get business rules for content generation
      const businessRules = await getRulesByScope(user.uid, 'company');
      console.log('Business rules:', businessRules);
      
      // Prepare rules for AI generation
      const ruleStrings = businessRules.map(rule => `${rule.type}: ${rule.value}`);
      
      // Generate content using OpenRouter with retry logic
      console.log('Generating content with AI...');
      let content: string;
      let title: string;
      
      try {
        content = await generateContent(
          data.description,
          'your business', // We'll get this from business context later
          ruleStrings,
          selectedAgent.role
        );
        
        console.log('Content generated successfully');
        
        // Generate title for the content
        title = await generateTitle(content);
        
        // Log successful content generation
        await logEvent(user.uid, 'TaskSubmission', 'info', 'Content generated successfully', {
          taskId,
          contentLength: content.length,
          titleLength: title.length,
          rulesApplied: businessRules.length
        });
        
      } catch (error) {
        console.error('AI generation error:', error);
        
        // Log AI generation error
        await logEvent(user.uid, 'TaskSubmission', 'error', 'AI content generation failed', {
          taskId,
          error: error instanceof Error ? error.message : 'Unknown error',
          retryCount
        });
        
        // Retry logic for API timeouts
        if (retryCount < maxRetries) {
          setRetryCount(prev => prev + 1);
          toast({
            title: 'Retrying...',
            description: `Attempt ${retryCount + 1} of ${maxRetries}. Please wait.`,
          });
          
          // Wait before retry
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          // Retry the generation
          content = await generateContent(
            data.description,
            'your business',
            ruleStrings,
            selectedAgent.role
          );
          
          title = await generateTitle(content);
          
          // Log successful retry
          await logEvent(user.uid, 'TaskSubmission', 'info', 'Content generated on retry', {
            taskId,
            retryCount: retryCount + 1
          });
        } else {
          throw new Error('Failed to generate content after multiple attempts. Please try again.');
        }
      }
      
      // Create the artifact
      const artifactId = await createArtifact({
        title,
        content,
        taskId,
        businessId: user.uid,
        agentId: selectedAgentId,
        status: 'preview',
        rulesApplied: businessRules,
      });
      
      console.log('Artifact created with ID:', artifactId);
      
      // Log artifact creation
      await logEvent(user.uid, 'TaskSubmission', 'info', 'Artifact created successfully', {
        taskId,
        artifactId,
        status: 'preview'
      });
      
      // Create artifact metric
      await createUserMetric(user.uid, 'artifact', 1, {
        taskId,
        artifactId,
        status: 'preview',
        contentLength: content.length
      });
      
      toast({
        title: 'Content Generated!',
        description: 'Your content has been created and is ready for review.',
      });
      
      // Reset form
      reset();
      
      // Notify parent component
      if (onTaskComplete) {
        onTaskComplete(artifactId);
      }
      
    } catch (error) {
      console.error('Error submitting task:', error);
      
      // Log error
      await logEvent(user.uid, 'TaskSubmission', 'error', 'Task submission failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        taskDescription: data.description,
        agentId: selectedAgentId
      });
      
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to submit task. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAgentSelect = (agentId: string) => {
    setSelectedAgentId(agentId);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Content</CardTitle>
        <CardDescription>
          Submit a task for your AI agent to generate content
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Agent Selection Tabs */}
          <div className="space-y-2">
            <Label>Select Agent</Label>
            {isLoadingAgents ? (
              <div className="p-4 text-center text-muted-foreground">
                <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                Loading agents...
              </div>
            ) : agents.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground border rounded-md">
                <p>No agents found. Please complete onboarding first.</p>
              </div>
            ) : (
              <Tabs value={selectedAgentId} onValueChange={handleAgentSelect} className="w-full">
                <TabsList className="grid w-full grid-cols-2 lg:grid-cols-3">
                  {agents.map((agent) => (
                    <TabsTrigger 
                      key={agent.id} 
                      value={agent.id}
                      className="text-xs"
                      disabled={isLoading}
                    >
                      {agent.name}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {agents.map((agent) => (
                  <TabsContent key={agent.id} value={agent.id} className="mt-2">
                    <div className="p-3 bg-muted/50 rounded-md">
                      <p className="text-sm font-medium">{agent.name}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {agent.role}
                      </p>
                    </div>
                  </TabsContent>
                ))}
              </Tabs>
            )}
          </div>
          
          {/* Task Description */}
          <div className="space-y-2">
            <Label htmlFor="description">What would you like to create?</Label>
            <Textarea
              id="description"
              {...register('description')}
              placeholder="e.g., Write a 500-word blog post about sustainable fashion trends for 2024..."
              rows={3}
              disabled={isLoading}
              maxLength={200}
            />
            <div className="flex justify-between items-center">
              {errors.description && (
                <p className="text-sm text-red-500">{errors.description.message}</p>
              )}
              <p className="text-xs text-muted-foreground ml-auto">
                {description?.length || 0}/200
              </p>
            </div>
          </div>
          
          {/* Submit Button */}
          <Button 
            type="submit" 
            className="w-full" 
            disabled={isLoading || agents.length === 0 || !selectedAgentId}
          >
            {isLoading ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                {retryCount > 0 ? `Retrying... (${retryCount}/${maxRetries})` : 'Generating Content...'}
              </div>
            ) : (
              'Generate Content'
            )}
          </Button>
          
          {/* Help Text */}
          {agents.length > 0 && selectedAgentId && (
            <div className="text-xs text-muted-foreground">
              Your agents will apply your configured rules (tone, spelling, style) to generate content.
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
};

export default TaskSubmission; 