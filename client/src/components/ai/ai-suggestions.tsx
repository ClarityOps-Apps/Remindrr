import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";

interface Contact {
  id: string;
  fullName: string;
  relationshipNature?: string;
}

interface AISuggestion {
  whyNow: string;
  topics: string[];
  draftMessage: string;
}

interface AISuggestionsProps {
  contact: Contact;
  onMarkAsDone?: () => void;
  onSendMessage?: (message: string) => void;
}

export default function AISuggestions({ contact, onMarkAsDone, onSendMessage }: AISuggestionsProps) {
  const [suggestions, setSuggestions] = useState<AISuggestion | null>(null);
  const [draftMessage, setDraftMessage] = useState("");
  const { toast } = useToast();

  const generateSuggestionsMutation = useMutation({
    mutationFn: async (contactId: string) => {
      const response = await apiRequest("POST", "/api/ai/suggestions", {
        contactId,
        context: {}
      });
      return await response.json();
    },
    onSuccess: (data: AISuggestion) => {
      setSuggestions(data);
      setDraftMessage(data.draftMessage);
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
        description: "Failed to generate AI suggestions",
        variant: "destructive",
      });
    },
  });

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const handleRegenerateSuggestions = () => {
    generateSuggestionsMutation.mutate(contact.id);
  };

  const handleCopyTopic = (topic: string) => {
    navigator.clipboard.writeText(topic);
    toast({
      title: "Copied",
      description: "Topic copied to clipboard",
    });
  };

  const handleCopyDraft = () => {
    navigator.clipboard.writeText(draftMessage);
    toast({
      title: "Copied",
      description: "Draft message copied to clipboard",
    });
  };

  const handleSendMessage = () => {
    if (onSendMessage) {
      onSendMessage(draftMessage);
    } else {
      // Default behavior - open email client or messaging app
      const subject = encodeURIComponent(`Catching up with ${contact.fullName}`);
      const body = encodeURIComponent(draftMessage);
      window.open(`mailto:?subject=${subject}&body=${body}`);
    }
  };

  // Auto-generate suggestions when component mounts
  useState(() => {
    if (!suggestions) {
      generateSuggestionsMutation.mutate(contact.id);
    }
  });

  if (generateSuggestionsMutation.isPending && !suggestions) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center space-x-3">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
            <span>Generating AI suggestions...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!suggestions) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <i className="fas fa-robot text-4xl text-muted-foreground mb-4 opacity-50"></i>
          <h3 className="text-lg font-semibold mb-2">No suggestions available</h3>
          <p className="text-muted-foreground mb-4">Click the button below to generate AI suggestions for reaching out</p>
          <Button onClick={handleRegenerateSuggestions} data-testid="button-generate-suggestions">
            <i className="fas fa-magic mr-2"></i>Generate Suggestions
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="fade-in" data-testid="ai-suggestions-card">
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
              <span className="text-blue-600 dark:text-blue-400 font-medium text-sm">
                {getInitials(contact.fullName)}
              </span>
            </div>
            <div>
              <h3 className="font-semibold" data-testid="ai-contact-name">{contact.fullName}</h3>
              <p className="text-sm text-muted-foreground">AI Suggestions</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRegenerateSuggestions}
            disabled={generateSuggestionsMutation.isPending}
            data-testid="button-regenerate-suggestions"
          >
            <i className="fas fa-sync-alt mr-1"></i>
            {generateSuggestionsMutation.isPending ? "Generating..." : "Regenerate"}
          </Button>
        </div>

        {/* Why Now */}
        <div className="mb-4">
          <h4 className="font-medium text-sm text-muted-foreground mb-2">Why reach out now?</h4>
          <p className="text-sm" data-testid="ai-why-now">{suggestions.whyNow}</p>
        </div>

        {/* Topic Suggestions */}
        <div className="mb-4">
          <h4 className="font-medium text-sm text-muted-foreground mb-2">Conversation topics</h4>
          <div className="space-y-2">
            {suggestions.topics.map((topic, index) => (
              <div key={index} className="flex items-center justify-between p-2 bg-muted rounded-lg">
                <span className="text-sm" data-testid={`ai-topic-${index}`}>{topic}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleCopyTopic(topic)}
                  className="text-xs text-primary hover:underline p-1 h-auto"
                  data-testid={`button-copy-topic-${index}`}
                >
                  Copy
                </Button>
              </div>
            ))}
          </div>
        </div>

        {/* Draft Message */}
        <div>
          <h4 className="font-medium text-sm text-muted-foreground mb-2">Draft message</h4>
          <div className="relative">
            <Textarea
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              className="text-sm pr-20"
              rows={6}
              data-testid="ai-draft-message"
            />
            <Button
              variant="default"
              size="sm"
              onClick={handleCopyDraft}
              className="absolute top-2 right-2"
              data-testid="button-copy-draft"
            >
              <i className="fas fa-copy mr-1"></i>Copy
            </Button>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3 mt-4 pt-4 border-t border-border">
          {onMarkAsDone && (
            <Button
              variant="outline"
              onClick={onMarkAsDone}
              data-testid="button-mark-done"
            >
              Mark as Done
            </Button>
          )}
          <Button
            onClick={handleSendMessage}
            data-testid="button-send-message"
          >
            Send Message
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
