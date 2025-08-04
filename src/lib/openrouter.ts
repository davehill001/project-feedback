import type { FeedbackParseResult } from './types';
import { logOpenRouterCall } from './firestore';

const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

// Rate limiting configuration
const RATE_LIMIT = {
  requestsPerMinute: 60,
  requestsPerHour: 1000,
  cooldownMs: 1000
};

let requestCount = 0;
let lastRequestTime = 0;

interface OpenRouterRequest {
  model: string;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  max_tokens?: number;
  temperature?: number;
  stream?: boolean;
}

interface OpenRouterResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
  usage: {
    total_tokens: number;
  };
}

interface StreamChunk {
  choices: Array<{
    delta: {
      content?: string;
    };
    finish_reason?: string;
  }>;
}

// Available models for different use cases
export const OPENROUTER_MODELS = {
  FAST: 'meta-llama/llama-3-70b-instruct',
  QUALITY: 'openai/gpt-4o-mini',
  CREATIVE: 'anthropic/claude-3-5-sonnet',
  ECONOMICAL: 'meta-llama/llama-3-8b-instruct'
} as const;

// Rate limiting helper
const checkRateLimit = (): boolean => {
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  
  if (timeSinceLastRequest < RATE_LIMIT.cooldownMs) {
    return false;
  }
  
  lastRequestTime = now;
  requestCount++;
  
  return true;
};

// Enhanced error handling
class OpenRouterError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code?: string
  ) {
    super(message);
    this.name = 'OpenRouterError';
  }
}

