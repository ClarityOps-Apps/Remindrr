import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface OnboardingState {
  hasCompletedTour: boolean;
  tourCompletedAt?: string;
  lastSeenFeature?: string;
}

export function useOnboarding() {
  const queryClient = useQueryClient();

  // Fetch user's onboarding state
  const { data: onboardingState } = useQuery<OnboardingState>({
    queryKey: ['/api/onboarding'],
    retry: false,
  });

  // Use a reactive query for tour state that all instances can subscribe to
  const { data: isTourOpen = false } = useQuery({
    queryKey: ['tour-open'],
    queryFn: () => false, // Default value
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

  const setTourOpen = (open: boolean) => {
    // Defer the query cache update to avoid React render warnings
    queueMicrotask(() => {
      queryClient.setQueryData(['tour-open'], open);
    });
  };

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
    if (onboardingState && !onboardingState.hasCompletedTour && !isTourOpen) {
      // Add a small delay to let the page load first, and defer to next event loop to avoid React warning
      const timer = setTimeout(() => {
        setTourOpen(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [onboardingState, isTourOpen]);

  const startTour = () => {
    console.log('🚀 Start Tour button clicked!');
    console.log('Before: isTourOpen =', isTourOpen);
    
    // Open tour immediately using global state
    setTourOpen(true);
    
    console.log('After: Set isTourOpen = true');
  };

  const closeTour = () => {
    setTourOpen(false);
  };

  const completeTour = () => {
    setTourOpen(false);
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