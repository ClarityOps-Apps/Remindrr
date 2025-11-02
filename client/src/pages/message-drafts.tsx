import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";

interface MessageDraft {
  id: string;
  emailDraft: string;
  smsDraft: string;
  subjectLine1: string;
  subjectLine2: string;
  subjectLine3: string;
  status: "draft" | "approved" | "rejected";
  adminComments?: string;
  createdAt: string;
  editedBy?: string;
  editedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  originalEmailDraft?: string;
  contact: {
    fullName: string;
    company: string;
  };
  evaluatedContent: {
    insightSummary: string;
    strategicValueExplanation: string;
    generosityScore: number;
    content: {
      title: string;
      url: string;
    };
  };
}

export default function MessageDrafts() {
  const { toast } = useToast();
  const [selectedStatus, setSelectedStatus] = useState<string>("draft");
  const [expandedDraft, setExpandedDraft] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState<{
    emailDraft?: string;
    smsDraft?: string;
    subjectLine1?: string;
    subjectLine2?: string;
    subjectLine3?: string;
  }>({});

  const { data: drafts, isLoading } = useQuery<MessageDraft[]>({
    queryKey: ["/api/message-drafts", selectedStatus],
    queryFn: () => fetch(`/api/message-drafts?status=${selectedStatus}`).then(res => res.json()),
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ draftId, status, comments }: { draftId: string; status: string; comments?: string }) => {
      return await apiRequest("PATCH", `/api/message-drafts/${draftId}/status`, {
        status,
        adminComments: comments,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/message-drafts"] });
      toast({
        title: "Status updated",
        description: "Message draft status has been updated successfully",
      });
      setExpandedDraft(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update draft status",
        variant: "destructive",
      });
    },
  });

  const editDraftMutation = useMutation({
    mutationFn: async ({ draftId, updates }: { draftId: string; updates: any }) => {
      return await apiRequest("PATCH", `/api/message-drafts/${draftId}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/message-drafts"] });
      toast({
        title: "Draft updated",
        description: "Message draft has been updated successfully",
      });
      setEditingDraft(null);
      setEditedContent({});
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update draft",
        variant: "destructive",
      });
    },
  });

  const handleApprove = (draftId: string) => {
    updateStatusMutation.mutate({ draftId, status: "approved" });
  };

  const handleReject = (draftId: string, comments?: string) => {
    updateStatusMutation.mutate({ draftId, status: "rejected", comments });
  };

  const handleStartEdit = (draft: MessageDraft) => {
    setEditingDraft(draft.id);
    setEditedContent({
      emailDraft: draft.emailDraft,
      smsDraft: draft.smsDraft,
      subjectLine1: draft.subjectLine1,
      subjectLine2: draft.subjectLine2,
      subjectLine3: draft.subjectLine3,
    });
  };

  const handleSaveEdit = (draftId: string) => {
    editDraftMutation.mutate({ draftId, updates: editedContent });
  };

  const handleCancelEdit = () => {
    setEditingDraft(null);
    setEditedContent({});
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Message Drafts</h2>
          <p className="text-muted-foreground">Review and approve outreach messages</p>
        </div>
      </div>

      {/* Status Filter */}
      <div className="flex gap-2">
        <Button
          variant={selectedStatus === "draft" ? "default" : "outline"}
          onClick={() => setSelectedStatus("draft")}
          data-testid="button-filter-draft"
        >
          Pending
        </Button>
        <Button
          variant={selectedStatus === "approved" ? "default" : "outline"}
          onClick={() => setSelectedStatus("approved")}
          data-testid="button-filter-approved"
        >
          Approved
        </Button>
        <Button
          variant={selectedStatus === "rejected" ? "default" : "outline"}
          onClick={() => setSelectedStatus("rejected")}
          data-testid="button-filter-rejected"
        >
          Rejected
        </Button>
      </div>

      {/* Drafts List */}
      {isLoading && (
        <div className="text-center py-8">Loading drafts...</div>
      )}

      {!isLoading && (!drafts || drafts.length === 0) && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            No {selectedStatus} message drafts found
          </CardContent>
        </Card>
      )}

      {!isLoading && drafts && drafts.length > 0 && (
        <div className="space-y-4">
          {drafts.map((draft) => (
            <Card key={draft.id} data-testid={`draft-card-${draft.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg" data-testid={`draft-title-${draft.id}`}>
                      {draft.contact.fullName} - {draft.contact.company}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      Article: {draft.evaluatedContent.content.title}
                    </p>
                  </div>
                  <Badge
                    variant={
                      draft.status === "approved"
                        ? "default"
                        : draft.status === "rejected"
                        ? "destructive"
                        : "secondary"
                    }
                    data-testid={`draft-status-${draft.id}`}
                  >
                    {draft.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Evaluation Summary */}
                <div className="bg-muted/50 p-3 rounded">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-medium">Evaluation:</span>
                    <Badge variant="outline">Score: {draft.evaluatedContent.generosityScore}/5</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">
                    <strong>Insights:</strong> {draft.evaluatedContent.insightSummary}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <strong>Strategic Value:</strong> {draft.evaluatedContent.strategicValueExplanation}
                  </p>
                </div>

                {/* Audit Trail */}
                {(draft.editedBy || draft.approvedBy || draft.rejectedBy) && (
                  <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded border border-blue-200 dark:border-blue-800">
                    <p className="text-sm font-medium mb-2">Audit Trail:</p>
                    <div className="space-y-1 text-xs text-muted-foreground">
                      {draft.editedBy && (
                        <p>✏️ Edited by user {draft.editedBy.slice(0, 8)}... on {new Date(draft.editedAt!).toLocaleString()}</p>
                      )}
                      {draft.approvedBy && (
                        <p>✅ Approved by user {draft.approvedBy.slice(0, 8)}... on {new Date(draft.approvedAt!).toLocaleString()}</p>
                      )}
                      {draft.rejectedBy && (
                        <p>❌ Rejected by user {draft.rejectedBy.slice(0, 8)}... on {new Date(draft.rejectedAt!).toLocaleString()}</p>
                      )}
                    </div>
                  </div>
                )}

                {/* Subject Lines */}
                <div>
                  <label className="text-sm font-medium mb-2 block">Subject Lines (choose one):</label>
                  {editingDraft === draft.id ? (
                    <div className="space-y-2">
                      <Textarea
                        value={editedContent.subjectLine1}
                        onChange={(e) => setEditedContent({ ...editedContent, subjectLine1: e.target.value })}
                        className="text-sm min-h-[60px]"
                        data-testid={`input-subject1-${draft.id}`}
                      />
                      <Textarea
                        value={editedContent.subjectLine2}
                        onChange={(e) => setEditedContent({ ...editedContent, subjectLine2: e.target.value })}
                        className="text-sm min-h-[60px]"
                        data-testid={`input-subject2-${draft.id}`}
                      />
                      <Textarea
                        value={editedContent.subjectLine3}
                        onChange={(e) => setEditedContent({ ...editedContent, subjectLine3: e.target.value })}
                        className="text-sm min-h-[60px]"
                        data-testid={`input-subject3-${draft.id}`}
                      />
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="text-sm p-2 bg-muted/30 rounded" data-testid={`draft-subject1-${draft.id}`}>
                        1. {draft.subjectLine1}
                      </div>
                      <div className="text-sm p-2 bg-muted/30 rounded" data-testid={`draft-subject2-${draft.id}`}>
                        2. {draft.subjectLine2}
                      </div>
                      <div className="text-sm p-2 bg-muted/30 rounded" data-testid={`draft-subject3-${draft.id}`}>
                        3. {draft.subjectLine3}
                      </div>
                    </div>
                  )}
                </div>

                {/* Email Draft */}
                <div>
                  <label className="text-sm font-medium mb-2 block">Email Draft:</label>
                  {editingDraft === draft.id ? (
                    <Textarea
                      value={editedContent.emailDraft}
                      onChange={(e) => setEditedContent({ ...editedContent, emailDraft: e.target.value })}
                      className="min-h-[200px] font-mono text-sm"
                      data-testid={`input-email-${draft.id}`}
                    />
                  ) : (
                    <div className="bg-white dark:bg-gray-900 p-4 rounded border whitespace-pre-wrap text-sm" data-testid={`draft-email-${draft.id}`}>
                      {draft.emailDraft}
                    </div>
                  )}
                </div>

                {/* SMS Draft */}
                <div>
                  <label className="text-sm font-medium mb-2 block">SMS Draft:</label>
                  {editingDraft === draft.id ? (
                    <Textarea
                      value={editedContent.smsDraft}
                      onChange={(e) => setEditedContent({ ...editedContent, smsDraft: e.target.value })}
                      className="min-h-[100px] text-sm"
                      data-testid={`input-sms-${draft.id}`}
                    />
                  ) : (
                    <div className="bg-white dark:bg-gray-900 p-3 rounded border text-sm" data-testid={`draft-sms-${draft.id}`}>
                      {draft.smsDraft}
                    </div>
                  )}
                </div>

                {/* Article Link */}
                <div>
                  <a
                    href={draft.evaluatedContent.content.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline"
                    data-testid={`draft-article-link-${draft.id}`}
                  >
                    View Original Article →
                  </a>
                </div>

                {/* Actions */}
                {draft.status === "draft" && (
                  <div className="space-y-2 pt-2 border-t">
                    {editingDraft === draft.id ? (
                      <div className="flex gap-2">
                        <Button
                          onClick={() => handleSaveEdit(draft.id)}
                          disabled={editDraftMutation.isPending}
                          className="flex-1"
                          data-testid={`button-save-${draft.id}`}
                        >
                          <i className="fas fa-save mr-2"></i>
                          Save Changes
                        </Button>
                        <Button
                          onClick={handleCancelEdit}
                          variant="outline"
                          className="flex-1"
                          data-testid={`button-cancel-edit-${draft.id}`}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex gap-2">
                          <Button
                            onClick={() => handleStartEdit(draft)}
                            variant="outline"
                            className="flex-1"
                            data-testid={`button-edit-${draft.id}`}
                          >
                            <i className="fas fa-edit mr-2"></i>
                            Edit Draft
                          </Button>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            onClick={() => handleApprove(draft.id)}
                            disabled={updateStatusMutation.isPending}
                            className="flex-1"
                            data-testid={`button-approve-${draft.id}`}
                          >
                            <i className="fas fa-check mr-2"></i>
                            Approve
                          </Button>
                          <Button
                            onClick={() => setExpandedDraft(draft.id)}
                            variant="destructive"
                            className="flex-1"
                            data-testid={`button-reject-${draft.id}`}
                          >
                            <i className="fas fa-times mr-2"></i>
                            Reject
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Rejection Comments */}
                {expandedDraft === draft.id && (
                  <div className="space-y-2">
                    <Textarea
                      placeholder="Add comments (optional)"
                      id={`comments-${draft.id}`}
                      data-testid={`input-comments-${draft.id}`}
                    />
                    <div className="flex gap-2">
                      <Button
                        onClick={() => {
                          const textarea = document.getElementById(`comments-${draft.id}`) as HTMLTextAreaElement;
                          handleReject(draft.id, textarea?.value);
                        }}
                        variant="destructive"
                        size="sm"
                        data-testid={`button-confirm-reject-${draft.id}`}
                      >
                        Confirm Reject
                      </Button>
                      <Button
                        onClick={() => setExpandedDraft(null)}
                        variant="outline"
                        size="sm"
                        data-testid={`button-cancel-reject-${draft.id}`}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                {/* Admin Comments (for rejected drafts) */}
                {draft.status === "rejected" && draft.adminComments && (
                  <div className="bg-destructive/10 p-3 rounded">
                    <p className="text-sm font-medium mb-1">Rejection Reason:</p>
                    <p className="text-sm text-muted-foreground">{draft.adminComments}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