// Helper function to make OpenRouter API calls with enhanced error handling
const callOpenRouter = async (
  request: OpenRouterRequest, 
  userId?: string
): Promise<OpenRouterResponse> => {
  if (!OPENROUTER_API_KEY) {
    throw new OpenRouterError('OpenRouter API key not configured');
  }

  if (!checkRateLimit()) {
    throw new OpenRouterError('Rate limit exceeded. Please wait a moment and try again.');
  }

  const requestTimestamp = new Date();
  let responseTimestamp: Date;
  let responseData: OpenRouterResponse;

  try {
    const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': 'AI Agent Platform v2'
      },
      body: JSON.stringify(request)
    });

    responseTimestamp = new Date();

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.error?.message || response.statusText;
      
      if (response.status === 429) {
        throw new OpenRouterError('Rate limit exceeded. Please try again in a moment.', 429, 'RATE_LIMIT');
      } else if (response.status === 401) {
        throw new OpenRouterError('Invalid API key. Please check your configuration.', 401, 'AUTH_ERROR');
      } else if (response.status === 400) {
        throw new OpenRouterError(`Invalid request: ${errorMessage}`, 400, 'BAD_REQUEST');
      } else {
        throw new OpenRouterError(`API error: ${errorMessage}`, response.status, 'API_ERROR');
      }
    }

    responseData = await response.json();
    
    // Log the API call if we have a user ID
    if (userId) {
      try {
        await logOpenRouterCall(
          userId,
          'OpenRouter',
          request.model,
          JSON.stringify(request.messages),
          JSON.stringify(responseData),
          responseData.usage?.total_tokens,
          requestTimestamp,
          responseTimestamp
        );
      } catch (logError) {
        console.warn('Failed to log OpenRouter call:', logError);
      }
    }

    return responseData;
  } catch (error) {
    responseTimestamp = new Date();
    
    // Log failed API calls too if we have a user ID
    if (userId) {
      try {
        await logOpenRouterCall(
          userId,
          'OpenRouter',
          request.model,
          JSON.stringify(request.messages),
          `ERROR: ${error instanceof Error ? error.message : 'Unknown error'}`,
          undefined,
          requestTimestamp,
          responseTimestamp
        );
      } catch (logError) {
        console.warn('Failed to log OpenRouter error:', logError);
      }
    }

    if (error instanceof OpenRouterError) {
      throw error;
    }
    throw new OpenRouterError(`Network error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

// Streaming response handler
export const streamOpenRouter = async (
  request: OpenRouterRequest,
  onChunk: (content: string) => void,
  onComplete: (fullContent: string) => void,
  onError: (error: Error) => void
): Promise<void> => {
  if (!OPENROUTER_API_KEY) {
    onError(new OpenRouterError('OpenRouter API key not configured'));
    return;
  }

  if (!checkRateLimit()) {
    onError(new OpenRouterError('Rate limit exceeded. Please wait a moment and try again.'));
    return;
  }

  try {
    const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': 'AI Agent Platform v2'
      },
      body: JSON.stringify({ ...request, stream: true })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.error?.message || response.statusText;
      onError(new OpenRouterError(`API error: ${errorMessage}`, response.status));
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      onError(new OpenRouterError('Failed to create response reader'));
      return;
    }

    let fullContent = '';
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          
          if (data === '[DONE]') {
            onComplete(fullContent);
            return;
          }

          try {
            const parsed: StreamChunk = JSON.parse(data);
            const content = parsed.choices[0]?.delta?.content;
            
            if (content) {
              fullContent += content;
              onChunk(content);
            }
          } catch (parseError) {
            // Skip malformed chunks
            continue;
          }
        }
      }
    }
  } catch (error) {
    onError(error instanceof Error ? error : new Error('Unknown streaming error'));
  }
};

// Generate content using streaming with model selection
export const generateContent = async (
  task: string,
  businessContext: string,
  rules: string[],
  agentRole: string,
  model: keyof typeof OPENROUTER_MODELS = 'FAST',
  userId?: string
): Promise<string> => {
  const systemPrompt = `You are a Marketing Assistant for ${businessContext}. Your role is ${agentRole}.

Rules to follow:
${rules.map(rule => `- ${rule}`).join('\n')}

Generate high-quality, engaging content that follows these rules. Format your response in markdown.`;

  const request: OpenRouterRequest = {
    model: OPENROUTER_MODELS[model],
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: task }
    ],
    max_tokens: 1000,
    temperature: 0.7
  };

  try {
    const response = await callOpenRouter(request, userId);
    return response.choices[0]?.message?.content || 'Failed to generate content';
  } catch (error) {
    console.error('Error generating content:', error);
    throw error;
  }
};

// Generate content with streaming
export const generateContentStream = async (
  task: string,
  businessContext: string,
  rules: string[],
  agentRole: string,
  model: keyof typeof OPENROUTER_MODELS = 'FAST',
  onChunk: (content: string) => void,
  onComplete: (fullContent: string) => void,
  onError: (error: Error) => void
): Promise<void> => {
  const systemPrompt = `You are a Marketing Assistant for ${businessContext}. Your role is ${agentRole}.

Rules to follow:
${rules.map(rule => `- ${rule}`).join('\n')}

Generate high-quality, engaging content that follows these rules. Format your response in markdown.`;

  const request: OpenRouterRequest = {
    model: OPENROUTER_MODELS[model],
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: task }
    ],
    max_tokens: 1000,
    temperature: 0.7
  };

  await streamOpenRouter(request, onChunk, onComplete, onError);
};

// Parse feedback using openai/gpt-4o-mini with conversation history
export const parseFeedback = async (
  feedback: string, 
  conversationHistory: Array<{ role: 'user' | 'assistant' | 'system'; content: string }> = [],
  userId?: string
): Promise<FeedbackParseResult> => {
  const systemPrompt = `You are an AI that parses user feedback into structured rules that will be stored and used to guide future content generation.

Your task is to analyze feedback and extract structured information that will help AI systems understand exactly what the user wants.

Analyze the feedback and extract:
1. Type of rule (tone, spelling, style, format, structure, other)
2. Intent (positive instruction, negative instruction, clarification, preference)
3. Value (the core requirement)
4. Instruction (the complete, explicit instruction for the AI)
5. Examples (if the user provided specific examples)
6. Scope (task, agent, function, company, topic)

Scope guidelines:
- task: Specific to this content piece only
- agent: Applies to this agent's future content
- function: Applies to all marketing content
- company: Applies to all company content
- topic: Applies to content about specific topics

Rule type guidelines:
- tone: Feedback about voice, attitude, or emotional quality
- spelling: Feedback about language or regional spelling preferences
- style: Feedback about writing style or approach
- format: Feedback about length, structure, or presentation
- structure: Feedback about content organization, sections, conclusions, CTAs
- other: Any other type of feedback

Intent guidelines:
- positive: What TO do (e.g., "use formal tone", "add examples")
- negative: What NOT to do (e.g., "don't include conclusion", "avoid jargon")
- clarification: Clarifying terminology or preferences (e.g., "use GenAI not General AI")
- preference: Stating a preference (e.g., "prefer bullet points", "like shorter content")

Examples of good parsing:

1. "when writing content use GenAI and not General Artificial Intelligence (GenAI)"
   → type: "style", intent: "clarification", value: "use GenAI", 
      instruction: "When writing content, use the term 'GenAI' instead of 'General Artificial Intelligence'",
      scope: "function"

2. "always use formal tone"
   → type: "tone", intent: "positive", value: "formal", 
      instruction: "Always use a formal tone in all content",
      scope: "function"

3. "do not include a conclusion"
   → type: "structure", intent: "negative", value: "no conclusion", 
      instruction: "Do not include a conclusion section in the content",
      scope: "function"

4. "make it shorter and more concise"
   → type: "format", intent: "positive", value: "concise", 
      instruction: "Make content shorter and more concise",
      scope: "task"

5. "use Australian spelling"
   → type: "spelling", intent: "preference", value: "Australian", 
      instruction: "Use Australian English spelling conventions",
      scope: "company"

6. "add more examples like the one about dogs"
   → type: "style", intent: "positive", value: "more examples", 
      instruction: "Add more examples similar to the dog example",
      examples: ["dog example"],
      scope: "task"

7. "avoid technical jargon"
   → type: "style", intent: "negative", value: "no jargon", 
      instruction: "Avoid using technical jargon in the content",
      scope: "function"

8. "use bullet points instead of paragraphs"
   → type: "format", intent: "preference", value: "bullet points", 
      instruction: "Use bullet points instead of paragraph format",
      scope: "task"

Return only a JSON object with these fields: type, intent, value, instruction, examples (if any), scope.`;

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...conversationHistory,
    { role: 'user' as const, content: feedback }
  ];

  const request: OpenRouterRequest = {
    model: OPENROUTER_MODELS.QUALITY,
    messages,
    max_tokens: 300,
    temperature: 0.3
  };

  try {
    const response = await callOpenRouter(request, userId);
    const content = response.choices[0]?.message?.content || '{}';
    
    // Try to parse the JSON response
    try {
      const parsed = JSON.parse(content);
      return {
        type: parsed.type || 'other',
        intent: parsed.intent || 'positive',
        value: parsed.value || feedback,
        instruction: parsed.instruction || feedback,
        examples: parsed.examples || undefined,
        scope: parsed.scope || 'task'
      };
    } catch (parseError) {
      // Fallback if JSON parsing fails
      return {
        type: 'other',
        intent: 'positive',
        value: feedback,
        instruction: feedback,
        scope: 'task'
      };
    }
  } catch (error) {
    console.error('Error parsing feedback:', error);
    // Return a fallback result
    return {
      type: 'other',
      intent: 'positive',
      value: feedback,
      instruction: feedback,
      scope: 'task'
    };
  }
};

// Generate clarification prompts for vague feedback with conversation history
export const generateClarificationPrompt = async (
  feedback: string,
  conversationHistory: Array<{ role: 'user' | 'assistant' | 'system'; content: string }> = [],
  userId?: string
): Promise<string> => {
  const systemPrompt = `You are an AI that generates clarification questions for vague feedback.

If the feedback is unclear, ask a specific question to help the user clarify what they want.

Examples of unclear feedback that need clarification:
- "make it better" → "What specifically would you like to improve? (tone, length, style, etc.)"
- "fix it" → "What needs to be fixed? (spelling, grammar, tone, etc.)"
- "change the style" → "What style would you prefer? (formal, casual, professional, etc.)"
- "improve this" → "What aspect would you like me to improve? (tone, clarity, length, etc.)"
- "do something different" → "What specific change would you like? (structure, tone, length, etc.)"

Examples of clear feedback that should return "CLEAR":
- "make the tone more friendly"
- "use Australian spelling"
- "make it shorter"
- "add more examples"
- "use a more formal tone"
- "make it more concise"
- "do not include a conclusion"
- "always end with a clear CTA"
- "use bullet points instead of paragraphs"
- "include more statistics"
- "write in third person"
- "use active voice"
- "avoid jargon"
- "make it more conversational"
- "add a call-to-action at the end"

The feedback is CLEAR if it specifies:
1. A specific structural change (like "no conclusion", "add CTA", "use bullet points")
2. A specific tone or style preference (like "more formal", "friendly tone")
3. A specific format preference (like "shorter", "more concise", "add examples")
4. A specific writing rule (like "use active voice", "avoid jargon")

If the feedback is already clear and specific, return exactly "CLEAR".`;

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...conversationHistory,
    { role: 'user' as const, content: feedback }
  ];

  const request: OpenRouterRequest = {
    model: OPENROUTER_MODELS.QUALITY,
    messages,
    max_tokens: 100,
    temperature: 0.3
  };

  try {
    const response = await callOpenRouter(request, userId);
    const content = response.choices[0]?.message?.content || '';
    const trimmedContent = content.trim();
    
    // Ensure we return CLEAR for clear feedback
    if (trimmedContent === 'CLEAR' || trimmedContent.toLowerCase().includes('clear')) {
      return 'CLEAR';
    }
    
    return trimmedContent;
  } catch (error) {
    console.error('Error generating clarification:', error);
    return 'Could you please be more specific about what you would like to change?';
  }
};

// Generate title for content
export const generateTitle = async (content: string, userId?: string): Promise<string> => {
  const systemPrompt = `Generate a concise, engaging title for the following content. 
The title should be 3-8 words and capture the main topic or theme.`;

  const request: OpenRouterRequest = {
    model: OPENROUTER_MODELS.FAST,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: content.substring(0, 500) } // Use first 500 chars for title generation
    ],
    max_tokens: 50,
    temperature: 0.5
  };

  try {
    const response = await callOpenRouter(request, userId);
    const title = response.choices[0]?.message?.content || 'Untitled';
    return title.trim().replace(/^["']|["']$/g, ''); // Remove quotes if present
  } catch (error) {
    console.error('Error generating title:', error);
    return 'Untitled';
  }
};

// Generate sample content for onboarding
export const generateSampleContent = async (
  businessContext: string,
  agentRole: string,
  rules: string[],
  userId?: string
): Promise<string> => {
  const systemPrompt = `You are a Marketing Assistant for ${businessContext}. Your role is ${agentRole}.

Rules to follow:
${rules.map(rule => `- ${rule}`).join('\n')}

Generate a sample piece of content that demonstrates your capabilities. This should be engaging, professional, and follow all the specified rules. Format in markdown.`;

  const request: OpenRouterRequest = {
    model: OPENROUTER_MODELS.QUALITY,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: 'Create a sample piece of content that showcases your writing style and follows the established rules.' }
    ],
    max_tokens: 500,
    temperature: 0.7
  };

  try {
    const response = await callOpenRouter(request, userId);
    return response.choices[0]?.message?.content || 'Sample content generation failed';
  } catch (error) {
    console.error('Error generating sample content:', error);
    throw error;
  }
};

// Get model information
export const getModelInfo = (model: keyof typeof OPENROUTER_MODELS) => {
  const modelMap = {
    FAST: { name: 'Llama 3 70B', speed: 'Fast', quality: 'Good', cost: 'Low' },
    QUALITY: { name: 'GPT-4o Mini', speed: 'Medium', quality: 'Excellent', cost: 'Medium' },
    CREATIVE: { name: 'Claude 3.5 Sonnet', speed: 'Medium', quality: 'Excellent', cost: 'High' },
    ECONOMICAL: { name: 'Llama 3 8B', speed: 'Very Fast', quality: 'Good', cost: 'Very Low' }
  };
  
  return modelMap[model];
}; 