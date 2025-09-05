import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import FastReminderForm from "@/components/reminders/fast-reminder-form";

interface Contact {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
}

interface Reminder {
  id: string;
  contact: Contact;
  scheduleType: 'specific' | 'cadence';
  reasonOverride?: string;
  specificAt?: string;
  cadenceOverride?: string;
  notifyEmail: boolean;
  notifySms: boolean;
  status: 'active' | 'paused' | 'archived';
  nextOccurrence?: string;
}

interface ReminderFormData {
  contactId: string;
  reasonOverride?: string;
  specificAt?: string;
  cadenceOverride?: string;
  notifyEmail: boolean;
  notifySms: boolean;
}

export default function RemindersActive() {
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [expandedReasons, setExpandedReasons] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  const { data: activeReminders, isLoading: activeLoading } = useQuery<Reminder[]>({
    queryKey: ["/api/reminders?status=active"],
    staleTime: 30000, // Cache for 30 seconds
  });

  const { data: pausedReminders, isLoading: pausedLoading } = useQuery<Reminder[]>({
    queryKey: ["/api/reminders?status=paused"],
    staleTime: 30000, // Cache for 30 seconds
  });

  const { data: archivedReminders, isLoading: archivedLoading } = useQuery<Reminder[]>({
    queryKey: ["/api/reminders?status=archived"],
    staleTime: 60000, // Cache archived for 1 minute (less frequently accessed)
  });

  const { data: contacts } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
    staleTime: 300000, // Cache contacts for 5 minutes (rarely change)
  });

  const { data: settings } = useQuery<{ timezone: string }>({
    queryKey: ["/api/settings"],
    staleTime: 600000, // Cache settings for 10 minutes (rarely change)
  });

  const updateReminderMutation = useMutation({
    mutationFn: async (data: { id: string; reminder: ReminderFormData }) => {
      return apiRequest("PATCH", `/api/reminders/${data.id}`, data.reminder);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=active"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=paused"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=archived"] });
      setIsEditDialogOpen(false);
      setEditingReminder(null);
      toast({ title: "Reminder updated successfully" });
    },
    onError: (error) => {
      toast({ 
        title: "Failed to update reminder", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const deleteReminderMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/reminders/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=active"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=paused"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=archived"] });
      toast({ title: "Reminder deleted successfully" });
    },
    onError: (error) => {
      toast({ 
        title: "Failed to delete reminder", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const toggleReminderMutation = useMutation({
    mutationFn: async (data: { id: string; status: 'active' | 'paused' | 'archived' }) => {
      return apiRequest("PATCH", `/api/reminders/${data.id}`, { status: data.status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=active"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=paused"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=archived"] });
      toast({ title: "Reminder status updated" });
    },
    onError: (error) => {
      toast({ 
        title: "Failed to update reminder status", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const handleEdit = (reminder: Reminder) => {
    setEditingReminder(reminder);
    setIsEditDialogOpen(true);
  };

  const handleSubmitEdit = (formData: ReminderFormData) => {
    if (editingReminder) {
      updateReminderMutation.mutate({
        id: editingReminder.id,
        reminder: formData,
      });
    }
  };

  const handleDelete = (id: string) => {
    deleteReminderMutation.mutate(id);
  };

  const handleToggle = (id: string, currentStatus: 'active' | 'paused' | 'archived') => {
    let newStatus: 'active' | 'paused' | 'archived';
    if (currentStatus === 'archived') {
      newStatus = 'active'; // Reactivate archived reminders
    } else {
      newStatus = currentStatus === 'active' ? 'paused' : 'active';
    }
    toggleReminderMutation.mutate({ id, status: newStatus });
  };

  const handleComplete = async (id: string) => {
    try {
      const response = await fetch(`/api/reminders/${id}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          note: 'Manually completed by user'
        })
      });

      if (!response.ok) {
        throw new Error('Failed to complete reminder');
      }

      // Refresh the reminders lists
      queryClient.invalidateQueries({ queryKey: ['/api/reminders'] });
      
      toast({
        title: 'Reminder Completed',
        description: 'The reminder has been marked as completed and archived.',
      });
    } catch (error) {
      console.error('Error completing reminder:', error);
      toast({
        title: 'Error',
        description: 'Failed to complete reminder. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const toggleReasonExpansion = (reminderId: string) => {
    setExpandedReasons(prev => {
      const newSet = new Set(prev);
      if (newSet.has(reminderId)) {
        newSet.delete(reminderId);
      } else {
        newSet.add(reminderId);
      }
      return newSet;
    });
  };

  const isReasonExpanded = (reminderId: string) => expandedReasons.has(reminderId);

  const shouldTruncateReason = (reason: string) => reason && reason.length > 100;

  // Show skeleton loading for better perceived performance
  if (activeLoading || pausedLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-8 bg-muted animate-pulse rounded w-48"></div>
          <div className="h-10 bg-muted animate-pulse rounded w-32"></div>
        </div>
        <div className="flex space-x-1 bg-muted rounded-lg p-1">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-8 bg-background animate-pulse rounded flex-1"></div>
          ))}
        </div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-muted animate-pulse rounded-full"></div>
                  <div className="space-y-2">
                    <div className="h-5 bg-muted animate-pulse rounded w-32"></div>
                    <div className="h-4 bg-muted animate-pulse rounded w-48"></div>
                  </div>
                </div>
                <div className="flex space-x-2">
                  <div className="h-8 w-16 bg-muted animate-pulse rounded"></div>
                  <div className="h-8 w-16 bg-muted animate-pulse rounded"></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const activeRemindersList = activeReminders || [];
  const inactiveReminders = pausedReminders || [];

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">Active Reminders</h1>
        <p className="text-muted-foreground">Manage your active reminders and stay connected</p>
      </div>

      {/* Active Reminders */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Active ({activeRemindersList.length})</h2>
        </div>
        
        {activeRemindersList.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground mb-4">No active reminders yet.</p>
              <Button onClick={() => window.location.href = '/reminders/create'}>
                Create Your First Reminder
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {activeRemindersList.map((reminder) => (
              <Card key={reminder.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="font-medium text-lg">{reminder.contact.fullName}</h3>
                        <Badge variant="default" className="bg-green-100 text-green-800">
                          Active
                        </Badge>
                      </div>
                      
                      {reminder.reasonOverride && (
                        <div className="mb-2">
                          <div className="text-muted-foreground">
                            {shouldTruncateReason(reminder.reasonOverride) && !isReasonExpanded(reminder.id) ? (
                              <>
                                {reminder.reasonOverride.substring(0, 100)}...
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleReasonExpansion(reminder.id);
                                  }}
                                  className="ml-1 text-blue-600 hover:text-blue-800 font-medium focus:outline-none"
                                >
                                  show more
                                </button>
                              </>
                            ) : (
                              <>
                                {reminder.reasonOverride}
                                {shouldTruncateReason(reminder.reasonOverride) && isReasonExpanded(reminder.id) && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleReasonExpansion(reminder.id);
                                    }}
                                    className="ml-1 text-blue-600 hover:text-blue-800 font-medium focus:outline-none"
                                  >
                                    show less
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      )}
                      
                      <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                        {reminder.nextOccurrence && settings && (
                          <span>Next scheduled Remindrr™: {(() => {
                            try {
                              if (!reminder.nextOccurrence) return 'None';
                              const date = new Date(reminder.nextOccurrence);
                              if (isNaN(date.getTime())) return 'None';
                              return formatInTimeZone(date, settings.timezone || 'America/Los_Angeles', "MMM d, yyyy 'at' h:mm a");
                            } catch (error) {
                              return 'None';
                            }
                          })()}</span>
                        )}
                        <div className="flex items-center space-x-2">
                          {reminder.notifyEmail && <Badge variant="outline">Email</Badge>}
                          {reminder.notifySms && <Badge variant="outline">SMS</Badge>}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Dialog open={isEditDialogOpen && editingReminder?.id === reminder.id} onOpenChange={setIsEditDialogOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" onClick={() => handleEdit(reminder)}>
                            Edit
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>Edit Reminder</DialogTitle>
                          </DialogHeader>
                          {editingReminder && contacts && (
                            <FastReminderForm
                              reminder={editingReminder}
                              contacts={contacts}
                              onSubmit={handleSubmitEdit}
                              onCancel={() => setIsEditDialogOpen(false)}
                              isLoading={updateReminderMutation.isPending}
                            />
                          )}
                        </DialogContent>
                      </Dialog>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleComplete(reminder.id)}
                        className="text-blue-600 hover:text-blue-700"
                      >
                        Complete
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggle(reminder.id, reminder.status)}
                      >
                        Pause
                      </Button>
                      
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700">
                            Delete
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Reminder</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete this reminder for {reminder.contact.fullName}? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(reminder.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Paused Reminders */}
      {inactiveReminders.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Paused ({inactiveReminders.length})</h2>
          <div className="grid gap-4">
            {inactiveReminders.map((reminder) => (
              <Card key={reminder.id} className="opacity-75">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="font-medium text-lg">{reminder.contact.fullName}</h3>
                        <Badge variant="secondary">Paused</Badge>
                      </div>
                      
                      {reminder.reasonOverride && (
                        <div className="mb-2">
                          <div className="text-muted-foreground">
                            {shouldTruncateReason(reminder.reasonOverride) && !isReasonExpanded(reminder.id) ? (
                              <>
                                {reminder.reasonOverride.substring(0, 100)}...
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleReasonExpansion(reminder.id);
                                  }}
                                  className="ml-1 text-blue-600 hover:text-blue-800 font-medium focus:outline-none"
                                >
                                  show more
                                </button>
                              </>
                            ) : (
                              <>
                                {reminder.reasonOverride}
                                {shouldTruncateReason(reminder.reasonOverride) && isReasonExpanded(reminder.id) && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleReasonExpansion(reminder.id);
                                    }}
                                    className="ml-1 text-blue-600 hover:text-blue-800 font-medium focus:outline-none"
                                  >
                                    show less
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggle(reminder.id, reminder.status)}
                      >
                        Resume
                      </Button>
                      
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700">
                            Delete
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Reminder</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete this reminder for {reminder.contact.fullName}? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(reminder.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Archived Reminders */}
      {archivedReminders && archivedReminders.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Archived ({archivedReminders.length})</h2>
          <div className="grid gap-4">
            {archivedReminders.map((reminder) => (
              <Card key={reminder.id} className="opacity-50">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="font-medium text-lg">{reminder.contact.fullName}</h3>
                        <Badge variant="secondary">Completed</Badge>
                      </div>
                      
                      {reminder.reasonOverride && (
                        <div className="mb-2">
                          <div className="text-muted-foreground">
                            {shouldTruncateReason(reminder.reasonOverride) && !isReasonExpanded(reminder.id) ? (
                              <>
                                {reminder.reasonOverride.substring(0, 100)}...
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleReasonExpansion(reminder.id);
                                  }}
                                  className="ml-1 text-blue-600 hover:text-blue-800 font-medium focus:outline-none"
                                >
                                  show more
                                </button>
                              </>
                            ) : (
                              <>
                                {reminder.reasonOverride}
                                {shouldTruncateReason(reminder.reasonOverride) && isReasonExpanded(reminder.id) && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleReasonExpansion(reminder.id);
                                    }}
                                    className="ml-1 text-blue-600 hover:text-blue-800 font-medium focus:outline-none"
                                  >
                                    show less
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      )}
                      
                      <div className="text-sm text-muted-foreground">
                        {reminder.specificAt && settings && (
                          <span>Completed: {(() => {
                            try {
                              if (!reminder.specificAt) return 'No date';
                              const date = new Date(reminder.specificAt);
                              if (isNaN(date.getTime())) return 'Invalid date';
                              return formatInTimeZone(date, settings.timezone || 'America/Los_Angeles', "MMM d, yyyy");
                            } catch (error) {
                              return 'Invalid date';
                            }
                          })()}</span>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggle(reminder.id, reminder.status)}
                        className="text-blue-600 hover:text-blue-700"
                      >
                        Reactivate
                      </Button>
                      
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700">
                            Delete
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Reminder</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to permanently delete this archived reminder for {reminder.contact.fullName}? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(reminder.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}