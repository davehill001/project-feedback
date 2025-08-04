import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { useOnboarding } from '@/hooks/useOnboarding';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { getRulesByScope, getAgentsByBusiness, updateRule, deleteRule, getAllRulesByBusiness, getTopicsByBusiness } from '@/lib/firestore';
import { 
  Search, 
  Filter, 
  Download, 
  Plus, 
  Edit, 
  Trash2, 
  Copy,
  CheckCircle,
  AlertCircle,
  Settings,
  MessageSquare,
  Tag
} from 'lucide-react';
import type { Rule, Agent, Topic, RuleScope } from '@/lib/types';

interface RulesTableProps {
  rules: Rule[];
  topics: Topic[];
  onEdit: (rule: Rule) => void;
  onDelete: (ruleId: string) => void;
  onApplyToAgent: (rule: Rule) => void;
}

const RulesTable: React.FC<RulesTableProps> = ({ rules, topics, onEdit, onDelete, onApplyToAgent }) => {
  const getScopeBadgeVariant = (scope: RuleScope) => {
    switch (scope) {
      case 'company': return 'default';
      case 'function': return 'secondary';
      case 'agent': return 'outline';
      case 'task': return 'destructive';
      case 'topic': return 'default';
      default: return 'secondary';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'tone': return '🎨';
      case 'spelling': return '📝';
      case 'style': return '✨';
      case 'format': return '📋';
      default: return '⚙️';
    }
  };

  const getTopicName = (topicId: string | undefined) => {
    if (!topicId) return '';
    const topic = topics.find(t => t.id === topicId);
    return topic?.name || '';
  };

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Type</TableHead>
            <TableHead>Rule</TableHead>
            <TableHead>Scope</TableHead>
            <TableHead>Topic</TableHead>
            <TableHead>Created</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rules.map((rule) => (
            <TableRow key={rule.id}>
              <TableCell>
                <div className="flex items-center gap-2">
                  <span>{getTypeIcon(rule.type)}</span>
                  <span className="capitalize">{rule.type}</span>
                </div>
              </TableCell>
              <TableCell className="max-w-xs">
                <div className="break-words" title={rule.instruction || rule.value}>
                  {rule.instruction || rule.value}
                </div>
              </TableCell>
              <TableCell>
                <Badge variant={getScopeBadgeVariant(rule.scope)}>
                  {rule.scope}
                </Badge>
              </TableCell>
              <TableCell>
                {rule.scope === 'topic' && rule.topicId ? (
                  <div className="flex items-center gap-2">
                    <Tag className="h-3 w-3" />
                    <span className="text-sm">{getTopicName(rule.topicId)}</span>
                  </div>
                ) : (
                  <span className="text-muted-foreground text-sm">-</span>
                )}
              </TableCell>
              <TableCell>
                {new Date(rule.createdAt).toLocaleDateString()}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit(rule)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onApplyToAgent(rule)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(rule.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

const Rules: React.FC = () => {
  const { user } = useAuth();
  const { hasCompletedOnboarding, isLoading } = useOnboarding();
  const { toast } = useToast();
  
  const [rules, setRules] = useState<Rule[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<RuleScope | 'all'>('all');
  const [editingRule, setEditingRule] = useState<Rule | null>(null);
  const [applyingRule, setApplyingRule] = useState<Rule | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isApplyDialogOpen, setIsApplyDialogOpen] = useState(false);

  // Load rules and agents when user completes onboarding
  useEffect(() => {
    const loadData = async () => {
      if (!user || !hasCompletedOnboarding) return;
      
      try {
        setIsLoadingData(true);
        
        // Load all rules, agents, and topics for the business
        try {
          const allRules = await getAllRulesByBusiness(user.uid);
          console.log('Loaded rules:', allRules.length, 'rules');
          console.log('Rules details:', allRules.map(r => ({ id: r.id, type: r.type, scope: r.scope, value: r.value, businessId: r.businessId })));
          setRules(allRules);
        } catch (error) {
          console.error('Error loading rules:', error);
        }
        
        try {
          const userAgents = await getAgentsByBusiness(user.uid);
          console.log('Loaded agents:', userAgents.length, 'agents');
          setAgents(userAgents);
        } catch (error) {
          console.error('Error loading agents:', error);
        }
        
        try {
          const businessTopics = await getTopicsByBusiness(user.uid);
          console.log('Loaded topics:', businessTopics.length, 'topics');
          setTopics(businessTopics);
        } catch (error) {
          console.error('Error loading topics:', error);
        }
      } catch (error) {
        console.error('Error loading rules data:', error);
        toast({
          title: 'Error',
          description: 'Failed to load rules data. Please try refreshing the page.',
          variant: 'destructive',
        });
      } finally {
        setIsLoadingData(false);
      }
    };

    loadData();
  }, [user, hasCompletedOnboarding, toast]);

  const filteredRules = rules.filter(rule => {
    const matchesSearch = rule.value.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (rule.instruction && rule.instruction.toLowerCase().includes(searchQuery.toLowerCase())) ||
                         rule.type.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesScope = scopeFilter === 'all' || rule.scope === scopeFilter;
    return matchesSearch && matchesScope;
  });

  console.log('Filtering rules:', {
    totalRules: rules.length,
    searchQuery,
    scopeFilter,
    filteredCount: filteredRules.length,
    filteredRules: filteredRules.map(r => ({ id: r.id, type: r.type, scope: r.scope, value: r.value }))
  });

  const handleEditRule = (rule: Rule) => {
    setEditingRule(rule);
    setIsEditDialogOpen(true);
  };

  const handleDeleteRule = async (ruleId: string) => {
    if (!user) return;
    
    try {
      await deleteRule(ruleId);
      setRules(rules.filter(r => r.id !== ruleId));
      toast({
        title: 'Rule deleted',
        description: 'The rule has been successfully deleted.',
      });
    } catch (error) {
      console.error('Error deleting rule:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete rule. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleApplyToAgent = (rule: Rule) => {
    setApplyingRule(rule);
    setSelectedAgentId('');
    setIsApplyDialogOpen(true);
  };

  const handleApplyRuleToAgent = async () => {
    if (!applyingRule || !selectedAgentId || !user) return;
    
    try {
      // TODO: Implement apply rule to agent functionality
      toast({
        title: 'Rule applied',
        description: `Rule has been applied to the selected agent.`,
      });
      setIsApplyDialogOpen(false);
    } catch (error) {
      console.error('Error applying rule:', error);
      toast({
        title: 'Error',
        description: 'Failed to apply rule to agent. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleExportRules = () => {
    const csvContent = [
      'Type,Rule,Scope,Topic,Created',
      ...filteredRules.map(rule => {
        const topicName = rule.scope === 'topic' && rule.topicId 
          ? topics.find(t => t.id === rule.topicId)?.name || ''
          : '';
        const ruleText = rule.instruction || rule.value;
        return `${rule.type},"${ruleText}",${rule.scope},"${topicName}",${new Date(rule.createdAt).toLocaleDateString()}`;
      })
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rules-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    toast({
      title: 'Rules exported',
      description: 'Your rules have been exported as a CSV file.',
    });
  };

  if (isLoading || !hasCompletedOnboarding) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">Loading Rules...</h1>
          <p className="text-xl text-muted-foreground">Please wait while we prepare your rules.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Rules Management</h1>
          <p className="text-muted-foreground">
            Manage your AI rules and apply them across different scopes
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExportRules}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Add Rule
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search">Search Rules</Label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search by type or value..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="scope-filter">Filter by Scope</Label>
              <Select value={scopeFilter} onValueChange={(value) => setScopeFilter(value as RuleScope | 'all')}>
                <SelectTrigger>
                  <SelectValue placeholder="Select scope" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Scopes</SelectItem>
                  <SelectItem value="company">Company</SelectItem>
                  <SelectItem value="function">Function</SelectItem>
                  <SelectItem value="agent">Agent</SelectItem>
                  <SelectItem value="task">Task</SelectItem>
                  <SelectItem value="topic">Topic</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rules Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Your Rules
          </CardTitle>
          <CardDescription>
            {filteredRules.length} rule{filteredRules.length !== 1 ? 's' : ''} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingData ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          ) : filteredRules.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No rules found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery || scopeFilter !== 'all' 
                  ? 'Try adjusting your search or filters'
                  : 'Create your first rule to get started'
                }
              </p>
              {!searchQuery && scopeFilter === 'all' && (
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Rule
                </Button>
              )}
            </div>
          ) : (
            <RulesTable
              rules={filteredRules}
              topics={topics}
              onEdit={handleEditRule}
              onDelete={handleDeleteRule}
              onApplyToAgent={handleApplyToAgent}
            />
          )}
        </CardContent>
      </Card>

      {/* Edit Rule Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Rule</DialogTitle>
            <DialogDescription>
              Modify the rule details below
            </DialogDescription>
          </DialogHeader>
          {editingRule && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-type">Type</Label>
                <Select defaultValue={editingRule.type}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tone">Tone</SelectItem>
                    <SelectItem value="spelling">Spelling</SelectItem>
                    <SelectItem value="style">Style</SelectItem>
                    <SelectItem value="format">Format</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-value">Instruction</Label>
                <Input
                  id="edit-value"
                  value={editingRule.instruction || editingRule.value}
                  onChange={(e) => setEditingRule({ ...editingRule, instruction: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-scope">Scope</Label>
                <Select defaultValue={editingRule.scope}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="company">Company</SelectItem>
                    <SelectItem value="function">Function</SelectItem>
                    <SelectItem value="agent">Agent</SelectItem>
                    <SelectItem value="task">Task</SelectItem>
                    <SelectItem value="topic">Topic</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {editingRule.scope === 'topic' && (
                <div className="space-y-2">
                  <Label htmlFor="edit-topic">Topic</Label>
                  <Select defaultValue={editingRule.topicId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a topic" />
                    </SelectTrigger>
                    <SelectContent>
                      {topics.map((topic) => (
                        <SelectItem key={topic.id} value={topic.id}>
                          {topic.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Save Changes
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Apply Rule Dialog */}
      <Dialog open={isApplyDialogOpen} onOpenChange={setIsApplyDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apply Rule to Agent</DialogTitle>
            <DialogDescription>
              Select an agent to apply this rule to
            </DialogDescription>
          </DialogHeader>
          {applyingRule && (
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <span>{applyingRule.type === 'tone' ? '🎨' : applyingRule.type === 'spelling' ? '📝' : '⚙️'}</span>
                  <span className="font-medium capitalize">{applyingRule.type}</span>
                </div>
                <p className="text-sm text-muted-foreground">{applyingRule.instruction || applyingRule.value}</p>
                {applyingRule.scope === 'topic' && applyingRule.topicId && (
                  <div className="flex items-center gap-2 mt-2">
                    <Tag className="h-3 w-3" />
                    <span className="text-xs text-muted-foreground">
                      Topic: {topics.find(t => t.id === applyingRule.topicId)?.name}
                    </span>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="select-agent">Select Agent</Label>
                <Select value={selectedAgentId} onValueChange={setSelectedAgentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose an agent" />
                  </SelectTrigger>
                  <SelectContent>
                    {agents.map((agent) => (
                      <SelectItem key={agent.id} value={agent.id}>
                        {agent.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsApplyDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={handleApplyRuleToAgent}
                  disabled={!selectedAgentId}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Apply Rule
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Rules; 