import React, { useState, useEffect, useMemo } from 'react';
import { MobileCard, MobileButton } from './ui/mobile-optimized';
import { OptimizedModal } from './ui/performance-optimized';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { TrendingUp, TrendingDown, Users, Clock, Target, Activity, BarChart3, PieChart as PieChartIcon, Download, Filter } from 'lucide-react';

interface AnalyticsData {
  trialUsage: TrialUsageData[];
  retention: RetentionData[];
  userBehavior: UserBehaviorData[];
  conversions: ConversionData[];
  abTests: ABTestData[];
}

interface TrialUsageData {
  date: string;
  activeUsers: number;
  tasksCompleted: number;
  feedbackGiven: number;
  retentionRate: number;
}

interface RetentionData {
  cohort: string;
  day1: number;
  day7: number;
  day30: number;
}

interface UserBehaviorData {
  action: string;
  count: number;
  percentage: number;
  trend: 'up' | 'down' | 'stable';
}

interface ConversionData {
  stage: string;
  count: number;
  conversionRate: number;
}

interface ABTestData {
  test: string;
  variant: string;
  users: number;
  conversionRate: number;
  pValue: number;
}

interface AnalyticsDashboardProps {
  data: AnalyticsData;
  onExport?: (type: string) => void;
  onFilterChange?: (filters: any) => void;
  className?: string;
}

