/**
 * Quiz Scenario Schema
 * Integrates requirements from gamification team
 *
 * @author Ying Wang
 * @date 2026-02-12
 * @version 1.0
 *
 * Note: This schema integrates with the gamification team's scenario-schema.md
 * Field mapping:
 * - mission_prompt (gamification) -> description (our schema)
 * - task_type (gamification) -> task_type (quiz-specific field)
 */

/**
 * Task Types
 * Maps to gamification's task_type field
 * @typedef {'sql' | 'mcq' | 'conceptual'} TaskType
 */

/**
 * Quiz Option (for MCQ tasks)
 * @typedef {Object} QuizOption
 * @property {string} id - Unique identifier for this option
 * @property {string} text - The option text shown to user
 * @property {boolean} correct - Whether this is the correct answer
 */

/**
 * Hint Structure
 * Supports both simple (gamification) and detailed (instructor) formats
 * @typedef {string | DetailedHint} Hint
 */

/**
 * Detailed Hint (for instructor-created content)
 * @typedef {Object} DetailedHint
 * @property {number} id - Sequential: 1, 2, 3, ...
 * @property {'minimal' | 'guided' | 'detailed'} level - Hint detail level
 * @property {string} content - The actual hint text
 * @property {number} [suggested_cost] - Points to deduct (for gamification)
 * @property {string} [unlock_condition] - e.g., "after 5 minutes", "after 2 attempts"
 */

/**
 * Quiz Feedback Templates
 * @typedef {Object} QuizFeedbackTemplates
 * @property {string} correct - Feedback when answer is correct
 * @property {string} incorrect - Feedback when answer is wrong
 * @property {string} [partial] - Feedback when partially correct (if applicable)
 * @property {string} [invalid_format] - Feedback when answer format is wrong
 * @property {string} [hint_used] - Feedback when user uses a hint
 */

/**
 * Quiz Game Content
 * @typedef {Object} QuizGameContent
 * @property {TaskType} task_type - Type of quiz task
 * @property {string} description - The task description (maps to gamification's mission_prompt)
 * @property {Hint[]} hints - Progressive hints (can be simple strings or detailed objects)
 * @property {QuizFeedbackTemplates} feedback_templates - Response templates
 * @property {number} [max_score] - Maximum points for this quiz (default: 100)
 * @property {number} [time_limit] - Time limit in minutes (optional)
 *
 * // MCQ-specific fields (when task_type === "mcq")
 * @property {QuizOption[]} [options] - Multiple choice options
 * @property {string} [correct_answer] - The correct answer (option id or can be inferred from options)
 *
 * // SQL-specific fields (when task_type === "sql")
 * @property {string} [starter_code] - Initial SQL code in editor
 * @property {any[]} [answer_key] - Expected result rows for validation
 * @property {string} [database_schema] - Description of available tables/schema
 * @property {Object} [test_data] - Sample data for the database
 *
 * // Conceptual-specific fields (when task_type === "conceptual")
 * @property {string} [expected_answer] - Expected answer text or pattern
 * @property {string[]} [keywords] - Keywords to check in student's answer
 * @property {number} [min_length] - Minimum answer length in characters
 */

/**
 * Quiz Scenario
 * Extends BaseScenario with quiz-specific game content
 *
 * @typedef {Object} QuizScenario
 * @property {string} scenario_id - UUID
 * @property {'quiz'} scenario_type - Must be "quiz"
 * @property {Object} basic_info - From BaseScenario (topic, subtopic, etc.)
 * @property {Object} metadata - From BaseScenario (created_at, updated_at, etc.)
 * @property {QuizGameContent} game_content - Quiz-specific content
 * @property {Object} [llm_config] - LLM configuration used for generation
 * @property {string} [custom_instructions] - Custom instructions from instructor
 * @property {Object} [gamification_config] - Gamification settings
 */

/**
 * Validation constraints for Quiz scenarios
 */
const QUIZ_CONSTRAINTS = {
  description: {
    min_length: 50,
    max_length: 1000
  },
  hints: {
    min_count: 0,  // Hints are optional per gamification schema
    max_count: 7
  },
  // MCQ constraints
  mcq: {
    options: {
      min_count: 2,
      max_count: 6
    },
    option_text: {
      min_length: 1,
      max_length: 500
    }
  },
  // SQL constraints
  sql: {
    starter_code: {
      max_length: 2000
    }
  },
  // Conceptual constraints
  conceptual: {
    expected_answer: {
      max_length: 5000
    },
    min_length: {
      min: 10,
      max: 1000
    }
  }
};

/**
 * Check if a scenario is a Quiz scenario
 * @param {*} scenario
 * @returns {boolean}
 */
function isQuizScenario(scenario) {
  return scenario && scenario.scenario_type === 'quiz';
}

