/**
 * Scenario Template Mongoose Model
 * Stores reusable LLM generation templates for instructors
 *
 * @author Ying Wang
 * @date 2026-02-17
 * @version 1.0
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;
const { TEMPLATE_CONSTRAINTS } = require('../schemas/scenario-template.schema');
const { LLMConfigSchema } = require('../schemas/scenarios/base-scenario.schema');

const TemplateInfoSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: TEMPLATE_CONSTRAINTS.name.min_length,
    maxlength: TEMPLATE_CONSTRAINTS.name.max_length
  },
  description: {
    type: String,
    trim: true,
    maxlength: TEMPLATE_CONSTRAINTS.description.max_length
  }
}, { _id: false });

// Per-question config used by quiz templates (replaces the old flat task_type field)
const QuestionConfigSchema = new Schema({
  task_type: {
    type: String,
    enum: ['mcq', 'sql', 'conceptual'],
    required: true
  },
  difficulty: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'expert'],
    required: true
  },
  estimated_time: { type: Number, min: 1 }
}, { _id: false });

const ScenarioParamsSchema = new Schema({
  topic: { type: String, trim: true },
  subtopic: { type: String, trim: true },
  difficulty: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'expert']
    // Used by CTF templates (scenario-level difficulty). Not used by quiz templates.
  },
  scenario_type: {
    type: String,
    enum: ['ctf', 'quiz']
  },
  estimated_time: { type: Number, min: 1 }, // CTF only
  learning_objectives: [{ type: String }],
  llm_config: LLMConfigSchema,
  // Quiz templates: per-question type/difficulty/time config (replaces old flat task_type)
  question_configs: { type: [QuestionConfigSchema], default: undefined }
}, { _id: false });

const TemplateMetadataSchema = new Schema({
  created_by: {
    type: String,
    required: true,
    index: true
  },
  created_at: {
    type: Date,
    default: Date.now
  },
  visibility: {
    type: String,
    enum: ['private', 'public', 'shared'],
    default: 'private'
  },
  shared_with: [{
    type: String
  }]
}, { _id: false });

const ScenarioTemplateSchema = new Schema({
  template_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  template_info: {
    type: TemplateInfoSchema,
    required: true
  },
  scenario_params: {
    type: ScenarioParamsSchema,
    required: true
  },
  custom_instructions: {
    type: String,
    trim: true,
    maxlength: TEMPLATE_CONSTRAINTS.custom_instructions.max_length
  },
  metadata: {
    type: TemplateMetadataSchema,
    required: true
  }
}, {
  timestamps: true,
  collection: 'scenario_templates'
});

ScenarioTemplateSchema.set('toJSON', {
  transform: function(doc, ret) {
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

const ScenarioTemplateModel = mongoose.model('ScenarioTemplate', ScenarioTemplateSchema);

module.exports = { ScenarioTemplateModel };
