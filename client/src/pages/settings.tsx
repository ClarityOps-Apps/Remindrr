import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError } from "@/lib/authUtils";
import { useOnboarding } from "@/hooks/use-onboarding";

interface UserSettings {
  timezone: string;
  defaultNotifyEmail: boolean;
  defaultNotifySms: boolean;
  defaultReminderHour: number;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  aiTone: 'friendly' | 'professional';
  aiLength: 'short' | 'medium';
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
}

interface User {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  profileImageUrl?: string;
}

export default function Settings() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const { startTour } = useOnboarding();

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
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
  }, [isAuthenticated, isLoading, toast]);

  const { data: settings, isLoading: settingsLoading } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
    retry: false,
  });

  // Quiet hours state derived from settings
  const quietStart = settings?.quietHoursStart || "21:00";
  const quietEnd = settings?.quietHoursEnd || "07:00";

  const updateSettingsMutation = useMutation({
    mutationFn: async (settingsData: Partial<UserSettings>) => {
      await apiRequest("PATCH", "/api/settings", settingsData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Success",
        description: "Settings updated successfully",
      });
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
        description: "Failed to update settings",
        variant: "destructive",
      });
    },
  });

  const testNotificationMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/settings/test-notification");
      return response;
    },
    onSuccess: (data: any) => {
      console.log("Test notification results:", data);
      
      if (data.results) {
        const { email, sms } = data.results;
        let message = "Test notification completed:\n";
        
        if (email.success) {
          message += "✓ Email sent successfully\n";
        } else {
          message += `✗ Email failed: ${email.error}\n`;
        }
        
        if (sms.success) {
          message += "✓ SMS sent successfully";
        } else {
          message += `✗ SMS failed: ${sms.error}`;
        }
        
        toast({
          title: email.success || sms.success ? "Test Partially Successful" : "Test Failed", 
          description: message,
          variant: email.success || sms.success ? "default" : "destructive",
        });
      } else {
        toast({
          title: "Success",
          description: "Test notification sent successfully",
        });
      }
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
      console.error("Test notification error:", error);
      toast({
        title: "Error",
        description: `Failed to send test notification: ${error.message || 'Unknown error'}`,
        variant: "destructive",
      });
    },
  });

  const handleSaveSettings = () => {
    if (!settings) return;
    
    updateSettingsMutation.mutate(settings);
  };

  const handleExportData = () => {
    toast({
      title: "Export Started",
      description: "Your data export will be emailed to you shortly",
    });
  };

  const handleDeleteAccount = () => {
    if (confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
      toast({
        title: "Account Deletion",
        description: "Please contact support to delete your account",
        variant: "destructive",
      });
    }
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    if (!firstName && !lastName) return "U";
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase();
  };

  if (isLoading || settingsLoading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="h-8 w-32 bg-muted animate-pulse rounded mb-2"></div>
          <div className="h-5 w-64 bg-muted animate-pulse rounded"></div>
        </div>
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <div className="h-6 w-24 bg-muted animate-pulse rounded"></div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="h-10 bg-muted animate-pulse rounded"></div>
                <div className="h-10 bg-muted animate-pulse rounded"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="text-muted-foreground">Customize your ReachBack experience</p>
      </div>

      {/* Profile Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  type="text"
                  value={settings?.firstName || ""}
                  onChange={(e) => settings && queryClient.setQueryData(["/api/settings"], { ...settings, firstName: e.target.value })}
                  placeholder="Enter your first name"
                  data-testid="input-first-name"
                />
              </div>
              <div>
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  type="text"
                  value={settings?.lastName || ""}
                  onChange={(e) => settings && queryClient.setQueryData(["/api/settings"], { ...settings, lastName: e.target.value })}
                  placeholder="Enter your last name"
                  data-testid="input-last-name"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={user?.email || ""}
                  disabled
                  className="bg-muted"
                  data-testid="input-email"
                />
                <p className="text-xs text-muted-foreground mt-1">Email cannot be changed</p>
              </div>
              <div>
                <Label htmlFor="phoneNumber">Mobile Phone</Label>
                <Input
                  id="phoneNumber"
                  type="tel"
                  value={settings?.phoneNumber || ""}
                  onChange={(e) => settings && queryClient.setQueryData(["/api/settings"], { ...settings, phoneNumber: e.target.value })}
                  placeholder="+1-555-123-4567"
                  data-testid="input-phone-number"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="timezone">Timezone</Label>
              <Select
                value={settings?.timezone || "America/Los_Angeles"}
                onValueChange={(value) => settings && queryClient.setQueryData(["/api/settings"], { ...settings, timezone: value })}
              >
                <SelectTrigger className="w-full sm:w-64" data-testid="select-timezone">
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {/* North America */}
                  <div className="font-semibold px-2 py-1 text-sm text-muted-foreground border-b">North America</div>
                  <SelectItem value="America/Los_Angeles">Los Angeles (PST/PDT)</SelectItem>
                  <SelectItem value="America/Denver">Denver (MST/MDT)</SelectItem>
                  <SelectItem value="America/Chicago">Chicago (CST/CDT)</SelectItem>
                  <SelectItem value="America/New_York">New York (EST/EDT)</SelectItem>
                  <SelectItem value="America/Halifax">Halifax (AST/ADT)</SelectItem>
                  <SelectItem value="America/Vancouver">Vancouver (PST/PDT)</SelectItem>
                  <SelectItem value="America/Toronto">Toronto (EST/EDT)</SelectItem>
                  <SelectItem value="America/Phoenix">Phoenix (MST)</SelectItem>
                  <SelectItem value="America/Anchorage">Anchorage (AKST/AKDT)</SelectItem>
                  <SelectItem value="Pacific/Honolulu">Honolulu (HST)</SelectItem>
                  
                  {/* Europe */}
                  <div className="font-semibold px-2 py-1 text-sm text-muted-foreground border-b mt-2">Europe</div>
                  <SelectItem value="Europe/London">London (GMT/BST)</SelectItem>
                  <SelectItem value="Europe/Paris">Paris (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Berlin">Berlin (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Rome">Rome (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Madrid">Madrid (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Amsterdam">Amsterdam (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Brussels">Brussels (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Zurich">Zurich (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Vienna">Vienna (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Stockholm">Stockholm (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Helsinki">Helsinki (EET/EEST)</SelectItem>
                  <SelectItem value="Europe/Moscow">Moscow (MSK)</SelectItem>
                  
                  {/* Asia */}
                  <div className="font-semibold px-2 py-1 text-sm text-muted-foreground border-b mt-2">Asia</div>
                  <SelectItem value="Asia/Tokyo">Tokyo (JST)</SelectItem>
                  <SelectItem value="Asia/Seoul">Seoul (KST)</SelectItem>
                  <SelectItem value="Asia/Shanghai">Shanghai (CST)</SelectItem>
                  <SelectItem value="Asia/Hong_Kong">Hong Kong (HKT)</SelectItem>
                  <SelectItem value="Asia/Singapore">Singapore (SGT)</SelectItem>
                  <SelectItem value="Asia/Bangkok">Bangkok (ICT)</SelectItem>
                  <SelectItem value="Asia/Kolkata">Mumbai/Delhi (IST)</SelectItem>
                  <SelectItem value="Asia/Dubai">Dubai (GST)</SelectItem>
                  <SelectItem value="Asia/Istanbul">Istanbul (TRT)</SelectItem>
                  <SelectItem value="Asia/Jerusalem">Jerusalem (IST)</SelectItem>
                  
                  {/* Australia & Oceania */}
                  <div className="font-semibold px-2 py-1 text-sm text-muted-foreground border-b mt-2">Australia & Oceania</div>
                  <SelectItem value="Australia/Sydney">Sydney (AEST/AEDT)</SelectItem>
                  <SelectItem value="Australia/Melbourne">Melbourne (AEST/AEDT)</SelectItem>
                  <SelectItem value="Australia/Brisbane">Brisbane (AEST)</SelectItem>
                  <SelectItem value="Australia/Perth">Perth (AWST)</SelectItem>
                  <SelectItem value="Australia/Adelaide">Adelaide (ACST/ACDT)</SelectItem>
                  <SelectItem value="Pacific/Auckland">Auckland (NZST/NZDT)</SelectItem>
                  
                  {/* South America */}
                  <div className="font-semibold px-2 py-1 text-sm text-muted-foreground border-b mt-2">South America</div>
                  <SelectItem value="America/Sao_Paulo">São Paulo (BRT)</SelectItem>
                  <SelectItem value="America/Argentina/Buenos_Aires">Buenos Aires (ART)</SelectItem>
                  <SelectItem value="America/Lima">Lima (PET)</SelectItem>
                  <SelectItem value="America/Bogota">Bogotá (COT)</SelectItem>
                  <SelectItem value="America/Santiago">Santiago (CLT/CLST)</SelectItem>
                  
                  {/* Africa */}
                  <div className="font-semibold px-2 py-1 text-sm text-muted-foreground border-b mt-2">Africa</div>
                  <SelectItem value="Africa/Cairo">Cairo (EET)</SelectItem>
                  <SelectItem value="Africa/Johannesburg">Johannesburg (SAST)</SelectItem>
                  <SelectItem value="Africa/Lagos">Lagos (WAT)</SelectItem>
                  <SelectItem value="Africa/Nairobi">Nairobi (EAT)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">All reminder times will be scheduled in your selected timezone</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notification Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <Label htmlFor="defaultReminderTime">Default Reminder Time</Label>
              <Input
                id="defaultReminderTime"
                type="time"
                value={`${(settings?.defaultReminderHour || 9).toString().padStart(2, '0')}:00`}
                onChange={(e) => {
                  const hour = parseInt(e.target.value.split(':')[0]);
                  settings && queryClient.setQueryData(["/api/settings"], { ...settings, defaultReminderHour: hour });
                }}
                className="w-full sm:w-48"
                data-testid="input-reminder-time"
              />
            </div>
            
            <div>
              <h4 className="font-medium mb-3">Notification Channels</h4>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="emailNotifications"
                    checked={settings?.defaultNotifyEmail || false}
                    onCheckedChange={(checked) =>
                      settings && queryClient.setQueryData(["/api/settings"], { ...settings, defaultNotifyEmail: checked })
                    }
                    data-testid="checkbox-email-notifications"
                  />
                  <Label htmlFor="emailNotifications">Email notifications</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="smsNotifications"
                    checked={settings?.defaultNotifySms || false}
                    onCheckedChange={(checked) =>
                      settings && queryClient.setQueryData(["/api/settings"], { ...settings, defaultNotifySms: checked })
                    }
                    data-testid="checkbox-sms-notifications"
                  />
                  <Label htmlFor="smsNotifications">SMS notifications</Label>
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-medium mb-3">Quiet Hours</h4>
              <p className="text-sm text-muted-foreground mb-3">No notifications will be sent during these hours</p>
              <div className="grid grid-cols-2 gap-4 sm:w-96">
                <div>
                  <Label htmlFor="quietStart">Start</Label>
                  <Input
                    id="quietStart"
                    type="time"
                    value={quietStart}
                    onChange={(e) => settings && queryClient.setQueryData(["/api/settings"], { ...settings, quietHoursStart: e.target.value })}
                    data-testid="input-quiet-start"
                  />
                </div>
                <div>
                  <Label htmlFor="quietEnd">End</Label>
                  <Input
                    id="quietEnd"
                    type="time"
                    value={quietEnd}
                    onChange={(e) => settings && queryClient.setQueryData(["/api/settings"], { ...settings, quietHoursEnd: e.target.value })}
                    data-testid="input-quiet-end"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-border">
              <div className="space-y-3">
                <div>
                  <h4 className="font-medium mb-2">Test Notifications</h4>
                  <p className="text-sm text-muted-foreground mb-3">
                    Send a test notification immediately to verify your notification settings are working correctly.
                  </p>
                </div>
                <Button
                  onClick={() => testNotificationMutation.mutate()}
                  disabled={testNotificationMutation.isPending}
                  data-testid="button-test-notification"
                  className="w-full sm:w-auto"
                >
                  <i className="fas fa-paper-plane mr-2"></i>
                  {testNotificationMutation.isPending ? "Sending Test..." : "Send Test Notification"}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI Settings */}
      <Card>
        <CardHeader>
          <CardTitle>AI Preferences</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="aiTone">Tone</Label>
                <Select
                  value={settings?.aiTone || 'friendly'}
                  onValueChange={(value: 'friendly' | 'professional') =>
                    settings && queryClient.setQueryData(["/api/settings"], { ...settings, aiTone: value })
                  }
                >
                  <SelectTrigger data-testid="select-ai-tone">
                    <SelectValue placeholder="Select tone" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="friendly">Friendly</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="aiLength">Message Length</Label>
                <Select
                  value={settings?.aiLength || 'short'}
                  onValueChange={(value: 'short' | 'medium') =>
                    settings && queryClient.setQueryData(["/api/settings"], { ...settings, aiLength: value })
                  }
                >
                  <SelectTrigger data-testid="select-ai-length">
                    <SelectValue placeholder="Select length" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="short">Short</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Help & Support */}
      <Card>
        <CardHeader>
          <CardTitle>Help & Support</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <p className="font-medium text-sm">Take the App Tour</p>
                <p className="text-xs text-muted-foreground">Learn how to use Remindrr with a guided walkthrough</p>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  console.log('🔥 Start Tour button clicked in Settings!');
                  startTour();
                }}
                className="flex items-center space-x-2"
                data-testid="button-start-tour"
              >
                <i className="fas fa-play-circle"></i>
                <span>Start Tour</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data & Privacy */}
      <Card>
        <CardHeader>
          <CardTitle>Data & Privacy</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <p className="font-medium text-sm">Contact Data Encryption</p>
                <p className="text-xs text-muted-foreground">Notes and sensitive information are encrypted at rest</p>
              </div>
              <div className="flex items-center text-green-600">
                <i className="fas fa-shield-alt mr-2"></i>
                <span className="text-sm font-medium">Enabled</span>
              </div>
            </div>
            
            <div className="space-y-2">
              <Button
                variant="outline"
                onClick={handleExportData}
                className="w-full sm:w-auto"
                data-testid="button-export-data"
              >
                <i className="fas fa-download mr-2"></i>Export My Data
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteAccount}
                className="w-full sm:w-auto ml-0 sm:ml-3"
                data-testid="button-delete-account"
              >
                <i className="fas fa-trash mr-2"></i>Delete Account
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Settings */}
      <div className="flex justify-end">
        <Button
          onClick={handleSaveSettings}
          disabled={updateSettingsMutation.isPending}
          className="px-6"
          data-testid="button-save-settings"
        >
          {updateSettingsMutation.isPending ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}
