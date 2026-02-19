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

const TEMPLATE_CATEGORIES = [
  'Web Security',
  'Network Security',
  'Cryptography',
  'System Security',
  'Cloud Security',
  'Forensics',
  'Reverse Engineering',
  'Mobile Security',
  'IoT Security',
  'General'
];

/**
 * LLM Config Sub-schema (shared with scenario models)
 */
const LLMConfigSchema = new Schema({
  preset: {
    type: String,
    enum: ['beginner-friendly', 'balanced', 'challenge', 'custom']
  },
  creativity: { type: Number, min: 0, max: 1 },
  hint_detail_level: { type: Number, min: 0, max: 1 },
  feedback_detail_level: { type: Number, min: 0, max: 1 },
  assessment_strictness: { type: Number, min: 0, max: 1 },
  explanation_depth: { type: Number, min: 0, max: 1 },
  hint_count: { type: Number, min: 0, max: 7 },
  narrative_style: { type: String, enum: ['realistic', 'gamified', 'academic'] },
  communication_style: { type: String, enum: ['professional', 'friendly', 'mentor', 'peer'] }
}, { _id: false });

const TemplateInfoSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 100
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500
  },
  category: {
    type: String,
    enum: TEMPLATE_CATEGORIES,
    default: 'General'
  }
}, { _id: false });

const ScenarioParamsSchema = new Schema({
  topic: { type: String, trim: true },
  subtopic: { type: String, trim: true },
  difficulty: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'expert']
  },
  scenario_type: {
    type: String,
    enum: ['ctf', 'quiz']
  },
  estimated_time: { type: Number, min: 1 },
  learning_objectives: [{ type: String }],
  llm_config: LLMConfigSchema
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
    maxlength: 2000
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

module.exports = { ScenarioTemplateModel, TEMPLATE_CATEGORIES };
