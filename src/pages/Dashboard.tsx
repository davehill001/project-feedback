import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useOnboarding } from '@/hooks/useOnboarding';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { getAgentsByBusiness, getArtifactsByBusiness, getMetricsByUser } from '@/lib/firestore';
import { getTrialStatus, getTrialStats } from '@/lib/trial';
import { 
  Plus, 
  FileText, 
  MessageSquare, 
  CheckCircle, 
  Clock,
  TrendingUp,
  Users,
  Activity,
  AlertTriangle
} from 'lucide-react';
import type { Agent, Artifact, Metric } from '@/lib/types';
import type { TrialStatus, TrialStats } from '@/lib/trial';

interface DashboardStats {
  tasksCompleted: number;
  feedbackSaved: number;
  agentsCreated: number;
  trialUsage: number;
}

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { hasCompletedOnboarding, isLoading } = useOnboarding();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [agents, setAgents] = useState<Agent[]>([]);
  const [recentArtifacts, setRecentArtifacts] = useState<Artifact[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    tasksCompleted: 0,
    feedbackSaved: 0,
    agentsCreated: 0,
    trialUsage: 0
  });
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);
  const [trialStats, setTrialStats] = useState<TrialStats | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Load dashboard data when user completes onboarding
  useEffect(() => {
    const loadDashboardData = async () => {
      if (!user || !hasCompletedOnboarding) return;
      
      try {
        setIsLoadingData(true);
        
        // Load agents, recent artifacts, metrics, and trial data
        const [userAgents, userArtifacts, userMetrics, userTrialStatus, userTrialStats] = await Promise.all([
          getAgentsByBusiness(user.uid),
          getArtifactsByBusiness(user.uid, 5), // Get last 5 artifacts
          getMetricsByUser(user.uid),
          getTrialStatus(user.uid),
          getTrialStats(user.uid)
        ]);
        
        setAgents(userAgents);
        setRecentArtifacts(userArtifacts);
        setTrialStatus(userTrialStatus);
        setTrialStats(userTrialStats);
        
        // Calculate stats from metrics
        const statsData: DashboardStats = {
          tasksCompleted: userMetrics.filter(m => m.type === 'task').reduce((sum, m) => sum + m.value, 0),
          feedbackSaved: userMetrics.filter(m => m.type === 'feedback').reduce((sum, m) => sum + m.value, 0),
          agentsCreated: userAgents.length,
          trialUsage: userTrialStatus.tasksUsed
        };
        
        setStats(statsData);
      } catch (error) {
        console.error('Error loading dashboard data:', error);
        toast({
          title: 'Error',
          description: 'Failed to load dashboard data. Please try refreshing the page.',
          variant: 'destructive',
        });
      } finally {
        setIsLoadingData(false);
      }
    };

    loadDashboardData();
  }, [user, hasCompletedOnboarding, toast]);

  const handleCreateAgent = () => {
    navigate('/create?mode=agent');
  };

  const handleStartTask = (agentId: string) => {
    navigate(`/create?agent=${agentId}`);
  };

  const handleCreateContent = () => {
    navigate('/create');
  };

  const handleViewArtifact = (artifactId: string) => {
    navigate(`/work?artifact=${artifactId}`);
  };

  const handleViewAllArtifacts = () => {
    navigate('/work');
  };

  const handleViewRules = () => {
    navigate('/rules');
  };

  if (isLoading || !hasCompletedOnboarding) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">Loading Dashboard...</h1>
          <p className="text-xl text-muted-foreground">Please wait while we prepare your workspace.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back! Here's what's happening with your AI agents.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button onClick={handleCreateContent} className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            Create Content
          </Button>
          <Button onClick={handleCreateAgent} variant="outline" className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            Create Agent
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Agents Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Your AI Agents
              </CardTitle>
              <CardDescription>
                Manage your AI agents and start new tasks
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingData ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              ) : agents.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No agents yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Create your first AI agent to start generating content
                  </p>
                  <Button onClick={handleCreateAgent}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Your First Agent
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {agents.map((agent) => (
                    <Card key={agent.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-semibold">{agent.name}</h3>
                            <p className="text-sm text-muted-foreground">{agent.role}</p>
                          </div>
                          <Badge variant="secondary">
                            {agent.rules.length} rules
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="text-sm text-muted-foreground">
                            Last used: {agent.updatedAt ? new Date(agent.updatedAt).toLocaleDateString() : 'Never'}
                          </div>
                          <Button 
                            size="sm" 
                            onClick={() => handleStartTask(agent.id)}
                            className="ml-2"
                          >
                            Start Task
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Artifacts */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Recent Work
              </CardTitle>
              <CardDescription>
                Your latest generated content
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingData ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              ) : recentArtifacts.length === 0 ? (
                <div className="text-center py-6">
                  <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-muted-foreground">No recent work yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentArtifacts.map((artifact) => (
                    <div 
                      key={artifact.id} 
                      className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent cursor-pointer"
                      onClick={() => handleViewArtifact(artifact.id)}
                    >
                      <div className="flex-1">
                        <h4 className="font-medium">{artifact.title}</h4>
                        <p className="text-sm text-muted-foreground">
                          {new Date(artifact.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={artifact.status === 'finalized' ? 'default' : 'secondary'}>
                          {artifact.status}
                        </Badge>
                        <FileText className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  ))}
                  <Button 
                    variant="outline" 
                    onClick={handleViewAllArtifacts}
                    className="w-full mt-4"
                  >
                    View All Work
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Stats Sidebar */}
        <div className="space-y-6">
          {/* Quick Stats */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Quick Stats
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span className="text-sm">Tasks Completed</span>
                </div>
                <span className="font-semibold">{stats.tasksCompleted}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-blue-500" />
                  <span className="text-sm">Feedback Saved</span>
                </div>
                <span className="font-semibold">{stats.feedbackSaved}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-purple-500" />
                  <span className="text-sm">Agents Created</span>
                </div>
                <span className="font-semibold">{stats.agentsCreated}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-orange-500" />
                  <span className="text-sm">Trial Usage</span>
                </div>
                <span className="font-semibold">{stats.trialUsage}/10</span>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={handleCreateContent}
              >
                <Plus className="h-4 w-4 mr-2" />
                Create Content
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={handleCreateAgent}
              >
                <Plus className="h-4 w-4 mr-2" />
                Create Agent
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={handleViewRules}
              >
                <MessageSquare className="h-4 w-4 mr-2" />
                Manage Rules
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => navigate('/work')}
              >
                <Clock className="h-4 w-4 mr-2" />
                View All Work
              </Button>
            </CardContent>
          </Card>

          {/* Trial Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {trialStatus && !trialStatus.isActive ? (
                  <AlertTriangle className="h-5 w-5 text-red-500" />
                ) : (
                  <TrendingUp className="h-5 w-5" />
                )}
                Trial Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              {trialStatus ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Usage</span>
                    <span className="text-sm font-medium">{trialStatus.tasksUsed}/{trialStatus.tasksLimit} tasks</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full transition-all ${
                        trialStatus.usagePercentage > 80 ? 'bg-red-500' : 'bg-primary'
                      }`}
                      style={{ width: `${trialStatus.usagePercentage}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Days Remaining</span>
                    <span className="text-sm font-medium">{trialStatus.daysRemaining}</span>
                  </div>
                  {trialStatus.usagePercentage > 80 && (
                    <div className="flex items-center gap-2 text-sm text-amber-600">
                      <AlertTriangle className="h-4 w-4" />
                      Approaching limit
                    </div>
                  )}
                  {!trialStatus.isActive && (
                    <div className="flex items-center gap-2 text-sm text-red-600">
                      <AlertTriangle className="h-4 w-4" />
                      Trial expired
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-muted-foreground">Loading trial status...</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Trial Stats */}
          {trialStats && (
            <Card>
              <CardHeader>
                <CardTitle>Trial Analytics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Avg Tasks/Day</span>
                  <span className="text-sm font-medium">{trialStats.averageTasksPerDay.toFixed(1)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Retention Score</span>
                  <span className="text-sm font-medium">{trialStats.retentionScore.toFixed(0)}%</span>
                </div>
                {trialStats.averageTasksPerDay > 2 && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <CheckCircle className="h-4 w-4" />
                    Power user detected!
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard; 