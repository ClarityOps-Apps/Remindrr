import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { X, ArrowRight, ArrowLeft, Sparkles, Users, Clock, Lightbulb, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface TourStep {
  id: string;
  title: string;
  description: string;
  target: string;
  icon: React.ReactNode;
  position: 'top' | 'bottom' | 'left' | 'right';
  action?: () => void;
}

interface OnboardingTourProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}

const tourSteps: TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Remindrr™',
    description: 'Your personal relationship manager! Let\'s take a quick tour to help you get started with staying connected.',
    target: 'body',
    icon: <Sparkles className="w-5 h-5" />,
    position: 'bottom'
  },
  {
    id: 'contacts',
    title: 'Manage Your Contacts',
    description: 'Add and organize your important contacts with encrypted notes and relationship context.',
    target: '[data-testid="nav-contacts"]',
    icon: <Users className="w-5 h-5" />,
    position: 'right'
  },
  {
    id: 'reminders',
    title: 'Manage Reminders',
    description: 'Access your reminder management section. This includes creating new reminders, viewing active ones, and using templates.',
    target: '[data-testid="nav-reminders"]',
    icon: <Clock className="w-5 h-5" />,
    position: 'right',
    action: () => {
      // Auto-expand reminders section for next step
      const remindersButton = document.querySelector('[data-testid="nav-reminders"]') as HTMLButtonElement;
      if (remindersButton) {
        remindersButton.click();
      }
    }
  },
  {
    id: 'templates',
    title: 'Use Templates',
    description: 'Save time with reusable templates for common reminder types like follow-ups and check-ins.',
    target: '[data-testid="nav-templates"]',
    icon: <Lightbulb className="w-5 h-5" />,
    position: 'right'
  },
  {
    id: 'settings',
    title: 'Customize Your Experience',
    description: 'Configure your timezone, notification preferences, and other settings to personalize Remindrr.',
    target: '[data-testid="nav-settings"]',
    icon: <Settings className="w-5 h-5" />,
    position: 'right'
  }
];

