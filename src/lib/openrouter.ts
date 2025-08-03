import type { FeedbackParseResult } from './types';

const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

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

// Helper function to make OpenRouter API calls
const callOpenRouter = async (request: OpenRouterRequest): Promise<OpenRouterResponse> => {
  if (!OPENROUTER_API_KEY) {
    throw new Error('OpenRouter API key not configured');
  }

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.origin,
      'X-Title': 'AI Agent Platform MVP'
    },
    body: JSON.stringify(request)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`OpenRouter API error: ${response.status} - ${errorData.error?.message || response.statusText}`);
  }

  return response.json();
};

// Generate content using meta-llama/llama-3-70b-instruct
export const generateContent = async (
  task: string,
  businessContext: string,
  rules: string[],
  agentRole: string
): Promise<string> => {
  const systemPrompt = `You are a Marketing Assistant for ${businessContext}. Your role is ${agentRole}.

Rules to follow:
${rules.map(rule => `- ${rule}`).join('\n')}

Generate high-quality, engaging content that follows these rules. Format your response in markdown.`;

  const request: OpenRouterRequest = {
    model: 'meta-llama/llama-3-70b-instruct',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: task }
    ],
    max_tokens: 1000,
    temperature: 0.7
  };

  try {
    const response = await callOpenRouter(request);
    return response.choices[0]?.message?.content || 'Failed to generate content';
  } catch (error) {
    console.error('Error generating content:', error);
    throw new Error(`Failed to generate content: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

// Parse feedback using openai/gpt-4o-mini with conversation history
export const parseFeedback = async (
  feedback: string, 
  conversationHistory: Array<{ role: 'user' | 'assistant' | 'system'; content: string }> = []
): Promise<FeedbackParseResult> => {
  const systemPrompt = `You are an AI that parses user feedback into structured rules. 

Analyze the feedback and extract:
1. Type of rule (tone, spelling, style, format, other)
2. Value (what the user wants)
3. Scope (task, agent, function, company) - choose the most appropriate scope based on the feedback
4. Confidence (0-1)

Scope guidelines:
- task: Specific to this content piece only
- agent: Applies to this agent's future content
- function: Applies to all marketing content
- company: Applies to all company content

Examples:
- "use friendlier tone" → type: "tone", value: "friendly", scope: "task", confidence: 0.9
- "Australian spelling" → type: "spelling", value: "Australian", scope: "company", confidence: 0.8
- "make it shorter" → type: "format", value: "concise", scope: "task", confidence: 0.7
- "always use formal tone" → type: "tone", value: "formal", scope: "function", confidence: 0.9

Return only a JSON object with these fields.`;

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...conversationHistory,
    { role: 'user' as const, content: feedback }
  ];

  const request: OpenRouterRequest = {
    model: 'openai/gpt-4o-mini',
    messages,
    max_tokens: 200,
    temperature: 0.3
  };

  try {
    const response = await callOpenRouter(request);
    const content = response.choices[0]?.message?.content || '{}';
    
    // Try to parse the JSON response
    try {
      const parsed = JSON.parse(content);
      return {
        type: parsed.type || 'other',
        value: parsed.value || feedback,
        scope: parsed.scope || 'task',
        confidence: parsed.confidence || 0.5
      };
    } catch (parseError) {
      // Fallback if JSON parsing fails
      return {
        type: 'other',
        value: feedback,
        scope: 'task',
        confidence: 0.3
      };
    }
  } catch (error) {
    console.error('Error parsing feedback:', error);
    // Return a fallback result
    return {
      type: 'other',
      value: feedback,
      scope: 'task',
      confidence: 0.3
    };
  }
};

// Generate clarification prompts for vague feedback with conversation history
export const generateClarificationPrompt = async (
  feedback: string,
  conversationHistory: Array<{ role: 'user' | 'assistant' | 'system'; content: string }> = []
): Promise<string> => {
  const systemPrompt = `You are an AI that generates clarification questions for vague feedback.

If the feedback is unclear, ask a specific question to help the user clarify what they want.

Examples:
- "make it better" → "What specifically would you like to improve? (tone, length, style, etc.)"
- "fix it" → "What needs to be fixed? (spelling, grammar, tone, etc.)"
- "change the style" → "What style would you prefer? (formal, casual, professional, etc.)"

If the feedback is already clear, return "CLEAR".`;

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...conversationHistory,
    { role: 'user' as const, content: feedback }
  ];

  const request: OpenRouterRequest = {
    model: 'openai/gpt-4o-mini',
    messages,
    max_tokens: 100,
    temperature: 0.3
  };

  try {
    const response = await callOpenRouter(request);
    const content = response.choices[0]?.message?.content || '';
    return content.trim();
  } catch (error) {
    console.error('Error generating clarification:', error);
    return 'Could you please be more specific about what you would like to change?';
  }
};

// Generate title for content
export const generateTitle = async (content: string): Promise<string> => {
  const systemPrompt = `Generate a concise, engaging title for the following content. 
The title should be 3-8 words and capture the main topic or theme.`;

  const request: OpenRouterRequest = {
    model: 'meta-llama/llama-3-70b-instruct',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: content.substring(0, 500) } // Use first 500 chars for title generation
    ],
    max_tokens: 50,
    temperature: 0.5
  };

  try {
    const response = await callOpenRouter(request);
    const title = response.choices[0]?.message?.content || 'Untitled';
    return title.trim().replace(/^["']|["']$/g, ''); // Remove quotes if present
  } catch (error) {
    console.error('Error generating title:', error);
    return 'Untitled';
  }
}; 