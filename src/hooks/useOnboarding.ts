import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { getBusiness } from '@/lib/firestore';

export const useOnboarding = () => {
  const { user } = useAuth();
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (!user) {
        setHasCompletedOnboarding(false);
        setIsLoading(false);
        return;
      }

      try {
        // Check if user has a business (simplified for now)
        // Use user's UID as the business ID
        const business = await getBusiness(user.uid);
        
        if (!business) {
          setHasCompletedOnboarding(false);
          setIsLoading(false);
          return;
        }

        // For MVP, if business exists, consider onboarding complete
        // We can add agent checking later when indexes are ready
        setHasCompletedOnboarding(true);
      } catch (error) {
        console.error('Error checking onboarding status:', error);
        setHasCompletedOnboarding(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkOnboardingStatus();
  }, [user]);

  return {
    hasCompletedOnboarding,
    isLoading,
  };
}; 