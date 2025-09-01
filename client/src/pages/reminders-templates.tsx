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
      return apiRequest(`/api/templates/${id}`, {
        method: "DELETE",
      });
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => (
            <Card key={template.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center space-x-2">
                      <CardTitle className="text-lg">{template.name}</CardTitle>
                      <Badge variant={template.templateType === 'fast' ? 'default' : 'secondary'}>
                        {template.templateType.toUpperCase()}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                {/* Categories */}
                {template.categories.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2">Categories:</p>
                    <div className="flex flex-wrap gap-1">
                      {template.categories.slice(0, 3).map((category) => (
                        <Badge key={category} variant="outline" className="text-xs">
                          {category}
                        </Badge>
                      ))}
                      {template.categories.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{template.categories.length - 3} more
                        </Badge>
                      )}
                    </div>
                  </div>
                )}

                {/* Custom Notes Preview */}
                {template.customNotes && (
                  <div>
                    <p className="text-sm font-medium mb-1">Notes:</p>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {template.customNotes}
                    </p>
                  </div>
                )}

                {/* Notification Preferences */}
                <div>
                  <p className="text-sm font-medium mb-2">Notifications:</p>
                  <div className="flex space-x-2">
                    {template.notifyEmail && <Badge variant="outline">Email</Badge>}
                    {template.notifySms && <Badge variant="outline">SMS</Badge>}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex space-x-2 pt-2">
                  <Button 
                    size="sm" 
                    onClick={() => handleUseTemplate(template)}
                    className="flex-1"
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
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}