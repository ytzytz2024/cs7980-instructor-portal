# Instructor Portal — Backend

Node.js/Express REST API for the Instructor Portal of the LLM-assisted gamified cybersecurity training platform.

**Author**: Ying Wang
**Stack**: Node.js · Express · Mongoose · MongoDB Atlas

---

## Quick Start

```bash
# Install dependencies
npm install

# Start in development (auto-reload)
npm run dev

# Start in production
npm start
```

Server runs on **port 3001**.

---

## Environment Variables

Create a `.env` file in this directory:

```bash
# MongoDB Atlas connection string (shared with gamification team)
MONGODB_PATH=mongodb+srv://<user>:<pass>@cluster.mongodb.net/<dbname>

# JWT secret for instructor authentication
JWT_SECRET=your_secret_key

# LLM teammate's generation service URL
# Leave empty to use mock content generator during development
LLM_SERVICE_URL=https://your-llm-service.example.com/generate
```

---

## Project Structure

```
backend/
├── index.js                        # App entry point: Express setup, DB connect, legacy routes
├── package.json
└── src/
    ├── middleware/
    │   └── auth.middleware.js      # JWT verification — applied to all /api/* routes
    ├── models/
    │   ├── index.js                # Central export for all models
    │   ├── CTFScenario.model.js    # Collection: ctf_scenarios
    │   ├── QuizScenario.model.js   # Collection: quiz_scenarios
    │   ├── ScenarioTemplate.model.js # Collection: scenario_templates
    │   ├── Instructor.model.js     # Collection: instructors
    │   └── GameScenario.model.js   # Collection: game_scenarios (gamification integration)
    ├── routes/
    │   ├── auth.routes.js          # Instructor register, login, and profile (GET/PUT /me)
    │   ├── scenarios.routes.js     # Full CRUD + state machine for CTF and Quiz scenarios
    │   ├── templates.routes.js     # Save/load reusable LLM generation presets
    │   └── analytics.routes.js     # Aggregate learner stats for Dashboard and Analytics pages
    ├── schemas/
    │   ├── README.md               # Schema documentation
    │   ├── scenario-template.schema.js
    │   └── scenarios/
    │       ├── base-scenario.schema.js   # Shared sub-schemas (BasicInfo, Metadata, LLMConfig)
    │       ├── ctf-scenario.schema.js    # CTF validation + constraints
    │       └── quiz-scenario.schema.js   # Quiz validation + toGameFormat()
    └── utils/
        ├── llm-client.js           # HTTP call to LLM teammate's service
        └── mock-llm.js             # Mock content generator (fallback when LLM_SERVICE_URL unset)
```

---

## API Endpoints

All routes require `Authorization: Bearer <token>` except `/api/instructor/login` and `/api/instructor/register`.

### Authentication — `/api/instructor`

| Method | Path | Description |
|---|---|---|
| POST | `/api/instructor/register` | Register a new instructor account |
| POST | `/api/instructor/login` | Login, returns JWT token |
| GET | `/api/instructor/me` | Get current instructor profile (requires auth) |
| PUT | `/api/instructor/me` | Update display name and/or email (requires auth) |
| PUT | `/api/instructor/me/password` | Change password — verifies current password first (requires auth) |

### Scenarios — `/api/scenarios`

| Method | Path | Description |
|---|---|---|
| GET | `/api/scenarios` | List scenarios (filters: `status`, `type`, `topic`, `difficulty`, `search`) |
| POST | `/api/scenarios` | Create a scenario; add `"generate": true` to create and generate in one step |
| POST | `/api/scenarios/batch` | Batch-generate multiple quiz scenarios in one request |
| GET | `/api/scenarios/:id` | Get a single scenario |
| PUT | `/api/scenarios/:id` | Update scenario fields |
| DELETE | `/api/scenarios/:id` | Delete a scenario |
| POST | `/api/scenarios/:id/generate` | Call LLM service to generate `game_content` (`draft` → `pending_review`) |
| POST | `/api/scenarios/:id/regenerate` | Re-generate `game_content`, stays in `pending_review` |
| POST | `/api/scenarios/:id/publish` | Publish scenario + sync to `game_scenarios` |
| POST | `/api/scenarios/:id/archive` | Archive + remove from `game_scenarios` |
| POST | `/api/scenarios/:id/restore` | Restore archived → published + re-sync |
| POST | `/api/scenarios/:id/save-as-template` | Save scenario params as a reusable template |

