import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface Contact {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  company?: string;
  domain?: string;
  linkedinUrl?: string;
  website?: string;
  contactSource?: string;
  relationshipNature?: string;
  importanceReason?: string;
  likes?: string;
  tags: string[];
  lastContactedAt?: string;
  upcomingReminderAt?: string;
}

interface ContactCardProps {
  contact: Contact;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting: boolean;
}

export default function ContactCard({ contact, onEdit, onDelete, isDeleting }: ContactCardProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Query research status
  const { data: researchStatus } = useQuery({
    queryKey: [`/api/contacts/${contact.id}/research-status`],
    enabled: contact.contactSource === 'content_scout',
  });

  // Fetch suggestions
  const { data: suggestions, isLoading: suggestionsLoading } = useQuery({
    queryKey: [`/api/contacts/${contact.id}/suggestions`],
    enabled: showSuggestions && contact.contactSource === 'content_scout',
  });

  // Research mutation
  const researchMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", `/api/contacts/${contact.id}/research`);
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: [`/api/contacts/${contact.id}/research-status`] });
      queryClient.invalidateQueries({ queryKey: [`/api/contacts/${contact.id}/suggestions`] });
      toast({
        title: "Research completed",
        description: `Found ${data.articlesAdded} relevant articles`,
      });
      setShowSuggestions(true);
    },
    onError: (error: any) => {
      toast({
        title: "Research failed",
        description: error.message || "Failed to find articles",
        variant: "destructive",
      });
    },
  });

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const formatLastContact = (dateString?: string) => {
    if (!dateString) return "Never";
    
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.ceil(diffDays / 7)} weeks ago`;
    return `${Math.ceil(diffDays / 30)} months ago`;
  };

  const handleCreateReminder = () => {
    setLocation(`/reminders?contactId=${contact.id}`);
  };

  const handleViewDetails = () => {
    // In a full implementation, this would navigate to a contact detail page
    onEdit();
  };

  return (
    <Card className="hover-lift" data-testid={`contact-card-${contact.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 bg-accent rounded-full flex items-center justify-center">
              <span className="text-accent-foreground font-medium" data-testid={`contact-initials-${contact.id}`}>
                {getInitials(contact.fullName)}
              </span>
            </div>
            <div className="flex-1">
              <h3 className="font-semibold" data-testid={`contact-name-${contact.id}`}>
                {contact.fullName}
              </h3>
              {contact.email && (
                <p className="text-sm text-muted-foreground" data-testid={`contact-email-${contact.id}`}>
                  {contact.email}
                </p>
              )}
              <div className="flex flex-wrap gap-2 mt-2">
                {contact.relationshipNature && (
                  <Badge variant="secondary" className="text-xs">
                    {contact.relationshipNature}
                  </Badge>
                )}
                {contact.tags.map(tag => (
                  <Badge key={tag} variant="outline" className="text-xs" data-testid={`contact-tag-${tag}`}>
                    {tag}
                  </Badge>
                ))}
              </div>
              {contact.importanceReason && (
                <p className="text-sm text-muted-foreground mt-2" data-testid={`contact-importance-${contact.id}`}>
                  {contact.importanceReason}
                </p>
              )}
              {contact.likes && (
                <p className="text-sm text-muted-foreground mt-1">
                  <i className="fas fa-heart mr-1 text-red-400"></i>
                  {contact.likes}
                </p>
              )}
            </div>
          </div>
          <div className="flex space-x-2">
            {contact.contactSource === 'content_scout' && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => researchMutation.mutate()}
                disabled={researchMutation.isPending}
                data-testid={`button-research-contact-${contact.id}`}
                title="Research Articles"
              >
                <i className={`fas fa-search ${researchMutation.isPending ? 'fa-spin' : ''} text-muted-foreground`}></i>
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={onEdit}
              data-testid={`button-edit-contact-${contact.id}`}
            >
              <i className="fas fa-edit text-muted-foreground"></i>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleCreateReminder}
              data-testid={`button-remind-contact-${contact.id}`}
            >
              <i className="fas fa-bell text-muted-foreground"></i>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onDelete}
              disabled={isDeleting}
              data-testid={`button-delete-contact-${contact.id}`}
            >
              <i className="fas fa-trash text-destructive"></i>
            </Button>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-border flex items-center justify-between text-sm text-muted-foreground">
          <span data-testid={`contact-last-contact-${contact.id}`}>
            Last contact: {formatLastContact(contact.lastContactedAt)}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleViewDetails}
            className="text-primary hover:underline p-0 h-auto"
            data-testid={`button-view-details-${contact.id}`}
          >
            View Details
          </Button>
        </div>
        
        {/* Content Scout - Article Suggestions */}
        {contact.contactSource === 'content_scout' && researchStatus && (
          <div className="mt-4 pt-4 border-t border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">
                <i className="fas fa-newspaper mr-2 text-primary"></i>
                Research Articles
              </span>
              {researchStatus.totalArticles > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowSuggestions(!showSuggestions)}
                  className="text-xs"
                  data-testid={`button-toggle-suggestions-${contact.id}`}
                >
                  {showSuggestions ? 'Hide' : `View ${researchStatus.totalArticles}`}
                </Button>
              )}
            </div>
            
            {showSuggestions && suggestionsLoading && (
              <div className="text-sm text-muted-foreground">Loading articles...</div>
            )}
            
            {showSuggestions && suggestions && suggestions.length > 0 && (
              <div className="space-y-2 mt-2">
                {suggestions.slice(0, 3).map((suggestion: any, idx: number) => (
                  <div key={suggestion.id} className="p-2 bg-muted/50 rounded text-xs">
                    <a
                      href={suggestion.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary hover:underline block"
                      data-testid={`suggestion-link-${idx}`}
                    >
                      {suggestion.title}
                    </a>
                    <p className="text-muted-foreground mt-1 line-clamp-2">
                      {suggestion.summary}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-xs">
                        Score: {suggestion.relevanceScore}/5
                      </Badge>
                    </div>
                  </div>
                ))}
                {suggestions.length > 3 && (
                  <p className="text-xs text-muted-foreground text-center">
                    +{suggestions.length - 3} more articles
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
