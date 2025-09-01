# PRD: Remindrr™ Navigation & Template System (Final)

## Overview
Redesign the Reminders section with hierarchical navigation and intelligent template management to improve user workflow and enable reminder reusability.

## Problem Statement
- Current flat reminder navigation lacks organization
- Users cannot save and reuse reminder patterns
- No clear separation between active reminders and creation workflow
- Missing template functionality for common reminder types

## Goals
1. **Organize reminder workflows** with clear navigation hierarchy
2. **Enable reminder reusability** through intelligent template system
3. **Maintain seamless UX** with minimal friction and no interruptions
4. **Leverage AI** for smart template naming and management

## User Stories

### Primary Workflows
**As a user, I want to:**
- Browse active reminders separately from creating new ones
- Save reminder patterns as templates for future reuse
- Create new reminders using existing templates OR from scratch
- Have templates automatically created from my reminders
- Use both Fast and Advanced creation modes regardless of template usage

### Navigation Stories
- Click "Reminders" to expand sub-navigation (no page navigation)
- Access Active, Create, and Templates sections independently
- Use collapsible sidebar navigation for better organization

### Template Stories
- Create reminders that automatically become templates (with AI naming)
- Browse unified template library (Fast and Advanced templates together)
- Use templates to quickly create new reminders with pre-filled data
- Edit template names and configurations after creation
- Create one-off reminders without template saving

## Solution Design

### Navigation Structure
```
Reminders (collapsible accordion - no navigation)
├── Active (/reminders/active)
├── Create (/reminders/create) 
└── Templates (/reminders/templates)
```

### User Flows

**1. Creating a Fresh Reminder**
1. Navigate to `/reminders/create`
2. Choose Fast/Advanced mode with blank form
3. Build reminder from scratch
4. Submit → goes to `/reminders/active`
5. AI automatically creates template → silently saves to `/reminders/templates`

**2. Using a Template**
1. Navigate to `/reminders/templates`
2. Browse unified template library (Fast + Advanced together)
3. Click "Use Template" → redirects to `/reminders/create?template=123`
4. Form pre-populated with template data (maintains original Fast/Advanced mode)
5. Add scheduling information and submit

**3. Managing Templates**
1. Navigate to `/reminders/templates`
2. View all saved templates with AI-generated names and [FAST]/[ADV] indicators
3. Edit template names and configurations
4. Create new templates from scratch
5. Delete unused templates

### Technical Architecture

**Database Schema Updates**
```sql
-- New templates table
CREATE TABLE templates (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  name VARCHAR(255), -- AI-generated
  template_type VARCHAR(20), -- 'fast' or 'advanced'
  contact_pattern JSONB, -- Contact selection criteria
  categories TEXT[], -- Selected reminder categories
  custom_notes TEXT, -- Template notes
  notify_email BOOLEAN,
  notify_sms BOOLEAN,
  advanced_config JSONB, -- Advanced mode specific settings
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

**URL Structure**
- `/reminders/create` - Fresh creation (blank form)
- `/reminders/create?template=123` - Template-based creation (pre-populated)
- Form adapts behavior based on template presence

**API Endpoints**
- `GET /api/templates` - List user templates (unified Fast + Advanced)
- `POST /api/templates` - Create new template
- `PUT /api/templates/:id` - Update template
- `DELETE /api/templates/:id` - Delete template
- `GET /api/templates/:id` - Get template for pre-population
- `POST /api/reminders/from-template/:id` - Create reminder from template

**AI Integration**
- OpenAI API call after reminder creation
- Analyze reminder content for smart naming
- Generate descriptive template names based on pattern recognition
- Consider Fast vs Advanced mode in naming

### Component Updates

**Sidebar Navigation**
- Add collapsible accordion for Reminders section
- No navigation on main "Reminders" click (only expand/collapse)
- Style indented sub-navigation items

**Pages**
- `/reminders/active` - Existing reminder management (migrated content)
- `/reminders/create` - Universal creation page supporting:
  - Fresh creation (blank Fast/Advanced form)
  - Template-based creation (pre-populated Fast/Advanced form)
- `/reminders/templates` - Unified template management with visual indicators

**Template Interface**
- Unified template cards with [FAST]/[ADV] badges
- Template preview showing categories, notifications, complexity
- "Use Template" and "Edit Template" actions
- Template creation from scratch option

## Success Metrics
- **Navigation**: Users can find desired sections < 2 clicks
- **Template Usage**: 40%+ of reminders created from templates within 30 days
- **AI Naming**: 80%+ template names require no editing
- **Workflow Speed**: Template-based reminder creation < 30 seconds
- **Mode Adoption**: Both Fast and Advanced templates actively used

## Implementation Phases

**Phase 1: Navigation Foundation**
- Update sidebar with collapsible Reminders accordion
- Create new page structure and routing
- Migrate existing content to `/reminders/active`

**Phase 2: Template Infrastructure**
- Database schema updates with template_type field
- Template CRUD API endpoints
- Unified template management UI with mode indicators

**Phase 3: Universal Creation Page**
- Support fresh creation and template pre-population
- Query parameter handling for template usage
- Maintain Fast/Advanced toggle functionality

**Phase 4: AI Integration**
- OpenAI template naming service
- Auto-save template functionality
- Mode-aware smart template suggestions

**Phase 5: Polish & Optimization**
- UI/UX refinements
- Performance optimization
- User testing and feedback integration

## Technical Requirements
- Maintain existing Fast/Advanced reminder form functionality
- Support both template-based and fresh creation workflows
- Ensure seamless routing and state management between templates and creation
- Implement proper error handling for AI naming
- Support template data validation and sanitization
- Preserve original creation mode context in templates

Ready to begin implementation!