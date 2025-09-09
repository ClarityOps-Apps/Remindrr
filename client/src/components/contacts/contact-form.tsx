import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface Contact {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  relationshipNature?: string;
  importanceReason?: string;
  likes?: string;
  demographics?: string;
  birthday?: string;
  tags: string[];
  notes?: string;
}

interface ContactFormProps {
  contact?: Contact | null;
  onSubmit: (data: any) => void;
  onCancel: () => void;
  isLoading: boolean;
}

export default function ContactForm({ contact, onSubmit, onCancel, isLoading }: ContactFormProps) {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    relationshipNature: "",
    importanceReason: "",
    likes: "",
    demographics: "",
    birthday: "",
    tags: "",
    notes: "",
  });

  useEffect(() => {
    if (contact) {
      setFormData({
        fullName: contact.fullName || "",
        email: contact.email || "",
        phone: contact.phone || "",
        relationshipNature: contact.relationshipNature || "",
        importanceReason: contact.importanceReason || "",
        likes: contact.likes || "",
        demographics: contact.demographics || "",
        birthday: contact.birthday ? contact.birthday.split('T')[0] : "",
        tags: contact.tags ? contact.tags.join(", ") : "",
        notes: contact.notes || "",
      });
    }
  }, [contact]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const tags = formData.tags
      .split(",")
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0);

    const submitData: any = {
      ...formData,
      tags,
      birthday: formData.birthday || undefined,
    };

    // Remove empty strings but preserve notes (so they can be cleared)
    Object.keys(submitData).forEach(key => {
      if (submitData[key] === "" && key !== "notes") {
        delete submitData[key];
      }
    });

    onSubmit(submitData);
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Card className="fade-in">
      <CardHeader>
        <CardTitle>{contact ? "Edit Contact" : "Add New Contact"}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="fullName">Full Name *</Label>
              <Input
                id="fullName"
                type="text"
                value={formData.fullName}
                onChange={(e) => handleChange("fullName", e.target.value)}
                placeholder="Jane Smith"
                required
                data-testid="input-contact-fullname"
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleChange("email", e.target.value)}
                placeholder="jane@example.com"
                data-testid="input-contact-email"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleChange("phone", e.target.value)}
                placeholder="(555) 123-4567"
                data-testid="input-contact-phone"
              />
            </div>
            <div>
              <Label htmlFor="birthday">Birthday</Label>
              <Input
                id="birthday"
                type="date"
                value={formData.birthday}
                onChange={(e) => handleChange("birthday", e.target.value)}
                data-testid="input-contact-birthday"
              />
            </div>
          </div>
          
          <div>
            <Label htmlFor="relationshipNature">Relationship Nature</Label>
            <Input
              id="relationshipNature"
              type="text"
              value={formData.relationshipNature}
              onChange={(e) => handleChange("relationshipNature", e.target.value)}
              placeholder="Former colleague, Friend, Mentor..."
              data-testid="input-contact-relationship"
            />
          </div>
          
          <div>
            <Label htmlFor="importanceReason">Why It's Important to Stay in Touch</Label>
            <Textarea
              id="importanceReason"
              value={formData.importanceReason}
              onChange={(e) => handleChange("importanceReason", e.target.value)}
              placeholder="Great mentor who helped me grow..."
              rows={2}
              data-testid="textarea-contact-importance"
            />
          </div>
          
          <div>
            <Label htmlFor="likes">Interests & Hobbies</Label>
            <Input
              id="likes"
              type="text"
              value={formData.likes}
              onChange={(e) => handleChange("likes", e.target.value)}
              placeholder="Trail running, coffee, product management..."
              data-testid="input-contact-likes"
            />
          </div>
          
          <div>
            <Label htmlFor="demographics">Demographics</Label>
            <Input
              id="demographics"
              type="text"
              value={formData.demographics}
              onChange={(e) => handleChange("demographics", e.target.value)}
              placeholder="Optional demographic information..."
              data-testid="input-contact-demographics"
            />
          </div>
          
          <div>
            <Label htmlFor="tags">Tags</Label>
            <Input
              id="tags"
              type="text"
              value={formData.tags}
              onChange={(e) => handleChange("tags", e.target.value)}
              placeholder="work, friends, family (comma separated)"
              data-testid="input-contact-tags"
            />
          </div>

          <div>
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => handleChange("notes", e.target.value)}
              placeholder="Private notes about this contact..."
              rows={3}
              data-testid="textarea-contact-notes"
            />
            <p className="text-xs text-muted-foreground mt-1">
              <i className="fas fa-lock mr-1"></i>
              Notes are encrypted and only visible to you
            </p>
          </div>
          
          <div className="flex justify-end space-x-3 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isLoading}
              data-testid="button-cancel-contact"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || !formData.fullName.trim()}
              data-testid="button-save-contact"
            >
              {isLoading ? "Saving..." : contact ? "Update Contact" : "Save Contact"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
