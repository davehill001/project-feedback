import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/lib/auth';
import { useOnboarding } from '@/hooks/useOnboarding';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { getArtifactsByBusiness, getRulesByScope, updateArtifact } from '@/lib/firestore';
import { generateContent, generateTitle } from '@/lib/openrouter';
import OnboardingFlow from '@/components/OnboardingFlow';
import TaskSubmission from '@/components/TaskSubmission';
import ArtifactViewer from '@/components/ArtifactViewer';
import type { Artifact } from '@/lib/types';

const Create: React.FC = () => {
  const { user, signOut } = useAuth();
  const { hasCompletedOnboarding, isLoading } = useOnboarding();
  const { toast } = useToast();
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [isLoadingArtifacts, setIsLoadingArtifacts] = useState(false);
  const [selectedArtifact, setSelectedArtifact] = useState<Artifact | null>(null);
  const retryCountRef = useRef(0);
  const maxRetries = 3;

  // Load artifacts when user completes onboarding
  useEffect(() => {
    const loadArtifacts = async () => {
      if (!user || !hasCompletedOnboarding) return;
      
      try {
        setIsLoadingArtifacts(true);
        const userArtifacts = await getArtifactsByBusiness(user.uid, 10); // Get last 10 artifacts
        setArtifacts(userArtifacts);
        retryCountRef.current = 0; // Reset retry count on success
      } catch (error) {
        console.error('Error loading artifacts:', error);
        
        // Check if it's an index error and we haven't exceeded retries
        if (error instanceof Error && error.message.includes('index') && retryCountRef.current < maxRetries) {
          retryCountRef.current += 1;
          toast({
            title: 'Setting up database...',
            description: `Please wait while we prepare your workspace. (Attempt ${retryCountRef.current}/${maxRetries})`,
            variant: 'default',
          });
          
          // Retry after a delay
          setTimeout(() => {
            loadArtifacts();
          }, 5000); // Wait 5 seconds before retry
        } else if (error instanceof Error && error.message.includes('index')) {
          toast({
            title: 'Database setup in progress',
            description: 'Your workspace is being prepared. Please try again in a few minutes.',
            variant: 'default',
          });
        } else {
          toast({
            title: 'Error',
            description: 'Failed to load recent work. Please try refreshing the page.',
            variant: 'destructive',
          });
        }
      } finally {
        setIsLoadingArtifacts(false);
      }
    };

    loadArtifacts();
  }, [user, hasCompletedOnboarding, toast]);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const handleTaskComplete = (artifactId: string) => {
    // Reload artifacts to show the new one
    const loadArtifacts = async () => {
      if (!user) return;
      
      try {
        const userArtifacts = await getArtifactsByBusiness(user.uid, 10);
        setArtifacts(userArtifacts);
        
        // Find and select the new artifact
        const newArtifact = userArtifacts.find(a => a.id === artifactId);
        if (newArtifact) {
          setSelectedArtifact(newArtifact);
        }
      } catch (error) {
        console.error('Error reloading artifacts:', error);
      }
    };

    loadArtifacts();
  };

  const handleArtifactFeedback = (artifactId: string) => {
    // This is now handled by the ArtifactViewer component
    // The feedback interface is integrated directly into the viewer
    console.log('Feedback requested for artifact:', artifactId);
  };

  const handleArtifactRegenerate = async (artifactId: string) => {
    if (!user) return;
    
    try {
      // Find the artifact to regenerate
      const artifactToRegenerate = artifacts.find(a => a.id === artifactId);
      if (!artifactToRegenerate) {
        toast({
          title: 'Error',
          description: 'Artifact not found for regeneration.',
          variant: 'destructive',
        });
        return;
      }

      // Get updated rules for regeneration
      const businessRules = await getRulesByScope(user.uid, 'company');
      const ruleStrings = businessRules.map(rule => `${rule.type}: ${rule.value}`);
      
      // Generate new content
      const content = await generateContent(
        'Regenerate the previous content with updated rules and feedback',
        'your business',
        ruleStrings,
        'content generation'
      );
      
      const title = await generateTitle(content);
      
      // Update the artifact
      await updateArtifact(artifactId, {
        content,
        title,
        status: 'preview',
        rulesApplied: businessRules,
        updatedAt: new Date(),
      });
      
      // Reload artifacts to show the updated one
      const userArtifacts = await getArtifactsByBusiness(user.uid, 10);
      setArtifacts(userArtifacts);
      
      // Find and select the updated artifact
      const updatedArtifact = userArtifacts.find(a => a.id === artifactId);
      if (updatedArtifact) {
        setSelectedArtifact(updatedArtifact);
      }
      
      toast({
        title: 'Content Regenerated!',
        description: 'Your content has been updated with the new rules.',
      });
      
    } catch (error) {
      console.error('Error regenerating artifact:', error);
      toast({
        title: 'Error',
        description: 'Failed to regenerate content. Please try again.',
        variant: 'destructive',
      });
    }
  };

  // Show loading state while checking onboarding
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex justify-center items-center h-64">
            <div className="text-center">
              <h2 className="text-xl font-semibold mb-2">Loading...</h2>
              <p className="text-muted-foreground">Checking your setup</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Show onboarding if not completed
  if (!hasCompletedOnboarding) {
    return <OnboardingFlow />;
  }

  // Main dashboard for users who have completed onboarding
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-lg font-semibold">AI Agent Platform</h1>
            <Badge variant="secondary">MVP</Badge>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-sm text-muted-foreground">
              Welcome, {user?.email}
            </span>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto p-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left Column - Task Submission */}
          <div className="space-y-6">
            <TaskSubmission onTaskComplete={handleTaskComplete} />
            
            {/* Recent Work */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Work</CardTitle>
                <CardDescription>
                  Your recently generated content
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingArtifacts ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>Loading recent work...</p>
                  </div>
                ) : artifacts.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No content generated yet</p>
                    <p className="text-sm">Start by submitting a task above</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {artifacts.slice(0, 3).map((artifact) => (
                      <div
                        key={artifact.id}
                        className="p-3 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => setSelectedArtifact(artifact)}
                      >
                        <h4 className="font-medium text-sm">{artifact.title}</h4>
                        <p className="text-xs text-muted-foreground mt-1">
                          {new Date(artifact.createdAt).toLocaleDateString()}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline" className="text-xs">
                            {artifact.status}
                          </Badge>
                          {artifact.rulesApplied && artifact.rulesApplied.length > 0 && (
                            <Badge variant="secondary" className="text-xs">
                              {artifact.rulesApplied.length} rules applied
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Artifact Viewer */}
          <div className="space-y-6">
            {selectedArtifact ? (
              <ArtifactViewer
                artifact={selectedArtifact}
                onFeedback={handleArtifactFeedback}
                onRegenerate={handleArtifactRegenerate}
              />
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Content Preview</CardTitle>
                  <CardDescription>
                    Select a piece of content to view and edit
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-12 text-muted-foreground">
                    <p>No content selected</p>
                    <p className="text-sm">Choose an item from Recent Work to view</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Create; 