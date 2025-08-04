import React, { useState, useCallback } from 'react';
import { MobileButton, MobileCard, MobileBottomSheet } from './ui/mobile-optimized';
import { OptimizedModal, OptimizedTooltip } from './ui/performance-optimized';
import { parseFeedback, generateClarificationPrompt } from '@/lib/openrouter';
import { FeedbackParseResult } from '@/lib/types';
import { CheckCircle, AlertCircle, MessageSquare, ThumbsUp, ThumbsDown, Edit3, Zap } from 'lucide-react';

interface FeedbackLevel {
  id: 'task' | 'agent' | 'function' | 'company';
  label: string;
  description: string;
  color: string;
  icon: React.ReactNode;
}

const FEEDBACK_LEVELS: FeedbackLevel[] = [
  {
    id: 'task',
    label: 'This Task Only',
    description: 'Apply to current content only',
    color: 'bg-blue-100 text-blue-800 border-blue-200',
    icon: <MessageSquare className="h-4 w-4" />
  },
  {
    id: 'agent',
    label: 'This Agent',
    description: 'Apply to this agent\'s future content',
    color: 'bg-green-100 text-green-800 border-green-200',
    icon: <Zap className="h-4 w-4" />
  },
  {
    id: 'function',
    label: 'All Marketing',
    description: 'Apply to all marketing content',
    color: 'bg-purple-100 text-purple-800 border-purple-200',
    icon: <Edit3 className="h-4 w-4" />
  },
  {
    id: 'company',
    label: 'Company Wide',
    description: 'Apply to all company content',
    color: 'bg-orange-100 text-orange-800 border-orange-200',
    icon: <CheckCircle className="h-4 w-4" />
  }
];

interface FeedbackTemplate {
  id: string;
  name: string;
  description: string;
  feedback: string;
  level: 'task' | 'agent' | 'function' | 'company';
}

const FEEDBACK_TEMPLATES: FeedbackTemplate[] = [
  {
    id: 'tone-friendly',
    name: 'Friendly Tone',
    description: 'Make the tone more friendly and approachable',
    feedback: 'Use a more friendly and approachable tone',
    level: 'function'
  },
  {
    id: 'tone-professional',
    name: 'Professional Tone',
    description: 'Make the tone more professional and formal',
    feedback: 'Use a more professional and formal tone',
    level: 'function'
  },
  {
    id: 'length-shorter',
    name: 'Shorter Content',
    description: 'Make the content more concise',
    feedback: 'Make this shorter and more concise',
    level: 'task'
  },
  {
    id: 'length-longer',
    name: 'Longer Content',
    description: 'Expand on the content with more details',
    feedback: 'Expand this with more details and examples',
    level: 'task'
  },
  {
    id: 'style-casual',
    name: 'Casual Style',
    description: 'Use a more casual writing style',
    feedback: 'Use a more casual and conversational style',
    level: 'function'
  },
  {
    id: 'style-formal',
    name: 'Formal Style',
    description: 'Use a more formal writing style',
    feedback: 'Use a more formal and structured style',
    level: 'function'
  }
];

interface EnhancedFeedbackSystemProps {
  content: string;
  onFeedbackSubmit: (feedback: FeedbackParseResult) => void;
  onClarificationRequest: (prompt: string) => void;
  className?: string;
}

