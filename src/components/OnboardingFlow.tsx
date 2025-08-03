import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/components/ui/use-toast';
import { createBusiness, createAgent, createRule, logEvent, createUserMetric } from '@/lib/firestore';
import type { Business, Agent, Rule } from '@/lib/types';

// Onboarding step schemas
const businessSchema = z.object({
  name: z.string().min(2, 'Business name must be at least 2 characters'),
  context: z.string().min(10, 'Please provide more context about your business'),
});

const marketingRulesSchema = z.object({
  tone: z.string().min(1, 'Please select a tone'),
  spelling: z.string().min(1, 'Please select spelling preference'),
  style: z.string().min(1, 'Please select a style'),
  additionalRules: z.string().optional(),
});

const agentSchema = z.object({
  name: z.string().min(2, 'Agent name must be at least 2 characters'),
  role: z.string().min(10, 'Please describe the agent\'s role'),
});

type BusinessForm = z.infer<typeof businessSchema>;
type MarketingRulesForm = z.infer<typeof marketingRulesSchema>;
type AgentForm = z.infer<typeof agentSchema>;

interface OnboardingStep {
  id: number;
  title: string;
  description: string;
  component: React.ReactNode;
}

const OnboardingFlow: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [agentId, setAgentId] = useState<string | null>(null);

  // Business form
  const businessForm = useForm<BusinessForm>({
    resolver: zodResolver(businessSchema),
  });

  // Marketing rules form
  const marketingRulesForm = useForm<MarketingRulesForm>({
    resolver: zodResolver(marketingRulesSchema),
  });

  // Agent form
  const agentForm = useForm<AgentForm>({
    resolver: zodResolver(agentSchema),
  });

  const handleBusinessSubmit = async (data: BusinessForm) => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      // Use user's UID as the business ID to match Firestore rules
      const businessId = user.uid;
      console.log('Creating business with ID:', businessId);
      console.log('Business data:', { name: data.name, context: data.context });
      
      await createBusiness({
        id: businessId, // Pass the ID explicitly
        name: data.name,
        context: data.context,
      });
      setBusinessId(businessId);
      
      console.log('Business created successfully');
      
      // Log successful business creation
      await logEvent(user.uid, 'OnboardingFlow', 'info', 'Business created successfully', {
        businessName: data.name,
        step: 'business'
      });
      
      toast({
        title: 'Business created!',
        description: 'Your business context has been saved.',
      });
      
      setCurrentStep(1);
    } catch (error) {
      console.error('Error creating business:', error);
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        code: error instanceof Error && 'code' in error ? (error as Error & { code?: string }).code : undefined,
        stack: error instanceof Error ? error.stack : undefined
      });
      
      // Log error
      await logEvent(user.uid, 'OnboardingFlow', 'error', 'Failed to create business', {
        error: error instanceof Error ? error.message : 'Unknown error',
        step: 'business'
      });
      
      toast({
        title: 'Error',
        description: 'Failed to create business. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleMarketingRulesSubmit = async (data: MarketingRulesForm) => {
    if (!user || !businessId) return;
    
    setIsLoading(true);
    try {
      // Create rules for the business
      const rules: Omit<Rule, 'id' | 'createdAt' | 'updatedAt'>[] = [
        {
          type: 'tone',
          value: data.tone,
          scope: 'company',
          businessId,
        },
        {
          type: 'spelling',
          value: data.spelling,
          scope: 'company',
          businessId,
        },
        {
          type: 'style',
          value: data.style,
          scope: 'company',
          businessId,
        },
      ];

      // Add additional rules if provided
      if (data.additionalRules) {
        rules.push({
          type: 'other',
          value: data.additionalRules,
          scope: 'company',
          businessId,
        });
      }

      // Save all rules
      await Promise.all(rules.map(rule => createRule(rule)));

      // Log successful rules creation
      await logEvent(user.uid, 'OnboardingFlow', 'info', 'Marketing rules saved successfully', {
        rulesCount: rules.length,
        step: 'marketing-rules'
      });

      toast({
        title: 'Marketing rules saved!',
        description: 'Your content preferences have been configured.',
      });
      
      setCurrentStep(2);
    } catch (error) {
      console.error('Error saving marketing rules:', error);
      
      // Log error
      await logEvent(user.uid, 'OnboardingFlow', 'error', 'Failed to save marketing rules', {
        error: error instanceof Error ? error.message : 'Unknown error',
        step: 'marketing-rules'
      });
      
      toast({
        title: 'Error',
        description: 'Failed to save marketing rules. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAgentSubmit = async (data: AgentForm) => {
    if (!user || !businessId) return;
    
    setIsLoading(true);
    try {
      // Create the agent
      const agentId = await createAgent({
        name: data.name,
        role: data.role,
        businessId,
        functionId: 'marketing', // Hard-coded for MVP
        rules: [],
      });
      setAgentId(agentId);
      
      // Log successful agent creation
      await logEvent(user.uid, 'OnboardingFlow', 'info', 'Agent created successfully', {
        agentName: data.name,
        step: 'agent'
      });
      
      toast({
        title: 'Agent created!',
        description: 'Your AI agent is ready to help with content creation.',
      });
      
      // Log onboarding completion
      await logEvent(user.uid, 'OnboardingFlow', 'info', 'Onboarding completed successfully', {
        totalSteps: 3,
        completionTime: Date.now() // You could calculate actual time if needed
      });
      
      // Create onboarding metric
      await createUserMetric(user.uid, 'onboarding', 1, {
        totalSteps: 3,
        completionTime: Date.now()
      });
      
      // Refresh the page to trigger onboarding completion check
      window.location.reload();
    } catch (error) {
      console.error('Error creating agent:', error);
      
      // Log error
      await logEvent(user.uid, 'OnboardingFlow', 'error', 'Failed to create agent', {
        error: error instanceof Error ? error.message : 'Unknown error',
        step: 'agent'
      });
      
      toast({
        title: 'Error',
        description: 'Failed to create agent. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const steps: OnboardingStep[] = [
    {
      id: 0,
      title: 'Tell us about your business',
      description: 'Help us understand your business context for better content generation.',
      component: (
        <form onSubmit={businessForm.handleSubmit(handleBusinessSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Business Name</Label>
            <Input
              id="name"
              {...businessForm.register('name')}
              placeholder="e.g., EcoStyle Fashion"
            />
            {businessForm.formState.errors.name && (
              <p className="text-sm text-red-500">{businessForm.formState.errors.name.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="context">Business Context</Label>
            <Textarea
              id="context"
              {...businessForm.register('context')}
              placeholder="Describe your business, target audience, and what you do..."
              rows={4}
            />
            {businessForm.formState.errors.context && (
              <p className="text-sm text-red-500">{businessForm.formState.errors.context.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Continue'}
          </Button>
        </form>
      ),
    },
    {
      id: 1,
      title: 'Set your content preferences',
      description: 'Define how you want your content to sound and look.',
      component: (
        <form onSubmit={marketingRulesForm.handleSubmit(handleMarketingRulesSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tone">Content Tone</Label>
            <select
              {...marketingRulesForm.register('tone')}
              className="w-full p-2 border rounded-md"
            >
              <option value="">Select a tone</option>
              <option value="professional">Professional</option>
              <option value="casual">Casual & Friendly</option>
              <option value="formal">Formal</option>
              <option value="conversational">Conversational</option>
              <option value="enthusiastic">Enthusiastic</option>
            </select>
            {marketingRulesForm.formState.errors.tone && (
              <p className="text-sm text-red-500">{marketingRulesForm.formState.errors.tone.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="spelling">Spelling Preference</Label>
            <select
              {...marketingRulesForm.register('spelling')}
              className="w-full p-2 border rounded-md"
            >
              <option value="">Select spelling</option>
              <option value="US English">US English</option>
              <option value="UK English">UK English</option>
              <option value="Australian English">Australian English</option>
            </select>
            {marketingRulesForm.formState.errors.spelling && (
              <p className="text-sm text-red-500">{marketingRulesForm.formState.errors.spelling.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="style">Content Style</Label>
            <select
              {...marketingRulesForm.register('style')}
              className="w-full p-2 border rounded-md"
            >
              <option value="">Select a style</option>
              <option value="concise">Concise & Direct</option>
              <option value="detailed">Detailed & Comprehensive</option>
              <option value="storytelling">Storytelling</option>
              <option value="technical">Technical</option>
            </select>
            {marketingRulesForm.formState.errors.style && (
              <p className="text-sm text-red-500">{marketingRulesForm.formState.errors.style.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="additionalRules">Additional Rules (Optional)</Label>
            <Textarea
              id="additionalRules"
              {...marketingRulesForm.register('additionalRules')}
              placeholder="Any specific guidelines, brand voice, or preferences..."
              rows={3}
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCurrentStep(0)}
              className="flex-1"
            >
              Back
            </Button>
            <Button type="submit" className="flex-1" disabled={isLoading}>
              {isLoading ? 'Saving...' : 'Continue'}
            </Button>
          </div>
        </form>
      ),
    },
    {
      id: 2,
      title: 'Create your first AI agent',
      description: 'Set up an AI agent to help with your content creation.',
      component: (
        <form onSubmit={agentForm.handleSubmit(handleAgentSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="agentName">Agent Name</Label>
            <Input
              id="agentName"
              {...agentForm.register('name')}
              placeholder="e.g., SEO Content Agent"
            />
            {agentForm.formState.errors.name && (
              <p className="text-sm text-red-500">{agentForm.formState.errors.name.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="role">Agent Role</Label>
            <Textarea
              id="role"
              {...agentForm.register('role')}
              placeholder="Describe what this agent should help you with (e.g., SEO blog writing, social media posts, email campaigns)..."
              rows={3}
            />
            {agentForm.formState.errors.role && (
              <p className="text-sm text-red-500">{agentForm.formState.errors.role.message}</p>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCurrentStep(1)}
              className="flex-1"
            >
              Back
            </Button>
            <Button type="submit" className="flex-1" disabled={isLoading}>
              {isLoading ? 'Creating...' : 'Complete Setup'}
            </Button>
          </div>
        </form>
      ),
    },
  ];

  const currentStepData = steps[currentStep];
  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Welcome to AI Agent Platform</h1>
          <p className="text-muted-foreground mb-4">
            Let's set up your first AI agent in under 10 minutes
          </p>
          <Progress value={progress} className="w-full" />
          <p className="text-sm text-muted-foreground mt-2">
            Step {currentStep + 1} of {steps.length}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{currentStepData.title}</CardTitle>
            <CardDescription>{currentStepData.description}</CardDescription>
          </CardHeader>
          <CardContent>
            {currentStepData.component}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OnboardingFlow; 