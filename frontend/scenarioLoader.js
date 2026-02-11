/**
 * Loads and validates scenario seed JSON for the game.
 * Returns { success: true, scenarios } or { success: false, error }.
 * Does not throw errors; all failures are reported via the return value.
 */

const VALID_TASK_TYPES = ['sql', 'mcq', 'conceptual'];
const SCENARIOS_SEED_PATH = 'data/scenarios_seed.json';

/**
 * Validates a single scenario object. Returns null if valid, or an error string.
 * @param {object} scenario
 * @param {number} index - Index in the array (for error messages).
 * @returns {string|null}
 */
function validateScenario(scenario, index) {
  if (!scenario || typeof scenario !== 'object') { // checks if scenario exists and is an object
    return `Scenario at index ${index} is not an object.`;
  }
  if (typeof scenario.scenario_id !== 'string' || !scenario.scenario_id.trim()) { // checks if id is a string and isn't empty
    return `Scenario at index ${index} has missing or invalid scenario_id.`;
  }
  if (typeof scenario.topic !== 'string' || !scenario.topic.trim()) { // checks if topic is a string and isn't empty
    return `Scenario at index ${index} has missing or invalid topic.`;
  }
  if (typeof scenario.task_type !== 'string' || !VALID_TASK_TYPES.includes(scenario.task_type)) { // checks if task_type is a string and is one of the valid task types
    return `Scenario at index ${index} has missing or invalid task_type (must be one of: ${VALID_TASK_TYPES.join(', ')}).`;
  }
  if (typeof scenario.mission_prompt !== 'string') { // checks if mission_prompt is a string
    return `Scenario at index ${index} has missing or invalid mission_prompt.`;
  }
  if (!Array.isArray(scenario.hints)) { // checks if hints is an array
    return `Scenario at index ${index} has missing or invalid hints (must be an array).`;
  }
  return null; // No errors found aka valid scenario
}

/**
 * Normalizes the payload to an array of scenarios.
 * Accepts either an array of scenarios or an object with a "scenarios" array.
 * @param {any} data - Parsed JSON.
 * @returns {{ scenarios: array, error: string|null }}
 */
function normalizeToScenarios(data) {
  if (Array.isArray(data)) { // checks if data is an array
    return { scenarios: data, error: null }; // returns the data as an array of scenarios
  }
  if (data && typeof data === 'object' && Array.isArray(data.scenarios)) { // checks if data is an object and has a "scenarios" array
    return { scenarios: data.scenarios, error: null }; // returns the "scenarios" array as an array of scenarios
  }
  return {
    scenarios: [],
    error: 'Invalid format: expected an array of scenarios or an object with a "scenarios" array.'
  };
}

/**
 * Loads the scenario seed file, parses it, and validates structure.
 * @returns {Promise<{ success: true, scenarios: object[] } | { success: false, error: string }>}
 */
async function loadAndValidateScenarios() {
  try {
    const response = await fetch(SCENARIOS_SEED_PATH);
    if (!response.ok) { // checks HTTP response status
      throw new Error('Could not load scenarios: ' + (response.statusText || response.status));
    }

    const data = await response.json(); // parses the response body as JSON 
    const { scenarios, error: normError } = normalizeToScenarios(data); // normalizes the data to an array of scenarios
    if (normError) {
      return { success: false, error: normError }; // returns an error if the data is not normalized
    }
    if (scenarios.length === 0) {
      return { success: false, error: 'No scenarios found in the seed file.' }; // returns an error if no scenarios are found
    }
    for (let i = 0; i < scenarios.length; i++) {
      const err = validateScenario(scenarios[i], i); // validates each scenario
      if (err) {
        return { success: false, error: err }; // returns an error if the scenario is not valid
      }
    }
    return { success: true, scenarios }; // returns the scenarios if they are valid
  } catch (err) { // catches any errors
    const message = err && err.message ? err.message : 'Failed to load or parse scenario data.';
    return { success: false, error: message };
  }
}

// Expose for use in main.js (loaded before main.js in the game page)
window.loadAndValidateScenarios = loadAndValidateScenarios;
