import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

export default function Landing() {
  const [smsConsent, setSmsConsent] = useState(false);

  const handleLogin = () => {
    // Store consent in localStorage to pass through auth flow
    if (smsConsent) {
      localStorage.setItem('smsConsentGiven', 'true');
      localStorage.setItem('smsConsentDate', new Date().toISOString());
    }
    window.location.href = "/newaccount";
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl">
          <div className="text-center mb-12">
            <h1 className="text-4xl lg:text-6xl font-bold text-primary mb-4">
              Remindrr<span className="text-2xl lg:text-3xl align-super relative -top-2">™</span>
            </h1>
            <p className="text-xl text-muted-foreground mb-8">
              Stay connected with those who matter most
            </p>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Never lose touch again. ReachBack helps you maintain meaningful relationships 
              with intelligent reminders, AI-powered suggestions, and seamless outreach management.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            <Card className="hover-lift">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-users text-primary text-xl"></i>
                </div>
                <h3 className="text-lg font-semibold mb-2">Smart Contact Management</h3>
                <p className="text-muted-foreground text-sm">
                  Organize your relationships with rich profiles, tags, and interaction history.
                </p>
              </CardContent>
            </Card>

            <Card className="hover-lift">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-bell text-primary text-xl"></i>
                </div>
                <h3 className="text-lg font-semibold mb-2">Intelligent Reminders</h3>
                <p className="text-muted-foreground text-sm">
                  Set up flexible reminders with specific dates or recurring schedules.
                </p>
              </CardContent>
            </Card>

            <Card className="hover-lift">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-robot text-primary text-xl"></i>
                </div>
                <h3 className="text-lg font-semibold mb-2">AI-Powered Suggestions</h3>
                <p className="text-muted-foreground text-sm">
                  Get personalized conversation topics and draft messages for every contact.
                </p>
              </CardContent>
            </Card>

            <Card className="hover-lift">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-shield-alt text-primary text-xl"></i>
                </div>
                <h3 className="text-lg font-semibold mb-2">Your Data Is Secure</h3>
                <p className="text-muted-foreground text-sm">
                  The app takes privacy seriously - any private notes about contacts are encrypted before being stored in the database. The system uses AES-256 encryption, so even if someone gained access to the database, the notes would be unreadable without the encryption key.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center">
            <Button 
              onClick={handleLogin}
              size="lg"
              className="px-8 py-3 text-lg"
              data-testid="button-login"
              disabled={!smsConsent}
            >
              Get Started
            </Button>
            
            <div className="flex items-center justify-center mt-6 space-x-2">
              <Checkbox
                id="smsConsent"
                checked={smsConsent}
                onCheckedChange={(checked) => setSmsConsent(checked === true)}
                data-testid="checkbox-sms-consent"
              />
              <label 
                htmlFor="smsConsent" 
                className="text-sm text-center cursor-pointer"
              >
                I consent to receive SMS from ClarityOps, LLC.<br />
                Msg & data rates may apply. Reply STOP to unsubscribe.
              </label>
            </div>
            
          </div>
        </div>
      </div>
      
      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white py-6">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center">
          <div className="flex items-center space-x-2 text-sm text-gray-500 mb-4 md:mb-0">
            <span>© 2025 Remindrr™ a subsidiary of <a href="https://clarityops.co/" target="_blank" rel="noopener noreferrer" className="text-[#16A34A] hover:text-green-700 transition-colors">ClarityOps, LLC</a>.</span>
          </div>
          
          <div className="flex space-x-6 text-sm text-gray-500">
            <a href="/privacy" className="hover:text-gray-700 transition-colors">Privacy Policy</a>
            <a href="/terms" className="hover:text-gray-700 transition-colors">Terms of Service</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
