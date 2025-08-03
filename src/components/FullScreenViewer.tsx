import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X, MessageSquare, RefreshCw } from 'lucide-react';
import FeedbackChat from '@/components/FeedbackChat';
import type { Artifact } from '@/lib/types';

interface FullScreenViewerProps {
  artifact: Artifact | null;
  isOpen: boolean;
  onClose: () => void;
  onFeedback: (artifactId: string) => void;
  onRegenerate: (artifactId: string) => void;
}

const FullScreenViewer: React.FC<FullScreenViewerProps> = ({
  artifact,
  isOpen,
  onClose,
  onFeedback,
  onRegenerate
}) => {
  const [showFeedback, setShowFeedback] = useState(false);

  if (!artifact) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-7xl w-[95vw] h-[80vh] p-0 overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Content Viewer</DialogTitle>
          <DialogDescription>View and provide feedback on your content</DialogDescription>
        </DialogHeader>
        
        <div className="flex h-full">
          {/* Left Side - Content Viewer */}
          <div className={`flex flex-col ${showFeedback ? 'w-2/3' : 'flex-1'}`}>
            {/* Header - Fixed at top */}
            <div className="flex items-center justify-between p-4 border-b bg-background flex-shrink-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">{artifact.title}</h2>
                <Badge variant="outline">{artifact.status}</Badge>
                {artifact.rulesApplied && artifact.rulesApplied.length > 0 && (
                  <Badge variant="secondary">
                    {artifact.rulesApplied.length} rules applied
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant={showFeedback ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowFeedback(!showFeedback)}
                  className="flex items-center gap-1"
                >
                  <MessageSquare className="w-4 h-4" />
                  Feedback
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onRegenerate(artifact.id)}
                  className="flex items-center gap-1"
                >
                  <RefreshCw className="w-4 h-4" />
                  Regenerate
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Content - Fixed height with explicit scroll */}
            <div 
              className="flex-1 bg-background border border-red-200 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100"
              style={{ 
                height: 'calc(80vh - 80px)', // Reduced dialog height and adjusted content height
                maxHeight: 'calc(80vh - 80px)'
              }}
            >
              <div className="p-6 pb-8">
                <div className="prose prose-sm max-w-none">
                  <div className="whitespace-pre-wrap leading-relaxed">{artifact.content}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side - Feedback Chat (when enabled) */}
          {showFeedback && (
            <div className="w-1/3 border-l flex flex-col h-full overflow-hidden">
              <div className="h-full overflow-hidden">
                <FeedbackChat
                  artifact={artifact}
                  onClose={() => setShowFeedback(false)}
                  onRegenerate={onRegenerate}
                  isIntegrated={true}
                />
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default FullScreenViewer; 