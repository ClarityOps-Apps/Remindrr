import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Auth from "@/pages/auth";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import Dashboard from "@/pages/dashboard";
import Contacts from "@/pages/contacts";
import Reminders from "@/pages/reminders";
import Activity from "@/pages/activity";
import Settings from "@/pages/settings";
import Admin from "@/pages/admin";
import VerifyEmail from "@/pages/verify-email";
import VerifyEmailAction from "@/pages/verify-email-action";
import Sidebar from "@/components/layout/sidebar";
import MobileHeader from "@/components/layout/mobile-header";

function Router() {
  const { isAuthenticated, isEmailVerified, isLoading } = useAuth();

  return (
    <Switch>
      {/* Public routes - always available */}
      <Route path="/auth" component={Auth} />
      <Route path="/login" component={Auth} />
      <Route path="/newaccount" component={Auth} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/terms" component={Terms} />
      <Route path="/verify-email-action" component={VerifyEmailAction} />
      
      {/* Email verification route for authenticated users */}
      {isAuthenticated && !isEmailVerified && (
        <Route path="/verify-email" component={VerifyEmail} />
      )}
      
      {/* Protected routes for fully authenticated users */}
      {isAuthenticated && isEmailVerified && (
        <>
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/contacts" component={Contacts} />
          <Route path="/reminders" component={Reminders} />
          <Route path="/activity" component={Activity} />
          <Route path="/settings" component={Settings} />
          <Route path="/admin" component={Admin} />
        </>
      )}
      
      {/* Root route handling */}
      <Route path="/">
        {() => {
          if (isLoading) {
            return <div>Loading...</div>;
          } else if (!isAuthenticated) {
            return <Landing />;
          } else if (!isEmailVerified) {
            return <VerifyEmail />;
          } else {
            return <Dashboard />;
          }
        }}
      </Route>
      
      {/* 404 route - only for unmatched paths */}
      <Route component={NotFound} />
    </Switch>
  );
}

function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="lg:ml-64">
        <MobileHeader />
        <div className="p-4 lg:p-8 bg-background">
          {children}
        </div>
      </main>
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
