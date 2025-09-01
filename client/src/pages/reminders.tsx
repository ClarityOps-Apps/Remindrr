import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useEffect } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import FastReminderForm from "@/components/reminders/fast-reminder-form";
import ReminderCard from "@/components/reminders/reminder-card";

interface Contact {
  id: string;
  fullName: string;
  relationshipNature?: string;
}

interface Reminder {
  id: string;
  scheduleType: 'specific' | 'cadence';
  specificAt?: string;
  cadenceEveryValue?: number;
  cadenceEveryUnit?: 'days' | 'weeks' | 'months';
  cadenceTotalRepeats?: number;
  reasonOverride?: string;
  notifyEmail: boolean;
  notifySms: boolean;
  status: string;
  contact: Contact;
  nextOccurrence?: {
    id: string;
    dueAt: string;
  };
}

export default function Reminders() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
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

  const { data: reminders, isLoading: remindersLoading } = useQuery<Reminder[]>({
    queryKey: ["/api/reminders"],
    retry: false,
  });

  const { data: contacts } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
    retry: false,
  });

  const createReminderMutation = useMutation({
    mutationFn: async (reminderData: any) => {
      await apiRequest("POST", "/api/reminders", reminderData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      setShowCreateForm(false);
      toast({
        title: "Success",
        description: "Reminder created successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to create reminder",
        variant: "destructive",
      });
    },
  });

  const updateReminderMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      await apiRequest("PATCH", `/api/reminders/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders"] });
      setEditingReminder(null);
      toast({
        title: "Success",
        description: "Reminder updated successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to update reminder",
        variant: "destructive",
      });
    },
  });

  const deleteReminderMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/reminders/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      toast({
        title: "Success",
        description: "Reminder deleted successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to delete reminder",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return <div className="space-y-6">Loading...</div>;
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Reminders</h2>
          <p className="text-muted-foreground">Set up automatic reminders to stay in touch</p>
        </div>
        <Button
          onClick={() => setShowCreateForm(true)}
          className="w-fit"
          data-testid="button-create-reminder"
        >
          <i className="fas fa-plus mr-2"></i>Create Reminder
        </Button>
      </div>

      {/* Reminders List */}
      <div className="grid gap-4">
        {remindersLoading ? (
          [...Array(3)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-4 flex-1">
                    <div className="w-12 h-12 bg-muted rounded-full animate-pulse"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-5 bg-muted animate-pulse rounded w-1/3"></div>
                      <div className="h-4 bg-muted animate-pulse rounded w-1/2"></div>
                      <div className="h-16 bg-muted animate-pulse rounded"></div>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <div className="h-8 w-16 bg-muted animate-pulse rounded"></div>
                    <div className="h-8 w-16 bg-muted animate-pulse rounded"></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : !reminders || reminders.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <i className="fas fa-bell text-4xl text-muted-foreground mb-4 opacity-50"></i>
              <h3 className="text-lg font-semibold mb-2">No reminders yet</h3>
              <p className="text-muted-foreground mb-4">
                Create your first reminder to start staying in touch automatically
              </p>
              <Button onClick={() => setShowCreateForm(true)}>
                <i className="fas fa-plus mr-2"></i>Create Your First Reminder
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div data-testid="reminders-list">
            {reminders.map((reminder) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                onEdit={() => setEditingReminder(reminder)}
                onDelete={() => deleteReminderMutation.mutate(reminder.id)}
                isDeleting={deleteReminderMutation.isPending}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Reminder Form */}
      {(showCreateForm || editingReminder) && (
        <FastReminderForm
          reminder={editingReminder}
          contacts={contacts || []}
          onSubmit={(data) => {
            if (editingReminder) {
              updateReminderMutation.mutate({ id: editingReminder.id, data });
            } else {
              createReminderMutation.mutate(data);
            }
          }}
          onCancel={() => {
            setShowCreateForm(false);
            setEditingReminder(null);
          }}
          isLoading={createReminderMutation.isPending || updateReminderMutation.isPending}
        />
      )}
    </div>
  );
}
