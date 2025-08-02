Implementation Plan for AI Agent Platform MVP
This document outlines a phased implementation plan for the AI Agent Platform MVP, optimized for vibe-coding with Cursor, using React, Firebase, and OpenRouter APIs. The plan decomposes the PRD into modular tasks, prioritizes MVP alignment, and leverages iterative build/test/commit cycles. Each phase includes tasks, vibe prompts for Cursor, and test instructions. Challenges, mitigations, and a post-MVP parking lot are captured, with an MVP alignment score tied to the PRD.
Phase 1: Setup and Initialization

Tasks:
Initialize React project with Vite, Tailwind CSS, and react-markdown.
Set up Firebase project: Authentication (email/password, manual user creation), Firestore, Cloud Functions (Node.js).
Configure Firestore collections: /Businesses, /Functions/marketing, /Agents, /Rules, /Tasks, /Artifacts, /Logs, /Metrics, /Settings/config.
Set up OpenRouter API keys in /Settings/config, ensure key sanitization in logs.
Initialize Git repository, commit initial setup.


Vibe Prompts:
Generate a Vite-based React project with Tailwind CSS, react-markdown, and Firebase SDK (Authentication, Firestore, Cloud Functions). Commit to Git.
Create Firestore schema for /Businesses, /Functions/marketing, /Agents, /Rules, /Tasks, /Artifacts, /Logs, /Metrics, /Settings with security rules: read/write if request.auth.uid == businessId.


Test Instructions:
Verify React app builds and runs locally.
Test Firebase Authentication: manual user creation for 5–6 trial users.
Validate Firestore security rules: only authenticated users access their /Businesses/{businessId} data.
Confirm OpenRouter API key storage and sanitization in /Settings/config.



Phase 2: User Onboarding for Agents

Tasks:
Build “Create” page with Tailwind-styled conversational form (business context, marketing rules, agent role).
Implement Cloud Functions /startOnboarding, /submitOnboardingStep to save to /Businesses, /Functions/marketing, /Agents, /Rules.
Add client-side input sanitization (strip HTML/JS) and validation (mandatory fields >5 chars).
Integrate OpenRouter (quasar-alpha) for parsing pasted guidelines or regex for lists.
Trigger onboarding on first login via /onLogin.


Vibe Prompts:
Generate React component for “Create” page: Tailwind-styled conversational form with progress bar, “Done” button, and real-time state updates for onboarding.
Create Cloud Functions /startOnboarding, /submitOnboardingStep to save business, function, agent, and rules to Firestore; parse rules with OpenRouter (quasar-alpha).


Test Instructions:
Test onboarding completion in <10 minutes with valid inputs (e.g., “e-commerce fashion, casual tone”).
Verify invalid inputs (empty, <5 chars) disable “Next”/“Submit” with toast (“Please fill out all fields”).
Test edge cases: special characters sanitized, HTML stripped from pasted guidelines.
Confirm Firestore writes: no null values in /Businesses, /Agents, /Rules.



Phase 3: Task Submission Interface

Tasks:
Add task submission text box and agent selection tabs (Tailwind-styled, blue highlight for active agent) to “Create” page.
Implement Cloud Function /submitTask to validate input, save to /Tasks, generate artifact via OpenRouter (meta-llama/llama-3-70b-instruct), store in /Artifacts (markdown, “preview” status).
Apply rule hierarchy: task > agent > function > company.
Add client-side validation: empty inputs trigger toast, truncate >200 chars.
Implement retry logic for API timeouts, log errors to /Logs.


Vibe Prompts:
Generate React component for task submission: Tailwind-styled text box, vibrant “Submit” button, horizontal tabs for agent selection, render artifact in side panel with react-markdown.
Create Cloud Function /submitTask: validate input, apply rule hierarchy (task > agent > function > company), call OpenRouter (meta-llama/llama-3-70b-instruct), save to /Artifacts.


Test Instructions:
Test task submission with clear input (e.g., “Write 500-word blog on eco-friendly packaging”).
Verify vague inputs use stored rules; empty inputs trigger toast (“Task too short”).
Test artifact metadata (title, timestamp, preview) and markdown rendering.
Simulate OpenRouter timeout, confirm retry logic and error logging.



Phase 4: Conversational Feedback Interface

Tasks:
Build chat interface in artifact side panel (Tailwind-styled, “Apply”/“Keep Rule” buttons, auto-dismissing toasts).
Implement Cloud Function /processFeedback with OpenRouter (quasar-alpha) to parse feedback into rules (e.g., {type: "tone", value: "casual"}).
Add clarification prompts for vague feedback (e.g., “Specify tone?”) and conflict resolution (e.g., “Apply to task only?”).
Save rules to /Rules, regenerate artifacts on “Yes, Regenerate” selection.


Vibe Prompts:
Generate React component for feedback chat: Tailwind-styled, lightweight, with “Apply”/“Keep Rule” buttons, clarification prompts, and real-time Firestore updates.
Create Cloud Function /processFeedback: parse feedback with OpenRouter (quasar-alpha), handle clarification/conflict prompts, save to /Rules, regenerate artifacts.


Test Instructions:
Test feedback parsing (e.g., “use friendlier tone” → {type: "tone", value: "friendly"}).
Verify clarification prompts for vague inputs (e.g., “make it better”).
Test rule conflicts (e.g., casual vs. formal) trigger resolution prompts.
Confirm regenerated artifacts overwrite originals, rules saved to /Rules.



