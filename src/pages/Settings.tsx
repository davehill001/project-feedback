import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { useOnboarding } from '@/hooks/useOnboarding';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { getMetricsByUser, getLogsByUser, getBusiness } from '@/lib/firestore';
import { 
  Activity, 
  FileText, 
  MessageSquare, 
  CheckCircle, 
  Clock, 
  LogIn,
  AlertTriangle,
  Info,
  XCircle
} from 'lucide-react';
import type { Metric, Log, Business } from '@/lib/types';

type MetricType = 'task' | 'feedback' | 'artifact' | 'onboarding' | 'login';

interface MetricSummary {
  type: MetricType;
  count: number;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

const Settings: React.FC = () => {
  const { user } = useAuth();
  const { hasCompletedOnboarding, isLoading } = useOnboarding();
  const { toast } = useToast();
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [business, setBusiness] = useState<Business | null>(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logFilter, setLogFilter] = useState<'all' | 'info' | 'warning' | 'error'>('all');

  // Load data when user completes onboarding
  useEffect(() => {
    const loadData = async () => {
      if (!user || !hasCompletedOnboarding) return;
      
      try {
        setIsLoadingMetrics(true);
        setIsLoadingLogs(true);
        
        const [userMetrics, userLogs, userBusiness] = await Promise.all([
          getMetricsByUser(user.uid),
          getLogsByUser(user.uid, 50),
          getBusiness(user.uid)
        ]);
        
        setMetrics(userMetrics);
        setLogs(userLogs);
        setBusiness(userBusiness);
      } catch (error) {
        console.error('Error loading settings data:', error);
        toast({
          title: 'Error',
          description: 'Failed to load settings data. Please try refreshing the page.',
          variant: 'destructive',
        });
      } finally {
        setIsLoadingMetrics(false);
        setIsLoadingLogs(false);
      }
    };

    loadData();
  }, [user, hasCompletedOnboarding, toast]);

  const getMetricSummary = (): MetricSummary[] => {
    const summary: Record<MetricType, number> = {
      task: 0,
      feedback: 0,
      artifact: 0,
      onboarding: 0,
      login: 0,
    };

    metrics.forEach(metric => {
      if (summary[metric.type] !== undefined) {
        summary[metric.type] += metric.value;
      }
    });

    return [
      {
        type: 'task',
        count: summary.task,
        label: 'Tasks Submitted',
        icon: FileText,
        description: 'Total content requests'
      },
      {
        type: 'feedback',
        count: summary.feedback,
        label: 'Feedback Given',
        icon: MessageSquare,
        description: 'Rules and corrections'
      },
      {
        type: 'artifact',
        count: summary.artifact,
        label: 'Content Created',
        icon: CheckCircle,
        description: 'Finalized pieces'
      },
      {
        type: 'onboarding',
        count: summary.onboarding,
        label: 'Setup Time',
        icon: Clock,
        description: 'Minutes to complete'
      },
      {
        type: 'login',
        count: summary.login,
        label: 'Sessions',
        icon: LogIn,
        description: 'Platform visits'
      },
    ];
  };

  const getFilteredLogs = () => {
    if (logFilter === 'all') return logs;
    return logs.filter(log => log.level === logFilter);
  };

  const getLogIcon = (level: Log['level']) => {
    switch (level) {
      case 'error':
        return <XCircle className="h-4 w-4 text-destructive" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case 'info':
        return <Info className="h-4 w-4 text-blue-500" />;
      default:
        return <Info className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const formatTimestamp = (date: Date) => {
    return new Date(date).toLocaleString();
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
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex justify-center items-center h-64">
            <div className="text-center">
              <h2 className="text-xl font-semibold mb-2">Complete Onboarding First</h2>
              <p className="text-muted-foreground">Please complete your setup before accessing Settings</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const metricSummary = getMetricSummary();
  const filteredLogs = getFilteredLogs();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-lg font-semibold">Settings</h1>
            <Badge variant="secondary">Platform & Logs</Badge>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-sm text-muted-foreground">
              {business?.name || 'Your Business'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto p-6">
        <div className="space-y-6">
          {/* Metrics Dashboard */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Platform Metrics
              </CardTitle>
              <CardDescription>
                Your usage statistics and performance
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingMetrics ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>Loading metrics...</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                  {metricSummary.map((metric) => {
                    const Icon = metric.icon;
                    return (
                      <div
                        key={metric.type}
                        className="flex items-center space-x-3 p-4 border rounded-lg"
                      >
                        <div className="flex-shrink-0">
                          <Icon className="h-6 w-6 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {metric.count}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {metric.label}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {metric.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Business Information */}
          {business && (
            <Card>
              <CardHeader>
                <CardTitle>Business Context</CardTitle>
                <CardDescription>
                  Your configured business settings
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-medium text-sm mb-1">Business Name</h4>
                  <p className="text-sm text-muted-foreground">{business.name}</p>
                </div>
                <div>
                  <h4 className="font-medium text-sm mb-1">Context</h4>
                  <p className="text-sm text-muted-foreground">{business.context}</p>
                </div>
                <div>
                  <h4 className="font-medium text-sm mb-1">Created</h4>
                  <p className="text-sm text-muted-foreground">
                    {new Date(business.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Log Viewer */}
          <Card>
            <CardHeader>
              <CardTitle>System Logs</CardTitle>
              <CardDescription>
                Recent platform activity and errors
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Select value={logFilter} onValueChange={(value: 'all' | 'info' | 'warning' | 'error') => setLogFilter(value)}>
                      <SelectTrigger className="w-48">
                        <SelectValue placeholder="Filter logs..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Logs</SelectItem>
                        <SelectItem value="info">Info</SelectItem>
                        <SelectItem value="warning">Warnings</SelectItem>
                        <SelectItem value="error">Errors</SelectItem>
                      </SelectContent>
                    </Select>
                    <Badge variant="outline">
                      {filteredLogs.length} logs
                    </Badge>
                  </div>
                </div>

                {isLoadingLogs ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>Loading logs...</p>
                  </div>
                ) : filteredLogs.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No logs found</p>
                    <p className="text-sm">Logs will appear here as you use the platform</p>
                  </div>
                ) : (
                  <div className="border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-16">Level</TableHead>
                          <TableHead>Component</TableHead>
                          <TableHead>Message</TableHead>
                          <TableHead className="w-32">Time</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredLogs.map((log) => (
                          <TableRow key={log.id}>
                            <TableCell>
                              {getLogIcon(log.level)}
                            </TableCell>
                            <TableCell className="font-medium">
                              {log.component}
                            </TableCell>
                            <TableCell className="max-w-md truncate">
                              {log.message}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {formatTimestamp(log.createdAt)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Settings; 