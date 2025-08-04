import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy, Download, RefreshCw, ChevronLeft, ChevronRight, CheckCircle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { SuccessAnimation } from '@/components/ui/success-animation';
import RuleApplicationIndicator from '@/components/RuleApplicationIndicator';
import type { Artifact } from '@/lib/types';

interface ContentPanelProps {
  artifact: Artifact;
  onRegenerate: (artifactId: string) => void;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobile: boolean;
}

const ContentPanel: React.FC<ContentPanelProps> = ({
  artifact,
  onRegenerate,
  onClose,
  isCollapsed,
  onToggleCollapse,
  isMobile
}) => {
  const { toast } = useToast();
  const [isCopying, setIsCopying] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showUpdateIndicator, setShowUpdateIndicator] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  const previousUpdatedAt = useRef<Date | null>(null);

  // Show update indicator when artifact is updated
  useEffect(() => {
    console.log('ContentPanel: artifact.updatedAt changed', {
      current: artifact.updatedAt,
      previous: previousUpdatedAt.current,
      isDifferent: previousUpdatedAt.current !== artifact.updatedAt
    });
    
    if (artifact.updatedAt && previousUpdatedAt.current !== artifact.updatedAt) {
      console.log('ContentPanel: Showing success animation');
      setShowUpdateIndicator(true);
      setShowSuccessAnimation(true);
      
      const timer = setTimeout(() => {
        console.log('ContentPanel: Hiding update indicator');
        setShowUpdateIndicator(false);
      }, 3000);
      
      const successTimer = setTimeout(() => {
        console.log('ContentPanel: Hiding success animation');
        setShowSuccessAnimation(false);
      }, 1000);
      
      // Update the ref to the current updatedAt
      previousUpdatedAt.current = artifact.updatedAt;
      
      return () => {
        clearTimeout(timer);
        clearTimeout(successTimer);
      };
    }
  }, [artifact.updatedAt]);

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

  const handleRegenerate = async () => {
    setIsRegenerating(true);
    try {
      await onRegenerate(artifact.id);
    } finally {
      setIsRegenerating(false);
    }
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
        return <div className="w-2 h-2 bg-yellow-500 rounded-full" />;
      case 'finalized':
        return <div className="w-2 h-2 bg-green-500 rounded-full" />;
      default:
        return <div className="w-2 h-2 bg-gray-500 rounded-full" />;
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

  // Collapsed state - show minimal content
  if (isCollapsed) {
    return (
      <div className="h-full flex flex-col">
        <div className="p-2 border-b">
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleCollapse}
            className="w-full justify-center"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center text-xs text-muted-foreground">
            <div className="mb-2">{getStatusIcon()}</div>
            <div className="rotate-90 whitespace-nowrap">
              {artifact.title.substring(0, 20)}...
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <SuccessAnimation 
        isVisible={showSuccessAnimation} 
        message="Content Updated!" 
      />
      
      <div className="h-full flex flex-col">
        {/* Content Header - Only show on mobile or when standalone */}
        {isMobile && (
          <div className="flex items-center justify-between p-4 border-b bg-background flex-shrink-0 relative">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold">{artifact.title}</h3>
              <Badge 
                variant="outline" 
                className={`flex items-center gap-1 ${getStatusColor()}`}
              >
                {getStatusIcon()}
                {artifact.status}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onToggleCollapse}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
            </div>
            
            {/* Update Indicator */}
            {showUpdateIndicator && (
              <div className="absolute top-2 right-2 bg-green-100 text-green-800 px-2 py-1 rounded text-xs flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />
                Updated
              </div>
            )}
          </div>
        )}

        {/* Content Body - Scrollable */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-6">
            {/* Loading state during regeneration */}
            {isRegenerating && (
              <div className="flex items-center justify-center p-4 mb-4 bg-blue-50 rounded-lg">
                <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mr-2"></div>
                <span className="text-sm text-blue-700">Updating content...</span>
              </div>
            )}
            
            <div className="prose prose-sm max-w-none">
              <ReactMarkdown>{artifact.content}</ReactMarkdown>
            </div>
            
            {/* Rules Applied */}
            {artifact.rulesApplied && artifact.rulesApplied.length > 0 && (
              <div className="mt-6 pt-4 border-t">
                <RuleApplicationIndicator 
                  rules={artifact.rulesApplied}
                  showDetails={true}
                  className="mb-4"
                />
              </div>
            )}
            
            {/* Creation Info */}
            <div className="mt-4 text-xs text-muted-foreground">
              Created on {formatDate(artifact.createdAt)}
              {artifact.updatedAt && artifact.updatedAt !== artifact.createdAt && (
                <span className="ml-2">
                  • Updated on {formatDate(artifact.updatedAt)}
                </span>
              )}
              {artifact.regenerationCount && artifact.regenerationCount > 0 && (
                <span className="ml-2">
                  • Regenerated {artifact.regenerationCount} time{artifact.regenerationCount !== 1 ? 's' : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Content Actions - Fixed Bottom */}
        <div className="flex items-center gap-2 p-4 border-t bg-background flex-shrink-0">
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
            onClick={handleRegenerate}
            disabled={isRegenerating}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${isRegenerating ? 'animate-spin' : ''}`} />
            {isRegenerating ? 'Updating...' : 'Regenerate'}
          </Button>
        </div>
      </div>
    </>
  );
};

export default ContentPanel; 