// Sample data for demonstration
const SAMPLE_DATA: AnalyticsData = {
  trialUsage: [
    { date: '2024-01-01', activeUsers: 45, tasksCompleted: 120, feedbackGiven: 85, retentionRate: 78 },
    { date: '2024-01-02', activeUsers: 52, tasksCompleted: 145, feedbackGiven: 98, retentionRate: 82 },
    { date: '2024-01-03', activeUsers: 48, tasksCompleted: 132, feedbackGiven: 91, retentionRate: 79 },
    { date: '2024-01-04', activeUsers: 61, tasksCompleted: 178, feedbackGiven: 112, retentionRate: 85 },
    { date: '2024-01-05', activeUsers: 55, tasksCompleted: 156, feedbackGiven: 103, retentionRate: 81 },
    { date: '2024-01-06', activeUsers: 67, tasksCompleted: 189, feedbackGiven: 125, retentionRate: 87 },
    { date: '2024-01-07', activeUsers: 59, tasksCompleted: 167, feedbackGiven: 108, retentionRate: 83 }
  ],
  retention: [
    { cohort: 'Week 1', day1: 85, day7: 62, day30: 45 },
    { cohort: 'Week 2', day1: 88, day7: 65, day30: 48 },
    { cohort: 'Week 3', day1: 82, day7: 58, day30: 42 },
    { cohort: 'Week 4', day1: 90, day7: 68, day30: 51 }
  ],
  userBehavior: [
    { action: 'Task Creation', count: 156, percentage: 45, trend: 'up' },
    { action: 'Feedback Given', count: 98, percentage: 28, trend: 'up' },
    { action: 'Content Export', count: 67, percentage: 19, trend: 'stable' },
    { action: 'Settings Access', count: 25, percentage: 7, trend: 'down' }
  ],
  conversions: [
    { stage: 'Trial Start', count: 100, conversionRate: 100 },
    { stage: 'First Task', count: 78, conversionRate: 78 },
    { stage: 'Feedback Given', count: 45, conversionRate: 45 },
    { stage: 'Trial Extension', count: 12, conversionRate: 12 }
  ],
  abTests: [
    { test: 'Onboarding Flow', variant: 'A (Control)', users: 50, conversionRate: 65, pValue: 0.05 },
    { test: 'Onboarding Flow', variant: 'B (New)', users: 50, conversionRate: 72, pValue: 0.05 },
    { test: 'Feedback UI', variant: 'A (Control)', users: 45, conversionRate: 58, pValue: 0.08 },
    { test: 'Feedback UI', variant: 'B (Enhanced)', users: 45, conversionRate: 67, pValue: 0.08 }
  ]
};

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  data = SAMPLE_DATA,
  onExport,
  onFilterChange,
  className
}) => {
  const [selectedTimeframe, setSelectedTimeframe] = useState<'7d' | '30d' | '90d'>('7d');
  const [selectedMetric, setSelectedMetric] = useState<'users' | 'tasks' | 'feedback' | 'retention'>('users');
  const [showFilters, setShowFilters] = useState(false);

  const metrics = useMemo(() => {
    const latest = data.trialUsage[data.trialUsage.length - 1];
    const previous = data.trialUsage[data.trialUsage.length - 2];
    
    return {
      activeUsers: {
        current: latest?.activeUsers || 0,
        change: previous ? ((latest.activeUsers - previous.activeUsers) / previous.activeUsers * 100) : 0
      },
      tasksCompleted: {
        current: latest?.tasksCompleted || 0,
        change: previous ? ((latest.tasksCompleted - previous.tasksCompleted) / previous.tasksCompleted * 100) : 0
      },
      feedbackGiven: {
        current: latest?.feedbackGiven || 0,
        change: previous ? ((latest.feedbackGiven - previous.feedbackGiven) / previous.feedbackGiven * 100) : 0
      },
      retentionRate: {
        current: latest?.retentionRate || 0,
        change: previous ? ((latest.retentionRate - previous.retentionRate) / previous.retentionRate * 100) : 0
      }
    };
  }, [data.trialUsage]);

  const handleExport = (type: string) => {
    onExport?.(type);
  };

  const MetricCard: React.FC<{
    title: string;
    value: number;
    change: number;
    icon: React.ReactNode;
    color: string;
  }> = ({ title, value, change, icon, color }) => (
    <MobileCard className="p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value.toLocaleString()}</p>
        </div>
        <div className={`p-2 rounded-lg ${color}`}>
          {icon}
        </div>
      </div>
      <div className="flex items-center mt-2">
        {change >= 0 ? (
          <TrendingUp className="h-4 w-4 text-green-500" />
        ) : (
          <TrendingDown className="h-4 w-4 text-red-500" />
        )}
        <span className={`ml-1 text-sm ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          {Math.abs(change).toFixed(1)}%
        </span>
        <span className="ml-1 text-sm text-gray-500">vs last period</span>
      </div>
    </MobileCard>
  );

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Analytics Dashboard</h2>
          <p className="text-gray-600">Track your trial performance and user behavior</p>
        </div>
        <div className="flex gap-2">
          <MobileButton
            variant="secondary"
            onClick={() => setShowFilters(true)}
            icon={<Filter className="h-4 w-4" />}
          >
            Filters
          </MobileButton>
          <MobileButton
            variant="secondary"
            onClick={() => handleExport('all')}
            icon={<Download className="h-4 w-4" />}
          >
            Export
          </MobileButton>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Active Users"
          value={metrics.activeUsers.current}
          change={metrics.activeUsers.change}
          icon={<Users className="h-5 w-5 text-white" />}
          color="bg-blue-500"
        />
        <MetricCard
          title="Tasks Completed"
          value={metrics.tasksCompleted.current}
          change={metrics.tasksCompleted.change}
          icon={<Target className="h-5 w-5 text-white" />}
          color="bg-green-500"
        />
        <MetricCard
          title="Feedback Given"
          value={metrics.feedbackGiven.current}
          change={metrics.feedbackGiven.change}
          icon={<Activity className="h-5 w-5 text-white" />}
          color="bg-purple-500"
        />
        <MetricCard
          title="Retention Rate"
          value={metrics.retentionRate.current}
          change={metrics.retentionRate.change}
          icon={<Clock className="h-5 w-5 text-white" />}
          color="bg-orange-500"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trial Usage Chart */}
        <MobileCard className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Trial Usage</h3>
            <div className="flex gap-1">
              {(['users', 'tasks', 'feedback', 'retention'] as const).map((metric) => (
                <button
                  key={metric}
                  onClick={() => setSelectedMetric(metric)}
                  className={`px-2 py-1 text-xs rounded ${
                    selectedMetric === metric
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {metric.charAt(0).toUpperCase() + metric.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data.trialUsage}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Line
                type="monotone"
                dataKey={selectedMetric === 'users' ? 'activeUsers' : 
                         selectedMetric === 'tasks' ? 'tasksCompleted' :
                         selectedMetric === 'feedback' ? 'feedbackGiven' : 'retentionRate'}
                stroke="#3B82F6"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </MobileCard>

        {/* User Behavior Chart */}
        <MobileCard className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">User Behavior</h3>
            <BarChart3 className="h-5 w-5 text-gray-400" />
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.userBehavior}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="action" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#3B82F6" />
            </BarChart>
          </ResponsiveContainer>
        </MobileCard>

        {/* Retention Chart */}
        <MobileCard className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Retention by Cohort</h3>
            <Clock className="h-5 w-5 text-gray-400" />
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={data.retention}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="cohort" />
              <YAxis />
              <Tooltip />
              <Area type="monotone" dataKey="day1" stackId="1" stroke="#3B82F6" fill="#3B82F6" />
              <Area type="monotone" dataKey="day7" stackId="1" stroke="#10B981" fill="#10B981" />
              <Area type="monotone" dataKey="day30" stackId="1" stroke="#F59E0B" fill="#F59E0B" />
            </AreaChart>
          </ResponsiveContainer>
        </MobileCard>

        {/* Conversion Funnel */}
        <MobileCard className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Conversion Funnel</h3>
            <Target className="h-5 w-5 text-gray-400" />
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.conversions} layout="horizontal">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis dataKey="stage" type="category" width={100} />
              <Tooltip />
              <Bar dataKey="count" fill="#3B82F6" />
            </BarChart>
          </ResponsiveContainer>
        </MobileCard>
      </div>

      {/* A/B Testing Results */}
      <MobileCard className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">A/B Testing Results</h3>
          <PieChartIcon className="h-5 w-5 text-gray-400" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2">Test</th>
                <th className="text-left py-2">Variant</th>
                <th className="text-right py-2">Users</th>
                <th className="text-right py-2">Conv. Rate</th>
                <th className="text-right py-2">P-Value</th>
                <th className="text-center py-2">Winner</th>
              </tr>
            </thead>
            <tbody>
              {data.abTests.map((test, index) => (
                <tr key={index} className="border-b border-gray-100">
                  <td className="py-2">{test.test}</td>
                  <td className="py-2">{test.variant}</td>
                  <td className="text-right py-2">{test.users}</td>
                  <td className="text-right py-2">{test.conversionRate}%</td>
                  <td className="text-right py-2">{test.pValue.toFixed(3)}</td>
                  <td className="text-center py-2">
                    {test.pValue < 0.05 && test.conversionRate > 65 ? (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        Winner
                      </span>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MobileCard>

      {/* Filters Modal */}
      <OptimizedModal
        isOpen={showFilters}
        onClose={() => setShowFilters(false)}
        title="Analytics Filters"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Timeframe</label>
            <div className="flex gap-2">
              {(['7d', '30d', '90d'] as const).map((timeframe) => (
                <button
                  key={timeframe}
                  onClick={() => setSelectedTimeframe(timeframe)}
                  className={`px-3 py-2 rounded-lg text-sm ${
                    selectedTimeframe === timeframe
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {timeframe}
                </button>
              ))}
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Export Options</label>
            <div className="space-y-2">
              <MobileButton
                variant="secondary"
                onClick={() => handleExport('csv')}
                className="w-full"
              >
                Export as CSV
              </MobileButton>
              <MobileButton
                variant="secondary"
                onClick={() => handleExport('json')}
                className="w-full"
              >
                Export as JSON
              </MobileButton>
            </div>
          </div>
        </div>
      </OptimizedModal>
    </div>
  );
}; 