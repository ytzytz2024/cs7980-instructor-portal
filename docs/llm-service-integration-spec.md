# LLM Service Integration Spec

## Overview

The backend calls the LLM service via a single HTTP endpoint configured in the environment:

```
LLM_SERVICE_URL=https://your-llm-service/...   # set in backend .env
```

All calls are `POST` to `LLM_SERVICE_URL` with a JSON body. The specific operation is indicated by `scenario_type` and `mode` fields in the request.

There are **three call types**:

| Call Type | Triggered when |
|---|---|
| [1. Generate quiz scenario](#1-generate-quiz-scenario) | Instructor clicks "Generate Content" on a quiz scenario |
| [2. Regenerate single question](#2-regenerate-single-question) | Instructor clicks "Regenerate" on one specific question |
| [3. Generate CTF scenario](#3-generate-ctf-scenario) | Instructor clicks "Generate Content" on a CTF scenario |

---

## Shared Types

### `llm_config` (optional on all requests)

Instructor-configured generation settings. All fields are optional — use your own defaults if not provided.

| Field | Type | Range | Description |
|---|---|---|---|
| `preset` | `"beginner-friendly"` \| `"balanced"` \| `"challenge"` \| `"custom"` | — | Preset shorthand |
| `creativity` | Number | 0.0 – 1.0 | How varied/creative the output is |
| `hint_detail_level` | Number | 0.0 – 1.0 | 0 = minimal hints, 1 = very detailed hints |
| `feedback_detail_level` | Number | 0.0 – 1.0 | 0 = brief feedback, 1 = comprehensive feedback |
| `assessment_strictness` | Number | 0.0 – 1.0 | 0 = lenient grading, 1 = strict grading |
| `explanation_depth` | Number | 0.0 – 1.0 | 0 = surface-level, 1 = deep-dive explanations |
| `hint_count` | Number | 0 – 7 | How many hints to generate |
| `narrative_style` | `"realistic"` \| `"gamified"` \| `"academic"` | — | Tone of the scenario story and descriptions |
| `communication_style` | `"professional"` \| `"friendly"` \| `"mentor"` \| `"peer"` | — | Voice/tone of feedback messages |

**Preset defaults** (use these when `llm_config` is absent or preset is set):

| Preset | creativity | hint_detail | feedback_detail | strictness | explanation_depth | hint_count | narrative | communication |
|---|---|---|---|---|---|---|---|---|
| `beginner-friendly` | 0.5 | 0.8 | 0.9 | 0.3 | 0.8 | 5 | gamified | friendly |
| `balanced` | 0.6 | 0.6 | 0.7 | 0.5 | 0.6 | 5 | realistic | friendly |
| `challenge` | 0.7 | 0.3 | 0.5 | 0.8 | 0.4 | 3 | realistic | professional |

---

## 1. Generate Quiz Scenario

Generates a shared `background_story` + `game_content` for each question in one call.

### Request

```json
{
  "scenario_type": "quiz",
  "basic_info": {
    "title": "SQL Injection Attack Lab",
    "topic": "SQL Injection",
    "subtopic": "UNION-based attacks",
    "learning_objectives": [
      "Understand how SQL injection exploits unsanitized input",
      "Identify vulnerable query patterns",
      "Apply parameterized queries as a defense"
    ]
  },
  "questions": [
    {
      "question_id": "67a1b2c3d4e5f6a7b8c9d0e1",
      "task_type": "mcq",
      "difficulty": "beginner",
      "estimated_time": 10
    },
    {
      "question_id": "67a1b2c3d4e5f6a7b8c9d0e2",
      "task_type": "sql",
      "difficulty": "intermediate",
      "estimated_time": 15
    },
    {
      "question_id": "67a1b2c3d4e5f6a7b8c9d0e3",
      "task_type": "conceptual",
      "difficulty": "advanced",
      "estimated_time": 20
    }
  ],
  "llm_config": {
    "preset": "balanced",
    "creativity": 0.6,
    "hint_count": 5
  },
  "custom_instructions": "Focus on real-world web application scenarios. Use a corporate environment setting."
}
```

**Request fields:**

| Field | Type | Required | Description |
|---|---|---|---|
| `scenario_type` | `"quiz"` | ✅ | Fixed value for this call type |
| `basic_info.title` | String | ✅ | Scenario title |
| `basic_info.topic` | String | ✅ | Main security topic (e.g. `"SQL Injection"`) |
| `basic_info.subtopic` | String | — | More specific angle |
| `basic_info.learning_objectives` | String[] | ✅ | At least 1. Use these to shape content focus. |
| `questions[].question_id` | String | ✅ | Must be echoed back in the response for matching |
| `questions[].task_type` | `"mcq"` \| `"sql"` \| `"conceptual"` | ✅ | Question type — determines response structure |
| `questions[].difficulty` | `"beginner"` \| `"intermediate"` \| `"advanced"` \| `"expert"` | ✅ | |
| `questions[].estimated_time` | Number | ✅ | Minutes. Use to calibrate question complexity. |
| `llm_config` | Object | — | See [Shared Types](#shared-types) |
| `custom_instructions` | String | — | Free-text instructor override. Max 2000 chars. |

### Expected Response

```json
{
  "background_story": "A security team at FinanceCore Ltd has detected unusual database activity...",
  "questions": [
    {
      "question_id": "67a1b2c3d4e5f6a7b8c9d0e1",
      "game_content": {
        "task_type": "mcq",
        "description": "Which of the following best describes how SQL Injection works?",
        "hints": [
          { "id": 1, "level": "guided",   "content": "Think about what happens when user input is directly concatenated into a SQL query.", "suggested_cost": 5 },
          { "id": 2, "level": "detailed", "content": "The vulnerability exists because the application treats input as SQL code rather than data.", "suggested_cost": 10 }
        ],
        "options": [
          { "id": "A", "text": "Attackers inject malicious SQL through unsanitized input fields.", "correct": true },
          { "id": "B", "text": "Attackers intercept network packets containing SQL queries.", "correct": false },
          { "id": "C", "text": "Attackers brute-force database passwords.", "correct": false },
          { "id": "D", "text": "Attackers exploit SQL server software bugs.", "correct": false }
        ],
        "correct_answer": "A",
        "feedback_templates": {
          "correct": "Correct! SQL Injection exploits the failure to separate code from data.",
          "incorrect": "Not quite. Think about how user input interacts with the SQL query structure.",
          "hint_used": "Good use of hints. Focus on the input/query boundary."
        },
        "max_score": 100
      }
    },
    {
      "question_id": "67a1b2c3d4e5f6a7b8c9d0e2",
      "game_content": {
        "task_type": "sql",
        "description": "Write a UNION-based SQL injection payload to extract all usernames from the users table.",
        "hints": [
          { "id": 1, "level": "guided",   "content": "First determine how many columns the original query returns.", "suggested_cost": 5 },
          { "id": 2, "level": "detailed", "content": "Use ORDER BY to count columns, then craft a UNION SELECT to match.", "suggested_cost": 10 }
        ],
        "database_schema": "CREATE TABLE users (id INT, username VARCHAR(50), password VARCHAR(100));\nCREATE TABLE products (id INT, name VARCHAR(100), price DECIMAL);",
        "starter_code": "SELECT * FROM products WHERE name = '[USER_INPUT]'",
        "answer_key": "' UNION SELECT id, username, password FROM users--",
        "feedback_templates": {
          "correct": "Correct! Your UNION-based payload successfully extracted the user data.",
          "incorrect": "Check your column count and make sure the UNION SELECT targets the right table.",
          "hint_used": "Good. Focus on matching the number of columns in the original query."
        },
        "max_score": 100
      }
    },
    {
      "question_id": "67a1b2c3d4e5f6a7b8c9d0e3",
      "game_content": {
        "task_type": "conceptual",
        "description": "Explain how SQL Injection attacks work and describe at least two effective countermeasures.",
        "hints": [
          { "id": 1, "level": "guided",   "content": "Describe the attack mechanism first, then explain prevention strategies.", "suggested_cost": 5 },
          { "id": 2, "level": "detailed", "content": "Cover: unsanitized input, and at least two of: parameterized queries, input validation, WAF, least privilege.", "suggested_cost": 10 }
        ],
        "expected_answer": "SQL Injection occurs when user input is not properly sanitized and is interpreted as SQL code. Countermeasures include: (1) parameterized queries/prepared statements, (2) input validation and sanitization, (3) principle of least privilege.",
        "keywords": ["parameterized", "sanitization", "input validation", "injection", "prepared statement"],
        "min_length": 100,
        "feedback_templates": {
          "correct": "Excellent! You clearly understand both the attack vector and defenses.",
          "incorrect": "Your answer needs more detail. Cover both the attack mechanism and at least two countermeasures.",
          "partial": "Good start! Expand on the countermeasures with more specific technical detail.",
          "hint_used": "Good use of hints. Make sure your answer covers all key concepts."
        },
        "max_score": 100
      }
    }
  ]
}
```

**Response fields:**

| Field | Type | Required | Description |
|---|---|---|---|
| `background_story` | String | ✅ | Shared narrative context for the whole scenario. Shown to the learner before questions. |
| `questions[].question_id` | String | ✅ | Must match the `question_id` sent in the request. Used for matching. |
| `questions[].game_content` | Object | ✅ | The generated content for this question. Structure depends on `task_type` (see below). |

---

## 2. Regenerate Single Question

Regenerates content for one question, using the existing `background_story` and other questions as context for consistency.

### Request

```json
{
  "scenario_type": "quiz",
  "mode": "regenerate_question",
  "background_story": "A security team at FinanceCore Ltd has detected unusual database activity...",
  "question": {
    "question_id": "67a1b2c3d4e5f6a7b8c9d0e2",
    "task_type": "sql",
    "difficulty": "intermediate"
  },
  "existing_questions": [
    { "task_type": "mcq",        "description": "Which of the following best describes how SQL Injection works?" },
    { "task_type": "conceptual", "description": "Explain how SQL Injection attacks work..." }
  ],
  "llm_config": { "preset": "balanced" },
  "custom_instructions": "Focus on real-world web application scenarios."
}
```

**Request fields:**

| Field | Type | Required | Description |
|---|---|---|---|
| `scenario_type` | `"quiz"` | ✅ | |
| `mode` | `"regenerate_question"` | ✅ | Distinguishes this from a full scenario generate |
| `background_story` | String | ✅ | Existing scenario storyline — keep the new content consistent with this |
| `question.question_id` | String | ✅ | Must be echoed back in the response |
| `question.task_type` | `"mcq"` \| `"sql"` \| `"conceptual"` | ✅ | |
| `question.difficulty` | String | ✅ | |
| `existing_questions` | `{ task_type, description }[]` | — | Other questions in the scenario — avoid duplication |
| `llm_config` | Object | — | See [Shared Types](#shared-types) |
| `custom_instructions` | String | — | |

### Expected Response

```json
{
  "game_content": {
    "task_type": "sql",
    "description": "...",
    "hints": [...],
    "starter_code": "...",
    "answer_key": "...",
    "feedback_templates": { "correct": "...", "incorrect": "..." },
    "max_score": 100
  }
}
```

Same `game_content` structure as in Call Type 1. No `question_id` needed in the response (only one question is returned).

---

## 3. Generate CTF Scenario

### Request

```json
{
  "scenario_type": "ctf",
  "topic": "SQL Injection",
  "subtopic": "UNION-based attacks",
  "difficulty": "intermediate",
  "estimated_time": 45,
  "learning_objectives": [
    "Identify SQL injection vulnerabilities",
    "Craft UNION-based payloads",
    "Understand parameterized query defenses"
  ],
  "llm_config": { "preset": "challenge" },
  "custom_instructions": "Set in a corporate banking application."
}
```

### Expected Response

```json
{
  "game_content": {
    "description": "You are a penetration tester hired to assess FinanceCore's login portal...",
    "background_story": "A recent audit flagged suspicious query patterns in the production database...",
    "flag": "CTF{union_b4s3d_sql_1nj3ct10n}",
    "flag_format": "CTF{...}",
    "flag_validation": "exact_match",
    "max_score": 100,
    "hints": [
      { "id": 1, "level": "minimal",  "content": "What happens when you add a single quote to the input?", "suggested_cost": 5 },
      { "id": 2, "level": "guided",   "content": "Try determining the number of columns using ORDER BY.", "suggested_cost": 10 },
      { "id": 3, "level": "detailed", "content": "Use UNION SELECT to extract the flag from the secret_flags table.", "suggested_cost": 20 }
    ],
    "feedback_templates": {
      "correct": "Excellent! You captured the flag.",
      "invalid_format": "That doesn't look like a valid flag. Format is CTF{...}",
      "close": "You're on the right track — double-check your payload.",
      "wrong_approach": "That approach won't work here. Think about what type of injection is being tested."
    },
    "solutions": [
      {
        "method": "UNION-based SQL Injection",
        "steps": [
          "Test input with a single quote to confirm vulnerability",
          "Determine column count with ORDER BY",
          "Extract flag using UNION SELECT"
        ],
        "payload": "' UNION SELECT flag FROM secret_flags--",
        "explanation": "The application fails to sanitize user input before including it in the SQL query."
      }
    ],
    "educational_content": {
      "what_is": "SQL Injection is a vulnerability where unsanitized input is interpreted as SQL code.",
      "how_it_works": "Attackers break out of the data context by injecting SQL keywords and operators.",
      "real_world_examples": ["Login bypass using ' OR '1'='1", "Data exfiltration via UNION SELECT"],
      "prevention": "Use parameterized queries, input validation, and principle of least privilege.",
      "related_topics": ["NoSQL Injection", "XSS", "Command Injection"],
      "references": ["OWASP Top 10", "CWE-89"]
    },
    "environment": {
      "type": "web_application",
      "description": "A vulnerable login portal running Node.js + PostgreSQL",
      "required_tools": ["Browser", "Burp Suite", "curl"]
    }
  }
}
```

---

## `game_content` Field Reference by `task_type`

### Common fields (all task types)

| Field | Type | Required | Description |
|---|---|---|---|
| `task_type` | `"mcq"` \| `"sql"` \| `"conceptual"` | ✅ | Must match the requested `task_type` |
| `description` | String | ✅ | The question prompt shown to the learner. 50–1000 chars. |
| `hints` | Hint[] | ✅ | 0–7 hints. See hint structure below. |
| `feedback_templates.correct` | String | ✅ | Shown when learner answers correctly |
| `feedback_templates.incorrect` | String | ✅ | Shown when learner answers incorrectly |
| `feedback_templates.partial` | String | — | Shown when answer is partially correct |
| `feedback_templates.hint_used` | String | — | Shown when learner uses a hint |
| `max_score` | Number | — | Max points. Default: 100 |
| `time_limit` | Number | — | Time limit in minutes (optional) |

### Hint structure

```json
{
  "id": 1,
  "level": "guided",
  "content": "Think about what happens when the input contains a single quote.",
  "suggested_cost": 5
}
```

| Field | Type | Required | Values |
|---|---|---|---|
| `id` | Number | ✅ | Sequential: 1, 2, 3, … |
| `level` | String | ✅ | `"minimal"` \| `"guided"` \| `"detailed"` |
| `content` | String | ✅ | The hint text |
| `suggested_cost` | Number | — | Points to deduct when hint is used. Default: 5 |

### MCQ-specific fields

| Field | Type | Required | Description |
|---|---|---|---|
| `options` | `{ id, text, correct }[]` | ✅ | 2–6 options |
| `options[].id` | String | ✅ | e.g. `"A"`, `"B"`, `"C"`, `"D"` |
| `options[].text` | String | ✅ | Option text. Max 500 chars. |
| `options[].correct` | Boolean | ✅ | Exactly one option should be `true` |
| `correct_answer` | String | ✅ | The `id` of the correct option (e.g. `"A"`) |

### SQL-specific fields

| Field | Type | Required | Description |
|---|---|---|---|
| `database_schema` | String | — | DDL describing available tables. Shown to learner as reference. |
| `starter_code` | String | — | SQL pre-filled in the editor. Max 2000 chars. |
| `answer_key` | String \| Mixed | ✅ | Expected answer for grading |
| `test_data` | Object | — | Sample data to populate the sandbox DB |

### Conceptual-specific fields

| Field | Type | Required | Description |
|---|---|---|---|
| `expected_answer` | String | ✅ | Reference answer. Used for similarity scoring. Max 5000 chars. |
| `keywords` | String[] | — | Keywords that should appear in a correct answer |
| `min_length` | Number | — | Minimum answer length in characters (10–1000) |

---

## Error Handling

If content generation fails for any reason, return an HTTP error status (4xx/5xx) with a JSON body:

```json
{
  "error": "A short error message"
}
```

The backend will surface this to the instructor and will **not** update the scenario's status.

For partial failures (e.g. one question in a batch fails), include as much as was successfully generated — the backend handles missing `question_id`s gracefully by keeping those questions in `draft` state.
