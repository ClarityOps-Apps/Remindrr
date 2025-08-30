import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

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

interface ReminderCardProps {
  reminder: Reminder;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting: boolean;
}

export default function ReminderCard({ reminder, onEdit, onDelete, isDeleting }: ReminderCardProps) {
  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const formatSchedule = () => {
    if (reminder.scheduleType === 'specific' && reminder.specificAt) {
      const date = new Date(reminder.specificAt);
      return `One-time on ${date.toLocaleDateString()} at ${date.toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
      })}`;
    } else if (reminder.scheduleType === 'cadence') {
      const { cadenceEveryValue, cadenceEveryUnit, cadenceTotalRepeats } = reminder;
      return `Every ${cadenceEveryValue} ${cadenceEveryUnit}, ${cadenceTotalRepeats} times`;
    }
    return "Unknown schedule";
  };

  const formatNextOccurrence = () => {
    if (!reminder.nextOccurrence) return "No upcoming occurrences";
    
    const date = new Date(reminder.nextOccurrence.dueAt);
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "Due today";
    if (diffDays === 1) return "Due tomorrow";
    if (diffDays < 7) return `Due in ${diffDays} days`;
    
    return `Due ${date.toLocaleDateString()}`;
  };

  const getStatusColor = () => {
    switch (reminder.status) {
      case 'active': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'paused': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'archived': return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  return (
    <Card className="hover-lift" data-testid={`reminder-card-${reminder.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-4 flex-1">
            <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900 rounded-full flex items-center justify-center">
              <span className="text-purple-600 dark:text-purple-400 font-medium">
                {getInitials(reminder.contact.fullName)}
              </span>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold" data-testid={`reminder-contact-${reminder.id}`}>
                  {reminder.contact.fullName}
                </h3>
                <Badge className={`text-xs ${getStatusColor()}`}>
                  {reminder.status}
                </Badge>
              </div>
              
              <p className="text-sm text-muted-foreground mb-2">
                {reminder.contact.relationshipNature || 'Contact'}
              </p>
              
              <div className="space-y-1 text-sm">
                <p>
                  <i className="fas fa-clock mr-2 text-muted-foreground"></i>
                  {formatSchedule()}
                </p>
                
                <p>
                  <i className="fas fa-calendar mr-2 text-muted-foreground"></i>
                  {formatNextOccurrence()}
                </p>
                
                <div className="flex items-center gap-4">
                  <span className="flex items-center">
                    <i className={`fas fa-envelope mr-1 ${reminder.notifyEmail ? 'text-blue-600' : 'text-muted-foreground'}`}></i>
                    Email
                  </span>
                  <span className="flex items-center">
                    <i className={`fas fa-sms mr-1 ${reminder.notifySms ? 'text-green-600' : 'text-muted-foreground'}`}></i>
                    SMS
                  </span>
                </div>
              </div>
              
              {reminder.reasonOverride && (
                <p className="text-sm text-muted-foreground mt-2 italic">
                  "{reminder.reasonOverride}"
                </p>
              )}
            </div>
          </div>
          
          <div className="flex space-x-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={onEdit}
              data-testid={`button-edit-reminder-${reminder.id}`}
            >
              <i className="fas fa-edit text-muted-foreground"></i>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onDelete}
              disabled={isDeleting}
              data-testid={`button-delete-reminder-${reminder.id}`}
            >
              <i className="fas fa-trash text-destructive"></i>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
