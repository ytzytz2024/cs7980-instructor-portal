/**
 * Quiz Scenario Mongoose Model
 * MongoDB schema definition for Quiz scenarios (MCQ, SQL, Conceptual)
 *
 * @author Ying Wang
 * @date 2026-02-17
 * @version 1.0
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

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
    maxlength: 500
  },
  is_correct: {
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
    minlength: 50,
    maxlength: 1000,
    trim: true
  },
  hints: {
    type: [HintSchema],
    default: [],
    validate: {
      validator: function(hints) {
        return hints.length <= 7;
      },
      message: 'Cannot have more than 7 hints'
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
    maxlength: 2000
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
    maxlength: 5000
  },
  keywords: [{
    type: String,
    trim: true
  }],
  min_length: {
    type: Number,
    min: 10,
    max: 1000
  }
}, { _id: false });

/**
 * Basic Info Sub-schema
 */
const BasicInfoSchema = new Schema({
  title: {
    type: String,
    required: true,
    minlength: 1,
    maxlength: 200,
    trim: true
  },
  topic: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  subtopic: {
    type: String,
    trim: true
  },
  difficulty: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'expert'],
    required: true,
    index: true
  },
  estimated_time: {
    type: Number,
    required: true,
    min: 1
  },
  learning_objectives: {
    type: [{ type: String }],
    required: true,
    validate: {
      validator: function(objectives) {
        return objectives.length >= 1;
      },
      message: 'Must have at least 1 learning objective'
    }
  },
  tags: [{
    type: String,
    trim: true
  }]
}, { _id: false });

/**
 * LLM Config Sub-schema
 */
const LLMConfigSchema = new Schema({
  preset: {
    type: String,
    enum: ['beginner-friendly', 'balanced', 'challenge', 'custom']
  },
  creativity: {
    type: Number,
    min: 0,
    max: 1
  },
  hint_detail_level: {
    type: Number,
    min: 0,
    max: 1
  },
  feedback_detail_level: {
    type: Number,
    min: 0,
    max: 1
  },
  assessment_strictness: {
    type: Number,
    min: 0,
    max: 1
  },
  explanation_depth: {
    type: Number,
    min: 0,
    max: 1
  },
  hint_count: {
    type: Number,
    min: 0,
    max: 7
  },
  narrative_style: {
    type: String,
    enum: ['realistic', 'gamified', 'academic']
  },
  communication_style: {
    type: String,
    enum: ['professional', 'friendly', 'mentor', 'peer']
  }
}, { _id: false });

/**
 * Gamification Config Sub-schema
 */
const GamificationConfigSchema = new Schema({
  show_leaderboard: {
    type: Boolean,
    default: true
  },
  allow_retries: {
    type: Boolean,
    default: true
  },
  retry_penalty: {
    type: Number,
    default: 5,
    min: 0
  },
  time_bonus_enabled: {
    type: Boolean,
    default: false
  },
  collaboration_mode: {
    type: String,
    enum: ['individual', 'team'],
    default: 'individual'
  }
}, { _id: false });

/**
 * Metadata Sub-schema
 */
const MetadataSchema = new Schema({
  created_at: {
    type: Date,
    default: Date.now
  },
  updated_at: {
    type: Date,
    default: Date.now
  },
  created_by: {
    type: String,
    required: true,
    index: true
  },
  version: {
    type: Number,
    default: 1,
    min: 1
  },
  status: {
    type: String,
    enum: ['draft', 'pending_review', 'published', 'archived'],
    default: 'draft',
    index: true
  },
  llm_generated: {
    type: Boolean,
    default: false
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
 */
function validateQuizScenarioData(data) {
  const errors = [];

  if (data.game_content) {
    const descLen = data.game_content.description?.length || 0;
    if (descLen < 50 || descLen > 1000) {
      errors.push(`Description must be 50-1000 characters (current: ${descLen})`);
    }

    if (data.game_content.hints && data.game_content.hints.length > 7) {
      errors.push('Cannot have more than 7 hints');
    }

    const taskType = data.game_content.task_type;
    if (taskType === 'mcq') {
      if (!data.game_content.options || data.game_content.options.length < 2) {
        errors.push('MCQ must have at least 2 options');
      }
      const hasCorrect = data.game_content.options?.some(o => o.is_correct);
      if (!hasCorrect && !data.game_content.correct_answer) {
        errors.push('MCQ must have at least one correct answer');
      }
    } else if (taskType === 'sql') {
      if (!data.game_content.answer_key) {
        errors.push('SQL task must have an answer_key');
      }
    } else if (taskType === 'conceptual') {
      if (!data.game_content.expected_answer && !data.game_content.keywords) {
        errors.push('Conceptual task must have expected_answer or keywords');
      }
    }
  }

  if (data.basic_info?.learning_objectives) {
    if (data.basic_info.learning_objectives.length < 1) {
      errors.push('Must have at least 1 learning objective');
    }
  }

  return { valid: errors.length === 0, errors };
}

module.exports = {
  QuizScenarioModel,
  createQuizScenario,
  validateQuizScenarioData
};
