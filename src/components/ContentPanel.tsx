import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy, Download, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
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
    <div className="h-full flex flex-col">
      {/* Content Header */}
      <div className="flex items-center justify-between p-4 border-b bg-background flex-shrink-0">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold">{artifact.title}</h3>
          <Badge 
            variant="outline" 
            className={`flex items-center gap-1 ${getStatusColor()}`}
          >
            {getStatusIcon()}
            {artifact.status}
          </Badge>
          {artifact.rulesApplied && artifact.rulesApplied.length > 0 && (
            <Badge variant="secondary" className="text-xs">
              {artifact.rulesApplied.length} rules
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!isMobile && (
            <Button
              variant="outline"
              size="sm"
              onClick={onToggleCollapse}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Content Body - Scrollable */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6">
          <div className="prose prose-sm max-w-none">
            <ReactMarkdown>{artifact.content}</ReactMarkdown>
          </div>
          
          {/* Rules Applied */}
          {artifact.rulesApplied && artifact.rulesApplied.length > 0 && (
            <div className="mt-6 pt-4 border-t">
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
          
          {/* Creation Info */}
          <div className="mt-4 text-xs text-muted-foreground">
            Created on {formatDate(artifact.createdAt)}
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
          onClick={() => onRegenerate(artifact.id)}
          className="flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Regenerate
        </Button>
      </div>
    </div>
  );
};

export default ContentPanel; 