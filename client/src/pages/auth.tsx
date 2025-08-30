import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    countryCode: '+1',
    phoneNumber: '',
    keepLoggedIn: false
  });

  // Popular country codes with flags and abbreviations
  const countryCodes = [
    { code: '+1', country: 'US', flag: '🇺🇸', name: 'United States' },
    { code: '+1', country: 'CA', flag: '🇨🇦', name: 'Canada' },
    { code: '+44', country: 'GB', flag: '🇬🇧', name: 'United Kingdom' },
    { code: '+33', country: 'FR', flag: '🇫🇷', name: 'France' },
    { code: '+49', country: 'DE', flag: '🇩🇪', name: 'Germany' },
    { code: '+39', country: 'IT', flag: '🇮🇹', name: 'Italy' },
    { code: '+34', country: 'ES', flag: '🇪🇸', name: 'Spain' },
    { code: '+31', country: 'NL', flag: '🇳🇱', name: 'Netherlands' },
    { code: '+41', country: 'CH', flag: '🇨🇭', name: 'Switzerland' },
    { code: '+46', country: 'SE', flag: '🇸🇪', name: 'Sweden' },
    { code: '+47', country: 'NO', flag: '🇳🇴', name: 'Norway' },
    { code: '+45', country: 'DK', flag: '🇩🇰', name: 'Denmark' },
    { code: '+358', country: 'FI', flag: '🇫🇮', name: 'Finland' },
    { code: '+61', country: 'AU', flag: '🇦🇺', name: 'Australia' },
    { code: '+64', country: 'NZ', flag: '🇳🇿', name: 'New Zealand' },
    { code: '+81', country: 'JP', flag: '🇯🇵', name: 'Japan' },
    { code: '+82', country: 'KR', flag: '🇰🇷', name: 'South Korea' },
    { code: '+86', country: 'CN', flag: '🇨🇳', name: 'China' },
    { code: '+852', country: 'HK', flag: '🇭🇰', name: 'Hong Kong' },
    { code: '+65', country: 'SG', flag: '🇸🇬', name: 'Singapore' },
    { code: '+91', country: 'IN', flag: '🇮🇳', name: 'India' },
    { code: '+55', country: 'BR', flag: '🇧🇷', name: 'Brazil' },
    { code: '+52', country: 'MX', flag: '🇲🇽', name: 'Mexico' },
    { code: '+54', country: 'AR', flag: '🇦🇷', name: 'Argentina' },
    { code: '+56', country: 'CL', flag: '🇨🇱', name: 'Chile' },
    { code: '+57', country: 'CO', flag: '🇨🇴', name: 'Colombia' },
    { code: '+27', country: 'ZA', flag: '🇿🇦', name: 'South Africa' },
    { code: '+971', country: 'AE', flag: '🇦🇪', name: 'UAE' },
    { code: '+966', country: 'SA', flag: '🇸🇦', name: 'Saudi Arabia' },
    { code: '+972', country: 'IL', flag: '🇮🇱', name: 'Israel' },
    { code: '+90', country: 'TR', flag: '🇹🇷', name: 'Turkey' },
    { code: '+7', country: 'RU', flag: '🇷🇺', name: 'Russia' },
    { code: '+380', country: 'UA', flag: '🇺🇦', name: 'Ukraine' },
    { code: '+48', country: 'PL', flag: '🇵🇱', name: 'Poland' },
    { code: '+420', country: 'CZ', flag: '🇨🇿', name: 'Czech Republic' },
    { code: '+36', country: 'HU', flag: '🇭🇺', name: 'Hungary' },
    { code: '+40', country: 'RO', flag: '🇷🇴', name: 'Romania' },
    { code: '+30', country: 'GR', flag: '🇬🇷', name: 'Greece' },
    { code: '+351', country: 'PT', flag: '🇵🇹', name: 'Portugal' },
    { code: '+32', country: 'BE', flag: '🇧🇪', name: 'Belgium' },
    { code: '+43', country: 'AT', flag: '🇦🇹', name: 'Austria' },
    { code: '+353', country: 'IE', flag: '🇮🇪', name: 'Ireland' },
  ];

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleContinueToAuth = () => {
    // Store consent and form intent in localStorage
    if (smsConsent) {
      localStorage.setItem('smsConsentGiven', 'true');
      localStorage.setItem('smsConsentDate', new Date().toISOString());
    }
    localStorage.setItem('authIntent', activeTab);
    
    // Store phone number for signup flow
    if (activeTab === 'signup' && formData.phoneNumber) {
      localStorage.setItem('userPhoneNumber', `${formData.countryCode}${formData.phoneNumber}`);
    }
    
    // Redirect to Replit Auth
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8">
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
            >
              Create account
            </a>
          </div>

          {/* Form */}
          <div className="space-y-6">
            {activeTab === 'signup' && (
              <div>
                <Label htmlFor="name" className="text-sm font-medium text-gray-700">
                  Name*
                </Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Jane Smith"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  className="mt-1"
                  data-testid="input-name"
                />
              </div>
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
                className="mt-1"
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
                className="mt-1"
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
                    <SelectTrigger className="w-32" data-testid="select-country-code">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {countryCodes.map((country, index) => (
                        <SelectItem 
                          key={`${country.code}-${country.country}-${index}`} 
                          value={country.code}
                          className="flex items-center"
                        >
                          <span className="flex items-center space-x-2">
                            <span className="text-lg">{country.flag}</span>
                            <span className="text-xs text-gray-500">{country.country}</span>
                            <span className="font-mono">{country.code}</span>
                          </span>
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
                    className="flex-1"
                    data-testid="input-phone-number"
                  />
                </div>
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

            {/* SMS Consent for both flows */}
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

            <Button
              onClick={handleContinueToAuth}
              className="w-full bg-primary hover:bg-primary/90 text-white py-3"
              size="lg"
              disabled={!smsConsent || (activeTab === 'signup' && !formData.phoneNumber.trim())}
              data-testid="button-continue"
            >
              {activeTab === 'signin' ? 'Log in' : 'Get started'}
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