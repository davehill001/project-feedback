import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { Rule } from '@/lib/types';
import { getRulesSummary } from '@/lib/ruleAggregation';

interface RuleApplicationIndicatorProps {
  rules: Rule[];
  conflicts?: Array<{
    ruleType: string;
    message: string;
  }>;
  showDetails?: boolean;
  className?: string;
}

const RuleApplicationIndicator: React.FC<RuleApplicationIndicatorProps> = ({
  rules,
  conflicts = [],
  showDetails = false,
  className = ''
}) => {
  if (rules.length === 0 && conflicts.length === 0) {
    return null;
  }

  const rulesSummary = getRulesSummary(rules);

  return (
    <Card className={`${className}`}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Info className="w-4 h-4" />
          Rules Applied
          {rules.length > 0 && (
            <Badge variant="secondary" className="text-xs">
              {rules.length} rule{rules.length !== 1 ? 's' : ''}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Rules Summary */}
        {rules.length > 0 && (
          <div className="space-y-2">
            <div className="text-sm text-muted-foreground bg-muted p-2 rounded">
              <strong>Applied:</strong> {rulesSummary}
            </div>
            
            {showDetails && (
              <div className="space-y-1">
                {rules.map((rule, index) => (
                  <div key={index} className="flex items-center gap-2 text-xs">
                    <CheckCircle className="w-3 h-3 text-green-600" />
                    <span className="font-medium">{rule.type}:</span>
                    <span className="text-muted-foreground">{rule.value}</span>
                    <Badge variant="outline" className="text-xs">
                      {rule.scope}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Conflicts */}
        {conflicts.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-amber-600">
              <AlertTriangle className="w-4 h-4" />
              <span className="font-medium">Conflicts Resolved</span>
            </div>
            <div className="text-xs text-amber-600 bg-amber-50 p-2 rounded border border-amber-200">
              {conflicts.map((conflict, index) => (
                <div key={index} className="mb-1">
                  ⚠️ {conflict.message}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default RuleApplicationIndicator; 