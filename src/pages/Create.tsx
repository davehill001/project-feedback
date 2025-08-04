import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { createAgent, logEvent, createUserMetric, getBusiness } from '@/lib/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, ArrowLeft } from 'lucide-react';
import OnboardingFlow from '@/components/OnboardingFlow';
import TaskSubmission from '@/components/TaskSubmission';

const Create: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    role: '',
    rules: ''
  });
  const [businessExists, setBusinessExists] = useState<boolean | null>(null);

  const isAgentCreationMode = searchParams.get('mode') === 'agent';
  const selectedAgentId = searchParams.get('agent');

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    // Check if business already exists
    const checkBusinessExists = async () => {
      try {
        const business = await getBusiness(user.uid);
        setBusinessExists(!!business);
      } catch (error) {
        console.error('Error checking business existence:', error);
        setBusinessExists(false);
      }
    };

    checkBusinessExists();
  }, [user, navigate]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!formData.name.trim() || !formData.role.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all required fields.',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    try {
      const agentId = await createAgent({
        businessId: user.uid,
        name: formData.name.trim(),
        role: formData.role.trim(),
        functionId: 'marketing', // Default to marketing function
        rules: [] // Empty array of Rule objects
      });

      // Log the agent creation
      await logEvent(user.uid, 'agent_creation', 'info', 'Agent created successfully', {
        agentId,
        agentName: formData.name,
        agentRole: formData.role
      });

      // Record metric
      await createUserMetric(user.uid, 'onboarding');

      toast({
        title: 'Agent Created',
        description: `${formData.name} has been created successfully!`,
      });

      // Navigate back to dashboard
      navigate('/dashboard');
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

  const handleTaskComplete = (artifactId: string) => {
    // Navigate to the work page to view the generated content
    navigate(`/work?artifact=${artifactId}`);
  };

  // Show loading while checking business existence
  if (businessExists === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <h1 className="text-xl font-semibold">Loading...</h1>
        </div>
      </div>
    );
  }

  // Show agent creation form
  if (isAgentCreationMode) {
    return (
      <div className="container mx-auto p-6 max-w-2xl">
        <div className="mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate('/dashboard')}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          <h1 className="text-3xl font-bold">Create New Agent</h1>
          <p className="text-muted-foreground">
            Define your AI agent's role and capabilities
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Agent Configuration</CardTitle>
            <CardDescription>
              Create a new AI agent with specific role and rules
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateAgent} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="name">Agent Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., SEO Research Agent"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Agent Role *</Label>
                <Input
                  id="role"
                  placeholder="e.g., Content Research and SEO Optimization"
                  value={formData.role}
                  onChange={(e) => handleInputChange('role', e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="rules">Initial Rules (Optional)</Label>
                <Textarea
                  id="rules"
                  placeholder="Enter any specific rules or guidelines for this agent..."
                  value={formData.rules}
                  onChange={(e) => handleInputChange('rules', e.target.value)}
                  rows={3}
                />
                <p className="text-sm text-muted-foreground">
                  You can add more rules later in the Rules section
                </p>
              </div>

              <div className="flex gap-4 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate('/dashboard')}
                  disabled={isLoading}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating Agent...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" />
                      Create Agent
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show task submission form (default behavior)
  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-6">
        <Button
          variant="ghost"
          onClick={() => navigate('/dashboard')}
          className="mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>
        <h1 className="text-3xl font-bold">Create Content</h1>
        <p className="text-muted-foreground">
          Generate content with your AI agents
        </p>
      </div>

      <TaskSubmission onTaskComplete={handleTaskComplete} />
    </div>
  );
};

export default Create; 