export const EnhancedFeedbackSystem: React.FC<EnhancedFeedbackSystemProps> = ({
  content,
  onFeedbackSubmit,
  onClarificationRequest,
  className
}) => {
  const [feedbackText, setFeedbackText] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<'task' | 'agent' | 'function' | 'company'>('task');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [parsedFeedback, setParsedFeedback] = useState<FeedbackParseResult | null>(null);
  const [clarificationPrompt, setClarificationPrompt] = useState<string | null>(null);

  const handleFeedbackChange = useCallback((text: string) => {
    setFeedbackText(text);
    setParsedFeedback(null);
    setClarificationPrompt(null);
  }, []);

  const handleLevelChange = useCallback((level: 'task' | 'agent' | 'function' | 'company') => {
    setSelectedLevel(level);
  }, []);

  const handleTemplateSelect = useCallback((template: FeedbackTemplate) => {
    setFeedbackText(template.feedback);
    setSelectedLevel(template.level);
    setShowTemplates(false);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!feedbackText.trim()) return;

    setIsProcessing(true);
    try {
      const parsed = await parseFeedback(feedbackText);
      setParsedFeedback(parsed);
      setShowPreview(true);
    } catch (error) {
      console.error('Error parsing feedback:', error);
    } finally {
      setIsProcessing(false);
    }
  }, [feedbackText]);

  const handleConfirmFeedback = useCallback(() => {
    if (parsedFeedback) {
      onFeedbackSubmit(parsedFeedback);
      setFeedbackText('');
      setParsedFeedback(null);
      setShowPreview(false);
    }
  }, [parsedFeedback, onFeedbackSubmit]);

  const handleClarificationRequest = useCallback(async () => {
    if (!feedbackText.trim()) return;

    setIsProcessing(true);
    try {
      const prompt = await generateClarificationPrompt(feedbackText);
      if (prompt !== 'CLEAR') {
        setClarificationPrompt(prompt);
        onClarificationRequest(prompt);
      }
    } catch (error) {
      console.error('Error generating clarification:', error);
    } finally {
      setIsProcessing(false);
    }
  }, [feedbackText, onClarificationRequest]);

  const handleQuickFeedback = useCallback((type: 'positive' | 'negative') => {
    const feedback = type === 'positive' ? 'This looks great!' : 'This needs improvement';
    setFeedbackText(feedback);
    setSelectedLevel('task');
  }, []);

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Quick Feedback Buttons */}
      <div className="flex gap-2">
        <MobileButton
          variant="ghost"
          size="sm"
          onClick={() => handleQuickFeedback('positive')}
          icon={<ThumbsUp className="h-4 w-4" />}
        >
          Looks Good
        </MobileButton>
        <MobileButton
          variant="ghost"
          size="sm"
          onClick={() => handleQuickFeedback('negative')}
          icon={<ThumbsDown className="h-4 w-4" />}
        >
          Needs Work
        </MobileButton>
      </div>

      {/* Feedback Level Selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-700">Apply to:</label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {FEEDBACK_LEVELS.map((level) => (
            <button
              key={level.id}
              onClick={() => handleLevelChange(level.id)}
              className={`flex items-center gap-2 p-3 rounded-lg border-2 transition-all ${
                selectedLevel === level.id
                  ? `${level.color} border-current`
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              {level.icon}
              <div className="text-left">
                <div className="text-sm font-medium">{level.label}</div>
                <div className="text-xs text-gray-500">{level.description}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Feedback Input */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-gray-700">Your Feedback:</label>
          <OptimizedTooltip content="Use templates for common feedback">
            <MobileButton
              variant="ghost"
              size="sm"
              onClick={() => setShowTemplates(true)}
              icon={<Edit3 className="h-4 w-4" />}
            >
              Templates
            </MobileButton>
          </OptimizedTooltip>
        </div>
        <textarea
          value={feedbackText}
          onChange={(e) => handleFeedbackChange(e.target.value)}
          placeholder="Describe what you'd like to change..."
          className="w-full min-h-[100px] p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <MobileButton
          onClick={handleSubmit}
          loading={isProcessing}
          disabled={!feedbackText.trim()}
          className="flex-1"
        >
          Submit Feedback
        </MobileButton>
        <OptimizedTooltip content="Ask for clarification if feedback is unclear">
          <MobileButton
            variant="secondary"
            onClick={handleClarificationRequest}
            loading={isProcessing}
            disabled={!feedbackText.trim()}
            icon={<AlertCircle className="h-4 w-4" />}
          >
            Clarify
          </MobileButton>
        </OptimizedTooltip>
      </div>

      {/* Templates Modal */}
      <OptimizedModal
        isOpen={showTemplates}
        onClose={() => setShowTemplates(false)}
        title="Feedback Templates"
      >
        <div className="space-y-3">
          {FEEDBACK_TEMPLATES.map((template) => (
            <MobileCard
              key={template.id}
              interactive
              onClick={() => handleTemplateSelect(template)}
              className="cursor-pointer"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-medium text-gray-900">{template.name}</h4>
                  <p className="text-sm text-gray-600">{template.description}</p>
                </div>
                <div className={`px-2 py-1 rounded text-xs ${FEEDBACK_LEVELS.find(l => l.id === template.level)?.color}`}>
                  {FEEDBACK_LEVELS.find(l => l.id === template.level)?.label}
                </div>
              </div>
            </MobileCard>
          ))}
        </div>
      </OptimizedModal>

      {/* Feedback Preview Modal */}
      <OptimizedModal
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        title="Review Feedback"
      >
        {parsedFeedback && (
          <div className="space-y-4">
            <div className="p-4 bg-gray-50 rounded-lg">
              <h4 className="font-medium text-gray-900 mb-2">Parsed Feedback:</h4>
              <div className="space-y-2">
                <div>
                  <span className="text-sm font-medium text-gray-600">Type:</span>
                  <span className="ml-2 text-sm text-gray-900 capitalize">{parsedFeedback.type}</span>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-600">Value:</span>
                  <span className="ml-2 text-sm text-gray-900">{parsedFeedback.value}</span>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-600">Scope:</span>
                  <span className="ml-2 text-sm text-gray-900 capitalize">{parsedFeedback.scope}</span>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-600">Confidence:</span>
                  <span className="ml-2 text-sm text-gray-900">{Math.round(parsedFeedback.confidence * 100)}%</span>
                </div>
              </div>
            </div>
            
            <div className="flex gap-2">
              <MobileButton
                onClick={handleConfirmFeedback}
                className="flex-1"
              >
                Confirm
              </MobileButton>
              <MobileButton
                variant="secondary"
                onClick={() => setShowPreview(false)}
                className="flex-1"
              >
                Edit
              </MobileButton>
            </div>
          </div>
        )}
      </OptimizedModal>

      {/* Clarification Prompt */}
      {clarificationPrompt && (
        <MobileBottomSheet
          isOpen={!!clarificationPrompt}
          onClose={() => setClarificationPrompt(null)}
          title="Clarification Needed"
        >
          <div className="p-4">
            <p className="text-gray-700 mb-4">{clarificationPrompt}</p>
            <MobileButton
              onClick={() => setClarificationPrompt(null)}
              className="w-full"
            >
              Got it
            </MobileButton>
          </div>
        </MobileBottomSheet>
      )}
    </div>
  );
}; 