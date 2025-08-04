import React, { useState, useEffect } from 'react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { createBusiness, createAgent, createRule, logEvent, createUserMetric, getBusiness } from '@/lib/firestore';
import { generateContent } from '@/lib/openrouter';
import { 
  Building2, 
  MessageSquare, 
  User, 
  Sparkles,
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  Loader2
} from 'lucide-react';
import type { Business, Agent, Rule } from '@/lib/types';

// Onboarding step schemas
const businessSchema = z.object({
  name: z.string().min(2, 'Business name must be at least 2 characters'),
  context: z.string().min(10, 'Please provide more context about your business'),
});

const contentPresetsSchema = z.object({
  contentTypes: z.array(z.string()).min(1, 'Please select at least one content type'),
  tone: z.string().min(1, 'Please select a tone'),
  style: z.string().min(1, 'Please select a style'),
});

const rulesSchema = z.object({
  additionalRules: z.string().optional(),
});

const agentSchema = z.object({
  name: z.string().min(2, 'Agent name must be at least 2 characters'),
  role: z.string().min(10, 'Please describe the agent\'s role'),
});

type BusinessForm = z.infer<typeof businessSchema>;
type ContentPresetsForm = z.infer<typeof contentPresetsSchema>;
type RulesForm = z.infer<typeof rulesSchema>;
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
  const [sampleContent, setSampleContent] = useState<string>('');
  const [isGeneratingSample, setIsGeneratingSample] = useState(false);
  const [businessExists, setBusinessExists] = useState<boolean | null>(null);

  // Business form
  const businessForm = useForm<BusinessForm>({
    resolver: zodResolver(businessSchema),
  });

  // Content presets form
  const contentPresetsForm = useForm<ContentPresetsForm>({
    resolver: zodResolver(contentPresetsSchema),
    defaultValues: {
      contentTypes: [],
      tone: '',
      style: ''
    }
  });

  // Rules form
  const rulesForm = useForm<RulesForm>({
    resolver: zodResolver(rulesSchema),
  });

  // Agent form
  const agentForm = useForm<AgentForm>({
    resolver: zodResolver(agentSchema),
  });

  const contentTypes = [
    { value: 'blog', label: 'Blog Posts' },
    { value: 'email', label: 'Email Campaigns' },
    { value: 'social', label: 'Social Media Posts' },
    { value: 'ad', label: 'Ad Copy' },
    { value: 'landing', label: 'Landing Pages' }
  ];

  const tones = [
    { value: 'professional', label: 'Professional' },
    { value: 'casual', label: 'Casual' },
    { value: 'friendly', label: 'Friendly' },
    { value: 'formal', label: 'Formal' },
    { value: 'conversational', label: 'Conversational' }
  ];

  const styles = [
    { value: 'concise', label: 'Concise' },
    { value: 'detailed', label: 'Detailed' },
    { value: 'storytelling', label: 'Storytelling' },
    { value: 'technical', label: 'Technical' },
    { value: 'creative', label: 'Creative' }
  ];

  // Check if business exists on component mount
  useEffect(() => {
    const checkBusinessExists = async () => {
      if (!user) return;
      
      try {
        const business = await getBusiness(user.uid);
        const exists = !!business;
        setBusinessExists(exists);
        
        if (exists) {
          // If business exists, skip to content preferences step (step 1)
          setCurrentStep(1);
          setBusinessId(user.uid);
        }
      } catch (error) {
        console.error('Error checking business existence:', error);
        setBusinessExists(false);
      }
    };

    checkBusinessExists();
  }, [user]);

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
      toast({
        title: 'Error',
        description: 'Failed to create business. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleContentPresetsSubmit = async (data: ContentPresetsForm) => {
    setIsLoading(true);
    try {
      // Create rules for content types, tone, and style
      const rules = [
        {
          type: 'style' as const,
          value: `Content types: ${data.contentTypes.join(', ')}`,
          scope: 'company' as const,
          businessId: user?.uid || ''
        },
        {
          type: 'tone' as const,
          value: `Tone: ${data.tone}`,
          scope: 'company' as const,
          businessId: user?.uid || ''
        },
        {
          type: 'style' as const,
          value: `Style: ${data.style}`,
          scope: 'company' as const,
          businessId: user?.uid || ''
        }
      ];

      // Save rules
      for (const rule of rules) {
        await createRule(rule);
      }

      toast({
        title: 'Content preferences saved!',
        description: 'Your content preferences have been configured.',
      });
      
      setCurrentStep(2);
    } catch (error) {
      console.error('Error saving content presets:', error);
      toast({
        title: 'Error',
        description: 'Failed to save content preferences. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRulesSubmit = async (data: RulesForm) => {
    setIsLoading(true);
    try {
      // Save additional rules if provided
      if (data.additionalRules?.trim()) {
        await createRule({
          type: 'other',
          value: data.additionalRules.trim(),
          scope: 'company',
          businessId: user?.uid || ''
        });
      }

      toast({
        title: 'Rules saved!',
        description: 'Your additional rules have been saved.',
      });
      
      setCurrentStep(3);
    } catch (error) {
      console.error('Error saving rules:', error);
      toast({
        title: 'Error',
        description: 'Failed to save rules. Please try again.',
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
      // Create agent
      const agentId = await createAgent({
        name: data.name,
        role: data.role,
        businessId: businessId,
        functionId: 'marketing', // Default marketing function
        rules: []
      });
      setAgentId(agentId);
      
      // Log successful agent creation
      await logEvent(user.uid, 'OnboardingFlow', 'info', 'Agent created successfully', {
        agentName: data.name,
        step: 'agent'
      });
      
      // Create onboarding metric
      await createUserMetric(user.uid, 'onboarding', 1, {
        agentName: data.name,
        onboardingCompleted: true
      });
      
      toast({
        title: 'Agent created!',
        description: 'Your AI agent is ready to help you create content.',
      });
      
      // Redirect to dashboard
      window.location.href = '/dashboard';
    } catch (error) {
      console.error('Error creating agent:', error);
      toast({
        title: 'Error',
        description: 'Failed to create agent. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateSample = async () => {
    const businessData = businessForm.getValues();
    const contentData = contentPresetsForm.getValues();
    const rulesData = rulesForm.getValues();

    if (!businessData.name || !contentData.contentTypes.length) {
      toast({
        title: 'Missing Information',
        description: 'Please complete the business and content type information first.',
        variant: 'destructive',
      });
      return;
    }

    setIsGeneratingSample(true);
    try {
      const task = `Generate a sample ${contentData.contentTypes[0]} for ${businessData.name} with a ${contentData.tone} tone and ${contentData.style} style.`;
      const businessContext = businessData.context;
      const rules = [
        `Tone: ${contentData.tone}`,
        `Style: ${contentData.style}`,
        `Content types: ${contentData.contentTypes.join(', ')}`
      ];
      const agentRole = 'Marketing Assistant';
      
      const sample = await generateContent(task, businessContext, rules, agentRole);
      setSampleContent(sample);
      
      toast({
        title: 'Sample generated!',
        description: 'Here\'s a preview of what your AI agent can create.',
      });
    } catch (error) {
      console.error('Error generating sample:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate sample. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGeneratingSample(false);
    }
  };

  const nextStep = () => {
    if (currentStep < 3) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const steps: OnboardingStep[] = [
    {
      id: 0,
      title: 'Business Information',
      description: 'Tell us about your business',
      component: (
        <form onSubmit={businessForm.handleSubmit(handleBusinessSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="business-name">Business Name</Label>
            <Input
              id="business-name"
              placeholder="Enter your business name"
              {...businessForm.register('name')}
            />
            {businessForm.formState.errors.name && (
              <p className="text-sm text-red-500">{businessForm.formState.errors.name.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="business-context">Business Context</Label>
            <Textarea
              id="business-context"
              placeholder="Describe your business, industry, target audience, and what kind of content you create..."
              {...businessForm.register('context')}
              className="min-h-[100px]"
            />
            {businessForm.formState.errors.context && (
              <p className="text-sm text-red-500">{businessForm.formState.errors.context.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? 'Creating...' : 'Continue'}
          </Button>
        </form>
      )
    },
    {
      id: 1,
      title: 'Content Preferences',
      description: 'Choose your content types and style',
      component: (
        <form onSubmit={contentPresetsForm.handleSubmit(handleContentPresetsSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Content Types</Label>
            <div className="grid grid-cols-2 gap-2">
              {contentTypes.map((type) => (
                <div key={type.value} className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id={type.value}
                    value={type.value}
                    {...contentPresetsForm.register('contentTypes')}
                    className="rounded"
                  />
                  <Label htmlFor={type.value} className="text-sm">{type.label}</Label>
                </div>
              ))}
            </div>
            {contentPresetsForm.formState.errors.contentTypes && (
              <p className="text-sm text-red-500">{contentPresetsForm.formState.errors.contentTypes.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="tone">Tone</Label>
            <Select onValueChange={(value) => contentPresetsForm.setValue('tone', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select a tone" />
              </SelectTrigger>
              <SelectContent>
                {tones.map((tone) => (
                  <SelectItem key={tone.value} value={tone.value}>
                    {tone.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {contentPresetsForm.formState.errors.tone && (
              <p className="text-sm text-red-500">{contentPresetsForm.formState.errors.tone.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="style">Style</Label>
            <Select onValueChange={(value) => contentPresetsForm.setValue('style', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select a style" />
              </SelectTrigger>
              <SelectContent>
                {styles.map((style) => (
                  <SelectItem key={style.value} value={style.value}>
                    {style.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {contentPresetsForm.formState.errors.style && (
              <p className="text-sm text-red-500">{contentPresetsForm.formState.errors.style.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Continue'}
          </Button>
        </form>
      )
    },
    {
      id: 2,
      title: 'Additional Rules',
      description: 'Add any specific rules or preferences',
      component: (
        <form onSubmit={rulesForm.handleSubmit(handleRulesSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="additional-rules">Additional Rules (Optional)</Label>
            <Textarea
              id="additional-rules"
              placeholder="e.g., Always include a call-to-action, Use bullet points for lists, Include relevant keywords..."
              {...rulesForm.register('additionalRules')}
              className="min-h-[100px]"
            />
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Continue'}
          </Button>
        </form>
      )
    },
    {
      id: 3,
      title: 'Create Your Agent',
      description: 'Set up your AI agent',
      component: (
        <div className="space-y-6">
          {/* Sample Preview */}
          {sampleContent && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5" />
                  Sample Preview
                </CardTitle>
                <CardDescription>
                  Here's what your AI agent can create for you
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm whitespace-pre-wrap">{sampleContent}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Generate Sample Button */}
          <Button 
            onClick={handleGenerateSample} 
            variant="outline" 
            className="w-full"
            disabled={isGeneratingSample}
          >
            {isGeneratingSample ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating Sample...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Generate Sample
              </>
            )}
          </Button>

          {/* Agent Form */}
          <form onSubmit={agentForm.handleSubmit(handleAgentSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="agent-name">Agent Name</Label>
              <Input
                id="agent-name"
                placeholder="e.g., Marketing Assistant, Content Creator..."
                {...agentForm.register('name')}
              />
              {agentForm.formState.errors.name && (
                <p className="text-sm text-red-500">{agentForm.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="agent-role">Agent Role</Label>
              <Textarea
                id="agent-role"
                placeholder="Describe what this agent should do, e.g., Create engaging blog posts, Write compelling email campaigns..."
                {...agentForm.register('role')}
                className="min-h-[80px]"
              />
              {agentForm.formState.errors.role && (
                <p className="text-sm text-red-500">{agentForm.formState.errors.role.message}</p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Creating Agent...' : 'Create Agent'}
            </Button>
          </form>
        </div>
      )
    }
  ];

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-2xl">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Set Up Your AI Agent</CardTitle>
            <CardDescription>
              Let's configure your AI agent in a few simple steps
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Show loading while checking business existence */}
            {businessExists === null ? (
              <div className="text-center py-8">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                <p className="text-muted-foreground">Checking your setup...</p>
              </div>
            ) : (
              <>
                {/* Progress Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Step {currentStep + 1} of {steps.length}</span>
                    <span>{Math.round(((currentStep + 1) / steps.length) * 100)}%</span>
                  </div>
                  <Progress value={((currentStep + 1) / steps.length) * 100} />
                </div>

                {/* Step Indicator */}
                <div className="flex items-center justify-center space-x-2">
                  {steps.map((step, index) => (
                    <div
                      key={step.id}
                      className={`flex items-center space-x-2 ${
                        index <= currentStep ? 'text-primary' : 'text-muted-foreground'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                        index < currentStep 
                          ? 'bg-primary text-primary-foreground' 
                          : index === currentStep 
                            ? 'bg-primary/20 text-primary' 
                            : 'bg-muted text-muted-foreground'
                      }`}>
                        {index < currentStep ? (
                          <CheckCircle className="h-4 w-4" />
                        ) : (
                          index + 1
                        )}
                      </div>
                      {index < steps.length - 1 && (
                        <div className={`w-8 h-0.5 ${
                          index < currentStep ? 'bg-primary' : 'bg-muted'
                        }`} />
                      )}
                    </div>
                  ))}
                </div>

                {/* Step Content */}
                <div className="space-y-4">
                  <div className="text-center">
                    <h3 className="text-lg font-semibold">{steps[currentStep].title}</h3>
                    <p className="text-muted-foreground">{steps[currentStep].description}</p>
                  </div>
                  
                  {steps[currentStep].component}
                </div>

                {/* Navigation */}
                <div className="flex justify-between">
                  <Button
                    variant="outline"
                    onClick={prevStep}
                    disabled={currentStep === 0}
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Previous
                  </Button>
                  
                  {currentStep < steps.length - 1 && (
                    <Button
                      onClick={nextStep}
                      disabled={currentStep === steps.length - 1}
                    >
                      Next
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OnboardingFlow; 