/**
 * Validate Quiz scenario against constraints
 * @param {QuizScenario} scenario
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateQuizScenario(scenario) {
  const errors = [];

  // Validate description length
  const descLen = scenario.game_content.description.length;
  if (descLen < QUIZ_CONSTRAINTS.description.min_length ||
      descLen > QUIZ_CONSTRAINTS.description.max_length) {
    errors.push(`Description must be ${QUIZ_CONSTRAINTS.description.min_length}-${QUIZ_CONSTRAINTS.description.max_length} characters`);
  }

  // Validate hints count
  const hintCount = scenario.game_content.hints.length;
  if (hintCount > QUIZ_CONSTRAINTS.hints.max_count) {
    errors.push(`Cannot have more than ${QUIZ_CONSTRAINTS.hints.max_count} hints`);
  }

  // Task-type specific validation
  const taskType = scenario.game_content.task_type;

  if (taskType === 'mcq') {
    // Validate MCQ options
    if (!scenario.game_content.options || scenario.game_content.options.length < QUIZ_CONSTRAINTS.mcq.options.min_count) {
      errors.push(`MCQ must have at least ${QUIZ_CONSTRAINTS.mcq.options.min_count} options`);
    }
    if (scenario.game_content.options && scenario.game_content.options.length > QUIZ_CONSTRAINTS.mcq.options.max_count) {
      errors.push(`MCQ cannot have more than ${QUIZ_CONSTRAINTS.mcq.options.max_count} options`);
    }

    // Validate that at least one option is marked as correct
    if (scenario.game_content.options) {
      const hasCorrect = scenario.game_content.options.some(opt => opt.correct);
      if (!hasCorrect && !scenario.game_content.correct_answer) {
        errors.push('MCQ must have at least one correct answer (either in options or correct_answer field)');
      }
    }
  } else if (taskType === 'sql') {
    // Validate SQL-specific fields
    if (!scenario.game_content.answer_key) {
      errors.push('SQL task must have an answer_key for validation');
    }
  } else if (taskType === 'conceptual') {
    // Validate conceptual-specific fields
    if (!scenario.game_content.expected_answer && !scenario.game_content.keywords) {
      errors.push('Conceptual task must have either expected_answer or keywords for validation');
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Normalize hints to consistent format
 * Converts simple string hints to detailed hint objects
 * @param {Hint[]} hints
 * @returns {DetailedHint[]}
 */
function normalizeHints(hints) {
  return hints.map((hint, index) => {
    if (typeof hint === 'string') {
      return {
        id: index + 1,
        level: 'guided',
        content: hint,
        suggested_cost: 5 // default cost
      };
    }
    return hint;
  });
}

/**
 * Transform frontend game format to database format
 * Maps gamification's scenario format to our schema
 * @param {Object} gameScenario - Scenario from gamification team
 * @returns {QuizScenario}
 */
function fromGameFormat(gameScenario) {
  return {
    scenario_id: gameScenario.scenario_id,
    scenario_type: 'quiz',
    basic_info: {
      title: gameScenario.mission_prompt.substring(0, 100), // Use first 100 chars as title
      topic: gameScenario.topic,
      subtopic: gameScenario.subtopic || '',
      difficulty: 'intermediate', // Default, should be set by instructor
      estimated_time: 15, // Default, should be set by instructor
      learning_objectives: [] // Should be filled by instructor
    },
    game_content: {
      task_type: gameScenario.task_type,
      description: gameScenario.mission_prompt,
      hints: gameScenario.hints || [],
      options: gameScenario.options,
      correct_answer: gameScenario.correct_answer,
      starter_code: gameScenario.starter_code,
      answer_key: gameScenario.answer_key,
      feedback_templates: {
        correct: 'Correct! Well done.',
        incorrect: 'Not quite right. Try again.'
      }
    }
  };
}

/**
 * Transform database format to frontend game format
 * Maps our schema to gamification's expected format
 * @param {QuizScenario} dbScenario - Scenario from database
 * @returns {Object} - Game format scenario
 */
function toGameFormat(dbScenario) {
  const gameScenario = {
    scenario_id: dbScenario.scenario_id,
    topic: dbScenario.basic_info.topic,
    subtopic: dbScenario.basic_info.subtopic,
    task_type: dbScenario.game_content.task_type,
    mission_prompt: dbScenario.game_content.description,
    hints: dbScenario.game_content.hints.map(h =>
      typeof h === 'string' ? h : h.content
    )
  };

  // Add task-type specific fields
  if (dbScenario.game_content.task_type === 'mcq') {
    gameScenario.options = dbScenario.game_content.options;
    gameScenario.correct_answer = dbScenario.game_content.correct_answer;
  } else if (dbScenario.game_content.task_type === 'sql') {
    gameScenario.starter_code = dbScenario.game_content.starter_code;
    gameScenario.answer_key = dbScenario.game_content.answer_key;
  } else if (dbScenario.game_content.task_type === 'conceptual') {
    gameScenario.correct_answer = dbScenario.game_content.expected_answer;
  }

  return gameScenario;
}

module.exports = {
  QUIZ_CONSTRAINTS,
  isQuizScenario,
  validateQuizScenario,
  normalizeHints,
  fromGameFormat,
  toGameFormat
};
