/**
 * CTF (Capture The Flag) Scenario Schema
 *
 * @author Ying Wang
 * @date 2026-02-12
 * @version 1.0
 */

/**
 * Flag Validation Type
 * @typedef {'exact_match' | 'regex' | 'case_insensitive'} FlagValidationType
 */

/**
 * Environment Type
 * @typedef {'web_application' | 'pcap_file' | 'ssh_access' | 'virtual_network' | 'docker_container' | 'cloud_environment' | 'other'} EnvironmentType
 */

/**
 * Hint Level
 * @typedef {'minimal' | 'guided' | 'detailed'} HintLevel
 */

/**
 * Solution Difficulty
 * @typedef {'easy' | 'medium' | 'hard'} SolutionDifficulty
 */

/**
 * CTF File
 * @typedef {Object} CTFFile
 * @property {string} name
 * @property {string} url - Direct download link or path to the file
 * @property {string} [size] - e.g., "2.5 MB"
 * @property {string} [description] - What is this file and how is it relevant?
 * @property {string} [checksum] - MD5 or SHA256
 */

/**
 * CTF Environment
 * @typedef {Object} CTFEnvironment
 * @property {EnvironmentType} type
 * @property {string} [description] - Human-readable description
 * @property {string[]} [required_tools] - e.g., ["Wireshark", "Burp Suite"]
 * @property {Object} [access_info] - Flexible access information
 * @property {string} [url] - Direct URL if type is web_application
 * @property {Object} [credentials]
 * @property {string} credentials.username
 * @property {string} credentials.password
 * @property {CTFFile[]} [files] - PCAP files, config files, etc.
 * @property {string[]} [tech_stack] - e.g., ["PHP 7.4", "MySQL 5.7", "Apache 2.4"]
 */

/**
 * CTF Hint
 * Conforms to base schema's DetailedHint structure
 * @typedef {Object} CTFHint
 * @property {number} id - Sequential: 1, 2, 3, ...
 * @property {HintLevel} level
 * @property {string} content - The actual hint text
 * @property {number} suggested_cost - Suggested cost for gamification (points to deduct)
 * @property {string} [unlock_condition] - e.g., "after 5 minutes", "after 2 attempts"
 */

/**
 * CTF Feedback Templates
 * @typedef {Object} CTFFeedbackTemplates
 * @property {string} correct - Feedback when flag is correct
 * @property {string} invalid_format - Feedback when flag format is wrong
 * @property {string} [close] - Feedback when answer is close but not quite right
 * @property {string} [wrong_approach] - Feedback when using wrong method
 * @property {string} [time_warning] - Warning when time is running out
 */

/**
 * CTF Solution
 * @typedef {Object} CTFSolution
 * @property {string} method - e.g., "Union-based SQL Injection"
 * @property {SolutionDifficulty} difficulty
 * @property {string[]} steps - Step-by-step instructions
 * @property {string} [payload] - Actual command/code to execute
 * @property {string} explanation - Why this solution works
 * @property {string[]} [prerequisites] - Required knowledge
 */

/**
 * Educational Content
 * @typedef {Object} EducationalContent
 * @property {string} what_is - What is this vulnerability/technique?
 * @property {string} how_it_works - How does it work?
 * @property {string[]} [real_world_examples] - Famous incidents or cases
 * @property {string} prevention - How to prevent/mitigate
 * @property {string[]} [related_topics] - Related areas to explore
 * @property {string[]} [references] - Links to external resources
 */

/**
 * Gamification Config
 * @typedef {Object} GamificationConfig
 * @property {boolean} show_leaderboard - Default: true
 * @property {boolean} allow_retries - Default: true
 * @property {number} retry_penalty - Points deducted per retry (default: 5)
 * @property {boolean} time_bonus_enabled - Award bonus for fast completion
 * @property {'individual' | 'team'} collaboration_mode - Default: individual
 */

