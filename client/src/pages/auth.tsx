import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

export default function Auth() {
  const [location, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin');
  const { login, signup, resetPassword, isLoading } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Set tab based on URL
  useEffect(() => {
    if (location === '/login') {
      setActiveTab('signin');
    } else if (location === '/newaccount') {
      setActiveTab('signup');
    }
  }, [location]);
  
  const [smsConsent, setSmsConsent] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showMessage, setShowMessage] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    countryCode: '+1-US',
    phoneNumber: '',
    keepLoggedIn: false
  });

  // Popular country codes with flags and abbreviations
  const countryCodes = [
    { code: '+1', country: 'US', flag: '🇺🇸', name: 'United States', value: '+1-US' },
    { code: '+1', country: 'CA', flag: '🇨🇦', name: 'Canada', value: '+1-CA' },
    { code: '+44', country: 'GB', flag: '🇬🇧', name: 'United Kingdom', value: '+44-GB' },
    { code: '+33', country: 'FR', flag: '🇫🇷', name: 'France', value: '+33-FR' },
    { code: '+49', country: 'DE', flag: '🇩🇪', name: 'Germany', value: '+49-DE' },
    { code: '+39', country: 'IT', flag: '🇮🇹', name: 'Italy', value: '+39-IT' },
    { code: '+34', country: 'ES', flag: '🇪🇸', name: 'Spain', value: '+34-ES' },
    { code: '+31', country: 'NL', flag: '🇳🇱', name: 'Netherlands', value: '+31-NL' },
    { code: '+41', country: 'CH', flag: '🇨🇭', name: 'Switzerland', value: '+41-CH' },
    { code: '+46', country: 'SE', flag: '🇸🇪', name: 'Sweden', value: '+46-SE' },
    { code: '+47', country: 'NO', flag: '🇳🇴', name: 'Norway', value: '+47-NO' },
    { code: '+45', country: 'DK', flag: '🇩🇰', name: 'Denmark', value: '+45-DK' },
    { code: '+358', country: 'FI', flag: '🇫🇮', name: 'Finland', value: '+358-FI' },
    { code: '+61', country: 'AU', flag: '🇦🇺', name: 'Australia', value: '+61-AU' },
    { code: '+64', country: 'NZ', flag: '🇳🇿', name: 'New Zealand', value: '+64-NZ' },
    { code: '+81', country: 'JP', flag: '🇯🇵', name: 'Japan', value: '+81-JP' },
    { code: '+82', country: 'KR', flag: '🇰🇷', name: 'South Korea', value: '+82-KR' },
    { code: '+86', country: 'CN', flag: '🇨🇳', name: 'China', value: '+86-CN' },
    { code: '+852', country: 'HK', flag: '🇭🇰', name: 'Hong Kong', value: '+852-HK' },
    { code: '+65', country: 'SG', flag: '🇸🇬', name: 'Singapore', value: '+65-SG' },
    { code: '+91', country: 'IN', flag: '🇮🇳', name: 'India', value: '+91-IN' },
    { code: '+55', country: 'BR', flag: '🇧🇷', name: 'Brazil', value: '+55-BR' },
    { code: '+52', country: 'MX', flag: '🇲🇽', name: 'Mexico', value: '+52-MX' },
    { code: '+54', country: 'AR', flag: '🇦🇷', name: 'Argentina', value: '+54-AR' },
    { code: '+56', country: 'CL', flag: '🇨🇱', name: 'Chile', value: '+56-CL' },
  ];

  const validatePhoneNumber = (phoneNumber: string): string => {
    if (!phoneNumber.trim()) {
      return '';
    }
    
    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length !== 10) {
      return 'Phone number must be 10 digits';
    }
    
    return '';
  };

  const formatPhoneNumber = (value: string): string => {
    // Remove all non-digit characters
    const digitsOnly = value.replace(/\D/g, '');
    
    // Limit to 10 digits
    const limitedDigits = digitsOnly.slice(0, 10);
    
    // Format as XXX-XXX-XXXX
    if (limitedDigits.length >= 6) {
      return `${limitedDigits.slice(0, 3)}-${limitedDigits.slice(3, 6)}-${limitedDigits.slice(6)}`;
    } else if (limitedDigits.length >= 3) {
      return `${limitedDigits.slice(0, 3)}-${limitedDigits.slice(3)}`;
    } else {
      return limitedDigits;
    }
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    if (field === 'phoneNumber' && typeof value === 'string') {
      const formattedPhone = formatPhoneNumber(value);
      setFormData(prev => ({ ...prev, [field]: formattedPhone }));
      setPhoneError(validatePhoneNumber(formattedPhone));
    } else {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
  };

  const handleAuth = async () => {
    setShowMessage('');
    setIsSubmitting(true);
    
    try {
      if (activeTab === 'signin') {
        // Handle login - accept either email or phone
        const result = await login(formData.email, formData.password);
        if (result.success) {
          toast({
            title: 'Welcome back!',
            description: 'You have been successfully logged in.',
          });
          setLocation('/dashboard');
        }
      } else {
        // Handle signup - both email and phone required
        if (!formData.firstName.trim() || !formData.lastName.trim()) {
          toast({
            title: 'Missing Information',
            description: 'Please enter your first and last name.',
            variant: 'destructive',
          });
          return;
        }

        if (!formData.phoneNumber.trim() || phoneError) {
          toast({
            title: 'Invalid Phone Number',
            description: 'Please enter a valid phone number.',
            variant: 'destructive',
          });
          return;
        }

        const result = await signup(formData.email, formData.password, formData.firstName, formData.lastName);
        if (result.success) {
          // Capture SMS consent data to database
          if (smsConsent) {
            try {
              // Get user's ID token for API call
              const token = await result.user?.getIdToken();
              
              // Prepare phone number - now mandatory for signup
              const selectedCountry = countryCodes.find(c => c.value === formData.countryCode);
              const phoneCode = selectedCountry ? selectedCountry.code : '+1';
              const phoneNumber = `${phoneCode}${formData.phoneNumber.replace(/\D/g, '')}`;
              
              // Send consent data to backend
              const response = await fetch('/api/auth/capture-consent', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                  smsConsent: true,
                  smsConsentDate: new Date().toISOString(),
                  phoneNumber: phoneNumber,
                  firstName: formData.firstName,
                  lastName: formData.lastName,
                }),
              });
              
              if (!response.ok) {
                console.error('Failed to capture consent:', await response.text());
              }
            } catch (consentError) {
              console.error('Error capturing consent:', consentError);
              // Don't fail the signup if consent capture fails
            }
          }
          
          toast({
            title: 'Account Created!',
            description: 'Please check your email to verify your account before continuing.',
          });
          setLocation('/verify-email');
        } else if (result.shouldShowLogin) {
          // If email already exists, switch to login tab and pre-fill email
          setActiveTab('signin');
          toast({
            title: 'Try Signing In',
            description: 'Since this email is already registered, please sign in with your password.',
          });
        }
      }
    } catch (error) {
      console.error('Authentication error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8" style={{backgroundColor: '#FBFBFB'}}>
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-primary">
              Remindrr<span className="text-lg align-super relative -top-1">™</span>
            </h1>
          </div>

          {/* Tabs */}
          <div className="flex mb-8 border-b border-gray-200">
            <a
              href="/login"
              className={`flex-1 pb-3 text-sm font-medium text-center ${
                activeTab === 'signin'
                  ? 'text-primary border-b-2 border-primary'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
              data-testid="tab-signin"
              onClick={() => setShowMessage('')}
            >
              Log in
            </a>
            <a
              href="/newaccount"
              className={`flex-1 pb-3 text-sm font-medium text-center ${
                activeTab === 'signup'
                  ? 'text-primary border-b-2 border-primary'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
              data-testid="tab-signup"
              onClick={() => setShowMessage('')}
            >
              Create account
            </a>
          </div>

          {/* Helper Message */}
          {showMessage && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-800">{showMessage}</p>
            </div>
          )}

          {/* Form */}
          <div className="space-y-6">
            {activeTab === 'signup' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="firstName" className="text-sm font-medium text-gray-700">
                      First Name*
                    </Label>
                    <Input
                      id="firstName"
                      type="text"
                      placeholder="Jane"
                      value={formData.firstName}
                      onChange={(e) => handleInputChange('firstName', e.target.value)}
                      className="mt-1 bg-white"
                      data-testid="input-first-name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="lastName" className="text-sm font-medium text-gray-700">
                      Last Name*
                    </Label>
                    <Input
                      id="lastName"
                      type="text"
                      placeholder="Smith"
                      value={formData.lastName}
                      onChange={(e) => handleInputChange('lastName', e.target.value)}
                      className="mt-1 bg-white"
                      data-testid="input-last-name"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Unified Authentication Fields */}
            {activeTab === 'signin' ? (
              <>
                {/* Login - Email or Phone */}
                <div>
                  <Label htmlFor="loginIdentifier" className="text-sm font-medium text-gray-700">
                    Email or Phone Number*
                  </Label>
                  <Input
                    id="loginIdentifier"
                    type="text"
                    placeholder="e.g. jane@company.com or +1-555-123-4567"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="mt-1 bg-white"
                    data-testid="input-login-identifier"
                  />
                </div>

                <div>
                  <Label htmlFor="password" className="text-sm font-medium text-gray-700">
                    Password*
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••••••"
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    className="mt-1 bg-white"
                    data-testid="input-password"
                  />
                </div>
              </>
            ) : (
              <>
                {/* Signup - Both Email AND Phone Required */}
                <div>
                  <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                    Email*
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="e.g. jane@company.com"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="mt-1 bg-white"
                    data-testid="input-email"
                  />
                </div>

                <div>
                  <Label htmlFor="phone" className="text-sm font-medium text-gray-700">
                    Mobile Phone Number*
                  </Label>
                  <div className="flex mt-1 space-x-2">
                    <Select
                      value={formData.countryCode}
                      onValueChange={(value) => handleInputChange('countryCode', value)}
                    >
                      <SelectTrigger className="w-32 bg-white" data-testid="select-country-code">
                        <SelectValue>
                          {formData.countryCode && (() => {
                            const selected = countryCodes.find(c => c.value === formData.countryCode);
                            return selected ? (
                              <div className="flex items-center space-x-1">
                                <span className="text-sm">{selected.flag}</span>
                                <span className="text-xs text-gray-500">{selected.country}</span>
                                <span className="font-mono text-xs">{selected.code}</span>
                              </div>
                            ) : formData.countryCode;
                          })()}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {countryCodes.map((country) => (
                          <SelectItem 
                            key={country.value} 
                            value={country.value}
                          >
                            <div className="flex items-center space-x-2">
                              <span className="text-lg">{country.flag}</span>
                              <span className="text-xs text-gray-500">{country.country}</span>
                              <span className="font-mono">{country.code}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      id="phone"
                      type="text"
                      placeholder="555-123-4567"
                      value={formData.phoneNumber}
                      onChange={(e) => handleInputChange('phoneNumber', e.target.value)}
                      className="flex-1 bg-white"
                      data-testid="input-phone"
                    />
                  </div>
                  {phoneError && (
                    <p className="text-red-500 text-xs mt-1">{phoneError}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="password" className="text-sm font-medium text-gray-700">
                    Password*
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••••••"
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    className="mt-1 bg-white"
                    data-testid="input-password"
                  />
                </div>
              </>
            )}

            {activeTab === 'signin' && (
              <div className="flex items-center">
                <Checkbox
                  id="keepLoggedIn"
                  checked={formData.keepLoggedIn}
                  onCheckedChange={(checked) => handleInputChange('keepLoggedIn', checked === true)}
                  data-testid="checkbox-keep-logged-in"
                />
                <Label htmlFor="keepLoggedIn" className="ml-2 text-sm text-gray-600">
                  Keep me logged in on this device
                </Label>
              </div>
            )}

            {/* Terms and Privacy for signup */}
            {activeTab === 'signup' && (
              <div className="flex items-start space-x-2">
                <Checkbox
                  id="terms"
                  checked={termsAccepted}
                  onCheckedChange={(checked) => setTermsAccepted(checked === true)}
                  className="mt-1"
                  data-testid="checkbox-terms"
                />
                <Label htmlFor="terms" className="text-sm text-gray-600 leading-relaxed">
                  I have read and agree to Remindrr's{' '}
                  <a href="/terms" className="text-primary hover:underline">
                    terms of service
                  </a>{' '}
                  and{' '}
                  <a href="/privacy" className="text-primary hover:underline">
                    privacy policy
                  </a>
                  .
                </Label>
              </div>
            )}

            {/* SMS Consent - For all signup methods */}
            {activeTab === 'signup' && (
              <div className="flex items-start space-x-2">
                <Checkbox
                  id="smsConsent"
                  checked={smsConsent}
                  onCheckedChange={(checked) => setSmsConsent(checked === true)}
                  className="mt-1"
                  data-testid="checkbox-sms-consent"
                />
                <Label htmlFor="smsConsent" className="text-sm text-gray-600 leading-relaxed">
                  I consent to receive SMS and Email messages from ClarityOps, LLC. Standard Msg & data rates may apply. Message frequency may vary. Your mobile and email information will not be sold or shared with third parties for promotional or marketing purposes. Reply STOP to unsubscribe.
                </Label>
              </div>
            )}

            {/* Submit Button */}
            <Button
              onClick={handleAuth}
              className="w-full bg-primary hover:bg-primary/90 text-white py-3"
              size="lg"
              disabled={
                isSubmitting || 
                isLoading || 
                (!formData.email.trim() || !formData.password.trim()) ||
                (activeTab === 'signup' && (!formData.firstName.trim() || !formData.lastName.trim())) ||
                (activeTab === 'signup' && (!formData.phoneNumber.trim() || Boolean(phoneError))) ||
                (activeTab === 'signup' && !termsAccepted) ||
                (activeTab === 'signup' && !smsConsent)
              }
              data-testid="button-continue"
            >
              {activeTab === 'signin' ? 'Log in' : 'Get started'}
            </Button>

            {activeTab === 'signin' && (
              <div className="text-center">
                <button 
                  type="button"
                  onClick={async () => {
                    if (formData.email.trim()) {
                      await resetPassword(formData.email);
                    } else {
                      toast({
                        title: 'Email Required',
                        description: 'Please enter your email address first, then click forgot password.',
                        variant: 'destructive',
                      });
                    }
                  }}
                  className="text-sm text-gray-500 hover:text-gray-700 underline"
                  data-testid="button-forgot-password"
                >
                  I forgot my password
                </button>
              </div>
            )}

            {activeTab === 'signup' && (
              <div className="text-center text-sm text-gray-600">
                Already have an account?{' '}
                <a href="/login" className="text-primary hover:underline">
                  Log in
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right side - Hero content */}
      <div 
        className="hidden lg:flex lg:w-1/2 items-center justify-center p-12"
        style={{
          backgroundImage: 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)'
        }}
      >
        <div className="text-center text-white">
          <h2 className="text-4xl font-bold mb-6">
            Never forget to connect again
          </h2>
          <p className="text-xl mb-8 text-green-100">
            Remindrr™ helps you maintain meaningful relationships with intelligent reminders and AI-powered conversation suggestions.
          </p>
          <div className="grid grid-cols-1 gap-6 text-left">
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-sm">✓</span>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Smart Reminders</h3>
                <p className="text-green-100 text-sm">
                  Set custom schedules to stay in touch with friends, family, and colleagues
                </p>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-sm">✓</span>
              </div>
              <div>
                <h3 className="font-semibold mb-1">AI Conversation Ideas</h3>
                <p className="text-green-100 text-sm">
                  Get personalized suggestions for what to talk about based on your history
                </p>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-sm">✓</span>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Multi-Channel Notifications</h3>
                <p className="text-green-100 text-sm">
                  Receive reminders via email and SMS when it's time to reach out
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}