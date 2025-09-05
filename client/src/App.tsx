import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { Suspense } from "react";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Auth from "@/pages/auth";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import Dashboard from "@/pages/dashboard";
import Contacts from "@/pages/contacts";
import Reminders from "@/pages/reminders";
import RemindersActive from "@/pages/reminders-active";
import RemindersCreate from "@/pages/reminders-create";
import RemindersTemplates from "@/pages/reminders-templates";
import Activity from "@/pages/activity";
import Settings from "@/pages/settings";
import Admin from "@/pages/admin";
import VerifyEmail from "@/pages/verify-email";
import VerifyEmailAction from "@/pages/verify-email-action";
import Sidebar from "@/components/layout/sidebar";
import MobileHeader from "@/components/layout/mobile-header";
import OnboardingTour from "@/components/onboarding/onboarding-tour";
import { useOnboarding } from "@/hooks/use-onboarding";

function Router() {
  const { isAuthenticated, isEmailVerified, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  // If loading, show loading state
  if (isLoading) {
    return <div>Loading...</div>;
  }

  // If not authenticated, only show public routes
  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/auth" component={Auth} />
        <Route path="/login" component={Auth} />
        <Route path="/newaccount" component={Auth} />
        <Route path="/privacy" component={Privacy} />
        <Route path="/terms" component={Terms} />
        <Route path="/verify-email-action" component={VerifyEmailAction} />
        <Route path="/" component={Landing} />
        <Route>
          {() => {
            // Redirect any unmatched routes to root when not authenticated
            setLocation('/');
            return null;
          }}
        </Route>
      </Switch>
    );
  }

  // If authenticated but email not verified
  if (!isEmailVerified) {
    return (
      <Switch>
        <Route path="/verify-email" component={VerifyEmail} />
        <Route path="/verify-email-action" component={VerifyEmailAction} />
        <Route component={VerifyEmail} /> {/* Catch all - redirect to verify email */}
      </Switch>
    );
  }

  // If fully authenticated, show protected routes
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg text-muted-foreground">Loading...</div>
      </div>
    }>
      <Switch>
        <Route path="/">
          {() => {
            // Redirect authenticated users from root to dashboard
            setLocation('/dashboard');
            return null;
          }}
        </Route>
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/contacts" component={Contacts} />
        <Route path="/reminders/active" component={RemindersActive} />
        <Route path="/reminders/create" component={RemindersCreate} />
        <Route path="/reminders/templates" component={RemindersTemplates} />
        <Route path="/reminders">
          {() => {
            // Redirect /reminders to /reminders/active
            setLocation('/reminders/active');
            return null;
          }}
        </Route>
        <Route path="/activity" component={Activity} />
        <Route path="/settings" component={Settings} />
        <Route path="/admin" component={Admin} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const { isTourOpen, closeTour, completeTour } = useOnboarding();
  
  console.log('📱 AuthenticatedLayout isTourOpen:', isTourOpen);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="lg:ml-64">
        <MobileHeader />
        <div className="p-4 lg:p-8 bg-background">
          {children}
        </div>
      </main>
      
      {/* Onboarding Tour */}
      <OnboardingTour
        isOpen={isTourOpen}
        onClose={closeTour}
        onComplete={completeTour}
      />
    </div>
  );
}

function AppContent() {
  const { isAuthenticated, isEmailVerified, isLoading } = useAuth();

  return (
    <>
      <Toaster />
      {!isLoading && isAuthenticated && isEmailVerified ? (
        <AuthenticatedLayout>
          <Router />
        </AuthenticatedLayout>
      ) : (
        <Router />
      )}
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppContent />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