Phase 5: Artifact Organization and Dashboard

Tasks:
Build “Work” tab: Tailwind-styled list of artifacts (title, timestamp, 50-word preview), searchable/sortable by date/title.
Implement Cloud Functions /listArtifacts, /searchArtifacts with Firestore indexes for keywords.
Add “Create” page dashboard: task submission, recent work (last 3 artifacts), fixed side nav (“Create,” “Work,” “Settings”).
Ensure mobile-responsive nav (hamburger menu).
Add “Settings” log viewer (50 entries) and metrics table.


Vibe Prompts:
Generate React components for “Work” tab: Tailwind-styled artifact list (searchable/sortable), side panel with react-markdown, feedback button, and badge.
Create “Create” page dashboard: task submission, recent work (last 3 artifacts), Tailwind-styled side nav (collapsible on mobile).


Test Instructions:
Test artifact list: search/sort with 10–50 artifacts, verify markdown rendering.
Verify recent work shows last 3 artifacts, empty state displays “No work yet.”
Test nav functionality on desktop/tablet, hamburger menu on mobile.
Confirm metrics and logs display in “Settings” (tasks, feedback, artifacts).



Phase 6: Error Handling and QA

Tasks:
Implement Tailwind toasts (top-right, 5s auto-dismiss, “Retry”/“Resolve” buttons) for user-facing errors.
Log errors to /Logs with user ID, component, LLM prompt, stack trace.
Run QA tests: onboarding (<10 minutes), task submission (<2 minutes), feedback rule application, artifact retrieval.
Test performance: Firestore queries (<1s for ≤50 artifacts), artifact generation (<10s), real-time updates (<500ms).
Validate security: Firebase rules, HTTPS, input sanitization.


Vibe Prompts:
Generate Tailwind toast component: top-right, 5s auto-dismiss, “Retry”/“Resolve” buttons for errors.
Create QA test scripts for onboarding, task submission, feedback, and artifact retrieval; include edge cases (vague inputs, API timeouts).


Test Instructions:
Verify toasts for empty inputs, API timeouts, and query failures.
Confirm error logs in /Logs include user ID, component, and prompt.
Test performance with 5 concurrent users: onboarding, task submission, artifact generation.
Validate Firebase security rules: only authenticated users access their data.



Post-MVP Parking Lot

Agency support: multi-business contexts.
Dynamic functions: remove hard-coded “Marketing.”
Artifact versioning: save artifact versions.
Advanced search: Algolia integration.
Multi-user support: role-based access.
Integrations: HubSpot, WordPress.
Automated signup: replace manual user creation.
Analytics: Amplitude integration.
Advanced rule management: rule hierarchy dashboard.

Challenges and Mitigations

Unclear feedback leading to incorrect rules:
Mitigation: Use quasar-alpha clarification prompts; refine via feedback chat.


Rule conflicts between task and company levels:
Mitigation: Prioritize specific rules; prompt for conflict resolution in feedback interface.


OpenRouter API latency or downtime:
Mitigation: Implement retry logic in /generateArtifact, cache common rules, log errors.


Poor UX for non-technical users:
Mitigation: Use Tailwind UI with clear JTBD, conduct usability testing, provide feedback form.


Limited trial feedback from 5–6 users:
Mitigation: Include diverse users (e.g., one agency); iterate post-trial.



MVP Alignment Score

Score: 9/10
Rationale: The plan delivers core features (onboarding, task submission, feedback) within two weeks, aligning with the PRD’s vision of eliminating repetitive retraining. Firebase and OpenRouter ensure rapid development. Minor deduction for small trial size, which may limit validation.

Decisions Document
Decision 1

Description: Chose Firebase and OpenRouter over custom backend or other AI APIs.
Rationale: Firebase enables rapid setup for Firestore, Authentication, and Cloud Functions within the two-week timeline. OpenRouter’s meta-llama and quasar-alpha models are cost-effective and sufficient for MVP tasks and feedback parsing.
Impact: Accelerates development, reduces complexity, and fits budget constraints. Limits advanced AI customization, deferred to post-MVP.

Decision 2

Description: Hard-coded “Marketing” function instead of dynamic functions.
Rationale: Simplifies Firestore schema and rule management for MVP, focusing on single-function use case for Marketing Managers.
Impact: Reduces development time but restricts flexibility; dynamic functions parked for post-MVP.

Decision 3

Description: Used Tailwind CSS for UI instead of custom CSS or other frameworks.
Rationale: Tailwind provides a premium, responsive aesthetic with minimal effort, aligning with the PRD’s usability and design goals for non-technical users.
Impact: Speeds up UI development and ensures consistent styling. May require minor tweaks for edge-case responsiveness.

Decision 4

Description: Omitted artifact versioning for MVP.
Rationale: Versioning adds complexity outside the core feedback and content generation loop, conflicting with the two-week timeline.
Impact: Simplifies /Artifacts schema and regeneration logic; versioning deferred to post-MVP.

Decision 5

Description: Manual user creation in Firebase Console for 5–6 trial users.
Rationale: Eliminates need for automated signup UI and backend, keeping focus on core features within timeline.
Impact: Streamlines trial setup but limits scalability; automated signup parked for post-MVP.

Self-Critique
The implementation plan is modular, aligns tightly with the PRD, and leverages Firebase/OpenRouter for rapid delivery within two weeks. Testing scope could be expanded with specific edge-case scenarios (e.g., high-latency API responses) to further ensure reliability.