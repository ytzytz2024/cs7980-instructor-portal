# Scenario JSON Schema

This document defines the schema for game scenario data. Scenarios are loaded from a JSON file (e.g. `scenarios_seed.json`) and validated by the game before use.

## Root structure

The payload is an **array of scenario objects**, or an object with a `scenarios` array:

- **Array form:** `[ { scenario_id, topic, ... }, ... ]`
- **Object form:** `{ "scenarios": [ ... ] }` (the loader normalizes to an array)

## Scenario object

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `scenario_id` | string | Yes | Unique identifier (e.g. `"sql-injection-1"`, `"xss-mcq-1"`). |
| `topic` | string | Yes | High-level topic (e.g. `"SQL Injection"`, `"XSS"`, `"Security Fundamentals"`). |
| `subtopic` | string | No | Optional subtopic (e.g. `"Authentication Bypass"`). Omit or empty string if not used. |
| `task_type` | string | Yes | One of: `"sql"`, `"mcq"`, `"conceptual"`. Determines which UI and validation to use. |
| `mission_prompt` | string | Yes | The task description shown to the user (mission text). |
| `hints` | string[] | Yes | Ordered list of hint strings. Can be empty `[]`. |
| `starter_code` | string | No | For `task_type === "sql"`: initial content of the SQL editor. |
| `options` | array | No | For `task_type === "mcq"`: list of `{ "id": string, "text": string, "correct": boolean }`. |
| `correct_answer` | string \| any | No | For MCQ/conceptual: expected answer or key (e.g. option id or text). |
| `answer_key` | array \| any | No | For SQL: expected result rows for validation (structure matches game answer keys). |

## Task types

- **`sql`** – SQL challenge. Should include `starter_code` (optional) and `answer_key` for validation.
- **`mcq`** – Multiple choice. Should include `options` and `correct_answer` (or infer from `options[].correct`).
- **`conceptual`** – Theory/short answer. May use `options` (single choice) or `correct_answer` for validation.

## Example (minimal)

```json
{
  "scenario_id": "sql-list-incidents",
  "topic": "SQL Injection",
  "subtopic": "Data exposure",
  "task_type": "sql",
  "mission_prompt": "List all incidents from the 'Incident' table.",
  "hints": ["Use SELECT and FROM with the table name."],
  "starter_code": "SELECT",
  "answer_key": []
}
```

## Notes

- This schema can be extended later (e.g. `tasks[]` for multi-step scenarios). The loader validates only the fields listed above; extra fields are allowed.
- The seed file is a placeholder that matches this schema.
