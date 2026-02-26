# Scenario Schemas

Validation logic and shared Mongoose sub-schemas for all scenario types.
**Language: JavaScript (Node.js)**

---

## Directory Structure

```
schemas/
├── scenario-template.schema.js     # ScenarioTemplate validation + constraints
└── scenarios/
    ├── index.js                    # Re-exports all scenario schemas
    ├── base-scenario.schema.js     # Shared Mongoose sub-schemas (BasicInfo, Metadata, LLMConfig, ...)
    ├── ctf-scenario.schema.js      # CTF_CONSTRAINTS + validateCTFScenario()
    └── quiz-scenario.schema.js     # QUIZ_CONSTRAINTS + validateQuizScenario() + toGameFormat()
```

The actual Mongoose **models** (MongoDB collections) live in `../models/`.

---

## What Each File Does

### `scenarios/base-scenario.schema.js`

Shared Mongoose sub-schemas used by both CTF and Quiz models:

| Export | Type | Description |
|---|---|---|
| `BasicInfoSchema` | Mongoose sub-schema | title, topic, subtopic, difficulty, estimated_time, learning_objectives, tags |
| `MetadataSchema` | Mongoose sub-schema | status, version, created_by, created_at, updated_at, llm_generated |
| `LLMConfigSchema` | Mongoose sub-schema | preset, creativity, hint_detail_level, narrative_style, etc. |
| `GamificationConfigSchema` | Mongoose sub-schema | show_leaderboard, allow_retries, retry_penalty, collaboration_mode |
| `LLM_PRESET_DEFAULTS` | Object | Default values for each LLM preset (beginner-friendly / balanced / challenge) |

**Status enum**: `draft` → `pending_review` → `published` → `archived`
**Difficulty enum**: `beginner` / `intermediate` / `advanced` / `expert`

---

### `scenarios/ctf-scenario.schema.js`

```js
const { CTF_CONSTRAINTS, validateCTFScenario } = require('./ctf-scenario.schema');
```

| Export | Description |
|---|---|
| `CTF_CONSTRAINTS` | Min/max rules for CTF fields (description length, flag pattern, hint count, etc.) |
| `validateCTFScenario(data)` | Returns `{ valid: boolean, errors: string[] }` |

**Key constraints:**
- `description`: 300–600 characters
- `flag`: must match `CTF{...}` pattern
- `hints`: 3–7 items required
- `solutions`: at least 1 required

---

### `scenarios/quiz-scenario.schema.js`

```js
const { QUIZ_CONSTRAINTS, validateQuizScenario, toGameFormat } = require('./quiz-scenario.schema');
```

| Export | Description |
|---|---|
| `QUIZ_CONSTRAINTS` | Min/max rules for Quiz fields |
| `validateQuizScenario(data)` | Returns `{ valid: boolean, errors: string[] }` |
| `toGameFormat(dbScenario)` | Converts a stored quiz document to the flat format expected by the gamification team |

**Supported `task_type` values**: `mcq` / `sql` / `conceptual`

`toGameFormat()` output shape:
```js
{
  scenario_id, topic, subtopic, task_type,
  mission_prompt,   // mapped from game_content.description
  hints,            // normalized to plain string array
  // MCQ only:
  options,          // [{ id, text, correct }]
  // SQL only:
  starter_code, answer_key,
  // Conceptual only:
  correct_answer
}
```

---

### `scenario-template.schema.js`

```js
const { validateTemplate, DEFAULT_TEMPLATE_LLM_CONFIG } = require('./scenario-template.schema');
```

| Export | Description |
|---|---|
| `TEMPLATE_CONSTRAINTS` | Max length rules for template name, description, custom_instructions |
| `validateTemplate(data)` | Returns `{ valid: boolean, errors: string[] }` |
| `DEFAULT_TEMPLATE_LLM_CONFIG` | Default LLM config values for new templates (balanced preset) |

Instructors can save reusable LLM generation configurations as templates.

---

## MongoDB Collections

| Collection | Model file | Purpose |
|---|---|---|
| `ctf_scenarios` | `models/CTFScenario.model.js` | CTF challenge scenarios (instructor-authored) |
| `quiz_scenarios` | `models/QuizScenario.model.js` | Quiz scenarios — MCQ, SQL, Conceptual |
| `scenario_templates` | `models/ScenarioTemplate.model.js` | Reusable LLM config presets |
| `instructors` | `models/Instructor.model.js` | Instructor accounts |
| `game_scenarios` | `models/GameScenario.model.js` | Publish snapshots — flat format read directly by the gamification team |

### `game_scenarios` — Gamification Team Integration

When an instructor **publishes** a scenario, the backend automatically writes a flat copy to `game_scenarios` using `toGameFormat()` (for quiz) or an inline CTF formatter. When a scenario is **archived or deleted**, its record is removed.

The gamification team reads `game_scenarios` directly via the shared MongoDB Atlas connection — no HTTP dependency on this backend.

---

## Validation Pattern

All validate functions return the same shape:

```js
const { valid, errors } = validateCTFScenario(scenarioData);
if (!valid) {
  console.error(errors); // string[]
}
```

Validation is **skipped for `draft`** documents — `game_content` is only required when status moves to `pending_review` or `published`. This is enforced in the Mongoose pre-save hook on each model.

---

## Usage Examples

```js
// Import shared sub-schemas into a model
const { BasicInfoSchema, MetadataSchema, LLMConfigSchema } = require('./scenarios/base-scenario.schema');

// Validate before saving (in a route handler)
const { validateCTFScenarioData } = require('../models');
const result = validateCTFScenarioData(req.body);
if (!result.valid) return res.status(400).json({ errors: result.errors });

// Convert quiz to game format on publish
const { toGameFormat } = require('./scenarios/quiz-scenario.schema');
const gameData = toGameFormat(scenario.toObject());
await GameScenarioModel.findOneAndUpdate(
  { scenario_id: scenario.scenario_id },
  { ...gameData, published_at: new Date() },
  { upsert: true }
);
```
