# Topic-Based Rules Implementation Plan

## Overview
Implement a sophisticated rule system where rules are applied based on topic relevance, in addition to the existing company/function/agent hierarchy. Topics are automatically detected from task descriptions and relevant topic rules are included in the system prompt.

## Current System vs New System

### Current System
- **Company** rules (lowest priority)
- **Function** rules (marketing function)
- **Agent** rules
- **Task** rules (highest priority)

### New System
- **Company** rules (always applied)
- **Function** rules (always applied)
- **Agent** rules (always applied)
- **Topic** rules (conditionally applied based on content relevance)

## Core Requirements

### 1. Topic Detection & Matching
- AI extracts topics from task descriptions
- Check for topic rules for the agent doing the task
- Add relevant topic rules to system prompt
- Example: "write a blog on dogs" → detect "dogs" topic → apply "dogs" topic rules

### 2. Rule Storage & Hierarchy
- Nested hierarchy: Business > Function > Agent > Task > Topic
- Topics created only when rules are applied to them
- No predefined topics - user-driven creation
- Topic rules appear in rules list in settings

### 3. Priority & Conflict Resolution
- All tasks apply: Company + Function + Agent + Topic rules (when applicable)
- Conflicts resolved by nesting level (more nested = higher priority)
- Example: Company rule "Celebrate all animals" vs Agent rule "Never mention dogs" → Agent rule wins

### 4. User Experience
- Feedback chat shows scope selection after parsing feedback
- AI guesses scope (Company/Function/Agent/Task/Topic)
- User can change guessed scope
- Topic scope prompts for topic specification

## Implementation Plan

### Phase 1: Database Schema Updates

#### Rule Collection Changes
- Add `topicId` field to Rule type (optional, only for topic rules)
- Keep existing `taskId` for backward compatibility
- Add `scope` enum to include 'topic'

#### New Topics Collection
```typescript
interface Topic {
  id: string;
  name: string; // e.g., "dogs", "atlassian", "agile"
  businessId: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### Phase 2: Topic Detection Function

#### Create `extractTopicsFromTask` function
- Use AI to extract topics from task description
- Return array of topic strings
- Lightweight implementation for MVP (exact string matching)
- Example: "write a blog on dogs" → ["dogs"]

#### Create `getTopicRules` function
- Takes businessId, agentId, and array of topics
- Queries Rules collection for topic rules matching those topics
- Returns array of applicable topic rules

### Phase 3: Rule Aggregation Updates

#### Update `getAggregatedRules` function
- Add `taskDescription` parameter
- Extract topics from task description
- Fetch topic rules for those topics
- Include topic rules in aggregation
- Maintain priority: Company → Function → Agent → Topic (highest)

#### Conflict Resolution Logic
```typescript
const scopePriority = ['company', 'function', 'agent', 'topic'];
// Higher index = higher priority
// Topic rules override agent rules if they conflict
// Agent rules override function rules if they conflict
// Function rules override company rules if they conflict
```

### Phase 4: Feedback Chat Updates

#### Update Feedback Parsing
- AI guesses the scope (Company/Function/Agent/Task/Topic)
- Show scope selection UI after feedback is parsed
- Allow user to change the guessed scope
- If scope is "Topic", prompt user to specify which topic

#### Scope Selection UI
- Radio buttons or dropdown for scope selection
- If "Topic" selected, show topic input field
- Pre-populate with AI's best guess

### Phase 5: Rules Management Updates

#### Update Rules Page
- Add "Topic" filter option
- Show topic rules in the rules table
- Display topic name in the rules list
- Allow editing topic rules

#### Topic Rule Creation
- When user selects "Topic" scope in feedback
- Create topic in Topics collection if it doesn't exist
- Create rule with topicId reference

### Phase 6: Backward Compatibility

#### Migration Strategy
- Keep existing task rules working
- Add new topic functionality alongside existing system
- Gradually migrate task rules to topic rules as needed
- No breaking changes to existing functionality

## Technical Implementation Details

### Topic Detection (MVP - Lightweight)
```typescript
// Simple keyword extraction for MVP
// Later can be enhanced with AI
function extractTopicsFromTask(taskDescription: string): string[] {
  // Extract common nouns, proper nouns
  // Return array of topic strings
}
```

### Topic Matching (MVP - Exact Match)
```typescript
// Exact string matching for MVP
// Later can be enhanced with fuzzy matching
function matchTopicsToRules(topics: string[], topicRules: Rule[]): Rule[] {
  // Return rules where rule.topicId matches any topic
}
```

### Priority Resolution
```typescript
// Clear priority order for conflict resolution
const scopePriority = ['company', 'function', 'agent', 'topic'];
// Higher index = higher priority
```

## Questions for Clarification

### 1. Topic Extraction Granularity
- Should "write a blog about dogs and cats" extract ["dogs", "cats"] or ["dogs and cats"]?
- Should we extract single words or meaningful phrases?

### 2. Topic Naming Convention
- Should topics be lowercase? ("dogs" vs "Dogs")
- Should we normalize topics? ("atlassian" vs "Atlassian" vs "ATLASSIAN")

### 3. Topic Rule Creation
- When a user creates a topic rule, should we automatically create the topic?
- Should we allow users to select from existing topics when creating rules?

### 4. Scope Guessing Logic
- What should the AI consider when guessing scope?
- Should it look at the feedback content, context, or both?

### 5. Topic Rule Display
- In the rules list, how should we display topic rules?
- Should we show "Topic: dogs" or just "dogs" in the scope column?

## Implementation Order

1. **Database schema updates** (add topicId to Rule, create Topics collection)
2. **Topic detection function** (simple keyword extraction for MVP)
3. **Update rule aggregation** (include topic rules in system prompt)
4. **Update feedback chat** (add scope selection UI)
5. **Update rules management** (display and manage topic rules)
6. **Testing and refinement**

## Benefits

1. **More Precise Rule Application**: Rules are applied only when relevant to the content
2. **Better Content Quality**: Topic-specific rules ensure content meets topic requirements
3. **Scalable Rule System**: Easy to add new topics without affecting other content
4. **User-Friendly**: Automatic topic detection reduces manual work
5. **Flexible**: Users can create topic rules as needed

## Future Enhancements (Post-MVP)

1. **AI-Powered Topic Detection**: More sophisticated topic extraction
2. **Fuzzy Topic Matching**: Handle synonyms and variations
3. **Topic Hierarchies**: Support for nested topics (e.g., "companies/atlassian")
4. **Content Analysis**: Verify topic rules were properly applied
5. **Topic Suggestions**: AI suggests relevant topics for new rules
6. **Topic Analytics**: Track which topics are most used

## Risk Mitigation

1. **Backward Compatibility**: Keep existing system working during transition
2. **Performance**: Ensure topic detection doesn't slow down content generation
3. **User Experience**: Clear UI for scope selection and topic management
4. **Data Integrity**: Proper validation of topic names and rule associations
5. **Testing**: Comprehensive testing of topic detection and rule application

## Success Metrics

1. **Topic Detection Accuracy**: Percentage of correctly identified topics
2. **Rule Application Success**: Percentage of topic rules properly applied
3. **User Adoption**: Number of topic rules created vs traditional rules
4. **Content Quality**: User satisfaction with topic-specific content
5. **System Performance**: No degradation in content generation speed 