import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, User, Mail, MessageSquare, Zap, Settings } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { toZonedTime, fromZonedTime, formatInTimeZone } from "date-fns-tz";

interface Contact {
  id: string;
  fullName: string;
  relationshipNature?: string;
  importanceReason?: string;
}

interface UserSettings {
  timezone: string;
  defaultNotifyEmail: boolean;
  defaultNotifySms: boolean;
  defaultReminderHour: number;
  aiTone: string;
  aiLength: string;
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
}

interface FastReminderFormProps {
  reminder?: Reminder | null;
  template?: Template | null;
  contacts: Contact[];
  onSubmit: (data: any) => void;
  onCancel: () => void;
  isLoading: boolean;
}

const reminderCategories = [
  "Prospect follow up",
  "Gentle nudge", 
  "News update",
  "Birthday",
  "Anniversary",
  "Offer help",
  "Ask for help",
  "Congratulations",
  "Travel",
  "Hiring",
  "Promotion",
  "Certifications",
  "Speaking gigs",
  "Family milestones",
  "Move or relocate",
  "Travel plans",
  "Religious/holiday",
  "Business event",
  "Social update",
  "Other"
];

export default function FastReminderForm({ reminder, template, contacts, onSubmit, onCancel, isLoading }: FastReminderFormProps) {
  const [mode, setMode] = useState<'fast' | 'advanced'>('fast');
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [customNotes, setCustomNotes] = useState("");
  const [schedulingMode, setSchedulingMode] = useState<'days' | 'date'>('days');
  const [daysFromNow, setDaysFromNow] = useState(7);
  const [specificDate, setSpecificDate] = useState("");
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifySms, setNotifySms] = useState(false);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [useDefaultTime, setUseDefaultTime] = useState(true);
  const [customTime, setCustomTime] = useState("09:00");

  // Fetch user settings
  const { data: settings } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
    retry: false,
  });

  // Pre-populate form when editing or using template
  useEffect(() => {
    if (reminder) {
      setSelectedContact(reminder.contact);
      setSearchTerm(reminder.contact.fullName);
      setNotifyEmail(reminder.notifyEmail);
      setNotifySms(reminder.notifySms);
      
      if (reminder.reasonOverride) {
        // Parse categories and custom notes
        const parts = reminder.reasonOverride.split(' • ');
        const categories = parts.filter(part => reminderCategories.includes(part));
        const customText = parts.filter(part => !reminderCategories.includes(part)).join(' • ');
        
        setSelectedCategories(categories);
        setCustomNotes(customText);
      }

      if (reminder.specificAt) {
        const date = new Date(reminder.specificAt);
        setSpecificDate(date.toISOString().split('T')[0]);
        setCustomTime(date.toTimeString().slice(0, 5));
        setSchedulingMode('date');
        setUseDefaultTime(false);
      }
    } else if (template) {
      // Pre-populate from template
      setMode(template.templateType);
      setSelectedCategories(template.categories);
      setCustomNotes(template.customNotes || "");
      setNotifyEmail(template.notifyEmail);
      setNotifySms(template.notifySms);
    }
  }, [reminder, template]);

  const filteredContacts = searchTerm
    ? contacts.filter(contact =>
        contact.fullName.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : contacts; // Show all contacts when no search term

  const formatDefaultTime = () => {
    if (!settings) return "9:00 AM";
    const hour = settings.defaultReminderHour;
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:00 ${period}`;
  };

  const handleCategoryToggle = (category: string) => {
    setSelectedCategories(prev => 
      prev.includes(category) 
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  const handleContactSelect = (contact: Contact) => {
    setSelectedContact(contact);
    setSearchTerm(contact.fullName);
    setShowDropdown(false);
  };

  const calculateReminderDate = () => {
    if (schedulingMode === 'date' && specificDate) {
      return new Date(specificDate);
    } else {
      const date = new Date();
      date.setDate(date.getDate() + daysFromNow);
      return date;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedContact || !settings) return;

    const reminderDate = calculateReminderDate();
    const time = useDefaultTime ? 
      `${(settings.defaultReminderHour || 9).toString().padStart(2, '0')}:00` : 
      customTime;
    
    // Create a proper timezone-aware datetime
    const [hours, minutes] = time.split(':');
    const userTimezone = settings.timezone || 'America/Los_Angeles';
    
    // Create date string in user's timezone format
    const dateStr = reminderDate.toISOString().split('T')[0]; // YYYY-MM-DD
    const timeStr = `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}:00`; // HH:MM:SS
    const dateTimeInUserTz = `${dateStr} ${timeStr}`;
    
    // Convert from user's timezone to UTC for storage
    const utcDateTime = fromZonedTime(dateTimeInUserTz, userTimezone);

    const reasonText = [
      ...selectedCategories,
      customNotes
    ].filter(Boolean).join(' • ');

    const submitData = {
      contactId: selectedContact.id,
      scheduleType: 'specific',
      specificAt: utcDateTime.toISOString(),
      reasonOverride: reasonText || undefined,
      notifyEmail,
      notifySms,
      saveAsTemplate,
      templateType: mode,
    };

    onSubmit(submitData);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 fade-in">
      {/* Mode Toggle */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="flex">
            <button
              onClick={() => setMode('fast')}
              className={`flex-1 p-6 text-center transition-all duration-200 ${
                mode === 'fast' 
                  ? 'bg-gradient-to-r from-blue-50 to-green-50 border-b-2 border-primary' 
                  : 'bg-gray-50 hover:bg-gray-100'
              }`}
              data-testid="button-fast-mode"
            >
              <Zap className={`w-6 h-6 mx-auto mb-2 ${mode === 'fast' ? 'text-primary' : 'text-gray-400'}`} />
              <div className={`font-semibold ${mode === 'fast' ? 'text-primary' : 'text-gray-600'}`}>
                FAST Remindrr™
              </div>
              <div className="text-sm text-gray-500 mt-1">Quick & simple</div>
            </button>
            <button
              onClick={() => setMode('advanced')}
              className={`flex-1 p-6 text-center transition-all duration-200 ${
                mode === 'advanced' 
                  ? 'bg-gradient-to-r from-blue-50 to-green-50 border-b-2 border-primary' 
                  : 'bg-gray-50 hover:bg-gray-100'
              }`}
              data-testid="button-advanced-mode"
            >
              <Settings className={`w-6 h-6 mx-auto mb-2 ${mode === 'advanced' ? 'text-primary' : 'text-gray-400'}`} />
              <div className={`font-semibold ${mode === 'advanced' ? 'text-primary' : 'text-gray-600'}`}>
                ADVANCED Remindrr™
              </div>
              <div className="text-sm text-gray-500 mt-1">Full control</div>
            </button>
          </div>
        </CardContent>
      </Card>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Contact Selection */}
        <Card className="hover-lift">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <User className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-semibold">Choose Contact</h3>
            </div>
            
            <div className="relative">
              <Input
                type="text"
                value={searchTerm}
                onFocus={() => setShowDropdown(true)}
                onBlur={() => {
                  // Delay hiding dropdown to allow contact selection
                  setTimeout(() => setShowDropdown(false), 200);
                }}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setShowDropdown(true);
                  if (!e.target.value) {
                    setSelectedContact(null);
                  }
                }}
                placeholder="Start typing a contact name..."
                className="text-lg py-3"
                data-testid="input-contact-search"
              />
              
              {/* Contact suggestions */}
              {showDropdown && !selectedContact && filteredContacts.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-auto">
                  {filteredContacts.slice(0, 10).map(contact => (
                    <button
                      key={contact.id}
                      type="button"
                      onClick={() => {
                        handleContactSelect(contact);
                        setShowDropdown(false);
                      }}
                      className="w-full text-left p-4 hover:bg-gray-50 transition-colors border-b last:border-b-0"
                      data-testid={`contact-option-${contact.id}`}
                    >
                      <div className="font-medium text-lg">{contact.fullName}</div>
                      {contact.relationshipNature && (
                        <div className="text-sm text-gray-500">{contact.relationshipNature}</div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            {/* Selected contact preview */}
            {selectedContact && (
              <div className="mt-4 p-4 bg-gradient-to-r from-blue-50 to-green-50 rounded-lg flex items-center space-x-3">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                  <span className="text-primary font-semibold text-lg">
                    {selectedContact.fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-lg" data-testid="selected-contact-name">{selectedContact.fullName}</p>
                  <p className="text-sm text-gray-600">
                    {selectedContact.relationshipNature || 'Contact'}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Scheduling */}
        <Card className="hover-lift">
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Time Section */}
              <div>
                <div className="flex items-center space-x-3 mb-4">
                  <Clock className="w-5 h-5 text-primary" />
                  <h3 className="text-lg font-semibold">Remindrr™ Time</h3>
                </div>
                
                <div className="space-y-3 ml-6">
                  <label className="flex items-center space-x-3 cursor-pointer h-10">
                    <input
                      type="radio"
                      name="timeMode"
                      checked={useDefaultTime}
                      onChange={() => setUseDefaultTime(true)}
                      className="text-primary"
                    />
                    <span className="font-medium text-sm">Default ({formatDefaultTime()})</span>
                  </label>
                  
                  <label className="flex items-center space-x-3 cursor-pointer h-10">
                    <input
                      type="radio"
                      name="timeMode"
                      checked={!useDefaultTime}
                      onChange={() => setUseDefaultTime(false)}
                      className="text-primary"
                    />
                    <div className="flex items-center space-x-3">
                      <span className="font-medium text-sm">Custom time</span>
                      {!useDefaultTime && (
                        <Input
                          type="time"
                          value={customTime}
                          onChange={(e) => setCustomTime(e.target.value)}
                          className="w-32 h-8 text-sm text-center"
                          data-testid="input-custom-time"
                        />
                      )}
                    </div>
                  </label>
                </div>
              </div>

              {/* Date Section */}
              <div>
                <div className="flex items-center space-x-3 mb-4">
                  <Calendar className="w-5 h-5 text-primary" />
                  <h3 className="text-lg font-semibold">Remindrr™ Date</h3>
                </div>
                
                <div className="space-y-3 ml-6">
                  <label className="flex items-center space-x-3 cursor-pointer h-10">
                    <input
                      type="radio"
                      name="schedulingMode"
                      value="days"
                      checked={schedulingMode === 'days'}
                      onChange={(e) => setSchedulingMode(e.target.value as 'days' | 'date')}
                      className="text-primary"
                    />
                    <div className="flex-1 flex items-center space-x-3">
                      <div className="font-medium text-sm"># of days from now</div>
                      {schedulingMode === 'days' && (
                        <>
                          <Input
                            type="number"
                            value={daysFromNow}
                            onChange={(e) => setDaysFromNow(parseInt(e.target.value) || 1)}
                            min="1"
                            max="365"
                            className="w-16 h-8 text-sm text-center [&::-webkit-outer-spin-button]:opacity-100 [&::-webkit-inner-spin-button]:opacity-100 [&::-webkit-outer-spin-button]:appearance-auto [&::-webkit-inner-spin-button]:appearance-auto"
                            style={{ backgroundColor: '#F9FAFB' }}
                            data-testid="input-days-from-now"
                          />
                          <span className="text-sm text-gray-500">days</span>
                        </>
                      )}
                    </div>
                  </label>
                  
                  <label className="flex items-center space-x-3 cursor-pointer h-10">
                    <input
                      type="radio"
                      name="schedulingMode"
                      value="date"
                      checked={schedulingMode === 'date'}
                      onChange={(e) => setSchedulingMode(e.target.value as 'days' | 'date')}
                      className="text-primary"
                    />
                    <div className="flex-1 flex items-center space-x-3">
                      <div className="font-medium text-sm">Specific date</div>
                      {schedulingMode === 'date' && (
                        <Input
                          type="date"
                          value={specificDate}
                          onChange={(e) => setSpecificDate(e.target.value)}
                          className="w-40 h-8 text-sm text-center"
                          data-testid="input-specific-date"
                        />
                      )}
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Reminder Categories */}
        <Card className="hover-lift">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <MessageSquare className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-semibold">Why are you following up?</h3>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 mb-4">
              {reminderCategories.map(category => (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleCategoryToggle(category)}
                  className={`p-3 text-sm rounded-lg border transition-all duration-200 text-left ${
                    selectedCategories.includes(category)
                      ? 'bg-primary text-white border-primary shadow-md'
                      : 'bg-gray-50 hover:bg-gray-100 border-gray-200'
                  }`}
                  data-testid={`category-${category.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  {category}
                </button>
              ))}
            </div>
            
            <div>
              <Label htmlFor="customNotes" className="text-sm font-medium">
                Additional context (optional)
              </Label>
              <Textarea
                id="customNotes"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Add any specific details you want to remember..."
                rows={3}
                className="mt-2"
                data-testid="textarea-custom-notes"
              />
            </div>
          </CardContent>
        </Card>

        {/* Notification Preferences */}
        <Card className="hover-lift">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <Mail className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-semibold">How to notify you</h3>
            </div>
            
            <div className="flex space-x-6 ml-6">
              <label className="flex items-center space-x-3 cursor-pointer">
                <Checkbox
                  id="notifyEmail"
                  checked={notifyEmail}
                  onCheckedChange={(checked) => setNotifyEmail(checked === true)}
                  data-testid="checkbox-notify-email"
                />
                <span className="font-medium text-sm">Email</span>
              </label>
              
              <label className="flex items-center space-x-3 cursor-pointer">
                <Checkbox
                  id="notifySms"
                  checked={notifySms}
                  onCheckedChange={(checked) => setNotifySms(checked === true)}
                  data-testid="checkbox-notify-sms"
                />
                <span className="font-medium text-sm">SMS</span>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Save as Template Option - Only show when creating new reminders */}
        {!reminder && (
          <Card className="hover-lift">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3">
                <Checkbox
                  id="saveAsTemplate"
                  checked={saveAsTemplate}
                  onCheckedChange={(checked) => setSaveAsTemplate(checked === true)}
                  data-testid="checkbox-save-as-template"
                />
                <div>
                  <label htmlFor="saveAsTemplate" className="font-medium cursor-pointer">
                    Save this Remindrr™ as a template
                  </label>
                  <p className="text-sm text-muted-foreground mt-1">
                    {template 
                      ? "Save this modified configuration as a new template for future use"
                      : "Save this configuration for future use so you can quickly create similar reminders"
                    }
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex justify-between items-center pt-6">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isLoading}
            className="px-8"
            data-testid="button-cancel"
          >
            Cancel
          </Button>
          
          <Button
            type="submit"
            disabled={isLoading || !selectedContact}
            className="px-8 py-3 text-lg bg-gradient-to-r from-blue-600 to-green-600 hover:from-blue-700 hover:to-green-700"
            data-testid="button-create-reminder"
          >
            {isLoading ? (reminder ? "Updating..." : "Creating...") : (reminder ? "Update Remindrr™" : "Create Remindrr™")}
          </Button>
        </div>
      </form>
    </div>
  );
}