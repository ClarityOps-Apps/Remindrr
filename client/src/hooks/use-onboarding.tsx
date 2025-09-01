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

  // Check if user should see the tour on first visit
  useEffect(() => {
    if (onboardingState && !onboardingState.hasCompletedTour) {
      // Add a small delay to let the page load first
      const timer = setTimeout(() => {
        setIsTourOpen(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [onboardingState]);

  const startTour = () => {
    console.log('Starting tour manually from Settings');
    console.log('Current onboarding state:', onboardingState);
    console.log('Current isTourOpen:', isTourOpen);
    
    // Reset completion state and start tour
    updateOnboardingMutation.mutate({
      hasCompletedTour: false,
      tourCompletedAt: null
    });
    
    setIsTourOpen(true);
    console.log('Set isTourOpen to true and reset completion state');
  };

  const closeTour = () => {
    setIsTourOpen(false);
  };

  const completeTour = () => {
    setIsTourOpen(false);
    updateOnboardingMutation.mutate({
      hasCompletedTour: true,
      tourCompletedAt: new Date().toISOString()
    });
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