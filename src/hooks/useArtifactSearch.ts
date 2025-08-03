import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/lib/auth';
import { searchArtifacts } from '@/lib/firestore';
import { useToast } from '@/components/ui/use-toast';
import type { Artifact } from '@/lib/types';

interface UseArtifactSearchReturn {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchResults: Artifact[];
  isSearching: boolean;
  hasSearched: boolean;
}

export const useArtifactSearch = (initialArtifacts: Artifact[] = []): UseArtifactSearchReturn => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Artifact[]>(initialArtifacts);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const performSearch = useCallback(async (query: string) => {
    if (!user || !query.trim()) {
      setSearchResults(initialArtifacts);
      setHasSearched(false);
      return;
    }

    try {
      setIsSearching(true);
      setHasSearched(true);
      const keywords = query.toLowerCase().split(' ').filter(k => k.length > 0);
      const results = await searchArtifacts(user.uid, keywords);
      setSearchResults(results);
    } catch (error) {
      console.error('Error searching artifacts:', error);
      toast({
        title: 'Search Error',
        description: 'Failed to search artifacts. Please try again.',
        variant: 'destructive',
      });
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [user, initialArtifacts, toast]);

  // Debounced search effect
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      performSearch(searchQuery);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, performSearch]);

  // Update search results when initial artifacts change
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(initialArtifacts);
      setHasSearched(false);
    }
  }, [initialArtifacts, searchQuery]);

  return {
    searchQuery,
    setSearchQuery,
    searchResults,
    isSearching,
    hasSearched,
  };
}; 