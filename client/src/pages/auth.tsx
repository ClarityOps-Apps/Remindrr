import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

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
    keepLoggedIn: false
  });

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
              disabled={!smsConsent}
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