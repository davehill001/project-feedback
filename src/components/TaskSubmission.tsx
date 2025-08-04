import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { 
  createTask, 
  createArtifact, 
  getAgentsByBusiness, 
  logEvent, 
  createUserMetric
} from '@/lib/firestore';
import { generateContent } from '@/lib/openrouter';
import { getAggregatedRules, rulesToStrings, getRulesSummary } from '@/lib/ruleAggregation';
import { Agent, Artifact } from '@/lib/types';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

const taskSchema = z.object({
  description: z.string().min(1, 'Task description is required').max(500, 'Task description is too long'),
});

type TaskForm = z.infer<typeof taskSchema>;

interface TaskSubmissionProps {
  onTaskComplete?: (artifactId: string) => void;
}

const TaskSubmission: React.FC<TaskSubmissionProps> = ({ onTaskComplete }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [appliedRules, setAppliedRules] = useState<string>('');
  const [ruleConflicts, setRuleConflicts] = useState<string[]>([]);

  const maxRetries = 2;

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset
  } = useForm<TaskForm>({
    resolver: zodResolver(taskSchema)
  });

  // Load agents on component mount
  useEffect(() => {
    const loadAgents = async () => {
      if (!user) return;
      
      try {
        const agentsList = await getAgentsByBusiness(user.uid);
        setAgents(agentsList);
        
        // Select the first agent by default
        if (agentsList.length > 0 && !selectedAgentId) {
          setSelectedAgentId(agentsList[0].id);
        }
      } catch (error) {
        console.error('Error loading agents:', error);
        toast({
          title: 'Error',
          description: 'Failed to load agents. Please try again.',
          variant: 'destructive',
        });
      }
    };

    loadAgents();
  }, [user, selectedAgentId, toast]);

  // Load and display applied rules when agent changes
  useEffect(() => {
    const loadAppliedRules = async () => {
      if (!user || !selectedAgentId) return;
      
      try {
        const { appliedRules, conflicts } = await getAggregatedRules(user.uid, selectedAgentId, null, null);
        
        // Update applied rules summary
        setAppliedRules(getRulesSummary(appliedRules));
        
        // Update conflict messages
        const conflictMessages = conflicts.map(conflict => conflict.message);
        setRuleConflicts(conflictMessages);
        
      } catch (error) {
        console.error('Error loading applied rules:', error);
        setAppliedRules('Error loading rules');
        setRuleConflicts([]);
      }
    };

    loadAppliedRules();
  }, [user, selectedAgentId]);

  const onSubmit = async (data: TaskForm) => {
    if (!user || !selectedAgentId) return;

    setIsSubmitting(true);
    setRetryCount(0);

    try {
      // Get the selected agent
      const selectedAgent = agents.find(agent => agent.id === selectedAgentId);
      if (!selectedAgent) {
        throw new Error('Selected agent not found');
      }
      
      // Get applied rules for this task
      const { appliedRules, conflicts } = await getAggregatedRules(
        user.uid, 
        selectedAgentId, 
        null, // No specific task ID for new tasks
        data.description // Pass task description for topic detection
      );
      
      console.log('Applied rules:', appliedRules);
      console.log('Rule conflicts:', conflicts);
      
      // Convert rules to strings for the AI
      const ruleStrings = rulesToStrings(appliedRules);
      
      // Generate content using AI with retry logic
      console.log('Generating content with AI...');
      let content: string;
      let title: string;
      
      try {
        // Generate content using AI
        content = await generateContent(
          data.description,
          'your business',
          ruleStrings,
          selectedAgent.role,
          'FAST',
          user.uid
        );
        
        console.log('Content generated successfully');
        
        // Extract title from the generated content instead of generating separately
        const titleMatch = content.match(/^#\s+(.+)$/m);
        title = titleMatch ? titleMatch[1].trim() : 'Untitled';
        
        // Log successful content generation
        await logEvent(user.uid, 'TaskSubmission', 'info', 'Content generated successfully', {
          taskId: data.description.substring(0, 50),
          contentLength: content.length,
          titleLength: title.length,
          rulesApplied: appliedRules.length,
          ruleConflicts: conflicts.length
        });
        
      } catch (error) {
        console.error('AI generation error:', error);
        
        // Log AI generation error
        await logEvent(user.uid, 'TaskSubmission', 'error', 'AI content generation failed', {
          taskId: data.description.substring(0, 50),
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
            selectedAgent.role,
            'FAST',
            user.uid
          );
          
          // Extract title from the generated content instead of generating separately
          const titleMatch = content.match(/^#\s+(.+)$/m);
          title = titleMatch ? titleMatch[1].trim() : 'Untitled';
          
          // Log successful retry
          await logEvent(user.uid, 'TaskSubmission', 'info', 'Content generated on retry', {
            taskId: data.description.substring(0, 50),
            retryCount: retryCount + 1
          });
        } else {
          throw new Error('Failed to generate content after multiple attempts. Please try again.');
        }
      }
      
      // Create the task
      const taskId = await createTask({
        title: title,
        description: data.description,
        businessId: user.uid,
        agentId: selectedAgentId,
        status: 'completed',
      });
      
      // Create the artifact
      const artifactId = await createArtifact({
        title,
        content,
        taskId,
        businessId: user.uid,
        agentId: selectedAgentId,
        status: 'preview',
        rulesApplied: appliedRules,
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
        description: 'Your content has been created successfully.',
      });
      
      // Reset form
      reset();
      
      // Notify parent component
      if (onTaskComplete) {
        onTaskComplete(artifactId);
      }
      
    } catch (error) {
      console.error('Error submitting task:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to submit task. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAgentSelect = (agentId: string) => {
    setSelectedAgentId(agentId);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span>Create Content</span>
          {appliedRules && (
            <Badge variant="secondary" className="text-xs">
              {appliedRules}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Agent Selection */}
          <div className="space-y-2">
            <Label htmlFor="agent">Select Agent</Label>
            <Tabs value={selectedAgentId} onValueChange={handleAgentSelect} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                {agents.map((agent) => (
                  <TabsTrigger key={agent.id} value={agent.id} className="text-sm">
                    {agent.name}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {/* Task Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Task Description</Label>
            <Textarea
              id="description"
              placeholder="Describe what content you want to create (e.g., 'Write a 500-word blog post about eco-friendly packaging')"
              {...register('description')}
              className="min-h-[100px]"
            />
            {errors.description && (
              <p className="text-sm text-destructive">{errors.description.message}</p>
            )}
          </div>

          {/* Applied Rules Display */}
          {appliedRules && appliedRules !== 'No rules applied' && (
            <div className="space-y-2">
              <Label>Rules Being Applied</Label>
              <div className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                {appliedRules}
              </div>
            </div>
          )}

          {/* Rule Conflicts Display */}
          {ruleConflicts.length > 0 && (
            <div className="space-y-2">
              <Label>Rule Conflicts Resolved</Label>
              <div className="text-sm text-amber-600 bg-amber-50 p-3 rounded-md border border-amber-200">
                {ruleConflicts.map((conflict, index) => (
                  <div key={index} className="mb-1">
                    ⚠️ {conflict}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Submit Button */}
          <Button 
            type="submit" 
            disabled={isSubmitting || !selectedAgentId}
            className="w-full"
          >
            {isSubmitting ? 'Generating Content...' : 'Generate Content'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default TaskSubmission; 