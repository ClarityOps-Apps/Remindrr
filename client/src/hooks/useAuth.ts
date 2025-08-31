import { useState, useEffect } from 'react';
import { User, onAuthStateChanged, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult, sendEmailVerification, applyActionCode, verifyPasswordResetCode, checkActionCode, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';

// Extend Window interface for reCAPTCHA
declare global {
  interface Window {
    recaptchaVerifier: RecaptchaVerifier;
  }
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  phoneNumber: string | null;
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
          emailVerified: firebaseUser.emailVerified,
          phoneNumber: firebaseUser.phoneNumber,
        });
      } else {
        setUser(null);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      return { success: true, user: result.user };
    } catch (error: any) {
      console.error('Login error:', error);
      let message = 'Failed to sign in';
      
      switch (error.code) {
        case 'auth/user-not-found':
          message = 'No account found with this email';
          break;
        case 'auth/wrong-password':
          message = 'Incorrect password';
          break;
        case 'auth/invalid-email':
          message = 'Invalid email address';
          break;
        case 'auth/too-many-requests':
          message = 'Too many failed attempts. Please try again later';
          break;
      }
      
      toast({
        title: 'Login Failed',
        description: message,
        variant: 'destructive',
      });
      
      return { success: false, error: message };
    }
  };

  const signup = async (email: string, password: string, firstName: string, lastName: string) => {
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update the user's display name
      await updateProfile(result.user, {
        displayName: `${firstName} ${lastName}`,
      });

      // Send email verification with custom continue URL
      try {
        const actionCodeSettings = {
          url: `${window.location.origin}/verify-email-action`,
          handleCodeInApp: true,
        };
        await sendEmailVerification(result.user, actionCodeSettings);
      } catch (emailError) {
        console.warn('Custom email settings failed, falling back to default:', emailError);
        // Fallback to default email verification if custom settings fail
        await sendEmailVerification(result.user);
      }
      
      return { success: true, user: result.user };
    } catch (error: any) {
      console.error('Signup error:', error);
      let message = 'Failed to create account';
      
      switch (error.code) {
        case 'auth/email-already-in-use':
          toast({
            title: 'Email Already Registered',
            description: 'This email is already registered to a user. To sign up for a new account, please use a different email id.',
            variant: 'destructive',
          });
          return { success: false, error: 'email-exists', shouldShowLogin: true };
        case 'auth/invalid-email':
          message = 'Please enter a valid email address';
          break;
        case 'auth/weak-password':
          message = 'Password must be at least 6 characters long';
          break;
        case 'auth/too-many-requests':
          message = 'Too many signup attempts. Please wait a moment and try again';
          break;
      }
      
      toast({
        title: 'Signup Failed',
        description: message,
        variant: 'destructive',
      });
      
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      toast({
        title: 'Logged Out',
        description: 'You have been successfully logged out',
      });
      // Force redirect to root URL after logout
      window.location.href = '/';
    } catch (error) {
      console.error('Logout error:', error);
      toast({
        title: 'Logout Failed',
        description: 'Failed to log out',
        variant: 'destructive',
      });
    }
  };

  const getIdToken = async () => {
    if (auth.currentUser) {
      return await auth.currentUser.getIdToken();
    }
    return null;
  };

  // Phone authentication methods
  const setupRecaptcha = (elementId: string) => {
    try {
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
      }
      
      window.recaptchaVerifier = new RecaptchaVerifier(auth, elementId, {
        size: 'invisible',
        callback: () => {
          // reCAPTCHA solved, allow signInWithPhoneNumber
        },
        'expired-callback': () => {
          toast({
            title: 'Verification Expired',
            description: 'Please try again',
            variant: 'destructive',
          });
        }
      });
      
      return window.recaptchaVerifier;
    } catch (error) {
      console.error('reCAPTCHA setup error:', error);
      toast({
        title: 'Verification Setup Failed',
        description: 'Please refresh and try again',
        variant: 'destructive',
      });
      return null;
    }
  };

  const sendPhoneVerification = async (phoneNumber: string) => {
    try {
      const recaptchaVerifier = setupRecaptcha('recaptcha-container');
      if (!recaptchaVerifier) {
        return { success: false, error: 'Failed to setup verification' };
      }

      const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier);
      return { success: true, confirmationResult };
    } catch (error: any) {
      console.error('Phone verification error:', error);
      let message = 'Failed to send verification code';
      
      switch (error.code) {
        case 'auth/invalid-phone-number':
          message = 'Invalid phone number format';
          break;
        case 'auth/too-many-requests':
          message = 'Too many requests. Please try again later';
          break;
        case 'auth/captcha-check-failed':
          message = 'Captcha verification failed. Please try again';
          break;
      }
      
      toast({
        title: 'Verification Failed',
        description: message,
        variant: 'destructive',
      });
      
      return { success: false, error: message };
    }
  };

  const verifyPhoneCode = async (confirmationResult: ConfirmationResult, code: string, firstName?: string, lastName?: string) => {
    try {
      const result = await confirmationResult.confirm(code);
      
      // Update display name if this is a new user signup
      if (firstName && lastName && result.user) {
        await updateProfile(result.user, {
          displayName: `${firstName} ${lastName}`,
        });
      }
      
      return { success: true, user: result.user };
    } catch (error: any) {
      console.error('Phone code verification error:', error);
      let message = 'Invalid verification code';
      
      switch (error.code) {
        case 'auth/invalid-verification-code':
          message = 'Invalid verification code';
          break;
        case 'auth/code-expired':
          message = 'Verification code has expired';
          break;
      }
      
      toast({
        title: 'Verification Failed',
        description: message,
        variant: 'destructive',
      });
      
      return { success: false, error: message };
    }
  };

  const resendVerificationEmail = async () => {
    try {
      if (auth.currentUser) {
        try {
          const actionCodeSettings = {
            url: `${window.location.origin}/verify-email-action`,
            handleCodeInApp: true,
          };
          await sendEmailVerification(auth.currentUser, actionCodeSettings);
        } catch (emailError) {
          console.warn('Custom email settings failed, falling back to default:', emailError);
          // Fallback to default email verification if custom settings fail
          await sendEmailVerification(auth.currentUser);
        }
        toast({
          title: 'Verification Email Sent',
          description: 'Please check your email for the verification link',
        });
        return { success: true };
      } else {
        return { success: false, error: 'No user logged in' };
      }
    } catch (error: any) {
      console.error('Email verification error:', error);
      let message = 'Failed to send verification email';
      
      switch (error.code) {
        case 'auth/too-many-requests':
          message = 'Too many requests. Please wait before requesting another email';
          break;
        case 'auth/user-disabled':
          message = 'This account has been disabled';
          break;
      }
      
      toast({
        title: 'Verification Failed',
        description: message,
        variant: 'destructive',
      });
      
      return { success: false, error: message };
    }
  };

  const handleEmailVerification = async (actionCode: string) => {
    try {
      await applyActionCode(auth, actionCode);
      
      // Reload the current user to get updated emailVerified status
      if (auth.currentUser) {
        await auth.currentUser.reload();
      }
      
      toast({
        title: 'Email Verified!',
        description: 'Your email has been successfully verified. Welcome to Remindrr™!',
      });
      
      return { success: true };
    } catch (error: any) {
      console.error('Email verification error:', error);
      let message = 'Failed to verify email';
      
      switch (error.code) {
        case 'auth/expired-action-code':
          message = 'The verification link has expired. Please request a new one.';
          break;
        case 'auth/invalid-action-code':
          message = 'The verification link is invalid. Please request a new one.';
          break;
        case 'auth/user-disabled':
          message = 'This account has been disabled.';
          break;
        case 'auth/user-not-found':
          message = 'No account found for this verification link.';
          break;
      }
      
      toast({
        title: 'Verification Failed',
        description: message,
        variant: 'destructive',
      });
      
      return { success: false, error: message };
    }
  };

  const checkEmailVerification = async () => {
    try {
      if (auth.currentUser) {
        await auth.currentUser.reload();
        return auth.currentUser.emailVerified;
      }
      return false;
    } catch (error) {
      console.error('Email verification check error:', error);
      return false;
    }
  };

  const resetPassword = async (email: string) => {
    try {
      // Configure custom action URL to use our branded reset page
      const actionCodeSettings = {
        url: `${window.location.origin}/reset-password`,
        handleCodeInApp: true,
      };
      
      await sendPasswordResetEmail(auth, email, actionCodeSettings);
      toast({
        title: 'Password Reset Email Sent',
        description: 'Please check your email for instructions to reset your password.',
      });
      return { success: true };
    } catch (error: any) {
      console.error('Password reset error:', error);
      let message = 'Failed to send password reset email';
      
      switch (error.code) {
        case 'auth/user-not-found':
          message = 'No account found with this email address';
          break;
        case 'auth/invalid-email':
          message = 'Please enter a valid email address';
          break;
        case 'auth/too-many-requests':
          message = 'Too many requests. Please wait before trying again';
          break;
      }
      
      toast({
        title: 'Password Reset Failed',
        description: message,
        variant: 'destructive',
      });
      
      return { success: false, error: message };
    }
  };

  // Check if user has admin privileges  
  const isAdmin = user && (
    import.meta.env.VITE_NODE_ENV === 'development' || 
    user.email === 'garrett@clarityops.co'
  );

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    isEmailVerified: !!user?.emailVerified,
    isAdmin,
    login,
    signup,
    logout,
    getIdToken,
    sendPhoneVerification,
    verifyPhoneCode,
    resendVerificationEmail,
    checkEmailVerification,
    handleEmailVerification,
    resetPassword,
  };
}
