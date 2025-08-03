import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Calendar, FileText } from 'lucide-react';
import type { Artifact } from '@/lib/types';

type SortOption = 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc';

interface ArtifactListProps {
  artifacts: Artifact[];
  selectedArtifact: Artifact | null;
  onArtifactSelect: (artifact: Artifact) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  isLoading: boolean;
  isSearching: boolean;
  title?: string;
  description?: string;
}

const ArtifactList: React.FC<ArtifactListProps> = ({
  artifacts,
  selectedArtifact,
  onArtifactSelect,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  isLoading,
  isSearching,
  title = "Your Content",
  description = "Find and organize your content"
}) => {
  const getPreviewText = (content: string) => {
    const plainText = content.replace(/[#*`]/g, '').replace(/\n/g, ' ');
    return plainText.length > 100 ? plainText.substring(0, 100) + '...' : plainText;
  };

  return (
    <div className="space-y-6">
      {/* Search and Sort Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Search & Filter</CardTitle>
          <CardDescription>
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search artifacts..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex items-center gap-2">
            <Select value={sortBy} onValueChange={(value: SortOption) => onSortChange(value)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Sort by..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date-desc">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Newest First
                  </div>
                </SelectItem>
                <SelectItem value="date-asc">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Oldest First
                  </div>
                </SelectItem>
                <SelectItem value="title-asc">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Title A-Z
                  </div>
                </SelectItem>
                <SelectItem value="title-desc">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Title Z-A
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Artifact List */}
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>
            {isSearching ? 'Searching...' : `${artifacts.length} artifacts found`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>Loading artifacts...</p>
            </div>
          ) : artifacts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? (
                <>
                  <p>No artifacts found for "{searchQuery}"</p>
                  <p className="text-sm">Try adjusting your search terms</p>
                </>
              ) : (
                <>
                  <p>No content generated yet</p>
                  <p className="text-sm">Start by creating content in the Create tab</p>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {artifacts.map((artifact) => (
                <div
                  key={artifact.id}
                  className={`
                    p-4 border rounded-lg cursor-pointer transition-colors
                    ${selectedArtifact?.id === artifact.id 
                      ? 'border-primary bg-primary/5' 
                      : 'hover:bg-muted/50'
                    }
                  `}
                  onClick={() => onArtifactSelect(artifact)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium text-sm mb-1">{artifact.title}</h4>
                      <p className="text-xs text-muted-foreground mb-2">
                        {new Date(artifact.createdAt).toLocaleDateString()} at{' '}
                        {new Date(artifact.createdAt).toLocaleTimeString()}
                      </p>
                      <p className="text-xs text-muted-foreground mb-3">
                        {getPreviewText(artifact.content)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {artifact.status}
                    </Badge>
                    {artifact.rulesApplied && artifact.rulesApplied.length > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        {artifact.rulesApplied.length} rules applied
                      </Badge>
                    )}
                    {artifact.rulesApplied && artifact.rulesApplied.length > 0 && (
                      <Badge variant="default" className="text-xs">
                        ✓ Feedback applied
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ArtifactList;

 