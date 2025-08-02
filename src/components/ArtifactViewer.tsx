import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Copy, Download, MessageSquare, RefreshCw, CheckCircle, Clock } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import FeedbackChat from './FeedbackChat';
import type { Artifact } from '@/lib/types';

interface ArtifactViewerProps {
  artifact: Artifact;
  onFeedback?: (artifactId: string) => void;
  onRegenerate?: (artifactId: string) => void;
}

const ArtifactViewer: React.FC<ArtifactViewerProps> = ({ 
  artifact, 
  onFeedback, 
  onRegenerate 
}) => {
  const { toast } = useToast();
  const [isCopying, setIsCopying] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showFeedbackChat, setShowFeedbackChat] = useState(false);

  const handleCopy = async () => {
    try {
      setIsCopying(true);
      await navigator.clipboard.writeText(artifact.content);
      toast({
        title: 'Copied!',
        description: 'Content copied to clipboard',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to copy content',
        variant: 'destructive',
      });
    } finally {
      setIsCopying(false);
    }
  };

  const handleDownload = () => {
    try {
      setIsDownloading(true);
      const blob = new Blob([artifact.content], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${artifact.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      toast({
        title: 'Downloaded!',
        description: 'Content saved as markdown file',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to download content',
        variant: 'destructive',
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFeedbackClick = () => {
    setShowFeedbackChat(true);
  };

  const handleFeedbackClose = () => {
    setShowFeedbackChat(false);
  };

  const handleFeedbackRegenerate = (artifactId: string) => {
    if (onRegenerate) {
      onRegenerate(artifactId);
    }
    setShowFeedbackChat(false);
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  const getStatusIcon = () => {
    switch (artifact.status) {
      case 'preview':
        return <Clock className="w-4 h-4" />;
      case 'finalized':
        return <CheckCircle className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getStatusColor = () => {
    switch (artifact.status) {
      case 'preview':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'finalized':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Show feedback chat if enabled
  if (showFeedbackChat) {
    return (
      <FeedbackChat
        artifact={artifact}
        onClose={handleFeedbackClose}
        onRegenerate={handleFeedbackRegenerate}
      />
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-xl">{artifact.title}</CardTitle>
            <CardDescription>
              Generated on {formatDate(artifact.createdAt)}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge 
              variant="outline" 
              className={`flex items-center gap-1 ${getStatusColor()}`}
            >
              {getStatusIcon()}
              {artifact.status}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Content */}
          <div className="prose prose-sm max-w-none">
            <ReactMarkdown>{artifact.content}</ReactMarkdown>
          </div>
          
          {/* Rules Applied */}
          {artifact.rulesApplied && artifact.rulesApplied.length > 0 && (
            <div className="border-t pt-4">
              <h4 className="text-sm font-medium mb-2">Rules Applied:</h4>
              <div className="flex flex-wrap gap-2">
                {artifact.rulesApplied.map((rule, index) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {rule.type}: {rule.value}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          
          {/* Actions */}
          <div className="flex items-center gap-2 pt-4 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopy}
              disabled={isCopying}
              className="flex items-center gap-2"
            >
              <Copy className="w-4 h-4" />
              {isCopying ? 'Copying...' : 'Copy'}
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownload}
              disabled={isDownloading}
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              {isDownloading ? 'Downloading...' : 'Download'}
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={handleFeedbackClick}
              className="flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4" />
              Feedback
            </Button>
            
            {onRegenerate && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRegenerate(artifact.id)}
                className="flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Regenerate
              </Button>
            )}
          </div>
          
          {/* Phase 4 Preview */}
          {artifact.status === 'preview' && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
              <p className="text-sm text-blue-800">
                <strong>Phase 4 Active:</strong> Use the Feedback button to provide suggestions and improve future generations. 
                Your feedback will be automatically parsed into rules and applied to future content.
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default ArtifactViewer; 