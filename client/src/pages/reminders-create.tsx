import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import FastReminderForm from "@/components/reminders/fast-reminder-form";

interface Contact {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
}

interface Template {
  id: string;
  name: string;
  templateType: 'fast' | 'advanced';
  contactPattern?: any;
  categories: string[];
  customNotes?: string;
  notifyEmail: boolean;
  notifySms: boolean;
  advancedConfig?: any;
}

interface ReminderFormData {
  contactId: string;
  reasonOverride?: string;
  specificAt?: string;
  cadenceOverride?: string;
  notifyEmail: boolean;
  notifySms: boolean;
}

export default function RemindersCreate() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [templateData, setTemplateData] = useState<Template | null>(null);

  // Get template ID from URL params if using a template
  const urlParams = new URLSearchParams(window.location.search);
  const templateId = urlParams.get('template');

  const { data: contacts } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
  });

  // Fetch template data if templateId exists
  const { data: template } = useQuery<Template>({
    queryKey: ["/api/templates", templateId],
    enabled: !!templateId,
  });

  useEffect(() => {
    if (template) {
      setTemplateData(template);
    }
  }, [template]);

  const createReminderMutation = useMutation({
    mutationFn: async (data: ReminderFormData) => {
      const response = await apiRequest("POST", "/api/reminders", data);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=active"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders?status=paused"] });
      toast({ 
        title: "Reminder created successfully!",
        description: "Your reminder has been saved and will notify you at the scheduled time."
      });
      setLocation("/reminders/active");
    },
    onError: (error) => {
      toast({ 
        title: "Failed to create reminder", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const handleSubmit = (formData: ReminderFormData) => {
    createReminderMutation.mutate(formData);
  };

  const handleCancel = () => {
    setLocation("/reminders/active");
  };

  if (!contacts) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-lg text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="sticky top-0 z-10 bg-background pt-4 lg:pt-8 pb-4 text-center space-y-2">
        <h1 className="text-3xl font-bold">
          {templateData ? `Create from "${templateData.name}"` : 'Create New Reminder'}
        </h1>
        <p className="text-muted-foreground">
          {templateData 
            ? 'Using your saved template - just add scheduling details'
            : 'Set up a new reminder to stay connected with your contacts'
          }
        </p>
      </div>

      <FastReminderForm
        contacts={contacts}
        onSubmit={handleSubmit}
        onCancel={handleCancel}
        isLoading={createReminderMutation.isPending}
        template={templateData}
      />
    </div>
  );
}