export default function OnboardingTour({ isOpen, onClose, onComplete }: OnboardingTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [highlightPosition, setHighlightPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const overlayRef = useRef<HTMLDivElement>(null);

  const currentStepData = tourSteps[currentStep];
  const isLastStep = currentStep === tourSteps.length - 1;
  const isFirstStep = currentStep === 0;

  useEffect(() => {
    if (!isOpen || !currentStepData) return;

    const updateHighlight = () => {
      // Add delay for DOM updates (like menu expansion)
      setTimeout(() => {
        let targetElement = document.querySelector(currentStepData.target) as HTMLElement;
        
        // Special handling for Templates step - wait for menu expansion
        if (currentStepData.id === 'templates' && !targetElement) {
          // Try multiple times to find the Templates element as menu expands
          let attempts = 0;
          const findTemplatesElement = () => {
            targetElement = document.querySelector(currentStepData.target) as HTMLElement;
            attempts++;
            
            if (!targetElement && attempts < 10) {
              setTimeout(findTemplatesElement, 100);
              return;
            }
            
            // Proceed with positioning once element is found or max attempts reached
            positionTooltip(targetElement);
          };
          findTemplatesElement();
          return;
        }
        
        positionTooltip(targetElement);
      }, 100);
    };
    
    const positionTooltip = (targetElement: HTMLElement | null) => {
      if (targetElement && currentStepData.target !== 'body') {
        const rect = targetElement.getBoundingClientRect();
        const padding = 8;
        
        setHighlightPosition({
          top: rect.top - padding,
          left: rect.left - padding,
          width: rect.width + padding * 2,
          height: rect.height + padding * 2
        });

        // Calculate tooltip position
        let tooltipTop = rect.top;
        let tooltipLeft = rect.left;

        switch (currentStepData.position) {
          case 'top':
            tooltipTop = rect.top - 20;
            tooltipLeft = rect.left + rect.width / 2;
            break;
          case 'bottom':
            tooltipTop = rect.bottom + 20;
            tooltipLeft = rect.left + rect.width / 2;
            break;
          case 'left':
            tooltipTop = rect.top + rect.height / 2;
            tooltipLeft = rect.left - 20;
            break;
          case 'right':
            tooltipTop = rect.top + rect.height / 2;
            tooltipLeft = rect.right + 20;
            break;
        }

        setTooltipPosition({ top: tooltipTop, left: tooltipLeft });
      } else {
        // Target element not found or welcome step - center the tooltip
        console.log(`Target element not found for step ${currentStepData.id}: ${currentStepData.target}`);
        setHighlightPosition({ top: 0, left: 0, width: 0, height: 0 });
        setTooltipPosition({ 
          top: window.innerHeight / 2 - 150, 
          left: window.innerWidth / 2 - 200 
        });
      }
    };

    updateHighlight();
    window.addEventListener('resize', updateHighlight);
    return () => window.removeEventListener('resize', updateHighlight);
  }, [currentStep, currentStepData, isOpen]);

  const handleNext = () => {
    if (isLastStep) {
      onComplete();
    } else {
      // Execute action for the current step before moving to next
      if (currentStepData?.action) {
        currentStepData.action();
      }
      
      setCurrentStep(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (!isFirstStep) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleSkip = () => {
    onComplete(); // Mark as completed so it never shows again
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999]" ref={overlayRef}>
      {/* Dark overlay with cutout for highlighted element */}
      <div 
        className="absolute inset-0" 
        style={{ 
          backgroundColor: 'rgba(102, 102, 102, 0.8)'
        }} 
      />
      
      {/* Highlight ring for targeted elements */}
      {currentStepData.target !== 'body' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="absolute border-4 border-blue-500 rounded-lg shadow-lg bg-transparent pointer-events-none"
          style={{
            top: highlightPosition.top,
            left: highlightPosition.left,
            width: highlightPosition.width,
            height: highlightPosition.height,
            boxShadow: '0 0 0 9999px rgba(102, 102, 102, 0.8)',
          }}
        />
      )}

      {/* Tooltip */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, y: 20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.9 }}
          transition={{ duration: 0.3 }}
          className="absolute z-10"
          style={{
            top: tooltipPosition.top,
            left: tooltipPosition.left,
            transform: currentStepData.target === 'body' ? 'none' : 'translate(-50%, -50%)'
          }}
        >
          <Card className="w-96 shadow-2xl border-2 border-blue-200">
            <CardContent className="p-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <div className="p-2 bg-blue-100 rounded-full text-blue-600">
                    {currentStepData.icon}
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {currentStep + 1} of {tourSteps.length}
                  </Badge>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onComplete}
                  className="text-gray-500 hover:text-gray-700"
                  data-testid="button-tour-close"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {/* Content */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  {currentStepData.title}
                </h3>
                <p className="text-gray-600 leading-relaxed">
                  {currentStepData.description}
                </p>

                {/* Progress bar */}
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <motion.div
                    className="bg-gradient-to-r from-blue-600 to-green-600 h-2 rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${((currentStep + 1) / tourSteps.length) * 100}%` }}
                    transition={{ duration: 0.5 }}
                  />
                </div>

                {/* Actions */}
                <div className="flex justify-between items-center pt-2">
                  <div className="flex space-x-2">
                    {!isFirstStep && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handlePrevious}
                        className="flex items-center space-x-1"
                        data-testid="button-tour-previous"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Previous</span>
                      </Button>
                    )}
                  </div>

                  <div className="flex space-x-2">
                    {!isLastStep && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleSkip}
                        className="text-gray-500"
                        data-testid="button-tour-skip"
                      >
                        Skip Tour
                      </Button>
                    )}
                    <Button
                      onClick={handleNext}
                      className="flex items-center space-x-1 bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700"
                      data-testid="button-tour-next"
                    >
                      <span>{isLastStep ? 'Get Started' : 'Next'}</span>
                      {!isLastStep && <ArrowRight className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}