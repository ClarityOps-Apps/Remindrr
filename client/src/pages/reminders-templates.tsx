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
import { MoreHorizontal } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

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

// Helper function to format timing information for compact display
const formatCompactTiming = (template: Template) => {
  const config = template.advancedConfig;
  if (!config) return { timeDisplay: '9am PST', dateDisplay: '7 days out' }; // Default fallback

  let timeDisplay = '9am PST'; // Default time display
  let dateDisplay = '7 days out'; // Default date display

  // Format based on schedule type
  if (config.scheduleType === 'specific' && config.specificAt) {
    const specificDate = new Date(config.specificAt);
    timeDisplay = specificDate.toLocaleTimeString([], { 
      hour: 'numeric', 
      minute: '2-digit',
      timeZoneName: 'short' 
    });
    dateDisplay = 'Custom';
  } else if (config.scheduleType === 'cadence' && config.cadenceEveryValue && config.cadenceEveryUnit) {
    timeDisplay = '9am PST'; // Use default user time
    dateDisplay = `${config.cadenceEveryValue} ${config.cadenceEveryUnit} out`;
  }

  return { timeDisplay, dateDisplay };
};

export default function RemindersTemplates() {
  const [, setLocation] = useLocation();
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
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
      return apiRequest("PATCH", `/api/templates/${data.id}`, { name: data.name });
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

  const toggleNotesExpansion = (templateId: string) => {
    setExpandedNotes(prev => {
      const newSet = new Set(prev);
      if (newSet.has(templateId)) {
        newSet.delete(templateId);
      } else {
        newSet.add(templateId);
      }
      return newSet;
    });
  };

  const isNotesExpanded = (templateId: string) => expandedNotes.has(templateId);

  const shouldTruncateNotes = (notes: string) => notes && notes.length > 100;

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
          {templates.map((template) => {
            const timing = formatCompactTiming(template);
            return (
              <Card key={template.id} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    {/* Left side - Template name */}
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900">{template.name}</h3>
                      {template.customNotes && (
                        <div className="mt-1">
                          <div className="text-sm text-gray-600">
                            <span className="font-medium">Notes:</span>
                            <span className="ml-1">
                              {shouldTruncateNotes(template.customNotes) && !isNotesExpanded(template.id) ? (
                                <>
                                  {template.customNotes.substring(0, 100)}...
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleNotesExpansion(template.id);
                                    }}
                                    className="ml-1 text-blue-600 hover:text-blue-800 font-medium focus:outline-none"
                                  >
                                    show more
                                  </button>
                                </>
                              ) : (
                                <>
                                  {template.customNotes}
                                  {shouldTruncateNotes(template.customNotes) && isNotesExpanded(template.id) && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleNotesExpansion(template.id);
                                      }}
                                      className="ml-1 text-blue-600 hover:text-blue-800 font-medium focus:outline-none"
                                    >
                                      show less
                                    </button>
                                  )}
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Center - Badges in horizontal row */}
                    <div className="flex items-center space-x-2 mx-6">
                      {/* Category badges */}
                      {template.categories.slice(0, 3).map((category) => (
                        <Badge key={category} variant="secondary" className="text-xs bg-gray-100 text-gray-700">
                          {category}
                        </Badge>
                      ))}
                      {template.categories.length > 3 && (
                        <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-700">
                          +{template.categories.length - 3}
                        </Badge>
                      )}

                      {/* Notification badge */}
                      <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-700">
                        {template.notifyEmail && template.notifySms ? 'Email / SMS' : 
                         template.notifyEmail ? 'Email' : 
                         template.notifySms ? 'SMS' : 'None'}
                      </Badge>

                      {/* Timing badges */}
                      <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-700">
                        {timing.dateDisplay}
                      </Badge>
                      <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-700">
                        {timing.timeDisplay}
                      </Badge>
                    </div>

                    {/* Right side - Three dot menu */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => handleEditTemplate(template)}
                        >
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleUseTemplate(template)}
                        >
                          Select
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleDeleteTemplate(template.id)}
                          className="text-red-600 focus:text-red-600"
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardContent>

                {/* Edit Dialog */}
                <Dialog open={isEditDialogOpen && editingTemplate?.id === template.id} onOpenChange={setIsEditDialogOpen}>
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
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}