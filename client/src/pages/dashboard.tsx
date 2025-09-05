import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";

interface DashboardStats {
  totalContacts: number;
  pendingReminders: number;
  thisWeekReaches: number;
  streakDays: number;
}

interface UpcomingReminder {
  id: string;
  dueAt: string;
  contact: {
    id: string;
    fullName: string;
    relationshipNature?: string;
  };
  reminder: {
    id: string;
    reasonOverride?: string;
  };
}

interface RecentInteraction {
  id: string;
  type: string;
  note?: string;
  at: string;
  contact: {
    fullName: string;
  };
}

interface AISuggestions {
  whyNow: string;
  topics: string[];
  draftMessage: string;
}

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [selectedReminder, setSelectedReminder] = useState<UpcomingReminder | null>(null);
  const [isDraftModalOpen, setIsDraftModalOpen] = useState(false);

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
    retry: false,
  });

  const { data: upcomingReminders, isLoading: upcomingLoading } = useQuery<UpcomingReminder[]>({
    queryKey: ["/api/dashboard/upcoming"],
    retry: false,
  });

  const { data: recentInteractions, isLoading: interactionsLoading } = useQuery<RecentInteraction[]>({
    queryKey: ["/api/interactions?limit=5"],
    retry: false,
  });

  const generateSuggestionsMutation = useMutation({
    mutationFn: async (contactId: string) => {
      const response = await apiRequest('POST', '/api/ai/suggestions', { contactId });
      return response.json() as Promise<AISuggestions>;
    },
    onSuccess: () => {
      setIsDraftModalOpen(true);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: "Failed to generate draft message. Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleGetDraft = (reminder: UpcomingReminder) => {
    setSelectedReminder(reminder);
    generateSuggestionsMutation.mutate(reminder.contact.id);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: "Draft message copied to clipboard",
    });
  };

  const closeDraftModal = () => {
    setIsDraftModalOpen(false);
    setSelectedReminder(null);
    generateSuggestionsMutation.reset();
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((date.getTime() - now.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) {
      const diffInMinutes = Math.floor((date.getTime() - now.getTime()) / (1000 * 60));
      if (diffInMinutes < 0) {
        return `${Math.abs(diffInMinutes)} minutes ago`;
      }
      return `in ${diffInMinutes} minutes`;
    } else if (diffInHours < 24) {
      return diffInHours < 0 ? `${Math.abs(diffInHours)} hours ago` : `in ${diffInHours} hours`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return diffInDays < 0 ? `${Math.abs(diffInDays)} days ago` : `in ${diffInDays} days`;
    }
  };

  const formatInteractionTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 24) {
      return `${diffInHours} hours ago`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays} days ago`;
    }
  };

  if (isLoading || statsLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="h-8 bg-muted animate-pulse rounded mb-2"></div>
                <div className="h-4 bg-muted animate-pulse rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 fade-in">
      {/* Header Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover-lift" data-testid="card-total-contacts">
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-primary">{stats?.totalContacts || 0}</div>
            <div className="text-sm text-muted-foreground">Total Contacts</div>
          </CardContent>
        </Card>
        <Card className="hover-lift" data-testid="card-pending-reminders">
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-orange-600">{stats?.pendingReminders || 0}</div>
            <div className="text-sm text-muted-foreground">Pending Reminders</div>
          </CardContent>
        </Card>
        <Card className="hover-lift" data-testid="card-week-reaches">
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-green-600">{stats?.thisWeekReaches || 0}</div>
            <div className="text-sm text-muted-foreground">This Week</div>
          </CardContent>
        </Card>
        <Card className="hover-lift" data-testid="card-streak-days">
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-blue-600">{stats?.streakDays || 0}</div>
            <div className="text-sm text-muted-foreground">Day Streak</div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Button 
              variant="outline" 
              className="flex items-center justify-center p-4 h-auto"
              onClick={() => setLocation('/contacts')}
              data-testid="button-add-contact"
            >
              <i className="fas fa-user-plus text-primary mr-3"></i>
              <span>Add Contact</span>
            </Button>
            <Button 
              variant="outline" 
              className="flex items-center justify-center p-4 h-auto"
              onClick={() => setLocation('/reminders/create')}
              data-testid="button-create-reminder"
            >
              <i className="fas fa-plus text-primary mr-3"></i>
              <span>Create New Remindrr™</span>
            </Button>
            <Button 
              variant="outline" 
              className="flex items-center justify-center p-4 h-auto"
              onClick={() => setLocation('/activity')}
              data-testid="button-view-activity"
            >
              <i className="fas fa-chart-line text-primary mr-3"></i>
              <span>View Activity</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Upcoming Reminders */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Upcoming Reminders</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setLocation('/reminders')}>
            View All
          </Button>
        </CardHeader>
        <CardContent>
          {upcomingLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex items-center justify-between p-3 border border-border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-muted rounded-full animate-pulse"></div>
                    <div className="space-y-2">
                      <div className="h-4 w-24 bg-muted animate-pulse rounded"></div>
                      <div className="h-3 w-32 bg-muted animate-pulse rounded"></div>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <div className="h-6 w-16 bg-muted animate-pulse rounded-full"></div>
                    <div className="h-6 w-16 bg-muted animate-pulse rounded-full"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : !upcomingReminders || upcomingReminders.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <i className="fas fa-calendar-check text-4xl mb-4 opacity-50"></i>
              <p>No upcoming reminders</p>
              <Button variant="outline" className="mt-4" onClick={() => setLocation('/reminders')}>
                Create Your First Reminder
              </Button>
            </div>
          ) : (
            <div className="space-y-3" data-testid="upcoming-reminders-list">
              {upcomingReminders.slice(0, 5).map((reminder) => (
                <div key={reminder.id} className="flex items-center justify-between p-3 border border-border rounded-lg hover:bg-muted transition-colors">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                      <span className="text-blue-600 dark:text-blue-400 font-medium text-sm">
                        {getInitials(reminder.contact.fullName)}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium" data-testid={`text-contact-name-${reminder.contact.id}`}>
                        {reminder.contact.fullName}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {reminder.contact.relationshipNature || 'Contact'} • Due {formatRelativeTime(reminder.dueAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <Button 
                      size="sm" 
                      variant="default" 
                      onClick={() => handleGetDraft(reminder)}
                      disabled={generateSuggestionsMutation.isPending}
                      data-testid={`button-get-draft-${reminder.id}`}
                    >
                      {generateSuggestionsMutation.isPending && selectedReminder?.id === reminder.id ? (
                        <>
                          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin mr-1"></div>
                          Generating...
                        </>
                      ) : (
                        'Get Draft'
                      )}
                    </Button>
                    <Button size="sm" variant="outline" data-testid={`button-mark-done-${reminder.id}`}>
                      Mark Done
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {interactionsLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex items-center space-x-3 p-2">
                  <div className="w-2 h-2 bg-muted rounded-full animate-pulse"></div>
                  <div className="h-4 flex-1 bg-muted animate-pulse rounded"></div>
                  <div className="h-3 w-16 bg-muted animate-pulse rounded"></div>
                </div>
              ))}
            </div>
          ) : !recentInteractions || recentInteractions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <i className="fas fa-history text-4xl mb-4 opacity-50"></i>
              <p>No recent activity</p>
            </div>
          ) : (
            <div className="space-y-3" data-testid="recent-activity-list">
              {recentInteractions.map((interaction) => (
                <div key={interaction.id} className="flex items-center space-x-3 p-2">
                  <div className={`w-2 h-2 rounded-full ${
                    interaction.type === 'reached_out' ? 'bg-green-500' :
                    interaction.type === 'reminder_created' ? 'bg-blue-500' :
                    interaction.type === 'contact_added' ? 'bg-orange-500' :
                    'bg-gray-500'
                  }`}></div>
                  <span className="text-sm">
                    {interaction.type === 'reached_out' && `Reached out to `}
                    {interaction.type === 'reminder_created' && `Created reminder for `}
                    {interaction.type === 'contact_added' && `Added new contact `}
                    <strong>{interaction.contact.fullName}</strong>
                  </span>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {formatInteractionTime(interaction.at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Draft Modal */}
      <Dialog open={isDraftModalOpen} onOpenChange={closeDraftModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <i className="fas fa-magic text-blue-600"></i>
              <span>AI Draft for {selectedReminder?.contact.fullName}</span>
            </DialogTitle>
          </DialogHeader>
          
          {generateSuggestionsMutation.isPending ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mr-3"></div>
              <span>Generating your draft message...</span>
            </div>
          ) : generateSuggestionsMutation.data ? (
            <div className="space-y-4">
              {/* Why Now */}
              <div>
                <h4 className="font-medium text-sm text-muted-foreground mb-2">Why reach out now?</h4>
                <p className="text-sm bg-blue-50 dark:bg-blue-950 p-3 rounded-lg">
                  {generateSuggestionsMutation.data.whyNow}
                </p>
              </div>

              {/* Topics */}
              <div>
                <h4 className="font-medium text-sm text-muted-foreground mb-2">Conversation topics</h4>
                <div className="space-y-2">
                  {generateSuggestionsMutation.data.topics.map((topic: string, index: number) => (
                    <div key={index} className="text-sm bg-gray-50 dark:bg-gray-900 p-2 rounded">
                      • {topic}
                    </div>
                  ))}
                </div>
              </div>

              {/* Draft Message */}
              <div>
                <h4 className="font-medium text-sm text-muted-foreground mb-2">Draft message</h4>
                <div className="bg-green-50 dark:bg-green-950 p-3 rounded-lg">
                  <p className="text-sm mb-3">{generateSuggestionsMutation.data.draftMessage}</p>
                  <Button 
                    size="sm" 
                    onClick={() => copyToClipboard(generateSuggestionsMutation.data!.draftMessage)}
                    data-testid="button-copy-draft"
                  >
                    <i className="fas fa-copy mr-1"></i>
                    Copy Draft
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <i className="fas fa-exclamation-triangle text-2xl mb-2"></i>
              <p>Failed to generate draft. Please try again.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
