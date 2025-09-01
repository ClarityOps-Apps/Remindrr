import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { useQuery } from "@tanstack/react-query";

interface Contact {
  id: string;
  fullName: string;
  relationshipNature?: string;
  importanceReason?: string;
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
  contact: Contact;
}

interface UserSettings {
  timezone: string;
  defaultNotifyEmail: boolean;
  defaultNotifySms: boolean;
  defaultReminderHour: number;
  aiTone: string;
  aiLength: string;
}

interface ReminderFormProps {
  reminder?: Reminder | null;
  contacts: Contact[];
  onSubmit: (data: any) => void;
  onCancel: () => void;
  isLoading: boolean;
}

export default function ReminderForm({ reminder, contacts, onSubmit, onCancel, isLoading }: ReminderFormProps) {
  const [formData, setFormData] = useState({
    contactId: "",
    scheduleType: "specific" as 'specific' | 'cadence',
    specificDate: "",
    specificTime: "09:00",
    cadenceEveryValue: 30,
    cadenceEveryUnit: "days" as 'days' | 'weeks' | 'months',
    cadenceTotalRepeats: 6,
    reasonOverride: "",
    notifyEmail: true,
    notifySms: false,
  });

  const [useDefaultTime, setUseDefaultTime] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

  // Fetch user settings to get default reminder time
  const { data: settings } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
    retry: false,
  });

  useEffect(() => {
    if (reminder) {
      const reminderTime = reminder.specificAt ? reminder.specificAt.split('T')[1].slice(0, 5) : "09:00";
      const defaultHour = settings?.defaultReminderHour || 9;
      const defaultTimeString = `${defaultHour.toString().padStart(2, '0')}:00`;
      
      setFormData({
        contactId: reminder.contact.id,
        scheduleType: reminder.scheduleType,
        specificDate: reminder.specificAt ? reminder.specificAt.split('T')[0] : "",
        specificTime: reminderTime,
        cadenceEveryValue: reminder.cadenceEveryValue || 30,
        cadenceEveryUnit: reminder.cadenceEveryUnit || "days",
        cadenceTotalRepeats: reminder.cadenceTotalRepeats || 6,
        reasonOverride: reminder.reasonOverride || "",
        notifyEmail: reminder.notifyEmail,
        notifySms: reminder.notifySms,
      });
      setSelectedContact(reminder.contact);
      setSearchTerm(reminder.contact.fullName);
      
      // Determine if this reminder is using default time
      setUseDefaultTime(reminderTime === defaultTimeString);
    }
  }, [reminder, settings]);

  const filteredContacts = contacts.filter(contact =>
    contact.fullName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedContact) return;

    const submitData: any = {
      contactId: selectedContact.id,
      scheduleType: formData.scheduleType,
      reasonOverride: formData.reasonOverride || undefined,
      notifyEmail: formData.notifyEmail,
      notifySms: formData.notifySms,
    };

    if (formData.scheduleType === 'specific') {
      if (formData.specificDate && formData.specificTime) {
        submitData.specificAt = new Date(`${formData.specificDate}T${formData.specificTime}`).toISOString();
      }
    } else {
      submitData.cadenceEveryValue = formData.cadenceEveryValue;
      submitData.cadenceEveryUnit = formData.cadenceEveryUnit;
      submitData.cadenceTotalRepeats = formData.cadenceTotalRepeats;
    }

    onSubmit(submitData);
  };

  const handleContactSelect = (contact: Contact) => {
    setSelectedContact(contact);
    setSearchTerm(contact.fullName);
    setFormData(prev => ({
      ...prev,
      contactId: contact.id,
      reasonOverride: prev.reasonOverride || contact.importanceReason || "",
    }));
  };

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleUseDefaultTimeChange = (checked: boolean) => {
    setUseDefaultTime(checked);
    if (checked && settings) {
      const defaultTimeString = `${settings.defaultReminderHour.toString().padStart(2, '0')}:00`;
      setFormData(prev => ({ ...prev, specificTime: defaultTimeString }));
    }
  };

  const formatDefaultTime = () => {
    if (!settings) return "9:00 AM";
    const hour = settings.defaultReminderHour;
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:00 ${period}`;
  };

  return (
    <Card className="fade-in">
      <CardHeader>
        <CardTitle>{reminder ? "Edit Reminder" : "Create Reminder"}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Step 1: Select Contact */}
          <div>
            <h3 className="text-lg font-semibold mb-4">1. Select Contact</h3>
            <div className="relative">
              <Input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (!e.target.value) {
                    setSelectedContact(null);
                  }
                }}
                placeholder="Search for a contact..."
                data-testid="input-contact-search"
              />
              <i className="fas fa-search absolute right-3 top-3 text-muted-foreground"></i>
              
              {/* Contact suggestions dropdown */}
              {searchTerm && !selectedContact && filteredContacts.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-60 overflow-auto">
                  {filteredContacts.slice(0, 5).map(contact => (
                    <button
                      key={contact.id}
                      type="button"
                      onClick={() => handleContactSelect(contact)}
                      className="w-full text-left p-3 hover:bg-muted transition-colors border-b last:border-b-0"
                      data-testid={`contact-option-${contact.id}`}
                    >
                      <div className="font-medium">{contact.fullName}</div>
                      {contact.relationshipNature && (
                        <div className="text-sm text-muted-foreground">{contact.relationshipNature}</div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            {/* Selected Contact Preview */}
            {selectedContact && (
              <div className="mt-4 p-3 bg-muted rounded-lg flex items-center space-x-3">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                  <span className="text-blue-600 dark:text-blue-400 font-medium text-sm">
                    {selectedContact.fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                  </span>
                </div>
                <div>
                  <p className="font-medium" data-testid="selected-contact-name">{selectedContact.fullName}</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedContact.relationshipNature || 'Contact'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Schedule Type */}
          <div>
            <h3 className="text-lg font-semibold mb-4">2. Schedule Type</h3>
            <RadioGroup
              value={formData.scheduleType}
              onValueChange={(value: 'specific' | 'cadence') => handleChange('scheduleType', value)}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex items-center p-4 border border-border rounded-lg cursor-pointer hover:bg-muted transition-colors">
                  <RadioGroupItem value="specific" className="mr-3" />
                  <div>
                    <div className="font-medium">Specific Date</div>
                    <div className="text-sm text-muted-foreground">One-time reminder</div>
                  </div>
                </label>
                <label className="flex items-center p-4 border border-border rounded-lg cursor-pointer hover:bg-muted transition-colors">
                  <RadioGroupItem value="cadence" className="mr-3" />
                  <div>
                    <div className="font-medium">Recurring</div>
                    <div className="text-sm text-muted-foreground">Repeat on interval</div>
                  </div>
                </label>
              </div>
            </RadioGroup>
          </div>

          {/* Step 3: Schedule Details */}
          <div>
            <h3 className="text-lg font-semibold mb-4">3. Schedule Details</h3>
            
            {formData.scheduleType === 'specific' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="specificDate">Date</Label>
                  <Input
                    id="specificDate"
                    type="date"
                    value={formData.specificDate}
                    onChange={(e) => handleChange('specificDate', e.target.value)}
                    required={formData.scheduleType === 'specific'}
                    data-testid="input-specific-date"
                  />
                </div>
                <div>
                  <Label htmlFor="specificTime">Time</Label>
                  <Input
                    id="specificTime"
                    type="time"
                    value={formData.specificTime}
                    onChange={(e) => handleChange('specificTime', e.target.value)}
                    disabled={useDefaultTime}
                    className={useDefaultTime ? "bg-muted" : ""}
                    data-testid="input-specific-time"
                  />
                  <div className="flex items-center space-x-2 mt-2">
                    <Checkbox
                      id="useDefaultTimeSpecific"
                      checked={useDefaultTime}
                      onCheckedChange={handleUseDefaultTimeChange}
                      data-testid="checkbox-use-default-time-specific"
                    />
                    <Label htmlFor="useDefaultTimeSpecific" className="text-sm">
                      Use Default Reminder Time ({formatDefaultTime()})
                    </Label>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="cadenceValue">Every</Label>
                    <Input
                      id="cadenceValue"
                      type="number"
                      value={formData.cadenceEveryValue}
                      onChange={(e) => handleChange('cadenceEveryValue', parseInt(e.target.value))}
                      min="1"
                      required={formData.scheduleType === 'cadence'}
                      data-testid="input-cadence-value"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cadenceUnit">Unit</Label>
                    <Select
                      value={formData.cadenceEveryUnit}
                      onValueChange={(value: 'days' | 'weeks' | 'months') => handleChange('cadenceEveryUnit', value)}
                    >
                      <SelectTrigger data-testid="select-cadence-unit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="days">Days</SelectItem>
                        <SelectItem value="weeks">Weeks</SelectItem>
                        <SelectItem value="months">Months</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="totalRepeats">Total Repeats</Label>
                    <Input
                      id="totalRepeats"
                      type="number"
                      value={formData.cadenceTotalRepeats}
                      onChange={(e) => handleChange('cadenceTotalRepeats', parseInt(e.target.value))}
                      min="1"
                      required={formData.scheduleType === 'cadence'}
                      data-testid="input-total-repeats"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="startTime">Start Time</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={formData.specificTime}
                    onChange={(e) => handleChange('specificTime', e.target.value)}
                    disabled={useDefaultTime}
                    className={`w-full sm:w-48 ${useDefaultTime ? 'bg-muted' : ''}`}
                    data-testid="input-start-time"
                  />
                  <div className="flex items-center space-x-2 mt-2">
                    <Checkbox
                      id="useDefaultTimeCadence"
                      checked={useDefaultTime}
                      onCheckedChange={handleUseDefaultTimeChange}
                      data-testid="checkbox-use-default-time-cadence"
                    />
                    <Label htmlFor="useDefaultTimeCadence" className="text-sm">
                      Use Default Reminder Time ({formatDefaultTime()})
                    </Label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 4: Notification Preferences */}
          <div>
            <h3 className="text-lg font-semibold mb-4">4. Notification Preferences</h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="notifyEmail"
                  checked={formData.notifyEmail}
                  onCheckedChange={(checked) => handleChange('notifyEmail', checked)}
                  data-testid="checkbox-notify-email"
                />
                <Label htmlFor="notifyEmail">Email notification</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="notifySms"
                  checked={formData.notifySms}
                  onCheckedChange={(checked) => handleChange('notifySms', checked)}
                  data-testid="checkbox-notify-sms"
                />
                <Label htmlFor="notifySms">SMS notification</Label>
              </div>
            </div>
          </div>

          {/* Step 5: Custom Reason */}
          <div>
            <h3 className="text-lg font-semibold mb-4">5. Reminder Context</h3>
            <div>
              <Label htmlFor="reasonOverride">Why is this reminder important?</Label>
              <Textarea
                id="reasonOverride"
                value={formData.reasonOverride}
                onChange={(e) => handleChange('reasonOverride', e.target.value)}
                placeholder={selectedContact?.importanceReason || "Key mentor from my last role - want to stay connected..."}
                rows={3}
                data-testid="textarea-reminder-reason"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isLoading}
              data-testid="button-cancel-reminder"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || !selectedContact}
              data-testid="button-save-reminder"
            >
              {isLoading ? "Creating..." : reminder ? "Update Reminder" : "Create Reminder"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
