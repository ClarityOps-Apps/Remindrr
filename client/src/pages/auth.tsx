import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";

export default function Auth() {
  const [location] = useLocation();
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin');

  // Set tab based on URL
  useEffect(() => {
    if (location === '/login') {
      setActiveTab('signin');
    } else if (location === '/newaccount') {
      setActiveTab('signup');
    }
  }, [location]);
  const [smsConsent, setSmsConsent] = useState(false);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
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

  const checkEmailExists = async (email: string): Promise<boolean> => {
    try {
      const response = await apiRequest('POST', '/api/auth/check-email', { email });
      const data = await response.json();
      return data.exists;
    } catch (error) {
      console.error('Error checking email:', error);
      return false;
    }
  };

  const handleContinueToAuth = async () => {
    setShowMessage('');
    
    // For login attempts, check if email exists
    if (activeTab === 'signin' && formData.email) {
      setIsCheckingEmail(true);
      try {
        const emailExists = await checkEmailExists(formData.email);
        
        if (!emailExists) {
          // Email doesn't exist, switch to signup and pre-fill email
          setActiveTab('signup');
          setShowMessage('It looks like you don\'t have an account yet. Let\'s create one for you!');
          setIsCheckingEmail(false);
          // Update URL to match the tab
          window.history.pushState({}, '', '/newaccount');
          return;
        }
      } catch (error) {
        console.error('Error checking email:', error);
      }
      setIsCheckingEmail(false);
    }

    // Store consent and form intent in localStorage
    if (smsConsent) {
      localStorage.setItem('smsConsentGiven', 'true');
      localStorage.setItem('smsConsentDate', new Date().toISOString());
    }
    localStorage.setItem('authIntent', activeTab);
    
    // Store user data for signup flow
    if (activeTab === 'signup') {
      if (formData.phoneNumber) {
        const selectedCountry = countryCodes.find(c => c.value === formData.countryCode);
        const phoneCode = selectedCountry ? selectedCountry.code : '+1';
        localStorage.setItem('userPhoneNumber', `${phoneCode}${formData.phoneNumber}`);
      }
      if (formData.firstName) {
        localStorage.setItem('userFirstName', formData.firstName);
      }
      if (formData.lastName) {
        localStorage.setItem('userLastName', formData.lastName);
      }
    }
    
    // Redirect to Replit Auth with login hint if email is provided
    const loginUrl = formData.email 
      ? `/api/login?login_hint=${encodeURIComponent(formData.email)}`
      : "/api/login";
    window.location.href = loginUrl;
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

            {activeTab === 'signup' && (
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

            {/* SMS Consent - Only for new account creation */}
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

            <Button
              onClick={handleContinueToAuth}
              className="w-full bg-primary hover:bg-primary/90 text-white py-3"
              size="lg"
              disabled={(activeTab === 'signup' && (!smsConsent || !formData.phoneNumber.trim() || !!phoneError || !formData.firstName.trim() || !formData.lastName.trim())) || isCheckingEmail}
              data-testid="button-continue"
            >
              {isCheckingEmail ? 'Checking...' : (activeTab === 'signin' ? 'Log in' : 'Get started')}
            </Button>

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