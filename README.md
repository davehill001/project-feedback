# AI Agent Platform MVP

A plug-and-play solution for Marketing Managers in small-to-medium businesses (SMBs) to create marketing content with dynamic feedback retention, addressing the inefficiency of repetitive AI retraining.

## Current Status: Phase 4 Complete ✅

This project is implementing the AI Agent Platform MVP in phases. Currently, **Phase 4** is complete with the following features:

### ✅ Phase 1: Setup and Initialization (Complete)
- [x] Firebase SDK integration (Authentication, Firestore, Cloud Functions)
- [x] OpenRouter API integration for AI content generation
- [x] React 18 + TypeScript + Vite setup
- [x] shadcn/ui components for modern UI
- [x] TanStack Query for data fetching
- [x] React Hook Form + Zod for form validation
- [x] Basic authentication flow
- [x] Firestore collections and utilities
- [x] TypeScript types and interfaces

### ✅ Phase 2: User Onboarding for Agents (Complete)
- [x] Conversational onboarding flow with business context
- [x] Marketing rules configuration (tone, spelling, style)
- [x] Agent creation and role definition
- [x] Firestore data persistence
- [x] Form validation and error handling

### ✅ Phase 3: Task Submission Interface (Complete)
- [x] Horizontal agent selection tabs with shadcn/ui
- [x] Task submission form with input validation (10-200 chars)
- [x] AI content generation using OpenRouter (meta-llama/llama-3-70b-instruct)
- [x] Rule hierarchy application (task > agent > function > company)
- [x] Retry logic for API timeouts (3 attempts)
- [x] Real-time artifact creation and preview
- [x] TanStack Query for async operations
- [x] Error handling and user feedback
- [x] Content download and copy functionality
- [x] Status tracking and visual indicators

### ✅ Phase 4: Conversational Feedback Interface (Complete)
- [x] Interactive feedback chat interface with shadcn/ui
- [x] AI-powered feedback parsing using OpenRouter (openai/gpt-4o-mini)
- [x] Automatic rule extraction and confidence scoring
- [x] Clarification prompts for vague feedback
- [x] Conflict resolution for rule conflicts
- [x] Real-time rule application and storage
- [x] Content regeneration with updated rules
- [x] Visual rule display with confidence indicators
- [x] Auto-scrolling chat interface
- [x] Rule hierarchy management (task/agent/function/company)

### 🔄 Upcoming Phases
- **Phase 5**: Artifact Organization and Dashboard
- **Phase 6**: Error Handling and QA

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS
- **UI Components**: shadcn/ui, Radix UI
- **State Management**: TanStack Query, React Hook Form
- **Backend**: Firebase (Authentication, Firestore, Cloud Functions)
- **AI Integration**: OpenRouter API (meta-llama/llama-3-70b-instruct for content, openai/gpt-4o-mini for feedback parsing)
- **Validation**: Zod
- **Routing**: React Router DOM

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Firebase project
- OpenRouter API key

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd project-feedback
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp env.example .env.local
```

Edit `.env.local` and add your Firebase and OpenRouter configuration:
```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=your_app_id

# OpenRouter API Configuration
VITE_OPENROUTER_API_KEY=your_openrouter_api_key_here
```

4. Set up Firebase:
   - Create a Firebase project
   - Enable Authentication (Email/Password)
   - Enable Firestore Database
   - Add your Firebase config to the environment variables
   - Create test users manually in Firebase Console (for MVP)

5. Start the development server:
```bash
npm run dev
```

The application will be available at `http://localhost:5173`

## Project Structure

```
src/
├── lib/                    # Core utilities
│   ├── firebase.ts        # Firebase configuration
│   ├── firestore.ts       # Firestore CRUD operations
│   ├── openrouter.ts      # OpenRouter API utilities
│   ├── auth.tsx           # Authentication context
│   └── types.ts           # TypeScript interfaces
├── pages/                 # Page components
│   ├── Index.tsx          # Landing page with auth redirect
│   ├── Login.tsx          # Authentication page
│   ├── Create.tsx         # Main dashboard with task submission
│   └── NotFound.tsx       # 404 page
├── components/            # Reusable components
│   ├── OnboardingFlow.tsx # User onboarding interface
│   ├── TaskSubmission.tsx # Task submission with agent selection
│   ├── ArtifactViewer.tsx # Content preview and actions
│   ├── FeedbackChat.tsx   # Conversational feedback interface
│   └── ui/               # shadcn/ui components
└── App.tsx               # Main app component
```

## Firestore Collections

The application uses the following Firestore collections:

- `/Businesses` - Business information and context
- `/Functions/marketing` - Marketing function rules
- `/Agents` - AI agent configurations
- `/Rules` - Dynamic rules for content generation
- `/Tasks` - User-submitted tasks
- `/Artifacts` - Generated content
- `/Logs` - Application logs
- `/Metrics` - Usage metrics
- `/Settings` - User settings and API keys

## Development Workflow

This project follows the implementation plan outlined in `Planning/Implementation_plan.md`. Each phase builds upon the previous one:

1. **Phase 1** (Complete): Basic setup and infrastructure ✅
2. **Phase 2** (Complete): User onboarding flow ✅
3. **Phase 3** (Complete): Task submission and AI generation ✅
4. **Phase 4** (Complete): Feedback system and rule retention ✅
5. **Phase 5**: Content organization and dashboard
6. **Phase 6**: Error handling and quality assurance

## Testing

Run the linter to check for code quality issues:
```bash
npm run lint
```

## Building for Production

```bash
npm run build
```

## Contributing

This is a solo development project following the MVP implementation plan. The focus is on rapid development and user validation within a two-week timeline.

## License

This project is part of the AI Agent Platform MVP development.
