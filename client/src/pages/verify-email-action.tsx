import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { useLocation } from 'wouter';

export default function VerifyEmailAction() {
  const { handleEmailVerification, isAuthenticated, logout } = useAuth();
  const [isVerifying, setIsVerifying] = useState(true);
  const [verificationResult, setVerificationResult] = useState<{
    success: boolean;
    error?: string;
  } | null>(null);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const processVerification = async () => {
      // Get the action code from URL parameters
      const urlParams = new URLSearchParams(window.location.search);
      const mode = urlParams.get('mode');
      const actionCode = urlParams.get('oobCode');

      if (mode !== 'verifyEmail' || !actionCode) {
        setVerificationResult({
          success: false,
          error: 'Invalid verification link. Please request a new verification email.',
        });
        setIsVerifying(false);
        return;
      }

      try {
        const result = await handleEmailVerification(actionCode);
        setVerificationResult(result);
        
        // If verification successful, redirect to dashboard after a brief delay
        if (result.success) {
          setTimeout(() => {
            setLocation('/dashboard');
          }, 2000);
        }
      } catch (error) {
        setVerificationResult({
          success: false,
          error: 'An unexpected error occurred during verification.',
        });
      }
      
      setIsVerifying(false);
    };

    processVerification();
  }, [handleEmailVerification, setLocation]);

  const handleContinue = () => {
    if (verificationResult?.success) {
      setLocation('/dashboard');
    } else {
      setLocation('/verify-email');
    }
  };

  const handleGoToLogin = async () => {
    await logout();
  };

  return (
    <div className="min-h-screen bg-[#fbfbfb] dark:bg-black flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800" data-testid="verify-action-card">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            {isVerifying ? (
              <div className="p-3 bg-blue-100 dark:bg-blue-900/20 rounded-full">
                <Loader2 className="h-6 w-6 text-blue-600 dark:text-blue-400 animate-spin" />
              </div>
            ) : verificationResult?.success ? (
              <div className="p-3 bg-green-100 dark:bg-green-900/20 rounded-full">
                <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
            ) : (
              <div className="p-3 bg-red-100 dark:bg-red-900/20 rounded-full">
                <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
            )}
          </div>
          
          <CardTitle className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {isVerifying 
              ? 'Verifying Your Email...'
              : verificationResult?.success 
                ? 'Email Verified!'
                : 'Verification Failed'
            }
          </CardTitle>
          
          <CardDescription className="text-gray-600 dark:text-gray-400">
            {isVerifying 
              ? 'Please wait while we verify your email address.'
              : verificationResult?.success 
                ? 'Your email has been successfully verified. You\'ll be redirected to your dashboard shortly.'
                : 'We couldn\'t verify your email address.'
            }
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {!isVerifying && (
            <>
              {verificationResult?.success ? (
                <Alert className="border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20" data-testid="success-alert">
                  <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                  <AlertDescription className="text-green-800 dark:text-green-200">
                    Welcome to Remindrr™! Your account is now active and ready to use.
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert className="border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20" data-testid="error-alert">
                  <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                  <AlertDescription className="text-red-800 dark:text-red-200">
                    {verificationResult?.error || 'An error occurred during verification.'}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-3">
                {verificationResult?.success ? (
                  <Button
                    onClick={handleContinue}
                    className="w-full bg-green-600 hover:bg-green-700 dark:bg-green-600 dark:hover:bg-green-700 text-white"
                    data-testid="button-continue-to-dashboard"
                  >
                    Continue to Dashboard
                  </Button>
                ) : (
                  <>
                    <Button
                      onClick={handleContinue}
                      className="w-full bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700 text-white"
                      data-testid="button-try-again"
                    >
                      Request New Verification Email
                    </Button>
                    
                    <Button
                      variant="outline"
                      onClick={handleGoToLogin}
                      className="w-full border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                      data-testid="button-back-to-login"
                    >
                      Back to Sign In
                    </Button>
                  </>
                )}
              </div>

              {verificationResult?.success && (
                <div className="text-center">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Redirecting automatically in a few seconds...
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}