import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import FeedbackChat from '@/components/FeedbackChat';
import ContentPanel from '@/components/ContentPanel';
import { subscribeToArtifact } from '@/lib/firestore';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import type { Artifact } from '@/lib/types';

interface SideBySideViewerProps {
  artifact: Artifact | null;
  isOpen: boolean;
  onClose: () => void;
  onFeedback: (artifactId: string) => void;
  onRegenerate: (artifactId: string) => void;
  onArtifactUpdate?: (updatedArtifact: Artifact) => void;
}

const SideBySideViewer: React.FC<SideBySideViewerProps> = ({
  artifact,
  isOpen,
  onClose,
  onFeedback,
  onRegenerate,
  onArtifactUpdate
}) => {
  const [isContentCollapsed, setIsContentCollapsed] = useState(false);
  const [isFeedbackCollapsed, setIsFeedbackCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'content' | 'feedback'>('content');
  const currentArtifactId = useRef<string | null>(null);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onRegenerate: () => artifact && onRegenerate(artifact.id),
    onClose,
    isEnabled: isOpen
  });

  // Reset state when artifact changes
  useEffect(() => {
    if (artifact) {
      setIsContentCollapsed(false);
      setIsFeedbackCollapsed(false);
      setActiveTab('content');
    }
  }, [artifact]);

  // Real-time listener for artifact updates
  useEffect(() => {
    if (!artifact?.id || !isOpen) return;
    
    // Prevent setting up multiple listeners for the same artifact
    if (currentArtifactId.current === artifact.id) {
      console.log('Listener already exists for artifact:', artifact.id);
      return;
    }
    
    console.log('Setting up artifact listener for:', artifact.id);
    currentArtifactId.current = artifact.id;
    
    const unsubscribe = subscribeToArtifact(
      artifact.id,
      (updatedArtifact) => {
        // Notify parent component of the update
        onArtifactUpdate?.(updatedArtifact);
      },
      (error) => {
        console.error('Error in artifact listener:', error);
      }
    );
    
    return () => {
      console.log('Cleaning up artifact listener for:', artifact.id);
      currentArtifactId.current = null;
      unsubscribe();
    };
  }, [artifact?.id, isOpen]); // Removed onArtifactUpdate from dependencies since it's now memoized

  // Auto-scroll to content and switch to content tab on mobile when artifact is updated
  useEffect(() => {
    if (artifact && artifact.updatedAt) {
      // Auto-switch to content tab on mobile
      if (window.innerWidth <= 767) {
        setActiveTab('content');
      }
      
      // Scroll content to top
      const contentElement = document.querySelector('.content-panel .overflow-y-auto');
      if (contentElement) {
        contentElement.scrollTop = 0;
      }
    }
  }, [artifact?.updatedAt]);

  if (!artifact || !isOpen) return null;

  // Mobile layout - tabbed interface
  const isMobile = window.innerWidth <= 767;

  if (isMobile) {
    return (
      <div className="fixed inset-0 z-50 bg-background">
        {/* Mobile Header */}
        <div className="flex items-center justify-between p-4 border-b bg-background">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{artifact.title}</h2>
            <Badge variant="outline">{artifact.status}</Badge>
          </div>
          <Button variant="outline" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Mobile Tab Navigation */}
        <div className="flex border-b">
          <button
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'content'
                ? 'border-b-2 border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => setActiveTab('content')}
          >
            Content
          </button>
          <button
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'feedback'
                ? 'border-b-2 border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => setActiveTab('feedback')}
          >
            Feedback
          </button>
        </div>

        {/* Mobile Content */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'content' ? (
            <ContentPanel
              artifact={artifact}
              onRegenerate={onRegenerate}
              onClose={onClose}
              isCollapsed={false}
              onToggleCollapse={() => {}}
              isMobile={true}
            />
          ) : (
            <div className="h-full overflow-hidden">
              <FeedbackChat
                artifact={artifact}
                onClose={onClose}
                onRegenerate={onRegenerate}
                isIntegrated={true}
                isMobile={true}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  // Desktop/Tablet layout - side-by-side
  return (
    <div className="fixed inset-0 z-50 bg-background">
      {/* Desktop Header */}
      <div className="flex items-center justify-between p-4 border-b bg-background h-[60px] flex-shrink-0">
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
          <Button variant="outline" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex h-[calc(100vh-60px)] overflow-hidden">
        {/* Content Panel */}
        <div 
          className={`flex flex-col transition-all duration-300 ease-in-out ${
            isContentCollapsed 
              ? 'w-[60px]' 
              : isFeedbackCollapsed 
                ? 'w-[80%]' 
                : 'w-[60%]'
          }`}
        >
          <ContentPanel
            artifact={artifact}
            onRegenerate={onRegenerate}
            onClose={onClose}
            isCollapsed={isContentCollapsed}
            onToggleCollapse={() => setIsContentCollapsed(!isContentCollapsed)}
            isMobile={false}
          />
        </div>

        {/* Feedback Panel */}
        <div 
          className={`flex flex-col transition-all duration-300 ease-in-out border-l h-full ${
            isFeedbackCollapsed 
              ? 'w-[60px]' 
              : isContentCollapsed 
                ? 'w-[20%]' 
                : 'w-[40%]'
          }`}
        >
          <FeedbackChat
            artifact={artifact}
            onClose={onClose}
            onRegenerate={onRegenerate}
            isIntegrated={true}
            isMobile={false}
            isCollapsed={isFeedbackCollapsed}
            onToggleCollapse={() => setIsFeedbackCollapsed(!isFeedbackCollapsed)}
          />
        </div>
      </div>
    </div>
  );
};

export default SideBySideViewer; 