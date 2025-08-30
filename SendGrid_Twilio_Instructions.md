# SendGrid & Twilio Setup Instructions

## Current Status

The test notification revealed the following issues with your notification setup:

**Email Problem:** 🔴 SendGrid "Unauthorized" error - API key issue  
**SMS Problem:** 🔴 No Twilio credentials configured

## SendGrid Email Setup

### Issue Found
Your SendGrid API key is returning a "401 Unauthorized" error, which means:
- The API key is invalid or expired
- The API key doesn't have proper send permissions
- The API key isn't properly configured in environment variables

### Solution Steps

1. **Verify your SendGrid API key:**
   - Log into your SendGrid account
   - Go to Settings > API Keys
   - Check if your current API key is still active
   - Ensure it has "Mail Send" permissions

2. **Create a new API key if needed:**
   - Click "Create API Key"
   - Choose "Restricted Access"
   - Enable "Mail Send" permission
   - Copy the new API key

3. **Update your environment variable:**
   - Make sure `SENDGRID_API_KEY` is set to your valid API key
   - The key should start with "SG."

## Twilio SMS Setup (Optional)

### Current Status
SMS notifications are disabled because Twilio credentials are not configured.

### Required Environment Variables
You need to set up these three environment variables:

- `TWILIO_ACCOUNT_SID` - Your Twilio Account SID
- `TWILIO_AUTH_TOKEN` - Your Twilio Auth Token  
- `TWILIO_PHONE_NUMBER` - Your Twilio phone number (format: +1234567890)

### Setup Steps

1. **Create a Twilio account:**
   - Go to https://www.twilio.com
   - Sign up for an account
   - Complete phone number verification

2. **Get your credentials:**
   - From your Twilio Console dashboard
   - Copy your "Account SID" and "Auth Token"

3. **Get a phone number:**
   - In Twilio Console, go to Phone Numbers > Manage > Buy a number
   - Purchase a phone number for sending SMS
   - Note the number in E.164 format (+1234567890)

4. **Configure environment variables:**
   - Set `TWILIO_ACCOUNT_SID` to your Account SID
   - Set `TWILIO_AUTH_TOKEN` to your Auth Token
   - Set `TWILIO_PHONE_NUMBER` to your purchased phone number

## Testing Your Setup

After configuring the credentials:

1. Go to Settings in your ReachBack app
2. Click "Send Test Notification" 
3. Check the detailed results to confirm both email and SMS work

The test will now show you exactly what worked and what didn't, with specific error messages if there are still issues.

## Notes

- Email notifications require only SendGrid setup
- SMS notifications require only Twilio setup  
- You can use one or both services
- Test notifications work immediately without scheduling
- The app will show detailed success/failure results for debugging