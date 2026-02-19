/**
 * CTF Scenario Mongoose Model
 * MongoDB schema definition for CTF scenarios
 *
 * @author Ying Wang
 * @date 2026-02-12
 * @version 1.0
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;
const { CTF_CONSTRAINTS, validateCTFScenario } = require('../schemas/scenarios/ctf-scenario.schema');
const { LLMConfigSchema, BasicInfoSchema, GamificationConfigSchema, MetadataSchema } = require('../schemas/scenarios/base-scenario.schema');

/**
 * Hint Sub-schema
 */
const HintSchema = new Schema({
  id: {
    type: Number,
    required: true
  },
  level: {
    type: String,
    enum: ['minimal', 'guided', 'detailed'],
    required: true
  },
  content: {
    type: String,
    required: true,
    trim: true
  },
  suggested_cost: {
    type: Number,
    required: true,
    min: 0
  },
  unlock_condition: {
    type: String,
    trim: true
  }
}, { _id: false });

/**
 * Solution Sub-schema
 */
const SolutionSchema = new Schema({
  method: {
    type: String,
    required: true,
    trim: true
  },
  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard'],
    required: true
  },
  steps: [{
    type: String,
    required: true
  }],
  payload: {
    type: String,
    trim: true
  },
  explanation: {
    type: String,
    required: true,
    trim: true
  },
  prerequisites: [{
    type: String
  }]
}, { _id: false });

/**
 * File Sub-schema (for environment files)
 */
const FileSchema = new Schema({
  name: {
    type: String,
    required: true
  },
  url: {
    type: String,
    required: true
  },
  size: {
    type: String
  },
  description: {
    type: String
  },
  checksum: {
    type: String
  }
}, { _id: false });

/**
 * Environment Sub-schema
 */
const EnvironmentSchema = new Schema({
  type: {
    type: String,
    enum: [
      'web_application',
      'pcap_file',
      'ssh_access',
      'virtual_network',
      'docker_container',
      'cloud_environment',
      'other'
    ],
    required: true
  },
  description: {
    type: String,
    trim: true
  },
  required_tools: [{
    type: String
  }],
  access_info: {
    type: Schema.Types.Mixed // Flexible structure
  },
  url: {
    type: String,
    trim: true
  },
  credentials: {
    username: { type: String },
    password: { type: String }
  },
  files: [FileSchema],
  tech_stack: [{
    type: String
  }]
}, { _id: false });

/**
 * Educational Content Sub-schema
 */
const EducationalContentSchema = new Schema({
  what_is: {
    type: String,
    required: true,
    trim: true
  },
  how_it_works: {
    type: String,
    required: true,
    trim: true
  },
  real_world_examples: [{
    type: String
  }],
  prevention: {
    type: String,
    required: true,
    trim: true
  },
  related_topics: [{
    type: String
  }],
  references: [{
    type: String
  }]
}, { _id: false });

/**
 * Feedback Templates Sub-schema
 */
const FeedbackTemplatesSchema = new Schema({
  correct: {
    type: String,
    required: true,
    trim: true
  },
  invalid_format: {
    type: String,
    required: true,
    trim: true
  },
  close: {
    type: String,
    trim: true
  },
  wrong_approach: {
    type: String,
    trim: true
  },
  time_warning: {
    type: String,
    trim: true
  }
}, {
  _id: false,
  strict: false // Allow additional custom feedback fields
});

/**
 * Game Content Sub-schema
 */
const GameContentSchema = new Schema({
  description: {
    type: String,
    required: true,
    minlength: CTF_CONSTRAINTS.description.min_length,
    maxlength: CTF_CONSTRAINTS.description.max_length,
    trim: true
  },
  background_story: {
    type: String,
    minlength: CTF_CONSTRAINTS.background_story.min_length,
    maxlength: CTF_CONSTRAINTS.background_story.max_length,
    trim: true
  },
  flag: {
    type: String,
    required: true,
    match: CTF_CONSTRAINTS.flag.pattern,
    trim: true
  },
  flag_format: {
    type: String,
    default: 'CTF{...}',
    trim: true
  },
  flag_validation: {
    type: String,
    enum: ['exact_match', 'regex', 'case_insensitive'],
    default: 'exact_match'
  },
  flag_regex: {
    type: String,
    trim: true
  },
  max_score: {
    type: Number,
    default: 100,
    min: 0
  },
  environment: EnvironmentSchema,
  hints: {
    type: [HintSchema],
    required: true,
    validate: {
      validator: function(hints) {
        return hints.length >= CTF_CONSTRAINTS.hints.min_count && hints.length <= CTF_CONSTRAINTS.hints.max_count;
      },
      message: `Must have between ${CTF_CONSTRAINTS.hints.min_count} and ${CTF_CONSTRAINTS.hints.max_count} hints`
    }
  },
  feedback_templates: {
    type: FeedbackTemplatesSchema,
    required: true
  },
  solutions: {
    type: [SolutionSchema],
    required: true,
    validate: {
      validator: function(solutions) {
        return solutions.length >= CTF_CONSTRAINTS.solutions.min_count;
      },
      message: `Must have at least ${CTF_CONSTRAINTS.solutions.min_count} solution`
    }
  },
  educational_content: EducationalContentSchema
}, { _id: false });

