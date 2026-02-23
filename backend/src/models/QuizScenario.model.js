/**
 * Quiz Scenario Mongoose Model
 * MongoDB schema definition for Quiz scenarios (MCQ, SQL, Conceptual)
 *
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;
const { QUIZ_CONSTRAINTS, validateQuizScenario } = require('../schemas/scenarios/quiz-scenario.schema');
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
    default: 5,
    min: 0
  },
  unlock_condition: {
    type: String,
    trim: true
  }
}, { _id: false });

/**
 * MCQ Option Sub-schema
 */
const MCQOptionSchema = new Schema({
  id: {
    type: String,
    required: true
  },
  text: {
    type: String,
    required: true,
    trim: true,
    maxlength: QUIZ_CONSTRAINTS.mcq.option_text.max_length
  },
  correct: {
    type: Boolean,
    required: true,
    default: false
  }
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
  incorrect: {
    type: String,
    required: true,
    trim: true
  },
  partial: {
    type: String,
    trim: true
  },
  invalid_format: {
    type: String,
    trim: true
  },
  hint_used: {
    type: String,
    trim: true
  }
}, {
  _id: false,
  strict: false
});

/**
 * Game Content Sub-schema
 * Supports three task types: mcq, sql, conceptual
 */
const GameContentSchema = new Schema({
  task_type: {
    type: String,
    enum: ['sql', 'mcq', 'conceptual'],
    required: true
  },
  description: {
    type: String,
    required: true,
    minlength: QUIZ_CONSTRAINTS.description.min_length,
    maxlength: QUIZ_CONSTRAINTS.description.max_length,
    trim: true
  },
  hints: {
    type: [HintSchema],
    default: [],
    validate: {
      validator: function(hints) {
        return hints.length <= QUIZ_CONSTRAINTS.hints.max_count;
      },
      message: `Cannot have more than ${QUIZ_CONSTRAINTS.hints.max_count} hints`
    }
  },
  feedback_templates: {
    type: FeedbackTemplatesSchema,
    required: true
  },
  max_score: {
    type: Number,
    default: 100,
    min: 0
  },
  time_limit: {
    type: Number,
    min: 1
  },

  // MCQ-specific fields
  options: {
    type: [MCQOptionSchema],
    default: undefined
  },
  correct_answer: {
    type: String,
    trim: true
  },

  // SQL-specific fields
  starter_code: {
    type: String,
    trim: true,
    maxlength: QUIZ_CONSTRAINTS.sql.starter_code.max_length
  },
  answer_key: {
    type: Schema.Types.Mixed
  },
  database_schema: {
    type: String,
    trim: true
  },
  test_data: {
    type: Schema.Types.Mixed
  },

  // Conceptual-specific fields
  expected_answer: {
    type: String,
    trim: true,
    maxlength: QUIZ_CONSTRAINTS.conceptual.expected_answer.max_length
  },
  keywords: [{
    type: String,
    trim: true
  }],
  min_length: {
    type: Number,
    min: QUIZ_CONSTRAINTS.conceptual.min_length.min,
    max: QUIZ_CONSTRAINTS.conceptual.min_length.max
  }
}, { _id: false });

/**
 * Main Quiz Scenario Schema
 */
const QuizScenarioSchema = new Schema({
  scenario_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  scenario_type: {
    type: String,
    enum: ['quiz'],
    default: 'quiz',
    immutable: true
  },

  // Quiz-specific: set by instructor when creating the draft (before LLM generation)
  task_type: {
    type: String,
    enum: ['mcq', 'sql', 'conceptual'],
    required: true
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
  timestamps: true,
  collection: 'quiz_scenarios'
});

/**
 * Indexes
 */
QuizScenarioSchema.index({ 'basic_info.topic': 1 });
QuizScenarioSchema.index({ 'basic_info.difficulty': 1 });
QuizScenarioSchema.index({ 'metadata.status': 1 });
QuizScenarioSchema.index({ 'metadata.created_by': 1 });
QuizScenarioSchema.index({ 'metadata.created_at': -1 });
QuizScenarioSchema.index({ task_type: 1 });

/**
 * Pre-save middleware
 */
QuizScenarioSchema.pre('save', function(next) {
  this.metadata.updated_at = new Date();

  if (!this.isNew) {
    this.metadata.version += 1;
  }

  // Require game_content when moving to pending_review or published
  const requiresContent = ['pending_review', 'published'].includes(this.metadata.status);
  if (requiresContent && !this.game_content) {
    return next(new Error('game_content is required for pending_review and published scenarios'));
  }

  // Enforce task_type consistency: game_content.task_type must match root task_type
  if (this.game_content && this.game_content.task_type !== this.task_type) {
    return next(new Error(
      `game_content.task_type "${this.game_content.task_type}" does not match scenario task_type "${this.task_type}"`
    ));
  }

  next();
});

/**
 * Instance Methods
 */
QuizScenarioSchema.methods.publish = function() {
  this.metadata.status = 'published';
  return this.save();
};

QuizScenarioSchema.methods.archive = function() {
  this.metadata.status = 'archived';
  return this.save();
};

QuizScenarioSchema.methods.saveDraft = function() {
  this.metadata.status = 'draft';
  return this.save();
};

/**
 * Static Methods
 */
QuizScenarioSchema.statics.findPublished = function() {
  return this.find({ 'metadata.status': 'published' });
};

QuizScenarioSchema.statics.findByInstructor = function(instructorId) {
  return this.find({ 'metadata.created_by': instructorId });
};

QuizScenarioSchema.statics.findByTopic = function(topic) {
  return this.find({ 'basic_info.topic': topic });
};

QuizScenarioSchema.statics.findByStatus = function(status) {
  return this.find({ 'metadata.status': status });
};

/**
 * Virtual properties
 */
QuizScenarioSchema.virtual('fullTitle').get(function() {
  return `${this.basic_info.title} (${this.basic_info.difficulty})`;
});

QuizScenarioSchema.virtual('isEditable').get(function() {
  return ['draft', 'pending_review'].includes(this.metadata.status);
});

QuizScenarioSchema.virtual('isPublished').get(function() {
  return this.metadata.status === 'published';
});

QuizScenarioSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

const QuizScenarioModel = mongoose.model('QuizScenario', QuizScenarioSchema);

/**
 * Helper: create a new Quiz scenario
 */
async function createQuizScenario(scenarioData, instructorId) {
  const scenario = new QuizScenarioModel({
    scenario_id: new mongoose.Types.ObjectId().toString(),
    scenario_type: 'quiz',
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
 * Helper: validate quiz scenario data
 * Delegates to schema's validateQuizScenario; skips game_content checks for drafts.
 * @param {Object} data - Scenario data to validate
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateQuizScenarioData(data) {
  if (!data.game_content) {
    return { valid: true, errors: [] };
  }
  return validateQuizScenario(data);
}

module.exports = {
  QuizScenarioModel,
  createQuizScenario,
  validateQuizScenarioData
};
