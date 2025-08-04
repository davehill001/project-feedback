import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { useOnboarding } from '@/hooks/useOnboarding';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { getArtifactsByBusiness, getArtifact } from '@/lib/firestore';
import { useArtifactSearch } from '@/hooks/useArtifactSearch';
import ArtifactViewer from '@/components/ArtifactViewer';
import ArtifactList from '@/components/ArtifactList';
import SideBySideViewer from '@/components/SideBySideViewer';
import { useSearchParams } from 'react-router-dom';
import type { Artifact } from '@/lib/types';

type SortOption = 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc';

const Work: React.FC = () => {
  const { user } = useAuth();
  const { hasCompletedOnboarding, isLoading } = useOnboarding();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [isLoadingArtifacts, setIsLoadingArtifacts] = useState(false);
  const [selectedArtifact, setSelectedArtifact] = useState<Artifact | null>(null);
  const [isFullScreenOpen, setIsFullScreenOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('date-desc');

  // Use the search hook
  const {
    searchQuery,
    setSearchQuery,
    searchResults,
    isSearching,
    hasSearched
  } = useArtifactSearch(artifacts);

  // Load artifacts when user completes onboarding
  useEffect(() => {
    const loadArtifacts = async () => {
      if (!user || !hasCompletedOnboarding) return;
      
      try {
        setIsLoadingArtifacts(true);
        const userArtifacts = await getArtifactsByBusiness(user.uid, 50); // Get up to 50 artifacts
        setArtifacts(userArtifacts);
        
        // Check if there's an artifact parameter in the URL
        const artifactId = searchParams.get('artifact');
        if (artifactId) {
          const artifact = userArtifacts.find(a => a.id === artifactId);
          if (artifact) {
            setSelectedArtifact(artifact);
            setIsFullScreenOpen(true);
          }
        }
      } catch (error) {
        console.error('Error loading artifacts:', error);
        toast({
          title: 'Error',
          description: 'Failed to load artifacts. Please try refreshing the page.',
          variant: 'destructive',
        });
      } finally {
        setIsLoadingArtifacts(false);
      }
    };

    loadArtifacts();
  }, [user, hasCompletedOnboarding, toast, searchParams]);

  // Handle sorting
  useEffect(() => {
    const sorted = [...(hasSearched ? searchResults : artifacts)].sort((a, b) => {
      switch (sortBy) {
        case 'date-desc':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'date-asc':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'title-asc':
          return a.title.localeCompare(b.title);
        case 'title-desc':
          return b.title.localeCompare(a.title);
        default:
          return 0;
      }
    });
    
    if (hasSearched) {
      // Update search results with sorted data
      // This is handled by the search hook, so we don't need to do anything here
    }
  }, [sortBy, artifacts, searchResults, hasSearched]);

  const handleArtifactFeedback = (artifactId: string) => {
    console.log('Feedback requested for artifact:', artifactId);
  };

  const handleArtifactRegenerate = async (artifactId: string) => {
    try {
      // Show loading state
      setIsLoadingArtifacts(true);
      
      // Fetch updated artifact
      const updatedArtifact = await getArtifact(artifactId);
      
      if (updatedArtifact) {
        // Update selected artifact
        setSelectedArtifact(updatedArtifact);
        
        // Update artifacts list
        setArtifacts(prev => 
          prev.map(artifact => 
            artifact.id === artifactId ? updatedArtifact : artifact
          )
        );
        
        toast({
          title: 'Content Updated!',
          description: 'Your regenerated content is now visible.',
        });
      }
    } catch (error) {
      console.error('Error refreshing artifact:', error);
      toast({
        title: 'Error',
        description: 'Failed to refresh content. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoadingArtifacts(false);
    }
  };

  const handleArtifactUpdate = (updatedArtifact: Artifact) => {
    // Update selected artifact if it's the one being viewed
    if (selectedArtifact?.id === updatedArtifact.id) {
      setSelectedArtifact(updatedArtifact);
    }
    
    // Update artifacts list
    setArtifacts(prev => 
      prev.map(artifact => 
        artifact.id === updatedArtifact.id ? updatedArtifact : artifact
      )
    );
  };

  const handleArtifactSelect = (artifact: Artifact) => {
    setSelectedArtifact(artifact);
    setIsFullScreenOpen(true);
  };

  const handleFullScreenClose = () => {
    setIsFullScreenOpen(false);
    setSelectedArtifact(null);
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
              <p className="text-muted-foreground">Please complete your setup before accessing Work</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Get the artifacts to display (either search results or all artifacts)
  const displayArtifacts = hasSearched ? searchResults : artifacts;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-lg font-semibold">Work</h1>
            <Badge variant="secondary">All Content</Badge>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-sm text-muted-foreground">
              {displayArtifacts.length} artifacts
            </span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto p-6">
        <div className="space-y-6">
          <ArtifactList
            artifacts={displayArtifacts}
            selectedArtifact={selectedArtifact}
            onArtifactSelect={handleArtifactSelect}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            onSortChange={setSortBy}
            isLoading={isLoadingArtifacts}
            isSearching={isSearching}
            title="Your Content"
            description="Find and organize your content"
          />
        </div>
      </div>

      {/* Full Screen Viewer */}
      {isFullScreenOpen && selectedArtifact && (
        <SideBySideViewer
          artifact={selectedArtifact}
          isOpen={isFullScreenOpen}
          onClose={handleFullScreenClose}
          onFeedback={handleArtifactFeedback}
          onRegenerate={handleArtifactRegenerate}
          onArtifactUpdate={handleArtifactUpdate}
        />
      )}
    </div>
  );
};

export default Work; 