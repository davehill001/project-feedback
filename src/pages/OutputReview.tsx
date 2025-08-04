import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useOnboarding } from '@/hooks/useOnboarding';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { getArtifact, updateArtifact, createRule, logEvent } from '@/lib/firestore';
import { 
  CheckCircle, 
  Download, 
  Edit, 
  MessageSquare, 
  FileText,
  Save,
  X,
  AlertCircle,
  Info
} from 'lucide-react';
import type { Artifact, Rule, RuleScope } from '@/lib/types';

interface OutputReviewProps {
  artifactId?: string;
}

const OutputReview: React.FC<OutputReviewProps> = ({ artifactId: propArtifactId }) => {
  const { user } = useAuth();
  const { hasCompletedOnboarding, isLoading } = useOnboarding();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [editedContent, setEditedContent] = useState('');
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackScope, setFeedbackScope] = useState<RuleScope>('task');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [isLoadingArtifact, setIsLoadingArtifact] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Get artifact ID from props or URL params
  const artifactId = propArtifactId || searchParams.get('artifact');

  // Load artifact when component mounts
  useEffect(() => {
    const loadArtifact = async () => {
      if (!artifactId || !user) return;
      
      try {
        setIsLoadingArtifact(true);
        const artifactData = await getArtifact(artifactId);
        
        if (artifactData) {
          setArtifact(artifactData);
          setEditedContent(artifactData.content);
        } else {
          toast({
            title: 'Error',
            description: 'Artifact not found.',
            variant: 'destructive',
          });
          navigate('/work');
        }
      } catch (error) {
        console.error('Error loading artifact:', error);
        toast({
          title: 'Error',
          description: 'Failed to load artifact. Please try again.',
          variant: 'destructive',
        });
      } finally {
        setIsLoadingArtifact(false);
      }
    };

    loadArtifact();
  }, [artifactId, user, toast, navigate]);

  // Track changes
  useEffect(() => {
    if (artifact) {
      setHasChanges(editedContent !== artifact.content);
    }
  }, [editedContent, artifact]);

  const handleContentChange = (newContent: string) => {
    setEditedContent(newContent);
  };

  const handleSaveFeedback = async () => {
    if (!artifact || !user || !feedbackText.trim()) return;
    
    // Validate topic input for topic scope
    if (feedbackScope === 'topic' && !selectedTopic.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter a topic name for topic-specific rules.',
        variant: 'destructive',
      });
      return;
    }
    
    setIsSaving(true);
    try {
      // Create feedback rule
      const ruleData: any = {
        type: 'other' as const,
        value: feedbackText.trim(),
        scope: feedbackScope,
        businessId: user.uid,
        agentId: artifact.agentId,
        taskId: artifact.taskId
      };
      
      // Handle topic scope
      if (feedbackScope === 'topic' && selectedTopic.trim()) {
        const { ensureTopicExists } = await import('@/lib/topicDetection');
        const topicId = await ensureTopicExists(user.uid, selectedTopic.trim());
        ruleData.topicId = topicId;
      }
      
      await createRule(ruleData);
      
      // Log feedback event
      await logEvent(user.uid, 'OutputReview', 'info', 'Feedback saved', {
        artifactId: artifact.id,
        feedbackText: feedbackText.trim(),
        scope: feedbackScope,
        topicId: ruleData.topicId
      });
      
      const scopeLabel = feedbackScope === 'topic' && selectedTopic.trim() 
        ? `topic (${selectedTopic.trim()})` 
        : feedbackScope;
      
      toast({
        title: 'Feedback saved',
        description: `Your feedback has been saved as a ${scopeLabel} rule.`,
      });
      
      setFeedbackText('');
      setFeedbackScope('task');
      setSelectedTopic('');
    } catch (error) {
      console.error('Error saving feedback:', error);
      toast({
        title: 'Error',
        description: 'Failed to save feedback. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleApproveContent = async () => {
    if (!artifact || !user) return;
    
    setIsSaving(true);
    try {
      // Update artifact with approved content
      await updateArtifact(artifact.id, {
        content: editedContent,
        status: 'finalized',
        updatedAt: new Date()
      });
      
      // Log approval event
      await logEvent(user.uid, 'OutputReview', 'info', 'Content approved', {
        artifactId: artifact.id
      });
      
      toast({
        title: 'Content approved',
        description: 'Your content has been finalized and saved.',
      });
      
      navigate('/work');
    } catch (error) {
      console.error('Error approving content:', error);
      toast({
        title: 'Error',
        description: 'Failed to approve content. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportContent = () => {
    if (!editedContent) return;
    
    const blob = new Blob([editedContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${artifact?.title || 'content'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    toast({
      title: 'Content exported',
      description: 'Your content has been downloaded.',
    });
  };

  const handleDiscardChanges = () => {
    if (artifact) {
      setEditedContent(artifact.content);
      setHasChanges(false);
    }
  };

  if (isLoading || !hasCompletedOnboarding) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">Loading Output Review...</h1>
          <p className="text-xl text-muted-foreground">Please wait while we prepare your content.</p>
        </div>
      </div>
    );
  }

  if (!artifactId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">No Content Selected</h1>
          <p className="text-xl text-muted-foreground mb-4">Please select content to review.</p>
          <Button onClick={() => navigate('/work')}>
            Go to Work
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Output Review</h1>
          <p className="text-muted-foreground">
            Review, edit, and provide feedback on your generated content
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && (
            <Button variant="outline" onClick={handleDiscardChanges}>
              <X className="h-4 w-4 mr-2" />
              Discard Changes
            </Button>
          )}
          <Button variant="outline" onClick={handleExportContent}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button onClick={handleApproveContent} disabled={isSaving}>
            <CheckCircle className="h-4 w-4 mr-2" />
            {isSaving ? 'Approving...' : 'Approve'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Content Editor */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5" />
              Content Editor
            </CardTitle>
            <CardDescription>
              Review and edit your generated content
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingArtifact ? (
              <div className="space-y-3">
                <div className="h-4 bg-muted animate-pulse rounded" />
                <div className="h-4 bg-muted animate-pulse rounded w-3/4" />
                <div className="h-4 bg-muted animate-pulse rounded w-1/2" />
              </div>
            ) : artifact ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">{artifact.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      Generated on {new Date(artifact.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant={artifact.status === 'finalized' ? 'default' : 'secondary'}>
                    {artifact.status}
                  </Badge>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="content-editor">Content</Label>
                  <Textarea
                    id="content-editor"
                    value={editedContent}
                    onChange={(e) => handleContentChange(e.target.value)}
                    placeholder="Your content will appear here..."
                    className="min-h-[400px] resize-none"
                  />
                </div>
                
                {hasChanges && (
                  <div className="flex items-center gap-2 text-sm text-amber-600">
                    <AlertCircle className="h-4 w-4" />
                    You have unsaved changes
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No content to review</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Feedback Panel */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Feedback & Rules
            </CardTitle>
            <CardDescription>
              Provide feedback to improve future outputs
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Applied Rules */}
              {artifact && artifact.rulesApplied.length > 0 && (
                <div className="space-y-2">
                  <Label>Applied Rules</Label>
                  <div className="space-y-2">
                    {artifact.rulesApplied.map((rule, index) => (
                      <div key={index} className="flex items-center gap-2 p-2 bg-muted rounded">
                        <Info className="h-4 w-4 text-blue-500" />
                        <span className="text-sm">{rule.value}</span>
                        <Badge variant="outline" className="ml-auto">
                          {rule.scope}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Feedback Form */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="feedback-text">Feedback</Label>
                  <Textarea
                    id="feedback-text"
                    placeholder="e.g., Make it more formal, Use shorter sentences, Add more examples..."
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    className="min-h-[100px]"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="feedback-scope">Apply to</Label>
                  <Select value={feedbackScope} onValueChange={(value) => setFeedbackScope(value as RuleScope)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="task">This task only</SelectItem>
                      <SelectItem value="agent">This agent</SelectItem>
                      <SelectItem value="function">All marketing content</SelectItem>
                      <SelectItem value="company">All company content</SelectItem>
                      <SelectItem value="topic">Topic specific</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {feedbackScope === 'topic' && (
                  <div className="space-y-2">
                    <Label htmlFor="feedback-topic">Topic</Label>
                    <Input
                      id="feedback-topic"
                      placeholder="Enter topic name (e.g., dogs, atlassian, agile)"
                      value={selectedTopic}
                      onChange={(e) => setSelectedTopic(e.target.value)}
                    />
                  </div>
                )}

                <Button 
                  onClick={handleSaveFeedback} 
                  disabled={!feedbackText.trim() || isSaving}
                  className="w-full"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {isSaving ? 'Saving...' : 'Save Feedback'}
                </Button>
              </div>

              {/* Feedback Tips */}
              <div className="p-4 bg-blue-50 rounded-lg">
                <h4 className="font-medium text-blue-900 mb-2">Feedback Tips</h4>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>• Be specific about what you want to change</li>
                  <li>• Use clear, actionable language</li>
                  <li>• Consider the scope - task vs. company-wide</li>
                  <li>• The AI will learn from your feedback</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OutputReview; 