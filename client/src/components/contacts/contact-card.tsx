import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";

interface Contact {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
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
            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
              <span className="text-blue-600 dark:text-blue-400 font-medium" data-testid={`contact-initials-${contact.id}`}>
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
      </CardContent>
    </Card>
  );
}
