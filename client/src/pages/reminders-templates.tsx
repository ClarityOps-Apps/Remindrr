import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { Mail, MessageSquare, Zap, Settings, Clock, Calendar } from "lucide-react";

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
  createdAt: string;
}

// Helper function to format timing information
const formatTimingInfo = (template: Template) => {
  const config = template.advancedConfig;
  if (!config) return { time: 'Not specified', date: 'Not specified' };

  let time = 'Not specified';
  let date = 'Not specified';

  // Format time and date information based on schedule type
  if (config.scheduleType === 'specific' && config.specificAt) {
    // For specific dates
    const specificDate = new Date(config.specificAt);
    time = specificDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    date = 'Custom';
  } else if (config.scheduleType === 'cadence' && config.cadenceEveryValue && config.cadenceEveryUnit) {
    // For cadence-based (# of days)
    time = 'Default time';
    date = `${config.cadenceEveryValue} ${config.cadenceEveryUnit}`;
  }

  return { time, date };
};

export default function RemindersTemplates() {
  const [, setLocation] = useLocation();
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const { toast } = useToast();

  const { data: templates, isLoading } = useQuery<Template[]>({
    queryKey: ["/api/templates"],
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      toast({ title: "Template deleted successfully" });
    },
    onError: (error) => {
      toast({ 
        title: "Failed to delete template", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const updateTemplateMutation = useMutation({
    mutationFn: async (data: { id: string; name: string }) => {
      return apiRequest(`/api/templates/${data.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: data.name }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      setIsEditDialogOpen(false);
      setEditingTemplate(null);
      toast({ title: "Template updated successfully" });
    },
    onError: (error) => {
      toast({ 
        title: "Failed to update template", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const handleUseTemplate = (template: Template) => {
    setLocation(`/reminders/create?template=${template.id}`);
  };

  const handleEditTemplate = (template: Template) => {
    setEditingTemplate(template);
    setEditName(template.name);
    setIsEditDialogOpen(true);
  };

  const handleSaveEdit = () => {
    if (editingTemplate && editName.trim()) {
      updateTemplateMutation.mutate({
        id: editingTemplate.id,
        name: editName.trim(),
      });
    }
  };

  const handleDeleteTemplate = (id: string) => {
    deleteTemplateMutation.mutate(id);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-lg text-muted-foreground">Loading your templates...</div>
      </div>
    );
  }

  const fastTemplates = templates?.filter(t => t.templateType === 'fast') || [];
  const advancedTemplates = templates?.filter(t => t.templateType === 'advanced') || [];

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">Reminder Templates</h1>
        <p className="text-muted-foreground">Reuse your favorite reminder configurations</p>
      </div>

      <div className="flex justify-between items-center">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">Your Templates ({templates?.length || 0})</h2>
          <p className="text-sm text-muted-foreground">
            Templates are automatically created when you make reminders
          </p>
        </div>
        <Button onClick={() => setLocation('/reminders/create')}>
          Create New Reminder
        </Button>
      </div>

      {!templates || templates.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground mb-4">No templates yet.</p>
            <p className="text-sm text-muted-foreground mb-4">
              Templates are automatically created when you make reminders. Create your first reminder to get started!
            </p>
            <Button onClick={() => setLocation('/reminders/create')}>
              Create Your First Reminder
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {templates.map((template) => (
            <Card key={template.id} className="hover-lift transition-all duration-200">
              <CardContent className="p-0">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-0">
                  {/* Header Section */}
                  <div className="p-6 bg-gradient-to-r from-blue-50 to-green-50 border-r border-gray-100">
                    <div className="flex items-start space-x-3">
                      {template.templateType === 'fast' ? (
                        <Zap className="w-6 h-6 text-primary mt-1" />
                      ) : (
                        <Settings className="w-6 h-6 text-primary mt-1" />
                      )}
                      <div className="flex-1">
                        <h4 className="font-semibold text-sm">{template.name}</h4>
                        {template.customNotes && (
                          <p className="text-sm text-gray-600 line-clamp-2 mt-2">
                            {template.customNotes}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Categories Section */}
                  <div className="p-6 border-r border-gray-100">
                    <div className="flex items-center space-x-3 mb-3">
                      <MessageSquare className="w-5 h-5 text-primary" />
                      <h4 className="font-semibold text-sm">Follow-up reasons</h4>
                    </div>
                    {template.categories.length > 0 ? (
                      <div className="grid grid-cols-2 gap-1">
                        {template.categories.slice(0, 4).map((category) => (
                          <div
                            key={category}
                            className="p-2 text-xs rounded-md bg-primary/10 text-primary text-center truncate"
                          >
                            {category}
                          </div>
                        ))}
                        {template.categories.length > 4 && (
                          <div className="p-2 text-xs rounded-md bg-gray-100 text-gray-600 text-center">
                            +{template.categories.length - 4} more
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">No categories selected</p>
                    )}
                  </div>

                  {/* Timing Section */}
                  <div className="p-6 border-r border-gray-100">
                    <div className="space-y-4">
                      {(() => {
                        const timing = formatTimingInfo(template);
                        return (
                          <>
                            {/* Remindrr™ Time */}
                            <div>
                              <div className="flex items-center space-x-3 mb-2">
                                <Clock className="w-5 h-5 text-primary" />
                                <h4 className="font-semibold text-sm">Remindrr™ Time</h4>
                              </div>
                              <div className="p-2 text-xs rounded-md bg-primary/10 text-primary text-center">
                                {timing.time}
                              </div>
                            </div>

                            {/* Remindrr™ Date */}
                            <div>
                              <div className="flex items-center space-x-3 mb-2">
                                <Calendar className="w-5 h-5 text-primary" />
                                <h4 className="font-semibold text-sm">Remindrr™ Date</h4>
                              </div>
                              <div className="p-2 text-xs rounded-md bg-primary/10 text-primary text-center">
                                {timing.date}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Actions & Notifications Section */}
                  <div className="p-6">
                    <div className="space-y-4">
                      {/* Notifications */}
                      <div className="flex items-center space-x-3 mb-3">
                        <Mail className="w-5 h-5 text-primary" />
                        <h4 className="font-semibold text-sm">Notifications</h4>
                      </div>
                      <div className="flex space-x-2 mb-4">
                        {template.notifyEmail && (
                          <Badge variant="outline" className="text-xs">Email</Badge>
                        )}
                        {template.notifySms && (
                          <Badge variant="outline" className="text-xs">SMS</Badge>
                        )}
                        {!template.notifyEmail && !template.notifySms && (
                          <span className="text-sm text-gray-500">None selected</span>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex space-x-2">
                        <Button 
                          size="sm" 
                          onClick={() => handleUseTemplate(template)}
                          className="flex-1 bg-primary hover:bg-primary/90"
                        >
                          Use Template
                        </Button>
                        
                        <Dialog open={isEditDialogOpen && editingTemplate?.id === template.id} onOpenChange={setIsEditDialogOpen}>
                          <DialogTrigger asChild>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => handleEditTemplate(template)}
                            >
                              Edit
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Edit Template Name</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div>
                                <Label htmlFor="templateName">Template Name</Label>
                                <Input
                                  id="templateName"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  placeholder="Enter template name"
                                />
                              </div>
                              <div className="flex justify-end space-x-2">
                                <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                                  Cancel
                                </Button>
                                <Button 
                                  onClick={handleSaveEdit}
                                  disabled={!editName.trim() || updateTemplateMutation.isPending}
                                >
                                  Save Changes
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                        
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700">
                              Delete
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Template</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete "{template.name}"? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDeleteTemplate(template.id)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}