/**
 * GameScenario Mongoose Model
 *
 * Flat "publish snapshot" collection shared with the Gamification team.
 * Written when an instructor publishes a scenario; deleted when archived.
 * Gamification team reads this collection directly — no HTTP auth required.
 *
 * Format matches scenarios_seed.json expected by the game frontend.
 * Collection name: game_scenarios
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

/**
 * MCQ Option sub-schema (matches gamification team's format)
 */
const MCQOptionSchema = new Schema({
  id:      { type: String, required: true },
  text:    { type: String, required: true },
  correct: { type: Boolean, required: true }
}, { _id: false });

/**
 * Flat GameScenario schema
 * Common fields apply to both quiz and CTF.
 * Task-type-specific fields are only populated when relevant.
 */
const GameScenarioSchema = new Schema({
  // ── Common ──────────────────────────────────────────────────
  scenario_id:   { type: String, required: true, unique: true, index: true },
  scenario_type: { type: String, enum: ['quiz', 'ctf'], required: true },
  topic:         { type: String, required: true },
  subtopic:      { type: String },
  difficulty:    { type: String, enum: ['beginner', 'intermediate', 'advanced', 'expert'] },

  // Mission description shown to the player
  mission_prompt: { type: String, required: true },

  // Hints as plain strings (normalized from instructor's detailed hint objects)
  hints: [{ type: String }],

  // ── Quiz-only ────────────────────────────────────────────────
  // Present when scenario_type === 'quiz'
  task_type:    { type: String, enum: ['sql', 'mcq', 'conceptual'] },

  // MCQ
  options:       { type: [MCQOptionSchema] },
  correct_answer: { type: String },

  // SQL
  starter_code: { type: String },
  answer_key:   { type: Schema.Types.Mixed }, // array of expected result rows

  // ── CTF-only ─────────────────────────────────────────────────
  // Present when scenario_type === 'ctf'
  background_story: { type: String },
  flag_format:      { type: String },
  environment:      { type: Schema.Types.Mixed }, // flexible environment config

  // ── Sync metadata ─────────────────────────────────────────────
  published_at: { type: Date, default: Date.now }

}, {
  collection: 'game_scenarios',
  timestamps: false // We track published_at manually
});

const GameScenarioModel = mongoose.model('GameScenario', GameScenarioSchema);

module.exports = { GameScenarioModel };