/**
 * CTF Game Content
 * @typedef {Object} CTFGameContent
 * @property {string} description - 300-600 chars - The task description
 * @property {string} [background_story] - 100-300 chars - optional narrative context
 * @property {string} flag - The flag to capture
 * @property {string} flag_format - e.g., "CTF{...}"
 * @property {FlagValidationType} flag_validation
 * @property {string} [flag_regex] - Required if validation is "regex"
 * @property {number} max_score - Default: 100
 * @property {CTFEnvironment} [environment]
 * @property {CTFHint[]} hints - Progressive Hints (3-7 hints)
 * @property {CTFFeedbackTemplates} feedback_templates
 * @property {CTFSolution[]} solutions - At least 1
 * @property {EducationalContent} [educational_content]
 */

/**
 * CTF Scenario
 * @typedef {Object} CTFScenario
 * @property {string} scenario_id
 * @property {'ctf'} scenario_type
 * @property {Object} basic_info
 * @property {Object} metadata
 * @property {CTFGameContent} game_content
 * @property {Object} [llm_config] - LLM configuration used for generation
 * @property {string} [custom_instructions] - Custom instructions provided by instructor
 * @property {GamificationConfig} [gamification_config]
 */

/**
 * Validation constraints for CTF scenarios
 */
const CTF_CONSTRAINTS = {
  description: {
    min_length: 300,
    max_length: 600
  },
  background_story: {
    min_length: 100,
    max_length: 300
  },
  hints: {
    min_count: 3,
    max_count: 7
  },
  solutions: {
    min_count: 1
  },
  flag: {
    pattern: /^CTF\{[^\}]+\}$/,
    min_length: 10,
    max_length: 100
  }
};

/**
 * Check if a scenario is a CTF scenario
 * @param {*} scenario
 * @returns {boolean}
 */
function isCTFScenario(scenario) {
  return scenario && scenario.scenario_type === 'ctf';
}

/**
 * Validate CTF scenario against constraints
 * @param {CTFScenario} scenario
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateCTFScenario(scenario) {
  const errors = [];

  // Validate description length
  const descLen = scenario.game_content.description.length;
  if (descLen < CTF_CONSTRAINTS.description.min_length ||
      descLen > CTF_CONSTRAINTS.description.max_length) {
    errors.push(`Description must be ${CTF_CONSTRAINTS.description.min_length}-${CTF_CONSTRAINTS.description.max_length} characters`);
  }

  // Validate flag format
  if (!CTF_CONSTRAINTS.flag.pattern.test(scenario.game_content.flag)) {
    errors.push('Flag must match format CTF{...}');
  }

  // Validate hints count
  const hintCount = scenario.game_content.hints.length;
  if (hintCount < CTF_CONSTRAINTS.hints.min_count ||
      hintCount > CTF_CONSTRAINTS.hints.max_count) {
    errors.push(`Must have ${CTF_CONSTRAINTS.hints.min_count}-${CTF_CONSTRAINTS.hints.max_count} hints`);
  }

  // Validate solutions count
  if (scenario.game_content.solutions.length < CTF_CONSTRAINTS.solutions.min_count) {
    errors.push(`Must have at least ${CTF_CONSTRAINTS.solutions.min_count} solution`);
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Convert a stored CTF scenario document to the flat game format
 * expected by the gamification team (matches game_scenarios collection shape).
 * @param {Object} s - CTF scenario plain object (result of .toObject())
 * @returns {Object} flat game-format document
 */
function toCTFGameFormat(s) {
  return {
    scenario_id:      s.scenario_id,
    scenario_type:    'ctf',
    topic:            s.basic_info.topic,
    subtopic:         s.basic_info.subtopic,
    difficulty:       s.basic_info.difficulty,
    mission_prompt:   s.game_content.description,
    background_story: s.game_content.background_story,
    flag_format:      s.game_content.flag_format,
    hints:            (s.game_content.hints || []).map(h => typeof h === 'string' ? h : h.content),
    environment:      s.game_content.environment
  };
}

module.exports = {
  CTF_CONSTRAINTS,
  isCTFScenario,
  validateCTFScenario,
  toCTFGameFormat
};
