/**
 * GameScenario Mongoose Model
 *
 * One document per question — supports granular question selection by the learner portal.
 * Written when an instructor publishes a scenario (one doc per question); deleted when archived.
 * Gamification/learner portal reads this collection directly — no HTTP auth required.
 *
 * CTF: still one document per scenario (scenario_id = question_id for CTF).
 * Quiz: one document per question; all questions in a scenario share scenario_id + background_story.
 *
 * Collection name: game_scenarios
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

const MCQOptionSchema = new Schema({
  id:      { type: String, required: true },
  text:    { type: String, required: true },
  correct: { type: Boolean, required: true }
}, { _id: false });

const GameScenarioSchema = new Schema({
  // ── Identity ─────────────────────────────────────────────────
  // For quiz: unique per question. For CTF: same as scenario_id.
  question_id:   { type: String, required: true, unique: true, index: true },

  // Groups questions that belong to the same storyline
  scenario_id:   { type: String, required: true, index: true },
  scenario_type: { type: String, enum: ['quiz', 'ctf'], required: true },

  // ── Scenario-level context (shared across questions in the same scenario) ──
  topic:            { type: String, required: true },
  subtopic:         { type: String },
  background_story: { type: String },

  // ── Question-level fields ─────────────────────────────────────
  task_type:      { type: String, enum: ['sql', 'mcq', 'conceptual', 'ctf'] },
  difficulty:     { type: String, enum: ['beginner', 'intermediate', 'advanced', 'expert'] },
  estimated_time: { type: Number },

  // Mission description shown to the player
  mission_prompt: { type: String, required: true },

  // Hints as plain strings (normalized from instructor's detailed hint objects)
  hints: [{ type: String }],

  // ── MCQ-specific ──────────────────────────────────────────────
  options:        { type: [MCQOptionSchema] },
  correct_answer: { type: String },

  // ── SQL-specific ──────────────────────────────────────────────
  starter_code: { type: String },
  answer_key:   { type: Schema.Types.Mixed },

  // ── CTF-specific ──────────────────────────────────────────────
  flag_format:  { type: String },
  environment:  { type: Schema.Types.Mixed },

  // ── Sync metadata ─────────────────────────────────────────────
  published_at: { type: Date, default: Date.now }

}, {
  collection: 'game_scenarios',
  timestamps: false
});

const GameScenarioModel = mongoose.model('GameScenario', GameScenarioSchema);

module.exports = { GameScenarioModel };
