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
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [verificationStep, setVerificationStep] = useState<'phone' | 'code'>('phone'); // For phone auth flow
  const [confirmationResult, setConfirmationResult] = useState<any>(null); // Firebase confirmation result
  const [verificationCode, setVerificationCode] = useState('');
  const { login, signup, sendPhoneVerification, verifyPhoneCode, isLoading } = useAuth();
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
    { code: '+57', country: 'CO', flag: '🇨🇴', name: 'Colombia', value: '+57-CO' },
    { code: '+27', country: 'ZA', flag: '🇿🇦', name: 'South Africa', value: '+27-ZA' },
    { code: '+971', country: 'AE', flag: '🇦🇪', name: 'UAE', value: '+971-AE' },
    { code: '+966', country: 'SA', flag: '🇸🇦', name: 'Saudi Arabia', value: '+966-SA' },
    { code: '+972', country: 'IL', flag: '🇮🇱', name: 'Israel', value: '+972-IL' },
    { code: '+90', country: 'TR', flag: '🇹🇷', name: 'Turkey', value: '+90-TR' },
    { code: '+7', country: 'RU', flag: '🇷🇺', name: 'Russia', value: '+7-RU' },
    { code: '+380', country: 'UA', flag: '🇺🇦', name: 'Ukraine', value: '+380-UA' },
    { code: '+48', country: 'PL', flag: '🇵🇱', name: 'Poland', value: '+48-PL' },
    { code: '+420', country: 'CZ', flag: '🇨🇿', name: 'Czech Republic', value: '+420-CZ' },
    { code: '+36', country: 'HU', flag: '🇭🇺', name: 'Hungary', value: '+36-HU' },
    { code: '+40', country: 'RO', flag: '🇷🇴', name: 'Romania', value: '+40-RO' },
    { code: '+30', country: 'GR', flag: '🇬🇷', name: 'Greece', value: '+30-GR' },
    { code: '+351', country: 'PT', flag: '🇵🇹', name: 'Portugal', value: '+351-PT' },
    { code: '+32', country: 'BE', flag: '🇧🇪', name: 'Belgium', value: '+32-BE' },
    { code: '+43', country: 'AT', flag: '🇦🇹', name: 'Austria', value: '+43-AT' },
    { code: '+353', country: 'IE', flag: '🇮🇪', name: 'Ireland', value: '+353-IE' },
  ];

  const validatePhoneNumber = (phone: string): string => {
    // Remove all non-numeric characters for validation
    const digitsOnly = phone.replace(/\D/g, '');
    
    if (digitsOnly.length === 0) {
      return '';
    } else if (digitsOnly.length < 10) {
      return 'Phone number must be 10 digits';
    } else if (digitsOnly.length > 10) {
      return 'Phone number cannot exceed 10 digits';
    }
    return '';
  };

  const formatPhoneNumber = (value: string): string => {
    // Remove all non-numeric characters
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


  const handleEmailAuth = async () => {
    setShowMessage('');
    setIsSubmitting(true);
    
    try {
      if (activeTab === 'signin') {
        // Handle email login
        const result = await login(formData.email, formData.password);
        if (result.success) {
          toast({
            title: 'Welcome back!',
            description: 'You have been successfully logged in.',
          });
          setLocation('/dashboard');
        }
      } else {
        // Handle email signup
        if (!formData.firstName.trim() || !formData.lastName.trim()) {
          toast({
            title: 'Missing Information',
            description: 'Please enter your first and last name.',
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
              const token = await result.user.getIdToken();
              
              // Prepare phone number if provided
              let phoneNumber = null;
              if (formData.phoneNumber && formData.phoneNumber.trim()) {
                const selectedCountry = countryCodes.find(c => c.value === formData.countryCode);
                const phoneCode = selectedCountry ? selectedCountry.code : '+1';
                phoneNumber = `${phoneCode}${formData.phoneNumber.replace(/\D/g, '')}`;
              }
              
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
            description: 'Welcome to Remindrr™! Your account has been created successfully.',
          });
          setLocation('/dashboard');
        }
      }
    } catch (error) {
      console.error('Email authentication error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhoneAuth = async () => {
    setShowMessage('');
    setIsSubmitting(true);
    
    try {
      if (verificationStep === 'phone') {
        // Send verification code
        if (!formData.phoneNumber.trim() || phoneError) {
          toast({
            title: 'Invalid Phone Number',
            description: 'Please enter a valid phone number.',
            variant: 'destructive',
          });
          return;
        }

        const selectedCountry = countryCodes.find(c => c.value === formData.countryCode);
        const phoneCode = selectedCountry ? selectedCountry.code : '+1';
        const fullPhoneNumber = `${phoneCode}${formData.phoneNumber.replace(/\D/g, '')}`;
        
        const result = await sendPhoneVerification(fullPhoneNumber);
        if (result.success) {
          setConfirmationResult(result.confirmationResult);
          setVerificationStep('code');
          toast({
            title: 'Verification Code Sent',
            description: 'Check your phone for the verification code.',
          });
        }
      } else {
        // Verify code and complete authentication
        if (!verificationCode.trim()) {
          toast({
            title: 'Missing Code',
            description: 'Please enter the verification code.',
            variant: 'destructive',
          });
          return;
        }

        const result = await verifyPhoneCode(
          confirmationResult, 
          verificationCode,
          activeTab === 'signup' ? formData.firstName : undefined,
          activeTab === 'signup' ? formData.lastName : undefined
        );
        
        if (result.success) {
          // Store consent and user data for phone signup
          if (activeTab === 'signup' && smsConsent) {
            localStorage.setItem('smsConsentGiven', 'true');
            localStorage.setItem('smsConsentDate', new Date().toISOString());
            const selectedCountry = countryCodes.find(c => c.value === formData.countryCode);
            const phoneCode = selectedCountry ? selectedCountry.code : '+1';
            localStorage.setItem('userPhoneNumber', `${phoneCode}${formData.phoneNumber}`);
          }
          
          toast({
            title: activeTab === 'signup' ? 'Account Created!' : 'Welcome back!',
            description: activeTab === 'signup' 
              ? 'Welcome to Remindrr™! Your account has been created successfully.'
              : 'You have been successfully logged in.',
          });
          setLocation('/dashboard');
        }
      }
    } catch (error) {
      console.error('Phone authentication error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Reset phone auth flow when switching tabs or methods
  const resetPhoneAuth = () => {
    setVerificationStep('phone');
    setConfirmationResult(null);
    setVerificationCode('');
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

          {/* Authentication Method Selection */}
          <div className="mb-6">
            <Label className="text-sm font-medium text-gray-700 mb-3 block">
              Choose {activeTab === 'signin' ? 'sign in' : 'sign up'} method
            </Label>
            <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setAuthMethod('email');
                  resetPhoneAuth();
                }}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                  authMethod === 'email'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
                data-testid="method-email"
              >
                📧 Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMethod('phone');
                  resetPhoneAuth();
                }}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                  authMethod === 'phone'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
                data-testid="method-phone"
              >
                📱 Phone
              </button>
            </div>
          </div>

          {/* Helper Message */}
          {showMessage && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-800">{showMessage}</p>
            </div>
          )}

          {/* Hidden reCAPTCHA container for phone auth */}
          <div id="recaptcha-container" style={{ display: 'none' }}></div>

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

            {/* Email Authentication Fields */}
            {authMethod === 'email' && (
              <>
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

                {/* Phone number field for email signup (optional) */}
                {activeTab === 'signup' && (
                  <div>
                    <Label htmlFor="emailPhoneNumber" className="text-sm font-medium text-gray-700">
                      Mobile Phone Number (optional)
                    </Label>
                    <p className="text-xs text-gray-500 mb-2">
                      Provide your phone number to receive SMS reminder notifications
                    </p>
                    <div className="flex mt-1 space-x-2">
                      <Select
                        value={formData.countryCode}
                        onValueChange={(value) => handleInputChange('countryCode', value)}
                      >
                        <SelectTrigger className="w-32 bg-white" data-testid="select-country-code-email">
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
                        id="emailPhoneNumber"
                        type="text"
                        placeholder="555-123-4567"
                        value={formData.phoneNumber}
                        onChange={(e) => handleInputChange('phoneNumber', e.target.value)}
                        className="flex-1 bg-white"
                        data-testid="input-phone-email"
                      />
                    </div>
                    {phoneError && (
                      <p className="text-red-500 text-xs mt-1">{phoneError}</p>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Phone Authentication Fields */}
            {authMethod === 'phone' && (
              <>
                {verificationStep === 'phone' ? (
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
                      <p className="mt-1 text-sm text-red-600">{phoneError}</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <Label htmlFor="verificationCode" className="text-sm font-medium text-gray-700">
                      Verification Code*
                    </Label>
                    <Input
                      id="verificationCode"
                      type="text"
                      placeholder="Enter 6-digit code"
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value)}
                      className="mt-1 bg-white"
                      data-testid="input-verification-code"
                      maxLength={6}
                    />
                    <p className="mt-1 text-sm text-gray-600">
                      Check your phone for the verification code
                    </p>
                  </div>
                )}
              </>
            )}

            {/* Phone number for email signup (optional) */}
            {activeTab === 'signup' && authMethod === 'email' && (
              <div>
                <Label htmlFor="phone" className="text-sm font-medium text-gray-700">
                  Mobile Phone Number (optional for SMS reminders)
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
                    type="tel"
                    placeholder="123-456-7890"
                    value={formData.phoneNumber}
                    onChange={(e) => handleInputChange('phoneNumber', e.target.value)}
                    className={`flex-1 bg-white ${phoneError ? 'border-red-500' : ''}`}
                    data-testid="input-phone-number"
                  />
                </div>
                {phoneError && (
                  <p className="text-red-500 text-sm mt-1">{phoneError}</p>
                )}
              </div>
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

            {activeTab === 'signup' && (
              <div className="flex items-start space-x-2">
                <Checkbox
                  id="terms"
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
                  I consent to receive SMS from ClarityOps, LLC. Msg & data rates may apply. Reply STOP to unsubscribe.
                </Label>
              </div>
            )}

            {/* Submit Button */}
            <Button
              onClick={authMethod === 'email' ? handleEmailAuth : handlePhoneAuth}
              className="w-full bg-primary hover:bg-primary/90 text-white py-3"
              size="lg"
              disabled={
                isSubmitting || 
                isLoading || 
                (authMethod === 'email' && (!formData.email.trim() || !formData.password.trim())) ||
                (authMethod === 'phone' && verificationStep === 'phone' && (!formData.phoneNumber.trim() || Boolean(phoneError))) ||
                (authMethod === 'phone' && verificationStep === 'code' && !verificationCode.trim()) ||
                (activeTab === 'signup' && (!formData.firstName.trim() || !formData.lastName.trim())) ||
                (activeTab === 'signup' && !smsConsent)
              }
              data-testid="button-continue"
            >
              {authMethod === 'phone' && verificationStep === 'code' 
                ? 'Verify Code'
                : authMethod === 'phone' && verificationStep === 'phone'
                ? 'Send Code'
                : activeTab === 'signin' 
                ? 'Log in' 
                : 'Get started'
              }
            </Button>

            {/* Back button for phone verification step */}
            {authMethod === 'phone' && verificationStep === 'code' && (
              <Button
                onClick={() => {
                  setVerificationStep('phone');
                  setVerificationCode('');
                  setConfirmationResult(null);
                }}
                variant="outline"
                className="w-full"
                data-testid="button-back"
              >
                ← Back to phone number
              </Button>
            )}

            {activeTab === 'signin' && (
              <div className="text-center">
                <a href="#" className="text-sm text-gray-500 hover:text-gray-700">
                  I forgot my password
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right side - Image */}
      <div className="hidden lg:block w-1/2 bg-gradient-to-br from-green-50 to-blue-50">
        <div className="h-full flex items-center justify-center p-12">
          <div className="text-center">
            <div className="w-32 h-32 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-8">
              <svg
                className="w-16 h-16 text-primary"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z"
                />
              </svg>
            </div>
            <h2 className="text-3xl font-bold text-gray-800 mb-4">
              Stay Connected
            </h2>
            <p className="text-lg text-gray-600 max-w-md">
              Join thousands who never lose touch with the people who matter most through intelligent reminders and meaningful connections.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}