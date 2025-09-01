import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface OnboardingState {
  hasCompletedTour: boolean;
  tourCompletedAt?: string;
  lastSeenFeature?: string;
}

export function useOnboarding() {
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [isManualTour, setIsManualTour] = useState(false);
  const queryClient = useQueryClient();

  // Fetch user's onboarding state
  const { data: onboardingState } = useQuery<OnboardingState>({
    queryKey: ['/api/onboarding'],
    retry: false,
  });

  // Mutation to update onboarding state
  const updateOnboardingMutation = useMutation({
    mutationFn: async (data: Partial<OnboardingState>) => {
      return apiRequest('PATCH', '/api/onboarding', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/onboarding'] });
    }
  });

  // Check if user should see the tour on first visit (only for automatic, not manual)
  useEffect(() => {
    if (onboardingState && !onboardingState.hasCompletedTour && !isManualTour) {
      // Add a small delay to let the page load first
      const timer = setTimeout(() => {
        setIsTourOpen(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [onboardingState, isManualTour]);

  const startTour = () => {
    console.log('🚀 Start Tour button clicked!');
    console.log('Before: isTourOpen =', isTourOpen, 'isManualTour =', isManualTour);
    
    // Open tour immediately with manual flag
    setIsManualTour(true);
    setIsTourOpen(true);
    
    console.log('After: Set isTourOpen = true, isManualTour = true');
  };

  const closeTour = () => {
    setIsTourOpen(false);
    setIsManualTour(false);
  };

  const completeTour = () => {
    setIsTourOpen(false);
    setIsManualTour(false);
    
    // Only mark as completed if it was an automatic tour (first time)
    if (!isManualTour) {
      updateOnboardingMutation.mutate({
        hasCompletedTour: true,
        tourCompletedAt: new Date().toISOString()
      });
    }
  };

  const markFeatureSeen = (feature: string) => {
    updateOnboardingMutation.mutate({
      lastSeenFeature: feature
    });
  };

  return {
    isTourOpen,
    onboardingState,
    startTour,
    closeTour,
    completeTour,
    markFeatureSeen,
    isLoading: updateOnboardingMutation.isPending
  };
}