import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import ActivityTimeline from "@/components/activity/activity-timeline";

interface Contact {
  id: string;
  fullName: string;
}

interface Interaction {
  id: string;
  type: string;
  note?: string;
  at: string;
  contact: Contact;
  reminder?: {
    id: string;
  };
}

export default function Activity() {
  const [activityFilter, setActivityFilter] = useState("all");
  const [contactFilter, setContactFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();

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

  const { data: interactions, isLoading: interactionsLoading } = useQuery<Interaction[]>({
    queryKey: ["/api/interactions", { limit: 100 }],
    queryFn: async ({ queryKey }) => {
      const [url, params] = queryKey as [string, { limit: number }];
      const searchParams = new URLSearchParams();
      searchParams.append('limit', params.limit.toString());
      
      const response = await fetch(`${url}?${searchParams.toString()}`, {
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${await response.text()}`);
      }
      
      return await response.json();
    },
    retry: false,
  });

  const { data: contacts } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
    retry: false,
  });

  // Filter interactions based on selected filters
  const filteredInteractions = interactions?.filter(interaction => {
    // Activity type filter
    if (activityFilter !== "all") {
      const typeMap = {
        "reminders": "reminder_sent",
        "messages": "reached_out",
        "contacts": "contact_added",
      };
      if (interaction.type !== typeMap[activityFilter]) {
        return false;
      }
    }

    // Contact filter
    if (contactFilter !== "all" && interaction.contact.id !== contactFilter) {
      return false;
    }

    // Date filter
    if (dateFilter) {
      const interactionDate = new Date(interaction.at).toISOString().split('T')[0];
      if (interactionDate !== dateFilter) {
        return false;
      }
    }

    return true;
  });

  // Group interactions by date
  const groupedInteractions = filteredInteractions?.reduce((groups: Record<string, Interaction[]>, interaction) => {
    const date = new Date(interaction.at);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    let groupKey: string;
    if (date.toDateString() === today.toDateString()) {
      groupKey = "Today";
    } else if (date.toDateString() === yesterday.toDateString()) {
      groupKey = "Yesterday";
    } else if (date >= weekAgo) {
      groupKey = "Earlier This Week";
    } else {
      groupKey = date.toLocaleDateString('en-US', { 
        month: 'long', 
        day: 'numeric', 
        year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined 
      });
    }

    if (!groups[groupKey]) {
      groups[groupKey] = [];
    }
    groups[groupKey].push(interaction);
    
    return groups;
  }, {});

  if (isLoading) {
    return <div className="space-y-6">Loading...</div>;
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold">Activity Timeline</h2>
        <p className="text-muted-foreground">Track all your interactions and reminder history</p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <Select value={activityFilter} onValueChange={setActivityFilter}>
              <SelectTrigger className="w-full sm:w-48" data-testid="select-activity-filter">
                <SelectValue placeholder="All Activities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Activities</SelectItem>
                <SelectItem value="reminders">Reminders Sent</SelectItem>
                <SelectItem value="messages">Messages Sent</SelectItem>
                <SelectItem value="contacts">Contacts Added</SelectItem>
              </SelectContent>
            </Select>

            <Select value={contactFilter} onValueChange={setContactFilter}>
              <SelectTrigger className="w-full sm:w-48" data-testid="select-contact-filter">
                <SelectValue placeholder="All Contacts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Contacts</SelectItem>
                {contacts?.map(contact => (
                  <SelectItem key={contact.id} value={contact.id}>
                    {contact.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full sm:w-48"
              data-testid="input-date-filter"
            />
          </div>
        </CardContent>
      </Card>

      {/* Timeline */}
      <Card>
        <CardContent className="p-6">
          {interactionsLoading ? (
            <div className="space-y-6">
              {[...Array(3)].map((_, i) => (
                <div key={i}>
                  <div className="h-5 w-24 bg-muted animate-pulse rounded mb-4"></div>
                  <div className="space-y-4">
                    {[...Array(2)].map((_, j) => (
                      <div key={j} className="flex items-start space-x-4">
                        <div className="w-8 h-8 bg-muted rounded-full animate-pulse mt-1"></div>
                        <div className="flex-1 space-y-2">
                          <div className="h-4 bg-muted animate-pulse rounded w-3/4"></div>
                          <div className="h-3 bg-muted animate-pulse rounded w-1/2"></div>
                          <div className="h-3 bg-muted animate-pulse rounded w-1/4"></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : !filteredInteractions || filteredInteractions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <i className="fas fa-history text-4xl mb-4 opacity-50"></i>
              <h3 className="text-lg font-semibold mb-2">No activity found</h3>
              <p>
                {activityFilter !== "all" || contactFilter !== "all" || dateFilter
                  ? "Try adjusting your filters to see more activity"
                  : "Your activity will appear here as you use ReachBack"
                }
              </p>
            </div>
          ) : (
            <ActivityTimeline groupedInteractions={groupedInteractions || {}} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