/**
 * Main CTF Scenario Schema
 */
const CTFScenarioSchema = new Schema({
  scenario_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  scenario_type: {
    type: String,
    enum: ['ctf'],
    default: 'ctf',
    immutable: true // Cannot be changed after creation
  },

  basic_info: {
    type: BasicInfoSchema,
    required: true
  },

  game_content: {
    type: GameContentSchema,
    required: false // Optional at draft stage; validated conditionally in pre-save
  },

  llm_config: LLMConfigSchema,

  custom_instructions: {
    type: String,
    trim: true,
    maxlength: 2000
  },

  gamification_config: GamificationConfigSchema,

  metadata: {
    type: MetadataSchema,
    required: true
  }
}, {
  timestamps: true, // Automatically manage createdAt and updatedAt
  collection: 'ctf_scenarios' // Collection name in MongoDB
});

/**
 * Indexes for better query performance
 */
CTFScenarioSchema.index({ 'basic_info.topic': 1 });
CTFScenarioSchema.index({ 'basic_info.difficulty': 1 });
CTFScenarioSchema.index({ 'metadata.status': 1 });
CTFScenarioSchema.index({ 'metadata.created_by': 1 });
CTFScenarioSchema.index({ 'metadata.created_at': -1 }); // Sort by newest

/**
 * Pre-save middleware
 * Updates the updated_at timestamp and version
 */
CTFScenarioSchema.pre('save', function(next) {
  this.metadata.updated_at = new Date();

  // Increment version if not a new document
  if (!this.isNew) {
    this.metadata.version += 1;
  }

  // Require game_content when moving to pending_review or published
  const requiresContent = ['pending_review', 'published'].includes(this.metadata.status);
  if (requiresContent && !this.game_content) {
    return next(new Error('game_content is required for pending_review and published scenarios'));
  }

  next();
});

/**
 * Instance Methods
 */

// Publish scenario
CTFScenarioSchema.methods.publish = function() {
  this.metadata.status = 'published';
  return this.save();
};

// Archive scenario
CTFScenarioSchema.methods.archive = function() {
  this.metadata.status = 'archived';
  return this.save();
};

// Save as draft
CTFScenarioSchema.methods.saveDraft = function() {
  this.metadata.status = 'draft';
  return this.save();
};

/**
 * Static Methods
 */

// Find published scenarios
CTFScenarioSchema.statics.findPublished = function() {
  return this.find({ 'metadata.status': 'published' });
};

// Find scenarios by instructor
CTFScenarioSchema.statics.findByInstructor = function(instructorId) {
  return this.find({ 'metadata.created_by': instructorId });
};

// Find scenarios by topic
CTFScenarioSchema.statics.findByTopic = function(topic) {
  return this.find({ 'basic_info.topic': topic });
};

// Find scenarios by status
CTFScenarioSchema.statics.findByStatus = function(status) {
  return this.find({ 'metadata.status': status });
};

/**
 * Virtual properties
 */

// Get full title with difficulty
CTFScenarioSchema.virtual('fullTitle').get(function() {
  return `${this.basic_info.title} (${this.basic_info.difficulty})`;
});

// Check if scenario is editable
CTFScenarioSchema.virtual('isEditable').get(function() {
  return ['draft', 'pending_review'].includes(this.metadata.status);
});

// Check if scenario is published
CTFScenarioSchema.virtual('isPublished').get(function() {
  return this.metadata.status === 'published';
});

/**
 * Configure toJSON to include virtuals
 */
CTFScenarioSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    // Remove MongoDB _id, keep scenario_id
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

/**
 * Create and export the model
 */
const CTFScenarioModel = mongoose.model('CTFScenario', CTFScenarioSchema);

/**
 * Helper function to create a new CTF scenario
 * @param {Object} scenarioData - Partial scenario data
 * @param {string} instructorId - Instructor ID
 * @returns {Promise} Created scenario document
 */
async function createCTFScenario(scenarioData, instructorId) {
  const scenario = new CTFScenarioModel({
    scenario_id: new mongoose.Types.ObjectId().toString(),
    scenario_type: 'ctf',
    ...scenarioData,
    metadata: {
      created_by: instructorId,
      created_at: new Date(),
      updated_at: new Date(),
      version: 1,
      status: 'draft',
      llm_generated: scenarioData.llm_config ? true : false
    }
  });

  return await scenario.save();
}

/**
 * Helper function to validate CTF scenario data
 * Delegates to schema's validateCTFScenario; skips game_content checks for drafts.
 * @param {Object} data - Scenario data to validate
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateCTFScenarioData(data) {
  if (!data.game_content) {
    return { valid: true, errors: [] };
  }
  return validateCTFScenario(data);
}

module.exports = {
  CTFScenarioModel,
  createCTFScenario,
  validateCTFScenarioData
};
