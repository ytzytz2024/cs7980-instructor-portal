# `game_scenarios` Collection — Learner Portal Integration Spec

## Overview

- **MongoDB collection:** `game_scenarios`
- **One document = one question.** Questions from the same scenario share a `scenario_id` and `background_story`.
- **No authentication required** — read directly from MongoDB.
- Documents are written automatically when an instructor publishes a scenario, and deleted when it is archived or the scenario is deleted.

---

## Common Fields (all questions)

| Field | Type | Required | Description |
|---|---|---|---|
| `question_id` | String | ✅ | Unique ID for this question. Use this as the primary key. |
| `scenario_id` | String | ✅ | Groups all questions belonging to the same scenario/storyline. |
| `scenario_type` | `"quiz"` \| `"ctf"` | ✅ | |
| `topic` | String | ✅ | e.g. `"SQL Injection"` |
| `subtopic` | String | — | e.g. `"UNION-based attacks"` |
| `background_story` | String | — | Shared storyline context for the scenario. Recommend displaying before the question prompt. |
| `task_type` | `"mcq"` \| `"sql"` \| `"conceptual"` | ✅ | Determines question interaction type and which extra fields are present. |
| `difficulty` | `"beginner"` \| `"intermediate"` \| `"advanced"` \| `"expert"` | — | |
| `estimated_time` | Number | — | Estimated time to complete, in minutes. |
| `mission_prompt` | String | ✅ | The question prompt shown to the learner. |
| `hints` | String[] | ✅ | Ordered list of hint strings (0–7 items). Recommend revealing one at a time. |
| `published_at` | Date | ✅ | When the instructor published this question. |

---

## Extra Fields by `task_type`

### `task_type: "mcq"`

| Field | Type | Description |
|---|---|---|
| `options` | `{ id: string, text: string, correct: boolean }[]` | Answer choices. 2–6 options. |
| `correct_answer` | String | The `id` of the correct option (e.g. `"A"`). Redundant with `correct: true` in options — provided for convenience. |

**Example document:**
```json
{
  "question_id": "67a1b2c3d4e5f6a7b8c9d0e1",
  "scenario_id": "66f0e1d2c3b4a5968778899a",
  "scenario_type": "quiz",
  "topic": "SQL Injection",
  "subtopic": "Input validation",
  "background_story": "A security team detected suspicious activity targeting their database. As a trainee analyst, you have been assigned a series of tasks to investigate.",
  "task_type": "mcq",
  "difficulty": "beginner",
  "estimated_time": 10,
  "mission_prompt": "Which of the following best describes how SQL Injection attacks work, and which defensive measure is MOST effective?",
  "hints": [
    "Think about the root cause of SQL Injection. What input validation technique would address it?",
    "The correct answer relates to never trusting user input. Look for server-side validation and proper encoding."
  ],
  "options": [
    { "id": "A", "text": "SQL Injection exploits improper input sanitization; the best defense is parameterized queries and output encoding.", "correct": true },
    { "id": "B", "text": "SQL Injection only affects client-side code; using HTTPS is sufficient protection.", "correct": false },
    { "id": "C", "text": "SQL Injection can be prevented by increasing password complexity.", "correct": false },
    { "id": "D", "text": "SQL Injection attacks cannot occur over TLS.", "correct": false }
  ],
  "correct_answer": "A",
  "published_at": "2026-03-17T10:00:00.000Z"
}
```

---

### `task_type: "sql"`

| Field | Type | Description |
|---|---|---|
| `starter_code` | String | SQL code pre-filled in the editor. May be empty. |
| `answer_key` | String \| Mixed | Expected answer for grading. |

**Example document:**
```json
{
  "question_id": "67a1b2c3d4e5f6a7b8c9d0e2",
  "scenario_id": "66f0e1d2c3b4a5968778899a",
  "scenario_type": "quiz",
  "topic": "SQL Injection",
  "background_story": "A security team detected suspicious activity targeting their database...",
  "task_type": "sql",
  "difficulty": "intermediate",
  "estimated_time": 15,
  "mission_prompt": "Write a SQL injection payload to extract all usernames and passwords from the users table.",
  "hints": [
    "Think about how UNION-based SQL Injection works. How many columns does the products table have?",
    "Use UNION SELECT with 4 columns to match the products table, then extract from the users table."
  ],
  "starter_code": "SELECT * FROM products WHERE name = '[USER_INPUT]'",
  "answer_key": "' UNION SELECT id, username, password, role FROM users--",
  "published_at": "2026-03-17T10:00:00.000Z"
}
```

---

### `task_type: "conceptual"`

| Field | Type | Description |
|---|---|---|
| `correct_answer` | String | Reference answer text. Use for grading / similarity comparison. |

**Example document:**
```json
{
  "question_id": "67a1b2c3d4e5f6a7b8c9d0e3",
  "scenario_id": "66f0e1d2c3b4a5968778899a",
  "scenario_type": "quiz",
  "topic": "SQL Injection",
  "background_story": "A security team detected suspicious activity targeting their database...",
  "task_type": "conceptual",
  "difficulty": "advanced",
  "estimated_time": 20,
  "mission_prompt": "Explain how SQL Injection attacks work and describe at least two effective countermeasures.",
  "hints": [
    "Start by describing what SQL Injection is and what makes it dangerous, then address prevention.",
    "Cover: attack mechanism, impact, and at least two of: input validation, parameterized queries, output encoding, WAF."
  ],
  "correct_answer": "SQL Injection attacks occur when user input is not properly validated, allowing attackers to inject malicious SQL. Key countermeasures: (1) parameterized queries, (2) input validation and sanitization, (3) output encoding, (4) principle of least privilege.",
  "published_at": "2026-03-17T10:00:00.000Z"
}
```

---

## Common Query Patterns

```js
// Fetch a single question by ID
db.game_scenarios.findOne({ question_id: "..." })

// Fetch all questions in a scenario (in published order)
db.game_scenarios.find({ scenario_id: "..." }).sort({ published_at: 1 })

// Fetch a specific set of questions (e.g. learner's assigned questions)
db.game_scenarios.find({ question_id: { $in: ["q1", "q3", "q7"] } })

// Filter by topic + difficulty + task type
db.game_scenarios.find({ topic: "SQL Injection", task_type: "mcq", difficulty: "beginner" })
```

---

## Lifecycle

| Event | Effect on `game_scenarios` |
|---|---|
| Instructor publishes a scenario | All generated questions are written (one doc per question) |
| Instructor manages questions on a published scenario | Old docs deleted, new docs inserted on re-publish |
| Instructor archives a scenario | All question docs deleted |
| Instructor deletes a scenario | All question docs deleted |

---
