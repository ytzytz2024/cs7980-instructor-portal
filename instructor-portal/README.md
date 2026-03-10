# Instructor Portal

Web-based dashboard for instructors to manage cybersecurity training scenarios, monitor learner progress, and generate content with LLM assistance.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 19 |
| Routing | React Router v7 |
| Charts | Recharts |
| Auth | JWT (stored in `localStorage`) |
| Backend API | `http://localhost:3001/api` |

---

## Getting Started

```bash
cd instructor-portal
npm install
npm start        # runs on http://localhost:3000
```

The backend must also be running at `localhost:3001` for API calls to succeed. The frontend falls back to mock data for the Dashboard if the backend is unreachable.

---

## Project Structure

```
instructor-portal/
├── public/
│   ├── index.html
│   └── favicon.svg           # SVG favicon (matches login page icon)
└── src/
    ├── index.js              # App entry point
    ├── index.css             # Global styles
    ├── App.js                # Router setup + PrivateRoute guard
    ├── api/                  # API client layer (one file per resource)
    │   ├── client.js         # Base fetch wrapper with JWT injection + 401 redirect
    │   ├── auth.js           # Login, register, and profile endpoints
    │   ├── scenarios.js      # CRUD + state transitions + template operations
    │   └── analytics.js      # Dashboard and scenario analytics endpoints
    ├── components/
    │   ├── Layout.js         # Shell with sidebar + <Outlet />
    │   └── Sidebar.js        # Navigation links; click avatar to go to Profile
    └── pages/
        ├── LoginPage.js          # Login / register form
        ├── DashboardPage.js      # KPI cards, charts, early warning indicators
        ├── ScenariosPage.js      # Scenario list with filters, status badges, action buttons
        ├── ContentCreationPage.js # Single and batch scenario creation with template support
        └── ProfilePage.js        # View and edit instructor profile, change password
```

---

## Pages

### Login (`/login`)
- Login and register tabs
- On success, stores JWT in `localStorage` and redirects to `/`

### Dashboard (`/`)
Displays a real-time snapshot of learner activity:
- **KPI cards**: Active Learners, Completion Rate, Avg. Time on Task, At-Risk Learners
- **Weekly Participation** line chart (daily active learner counts)
- **Hint Usage by Scenario** bar chart (high hint counts may indicate unclear content)
- **Early Warning Indicators** table (learners flagged for excessive retries, hint overuse, or long decision delays)

Falls back to built-in mock data silently if the API is unreachable.

### Scenarios (`/scenarios`)
Tabbed view of all scenarios organized by lifecycle status:

| Tab | Status | Available Actions |
|---|---|---|
| All | — | Filter by type / difficulty / search |
| Draft | `draft` | Edit, Generate (LLM), Delete |
| Pending Review | `pending_review` | Edit, Publish, Regenerate, Delete |
| Published | `published` | Edit (creates new version), Archive |
| Archived | `archived` | Restore, Delete |

### Content Creation (`/scenarios/new`, `/scenarios/:id/edit`)

Two creation modes:

**Single Mode** — Create one scenario with full control:
1. Fill in Basic Info (topic, subtopic, difficulty, learning objectives, etc.)
2. Optionally configure LLM settings (preset: Beginner-friendly / Balanced / Challenge)
3. Add custom instructions for the LLM
4. Save as Template for reuse
5. Submit → creates a `draft` scenario; use Scenarios page to Generate content

**Batch Mode** — Generate multiple scenarios at once:
- Choose topic, difficulty range, count
- Submits all as drafts in a single API call

**Template Support:**
- **Save as Template** — saves current form fields as a reusable template (name + optional description)
- **Load Template** — opens a modal listing saved templates; selecting one populates all form fields

**Prompt Preview:**
A live preview panel below the form shows the prompt that will be sent to the LLM, updating in real time as fields change. Includes topic, subtopic, difficulty, task type, estimated time, learning outcomes, preset style description, and custom instructions. The panel is hidden until a Topic is entered.

### Profile (`/profile`)
Accessible by clicking the avatar/name area at the bottom of the sidebar. Two sections:

- **Profile Information** — edit Display Name and Email (username is read-only); saved via `PUT /instructor/me`
- **Change Password** — requires current password verification, then sets a new password (min 6 chars); saved via `PUT /instructor/me/password`

Changes to Display Name are immediately reflected in the sidebar without requiring re-login.

---

## API Layer (`src/api/`)

All API calls go through `client.js`, which:
- Prepends `http://localhost:3001/api` to every path
- Injects `Authorization: Bearer <token>` from `localStorage`
- Redirects to `/login` on any 401 response
- Throws on non-2xx responses

### `auth.js` endpoints

| Method | Call | Description |
|---|---|---|
| `login(username, password)` | `POST /instructor/login` | Login → returns `{ token, instructor }` |
| `register(username, password, name)` | `POST /instructor/register` | Register → returns `{ token, instructor }` |
| `getMe()` | `GET /instructor/me` | Get current instructor profile |
| `updateMe(body)` | `PUT /instructor/me` | Update display name and/or email |
| `updatePassword(body)` | `PUT /instructor/me/password` | Change password (requires `current_password`, `new_password`) |

### `scenarios.js` endpoints

| Method | Call | Description |
|---|---|---|
| `list(params)` | `GET /scenarios` | Filter by status, type, topic, difficulty, search |
| `get(id)` | `GET /scenarios/:id` | Single scenario |
| `create(body)` | `POST /scenarios` | Create draft (no content yet) |
| `batch(body)` | `POST /scenarios/batch` | Create multiple drafts |
| `update(id, body)` | `PUT /scenarios/:id` | Edit (draft/pending: in-place; published: new version) |
| `delete(id)` | `DELETE /scenarios/:id` | Delete |
| `generate(id)` | `POST /scenarios/:id/generate` | LLM generate → `pending_review` |
| `regenerate(id)` | `POST /scenarios/:id/regenerate` | Re-run LLM on pending_review scenario |
| `publish(id)` | `POST /scenarios/:id/publish` | `pending_review` → `published` |
| `archive(id)` | `POST /scenarios/:id/archive` | `published` → `archived` |
| `restore(id)` | `POST /scenarios/:id/restore` | `archived` → `published` |
| `listTemplates()` | `GET /templates` | List saved templates |
| `createTemplate(body)` | `POST /templates` | Save a new template |

---

## Scenario Lifecycle

```
[Create] → draft
               ↓ Generate (LLM)
          pending_review
               ↓ Publish
            published ──→ archived
               ↓ Edit              ↑ Restore
          (new scenario ID)
          → pending_review
```

Editing a **published** scenario does not modify the original — it creates a new scenario with a new ID in `pending_review` status, leaving the original published and live.

---

## Authentication

- All pages except `/login` are protected by `PrivateRoute` (checks `localStorage.getItem('token')`)
- The API client automatically handles token injection and expiry (401 → redirect to `/login`)
- Instructor accounts are created via `POST /api/instructor/register`

---

## Known Limitations / Pending Work

- **Analytics page** — shows "Coming Soon"; data model not yet finalized with the gamification team
- **gamification_config sync** — CTF/Quiz models include gamification config fields but they are not synced to the game engine on publish; pending game design finalization
