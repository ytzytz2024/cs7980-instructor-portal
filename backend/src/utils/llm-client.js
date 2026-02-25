/**
 * LLM Client
 * Calls the LLM teammate's generation service.
 *
 * To integrate:
 *   Add LLM_SERVICE_URL=https://... to your .env file.
 *   Without it, falls back to mock content generator.
 *
 * Expected request:  POST LLM_SERVICE_URL
 *   Body: { scenario_type, task_type, topic, subtopic, difficulty,
 *           estimated_time, learning_objectives, llm_config?, custom_instructions? }
 *
 * Expected response: { game_content: { task_type, description, hints, options?, ... } }
 */

const LLM_SERVICE_URL = process.env.LLM_SERVICE_URL;

/**
 * Call the LLM service with scenario parameters.
 * Returns parsed response containing game_content.
 *
 * @param {Object} params - Scenario parameters
 * @returns {Promise<{ game_content: Object }>}
 * @throws {Error} 'MOCK_MODE: ...' if LLM_SERVICE_URL not set
 */
async function callLLM(params) {
  if (!LLM_SERVICE_URL) {
    throw new Error('MOCK_MODE: No LLM_SERVICE_URL set. Using mock content generator.');
  }

  const response = await fetch(LLM_SERVICE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`LLM service returned ${response.status}: ${text.slice(0, 200)}`);
  }

  const data = await response.json();

  if (!data.game_content) {
    throw new Error('LLM service response missing "game_content" field.');
  }

  return data;
}

module.exports = { callLLM };