**Scenario state machine:**
```
draft → pending_review → published → archived
                              ↑           |
                              └─(restore)─┘
```

### Templates — `/api/templates`

| Method | Path | Description |
|---|---|---|
| GET | `/api/templates` | List instructor's saved templates |
| POST | `/api/templates` | Save a new template |
| GET | `/api/templates/:id` | Get a single template |
| DELETE | `/api/templates/:id` | Delete a template |

### Analytics — `/api/analytics`

| Method | Path | Description |
|---|---|---|
| GET | `/api/analytics/dashboard` | Summary stats: active learners, completion rate, at-risk learners, weekly participation |
| GET | `/api/analytics/scenarios` | Per-scenario stats: completion, avg time, hint usage distribution, performance trend |

Analytics data is aggregated from the gamification team's `User` collection in the shared MongoDB.

---

## Scenario Types

### CTF (Capture The Flag)
Stored in `ctf_scenarios`. Key `game_content` fields: `description`, `flag`, `hints[]`, `solutions[]`, `environment`, `feedback_templates`.

### Quiz
Stored in `quiz_scenarios`. Supports three `task_type` values set by the instructor at draft creation:

| task_type | Extra fields |
|---|---|
| `mcq` | `options[]` (each with `id`, `text`, `correct`) |
| `sql` | `starter_code`, `answer_key`, `database_schema` |
| `conceptual` | `expected_answer`, `keywords[]`, `min_length` |

---

## Batch Generation

`POST /api/scenarios/batch` generates multiple quiz scenarios in one request. Each item becomes an independent `pending_review` scenario that the instructor reviews on the scenario list page.

**Request body:**
```json
{
  "scenario_type": "quiz",
  "basic_info": {
    "topic": "SQL Injection",
    "subtopic": "UNION-based",
    "estimated_time": 15,
    "learning_objectives": ["Identify SQL injection vulnerabilities"]
  },
  "items": [
    { "task_type": "mcq", "difficulty": "beginner" },
    { "task_type": "mcq", "difficulty": "beginner" },
    { "task_type": "sql", "difficulty": "intermediate" },
    { "task_type": "conceptual", "difficulty": "advanced", "title": "Custom title (optional)" }
  ]
}
```

**Notes:**
- Only `quiz` is supported (CTF scenarios are too freeform for batch)
- Maximum 20 items per request
- Each item inherits `basic_info`, `llm_config`, and `custom_instructions` from the top level; `difficulty`, `title`, and `custom_instructions` can be overridden per item
- Generation runs in parallel; partial failures are reported in the `failed` array without blocking successful items
- All successfully generated scenarios land in `pending_review` for instructor review

**Response:**
```json
{
  "created": [ /* scenario objects */ ],
  "failed":  [ { "index": 2, "task_type": "sql", "difficulty": "intermediate", "error": "..." } ],
  "total": 4
}
```

---

## Gamification Team Integration

When a scenario is **published**, the backend automatically writes a flat copy to the `game_scenarios` collection in the same MongoDB Atlas database. When **archived or deleted**, the record is removed.

The instructor portal and gamification share the same backend (same Express server). The gamification team's route handlers query `game_scenarios` directly via Mongoose — no auth middleware required, and no dependency on the instructor API format.

```
Instructor publishes
      ↓
scenarios.routes.js calls syncToGameScenarios()
      ↓
toGameFormat() (quiz) or toCTFGameFormat() (CTF)
      ↓
GameScenarioModel.findOneAndUpdate({ upsert: true })
      ↓
game_scenarios collection ← gamification team reads here
```

---

## LLM Service Integration

The backend delegates content generation to the LLM teammate's HTTP service.

**Request** (POST to `LLM_SERVICE_URL`):
```json
{
  "scenario_type": "quiz",
  "task_type": "mcq",
  "topic": "SQL Injection",
  "subtopic": "UNION attacks",
  "difficulty": "intermediate",
  "estimated_time": 15,
  "learning_objectives": ["..."],
  "custom_instructions": "..."
}
```

**Expected response**:
```json
{
  "game_content": {
    "task_type": "mcq",
    "description": "...",
    "options": [...],
    "hints": [...],
    "feedback_templates": { "correct": "...", "incorrect": "..." }
  }
}
```

If `LLM_SERVICE_URL` is not set, the backend uses `src/utils/mock-llm.js` to generate placeholder content for development and testing.
