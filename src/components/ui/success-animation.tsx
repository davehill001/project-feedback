import React from 'react';
import { CheckCircle } from 'lucide-react';

interface SuccessAnimationProps {
  isVisible: boolean;
  message?: string;
}

export const SuccessAnimation: React.FC<SuccessAnimationProps> = ({ 
  isVisible, 
  message = 'Updated!' 
}) => {
  if (!isVisible) return null;

  return (
    <div className="fixed top-4 left-4 z-50 animate-in slide-in-from-left duration-300">
      <div className="bg-green-100 border border-green-200 text-green-800 px-4 py-2 rounded-lg shadow-lg flex items-center gap-2">
        <CheckCircle className="w-4 h-4 animate-pulse" />
        <span className="text-sm font-medium">{message}</span>
      </div>
    </div>
  );
}; 