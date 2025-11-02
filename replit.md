# Overview

Remindrr™ is a relationship management web application designed to help users maintain meaningful connections through intelligent reminders and AI-powered suggestions. The app combines contact management, scheduled reminders, and AI assistance to ensure users never lose touch with important people in their lives.

The application follows a modern full-stack architecture with a React frontend, Express.js backend, PostgreSQL database with Drizzle ORM, and includes features like authentication, contact management, reminder scheduling, AI-powered conversation suggestions, comprehensive admin management, and the complete Content Scout B2B outreach automation system with AI-powered performance optimization.

**Content Scout Status**: All 7 phases complete - Full outreach automation pipeline with Brevo-exclusive delivery, real-time engagement tracking, and AI-powered optimization feedback loop.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Library**: Shadcn/ui components with Radix UI primitives and Tailwind CSS for styling
- **State Management**: TanStack Query (React Query) for server state management
- **Routing**: Wouter for client-side routing
- **Forms**: React Hook Form with Zod validation
- **Component Structure**: Organized into pages, components (ui, layout, feature-specific), and hooks

## Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Authentication**: Replit Auth with OpenID Connect integration
- **Session Management**: Express sessions with PostgreSQL session store
- **Job Queue**: BullMQ with Redis for background job processing
- **API Design**: RESTful endpoints with structured error handling and logging

## Database Schema
- **Users**: Profile information, preferences, and authentication data
- **Contacts**: Rich contact profiles with encrypted notes, tags, and relationship context
- **Reminders**: Flexible scheduling with specific dates or recurring cadences
- **Reminder Occurrences**: Individual instances of reminders for execution tracking
- **Interactions**: Activity tracking for user actions and system events
- **Deliveries**: Notification delivery tracking and status
- **Content Suggestions**: AI-researched articles for prospect outreach (Content Scout)
- **Evaluated Content**: AI-analyzed articles with strategic value scores (Content Scout)
- **Message Drafts**: Generated outreach messages with approval workflow (Content Scout)
- **Content Deliveries**: Brevo-native message delivery tracking with external IDs (Content Scout)
- **Engagement Logs**: Real-time tracking for all engagement events via Brevo webhooks (Content Scout Phase 7)
- **Message Analytics**: Aggregated performance metrics with AI recommendations (Content Scout Phase 7)

## Authentication & Authorization
- **Provider**: Replit Auth using OpenID Connect
- **Session Management**: Server-side sessions with PostgreSQL storage
- **Security**: HTTPS assumption, input validation, output escaping, and PII encryption
- **Admin Access Control**: Role-based permissions restricting admin dashboard to super admin (ID: 47071867) in production, available to all users in development

## Background Jobs & Notifications
- **Queue System**: BullMQ for reliable job processing with retry logic
- **Notification Channels**: Email (SendGrid) and SMS (Twilio) delivery
- **Scheduling**: Cron-based dispatcher for due reminder processing
- **Job Types**: Reminder generation, notification dispatch, and occurrence management

## AI Integration
- **Provider**: OpenAI API for generating conversation suggestions
- **Features**: Context-aware suggestions based on contact information and relationship history
- **Output**: Structured suggestions including conversation topics and draft messages

## Admin Management System
- **Dashboard**: Comprehensive admin interface with user analytics and management tools
- **User Directory**: Searchable, paginated list of all users with detailed profile information
- **Statistics**: Real-time metrics including total users, monthly growth, and SMS consent rates
- **User Details**: Individual user profiles showing account information, consent status, and activity history
- **Access Control**: Restricted to authorized super admin in production (garrett@clarityops.co, ID: 47071867)

# External Dependencies

## Core Infrastructure
- **Database**: PostgreSQL (configured for Neon serverless)
- **Cache/Queue**: Redis for BullMQ job processing
- **Build Tools**: Vite for frontend bundling, ESBuild for backend compilation

## Authentication
- **Replit Auth**: OpenID Connect provider for user authentication
- **Session Storage**: PostgreSQL-based session management

## Notification Services
- **Brevo (Sendinblue)**: EXCLUSIVE provider for both email and SMS delivery (Content Scout)
  - Transactional email via API
  - SMS delivery via API
  - Real-time webhook integration for engagement tracking
  - Native CRM integration

## AI Services
- **OpenAI**: GPT API for conversation suggestions, content evaluation, message generation, and performance optimization
- **Tavily**: AI-powered web research for prospect content discovery (Content Scout)

## UI & Styling
- **Shadcn/ui**: Component library built on Radix UI primitives
- **Tailwind CSS**: Utility-first CSS framework
- **Radix UI**: Headless component primitives for accessibility

## Development Tools
- **TypeScript**: Type safety across frontend and backend
- **Drizzle Kit**: Database migrations and schema management
- **TanStack Query**: Server state management and caching
- **React Hook Form**: Form validation and handling
- **Zod**: Runtime type validation and schema definition