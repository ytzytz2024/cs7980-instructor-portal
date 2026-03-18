/**
 * Quiz Scenario Mongoose Model
 * MongoDB schema definition for Quiz scenarios (MCQ, SQL, Conceptual)
 *
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;
const { QUIZ_CONSTRAINTS, validateQuizScenario } = require('../schemas/scenarios/quiz-scenario.schema');
const { LLMConfigSchema, GamificationConfigSchema, MetadataSchema } = require('../schemas/scenarios/base-scenario.schema');

/**
 * Quiz-specific BasicInfo — no difficulty/estimated_time (those are per-question)
 */
const QuizBasicInfoSchema = new Schema({
  title: { type: String, required: true, minlength: 1, maxlength: 200, trim: true },
  topic: { type: String, required: true, trim: true, index: true },
  subtopic: { type: String, trim: true },
  learning_objectives: {
    type: [{ type: String }],
    required: true,
    validate: {
      validator: function(objectives) { return objectives.length >= 1; },
      message: 'Must have at least 1 learning objective'
    }
  },
  tags: [{ type: String, trim: true }]
}, { _id: false });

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
 * Question Sub-schema — one question within a scenario (storyline)
 * task_type, difficulty, estimated_time are set by instructor at draft creation.
 * game_content is filled by LLM at generate time.
 */
const QuestionSchema = new Schema({
  question_id: { type: String, required: true },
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
  estimated_time: { type: Number, required: true, min: 1 },
  generated: { type: Boolean, default: false },
  game_content: { type: GameContentSchema }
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
    type: QuizBasicInfoSchema,
    required: true
  },

  // LLM-generated storyline shared by all questions; populated at generate time
  background_story: {
    type: String,
    trim: true
  },

  questions: {
    type: [QuestionSchema],
    required: true,
    validate: {
      validator: function(qs) { return qs.length >= 1; },
      message: 'Must have at least 1 question'
    }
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
QuizScenarioSchema.index({ 'metadata.status': 1 });
QuizScenarioSchema.index({ 'metadata.created_by': 1 });
QuizScenarioSchema.index({ 'metadata.created_at': -1 });
QuizScenarioSchema.index({ 'questions.task_type': 1 });
QuizScenarioSchema.index({ 'questions.difficulty': 1 });

/**
 * Pre-save middleware
 */
QuizScenarioSchema.pre('save', function(next) {
  this.metadata.updated_at = new Date();

  if (!this.isNew) {
    this.metadata.version += 1;
  }

  // pending_review and published require ALL questions to be generated
  const requiresContent = ['pending_review', 'published'].includes(this.metadata.status);
  if (requiresContent) {
    const allGenerated = this.questions.every(q => q.generated);
    if (!allGenerated) {
      return next(new Error('All questions must be generated before moving to pending_review or published'));
    }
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

// Recompute status from questions[].generated flags.
// Call after any generate/regenerate op before saving.
// Does not touch published or archived scenarios.
QuizScenarioSchema.methods.syncStatus = function() {
  if (['published', 'archived'].includes(this.metadata.status)) return;
  const allGenerated = this.questions.every(q => q.generated);
  this.metadata.status = allGenerated ? 'pending_review' : 'draft';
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
 * Helper: create a new Quiz scenario (always starts as draft, no game_content yet)
 * @param {Object} scenarioData
 *   basic_info: { title, topic, subtopic?, learning_objectives[], tags? }
 *   questions:  [{ task_type, difficulty, estimated_time, question_id? }]
 *   llm_config?, custom_instructions?, gamification_config?
 * @param {string} instructorId
 */
async function createQuizScenario(scenarioData, instructorId) {
  const scenario = new QuizScenarioModel({
    scenario_id: new mongoose.Types.ObjectId().toString(),
    scenario_type: 'quiz',
    basic_info: scenarioData.basic_info,
    questions: (scenarioData.questions || []).map(q => ({
      question_id: q.question_id || new mongoose.Types.ObjectId().toString(),
      task_type: q.task_type,
      difficulty: q.difficulty,
      estimated_time: q.estimated_time,
      generated: false
    })),
    llm_config: scenarioData.llm_config || null,
    custom_instructions: scenarioData.custom_instructions || '',
    gamification_config: scenarioData.gamification_config || undefined,
    metadata: {
      created_by: instructorId,
      created_at: new Date(),
      updated_at: new Date(),
      version: 1,
      status: 'draft',
      llm_generated: false
    }
  });

  return await scenario.save();
}

/**
 * Helper: validate quiz scenario data
 * Skips validation if no questions have been generated yet.
 */
function validateQuizScenarioData(data) {
  const anyGenerated = data.questions?.some(q => q.generated);
  if (!anyGenerated) {
    return { valid: true, errors: [] };
  }
  return validateQuizScenario(data);
}

module.exports = {
  QuizScenarioModel,
  createQuizScenario,
  validateQuizScenarioData
};
