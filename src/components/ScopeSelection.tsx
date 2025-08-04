import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { RuleScope, Topic } from '@/lib/types';
import { getTopicsForBusiness } from '@/lib/topicDetection';
import { CheckCircle, MessageSquare, Zap, Edit3, Tag, Building } from 'lucide-react';

interface ScopeOption {
  value: RuleScope;
  label: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}

const SCOPE_OPTIONS: ScopeOption[] = [
  {
    value: 'task',
    label: 'This Task Only',
    description: 'Apply to current content only',
    icon: <MessageSquare className="h-4 w-4" />,
    color: 'bg-blue-100 text-blue-800 border-blue-200'
  },
  {
    value: 'agent',
    label: 'This Agent',
    description: 'Apply to this agent\'s future content',
    icon: <Zap className="h-4 w-4" />,
    color: 'bg-green-100 text-green-800 border-green-200'
  },
  {
    value: 'function',
    label: 'All Marketing',
    description: 'Apply to all marketing content',
    icon: <Edit3 className="h-4 w-4" />,
    color: 'bg-purple-100 text-purple-800 border-purple-200'
  },
  {
    value: 'company',
    label: 'Company Wide',
    description: 'Apply to all company content',
    icon: <Building className="h-4 w-4" />,
    color: 'bg-orange-100 text-orange-800 border-orange-200'
  },
  {
    value: 'topic',
    label: 'Topic Specific',
    description: 'Apply to content about specific topics',
    icon: <Tag className="h-4 w-4" />,
    color: 'bg-indigo-100 text-indigo-800 border-indigo-200'
  }
];

interface ScopeSelectionProps {
  businessId: string;
  selectedScope: RuleScope;
  selectedTopic?: string;
  onScopeChange: (scope: RuleScope) => void;
  onTopicChange: (topic: string) => void;
  onApply?: () => void;
  className?: string;
}

export const ScopeSelection: React.FC<ScopeSelectionProps> = ({
  businessId,
  selectedScope,
  selectedTopic = '',
  onScopeChange,
  onTopicChange,
  onApply,
  className = ''
}) => {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [isLoadingTopics, setIsLoadingTopics] = useState(false);
  const [showTopicInput, setShowTopicInput] = useState(false);

  // Load topics when component mounts or when scope changes to topic
  useEffect(() => {
    if (selectedScope === 'topic') {
      loadTopics();
    }
  }, [selectedScope, businessId]);

  const loadTopics = async () => {
    setIsLoadingTopics(true);
    try {
      const businessTopics = await getTopicsForBusiness(businessId);
      setTopics(businessTopics);
    } catch (error) {
      console.error('Error loading topics:', error);
    } finally {
      setIsLoadingTopics(false);
    }
  };

  const handleScopeChange = (scope: RuleScope) => {
    onScopeChange(scope);
    if (scope === 'topic') {
      setShowTopicInput(true);
    } else {
      setShowTopicInput(false);
      onTopicChange(''); // Clear topic when changing scope
    }
  };

  const handleTopicChange = (topic: string) => {
    onTopicChange(topic);
  };

  return (
    <Card className={`w-full ${className}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <CheckCircle className="h-5 w-5" />
          Select Rule Scope
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          <Label className="text-sm font-medium">Choose where this rule should apply:</Label>
          
          <RadioGroup
            value={selectedScope}
            onValueChange={handleScopeChange}
            className="space-y-3"
          >
            {SCOPE_OPTIONS.map((option) => (
              <div key={option.value} className="flex items-center space-x-3">
                <RadioGroupItem value={option.value} id={option.value} />
                <Label
                  htmlFor={option.value}
                  className="flex-1 cursor-pointer"
                >
                  <div className={`flex items-center gap-3 p-3 rounded-lg border ${option.color} ${selectedScope === option.value ? 'ring-2 ring-offset-2 ring-primary' : ''}`}>
                    {option.icon}
                    <div className="flex-1">
                      <div className="font-medium">{option.label}</div>
                      <div className="text-xs opacity-80">{option.description}</div>
                    </div>
                  </div>
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>

        {/* Topic Input Section */}
        {selectedScope === 'topic' && (
          <div className="space-y-3 pt-3 border-t">
            <Label className="text-sm font-medium">Specify the topic:</Label>
            
            <div className="space-y-2">
              <Input
                placeholder="Enter topic name (e.g., dogs, atlassian, agile)"
                value={selectedTopic}
                onChange={(e) => handleTopicChange(e.target.value)}
                className="w-full"
              />
              
              {/* Existing Topics */}
              {topics.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Or select from existing topics:</Label>
                  <div className="flex flex-wrap gap-2">
                    {topics.map((topic) => (
                      <Button
                        key={topic.id}
                        variant={selectedTopic === topic.name ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleTopicChange(topic.name)}
                        className="text-xs"
                      >
                        {topic.name}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              
              {isLoadingTopics && (
                <div className="text-xs text-muted-foreground">
                  Loading existing topics...
                </div>
              )}
            </div>
          </div>
        )}

        {/* Scope Summary */}
        <div className="pt-3 border-t">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              {SCOPE_OPTIONS.find(opt => opt.value === selectedScope)?.label}
            </Badge>
            {selectedScope === 'topic' && selectedTopic && (
              <Badge variant="outline">
                Topic: {selectedTopic}
              </Badge>
            )}
          </div>
        </div>

        {/* Apply Button */}
        {onApply && (
          <div className="pt-3 border-t">
            <Button 
              onClick={onApply}
              className="w-full"
              disabled={selectedScope === 'topic' && !selectedTopic.trim()}
            >
              Apply
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}; 