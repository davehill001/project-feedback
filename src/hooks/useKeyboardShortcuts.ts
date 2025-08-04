import { useEffect } from 'react';

interface KeyboardShortcutsProps {
  onRegenerate?: () => void;
  onClose?: () => void;
  isEnabled?: boolean;
}

export const useKeyboardShortcuts = ({
  onRegenerate,
  onClose,
  isEnabled = true
}: KeyboardShortcutsProps) => {
  useEffect(() => {
    if (!isEnabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Ctrl+R or Cmd+R for regeneration
      if ((event.ctrlKey || event.metaKey) && event.key === 'r') {
        event.preventDefault();
        onRegenerate?.();
      }
      
      // Escape for close
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onRegenerate, onClose, isEnabled]);
}; 