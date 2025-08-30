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

interface ActivityTimelineProps {
  groupedInteractions: Record<string, Interaction[]>;
}

export default function ActivityTimeline({ groupedInteractions }: ActivityTimelineProps) {
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'reached_out':
        return 'fas fa-check text-green-600';
      case 'reminder_sent':
        return 'fas fa-bell text-blue-600';
      case 'reminder_created':
        return 'fas fa-bell text-blue-600';
      case 'contact_added':
        return 'fas fa-user text-orange-600';
      case 'contact_updated':
        return 'fas fa-edit text-purple-600';
      case 'ai_suggestion_generated':
        return 'fas fa-robot text-cyan-600';
      default:
        return 'fas fa-circle text-gray-600';
    }
  };

  const getActivityDescription = (interaction: Interaction) => {
    switch (interaction.type) {
      case 'reached_out':
        return `Reached out to ${interaction.contact.fullName}`;
      case 'reminder_sent':
        return `Reminder sent for ${interaction.contact.fullName}`;
      case 'reminder_created':
        return `Created reminder for ${interaction.contact.fullName}`;
      case 'contact_added':
        return `Added new contact ${interaction.contact.fullName}`;
      case 'contact_updated':
        return `Updated ${interaction.contact.fullName}`;
      case 'ai_suggestion_generated':
        return `Generated AI suggestions for ${interaction.contact.fullName}`;
      default:
        return `${interaction.type} for ${interaction.contact.fullName}`;
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const sortedGroupKeys = Object.keys(groupedInteractions).sort((a, b) => {
    // Custom sort to ensure Today comes first, then Yesterday, etc.
    const order = ['Today', 'Yesterday', 'Earlier This Week'];
    const aIndex = order.indexOf(a);
    const bIndex = order.indexOf(b);
    
    if (aIndex !== -1 && bIndex !== -1) {
      return aIndex - bIndex;
    } else if (aIndex !== -1) {
      return -1;
    } else if (bIndex !== -1) {
      return 1;
    } else {
      // For date strings, sort by most recent first
      return new Date(b).getTime() - new Date(a).getTime();
    }
  });

  return (
    <div className="space-y-6" data-testid="activity-timeline">
      {sortedGroupKeys.map((groupKey) => (
        <div key={groupKey}>
          <h3 className="text-sm font-semibold text-muted-foreground mb-4" data-testid={`activity-group-${groupKey}`}>
            {groupKey}
          </h3>
          <div className="space-y-4">
            {groupedInteractions[groupKey]
              .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
              .map((interaction) => (
                <div key={interaction.id} className="flex items-start space-x-4" data-testid={`interaction-${interaction.id}`}>
                  <div className="w-8 h-8 bg-background border-2 border-current rounded-full flex items-center justify-center mt-1 flex-shrink-0">
                    <i className={`${getActivityIcon(interaction.type)} text-xs`}></i>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium" data-testid={`interaction-description-${interaction.id}`}>
                      {getActivityDescription(interaction)}
                    </p>
                    {interaction.note && (
                      <p className="text-xs text-muted-foreground mt-1" data-testid={`interaction-note-${interaction.id}`}>
                        {interaction.note}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1" data-testid={`interaction-time-${interaction.id}`}>
                      {formatTime(interaction.at)}
                    </p>
                  </div>
                </div>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
