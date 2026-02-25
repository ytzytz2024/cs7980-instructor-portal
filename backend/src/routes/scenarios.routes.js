/**
 * Scenarios Routes
 * CRUD + state management for CTF and Quiz scenarios
 *
 * State machine:
 *   draft → (generate) → pending_review → (publish) → published → (archive) → archived
 *   archived → (restore) → published
 *   published → (edit with changes) → NEW scenario in pending_review (original unchanged)
 *
 */

const express = require('express');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth.middleware');
const { CTFScenarioModel, QuizScenarioModel, ScenarioTemplateModel, GameScenarioModel } = require('../models');
const { generateMockContent } = require('../utils/mock-llm');
const { callLLM } = require('../utils/llm-client');
const { toGameFormat } = require('../schemas/scenarios/quiz-scenario.schema');

const router = express.Router();
router.use(authMiddleware);

// ─────────────────────────────────────────────
// Helpers for game_scenarios sync
// ─────────────────────────────────────────────

/**
 * Build flat CTF game-format from a CTF scenario document object.
 * Mirrors the format in game.routes.js.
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

/**
 * Upsert a published scenario into the game_scenarios collection.
 * Silently logs errors so a sync failure never blocks the publish response.
 */
async function syncToGameScenarios(scenario) {
  try {
    const obj = scenario.toObject();
    const gameData = scenario.scenario_type === 'quiz'
      ? toGameFormat(obj)
      : toCTFGameFormat(obj);

    await GameScenarioModel.findOneAndUpdate(
      { scenario_id: scenario.scenario_id },
      { ...gameData, published_at: new Date() },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    console.log(`[game_scenarios] synced ${scenario.scenario_id}`);
  } catch (syncErr) {
    console.error(`[game_scenarios] failed to sync ${scenario.scenario_id}:`, syncErr.message);
  }
}

/**
 * Remove a scenario from game_scenarios (called on archive or delete).
 */
async function removeFromGameScenarios(scenarioId) {
  try {
    await GameScenarioModel.deleteOne({ scenario_id: scenarioId });
    console.log(`[game_scenarios] removed ${scenarioId}`);
  } catch (syncErr) {
    console.error(`[game_scenarios] failed to remove ${scenarioId}:`, syncErr.message);
  }
}

/**
 * Returns the appropriate Mongoose model based on scenario type string
 */
function getModel(type) {
  if (type === 'ctf') return CTFScenarioModel;
  if (type === 'quiz') return QuizScenarioModel;
  return null;
}

/**
 * Find a scenario by scenario_id across both collections
 * Returns { scenario, model } or { scenario: null }
 */
async function findScenarioById(id) {
  let scenario = await CTFScenarioModel.findOne({ scenario_id: id });
  if (scenario) return { scenario, model: CTFScenarioModel };

  scenario = await QuizScenarioModel.findOne({ scenario_id: id });
  if (scenario) return { scenario, model: QuizScenarioModel };

  return { scenario: null, model: null };
}

// ─────────────────────────────────────────────
// GET /api/scenarios
// List scenarios with optional filters
// Query: status, type, topic, difficulty, search
// ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  const { status, type, topic, difficulty, search } = req.query;

  const buildFilter = () => {
    const filter = {};
    if (status) filter['metadata.status'] = status;
    if (topic) filter['basic_info.topic'] = { $regex: topic, $options: 'i' };
    if (difficulty) filter['basic_info.difficulty'] = difficulty;
    if (search) filter['basic_info.title'] = { $regex: search, $options: 'i' };
    return filter;
  };

  try {
    const filter = buildFilter();
    let results = [];

    if (!type || type === 'ctf') {
      const ctfScenarios = await CTFScenarioModel.find(filter).sort({ 'metadata.created_at': -1 });
      results = results.concat(ctfScenarios.map(s => s.toJSON()));
    }

    if (!type || type === 'quiz') {
      const quizScenarios = await QuizScenarioModel.find(filter).sort({ 'metadata.created_at': -1 });
      results = results.concat(quizScenarios.map(s => s.toJSON()));
    }

    // Sort merged results by created_at descending
    results.sort((a, b) =>
      new Date(b.metadata.created_at) - new Date(a.metadata.created_at)
    );

    res.json({ scenarios: results, total: results.length });
  } catch (err) {
    console.error('[GET /scenarios]', err);
    res.status(500).json({ error: 'Failed to fetch scenarios' });
  }
});

// ─────────────────────────────────────────────
// POST /api/scenarios
// Create a new draft (basic_info only, no game_content yet)
// Body: { scenario_type, basic_info, task_type? (required for quiz), llm_config?, custom_instructions? }
// ─────────────────────────────────────────────
router.post('/', async (req, res) => {
  const { scenario_type, basic_info, task_type, llm_config, custom_instructions, gamification_config } = req.body;

  if (!scenario_type || !basic_info) {
    return res.status(400).json({ error: 'scenario_type and basic_info are required' });
  }

  if (scenario_type === 'quiz' && !task_type) {
    return res.status(400).json({ error: 'task_type is required for quiz scenarios (mcq, sql, or conceptual)' });
  }

  const Model = getModel(scenario_type);
  if (!Model) {
    return res.status(400).json({ error: `Invalid scenario_type: ${scenario_type}. Must be 'ctf' or 'quiz'` });
  }

  try {
    const scenario = new Model({
      scenario_id: new mongoose.Types.ObjectId().toString(),
      scenario_type,
      ...(scenario_type === 'quiz' && { task_type }),
      basic_info,
      llm_config: llm_config || null,
      custom_instructions: custom_instructions || '',
      gamification_config: gamification_config || undefined,
      metadata: {
        created_by: req.instructor.instructor_id,
        created_at: new Date(),
        updated_at: new Date(),
        version: 1,
        status: 'draft',
        llm_generated: false
      }
    });

    await scenario.save();
    res.status(201).json(scenario.toJSON());
  } catch (err) {
    console.error('[POST /scenarios]', err);
    res.status(500).json({ error: 'Failed to create scenario', details: err.message });
  }
});

// ─────────────────────────────────────────────
// GET /api/scenarios/:id
// ─────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }
    res.json(scenario.toJSON());
  } catch (err) {
    console.error('[GET /scenarios/:id]', err);
    res.status(500).json({ error: 'Failed to fetch scenario' });
  }
});

// ─────────────────────────────────────────────
// PUT /api/scenarios/:id
// Update scenario.
//   - draft / pending_review → update in-place
//   - published → create NEW scenario (new ID) in pending_review; original unchanged
// Body: any updatable fields (basic_info, llm_config, custom_instructions, game_content)
// ─────────────────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    const status = scenario.metadata.status;
    const { basic_info, llm_config, custom_instructions, game_content, gamification_config } = req.body;

    if (status === 'archived') {
      return res.status(400).json({ error: 'Cannot edit an archived scenario. Restore it first.' });
    }

    if (status === 'draft' || status === 'pending_review') {
      // Update in-place
      if (basic_info) Object.assign(scenario.basic_info, basic_info);
      if (llm_config !== undefined) scenario.llm_config = llm_config;
      if (custom_instructions !== undefined) scenario.custom_instructions = custom_instructions;
      if (game_content !== undefined) scenario.game_content = game_content;
      if (gamification_config !== undefined) scenario.gamification_config = gamification_config;

      await scenario.save();
      return res.json({ scenario: scenario.toJSON(), isNewVersion: false });
    }

    // Status is 'published' — create a new scenario with a new ID
    const Model = getModel(scenario.scenario_type);
    const originalData = scenario.toJSON();

    const newScenario = new Model({
      scenario_id: new mongoose.Types.ObjectId().toString(),
      scenario_type: originalData.scenario_type,
      basic_info: basic_info ? { ...originalData.basic_info, ...basic_info } : originalData.basic_info,
      game_content: game_content !== undefined ? game_content : originalData.game_content,
      llm_config: llm_config !== undefined ? llm_config : originalData.llm_config,
      custom_instructions: custom_instructions !== undefined ? custom_instructions : originalData.custom_instructions,
      gamification_config: gamification_config !== undefined ? gamification_config : originalData.gamification_config,
      metadata: {
        created_by: req.instructor.instructor_id,
        created_at: new Date(),
        updated_at: new Date(),
        version: 1,
        status: 'pending_review',
        llm_generated: originalData.metadata.llm_generated
      }
    });

    await newScenario.save();
    return res.status(201).json({ scenario: newScenario.toJSON(), isNewVersion: true });
  } catch (err) {
    console.error('[PUT /scenarios/:id]', err);
    res.status(500).json({ error: 'Failed to update scenario', details: err.message });
  }
});

// ─────────────────────────────────────────────
// DELETE /api/scenarios/:id
// ─────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const { scenario, model } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    await model.deleteOne({ scenario_id: req.params.id });
    await removeFromGameScenarios(req.params.id);
    res.json({ message: 'Scenario deleted successfully' });
  } catch (err) {
    console.error('[DELETE /scenarios/:id]', err);
    res.status(500).json({ error: 'Failed to delete scenario' });
  }
});

// ─────────────────────────────────────────────
// POST /api/scenarios/:id/generate
// Run mock LLM generation → sets status to pending_review
// Requires: scenario must be in 'draft' status
// ─────────────────────────────────────────────
router.post('/:id/generate', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    if (scenario.metadata.status !== 'draft') {
      return res.status(400).json({ error: 'Only draft scenarios can be generated. Use /regenerate for pending_review.' });
    }

    const { basic_info, scenario_type, task_type } = scenario;
    if (!basic_info.topic || !basic_info.difficulty || !basic_info.learning_objectives?.length) {
      return res.status(400).json({ error: 'basic_info must include topic, difficulty, and at least one learning_objective before generating' });
    }

    let gameContent;
    try {
      const result = await callLLM({
        scenario_type,
        task_type,
        topic: basic_info.topic,
        subtopic: basic_info.subtopic,
        difficulty: basic_info.difficulty,
        estimated_time: basic_info.estimated_time,
        learning_objectives: basic_info.learning_objectives,
        llm_config: scenario.llm_config || undefined,
        custom_instructions: scenario.custom_instructions || undefined
      });
      gameContent = result.game_content;
    } catch (llmErr) {
      if (llmErr.message.startsWith('MOCK_MODE')) {
        console.log('[generate] No LLM_SERVICE_URL, using mock content');
        gameContent = generateMockContent(scenario_type, basic_info);
      } else {
        throw llmErr;
      }
    }

    scenario.game_content = gameContent;
    scenario.metadata.status = 'pending_review';
    scenario.metadata.llm_generated = true;

    await scenario.save();
    res.json(scenario.toJSON());
  } catch (err) {
    console.error('[POST /scenarios/:id/generate]', err);
    res.status(500).json({ error: 'Failed to generate content', details: err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/scenarios/:id/regenerate
// Re-run mock LLM → stays in pending_review with updated content
// Requires: scenario must be in 'pending_review' status
// ─────────────────────────────────────────────
router.post('/:id/regenerate', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    if (scenario.metadata.status !== 'pending_review') {
      return res.status(400).json({ error: 'Only pending_review scenarios can be regenerated' });
    }

    let gameContent;
    try {
      const result = await callLLM({
        scenario_type: scenario.scenario_type,
        task_type: scenario.task_type,
        topic: scenario.basic_info.topic,
        subtopic: scenario.basic_info.subtopic,
        difficulty: scenario.basic_info.difficulty,
        estimated_time: scenario.basic_info.estimated_time,
        learning_objectives: scenario.basic_info.learning_objectives,
        llm_config: scenario.llm_config || undefined,
        custom_instructions: scenario.custom_instructions || undefined
      });
      gameContent = result.game_content;
    } catch (llmErr) {
      if (llmErr.message.startsWith('MOCK_MODE')) {
        console.log('[regenerate] No LLM_SERVICE_URL, using mock content');
        gameContent = generateMockContent(scenario.scenario_type, scenario.basic_info);
      } else {
        throw llmErr;
      }
    }

    scenario.game_content = gameContent;
    scenario.metadata.llm_generated = true;

    await scenario.save();
    res.json(scenario.toJSON());
  } catch (err) {
    console.error('[POST /scenarios/:id/regenerate]', err);
    res.status(500).json({ error: 'Failed to regenerate content', details: err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/scenarios/:id/publish
// Approve & publish → pending_review → published
// ─────────────────────────────────────────────
router.post('/:id/publish', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    if (scenario.metadata.status !== 'pending_review') {
      return res.status(400).json({ error: 'Only pending_review scenarios can be published' });
    }

    await scenario.publish();
    await syncToGameScenarios(scenario);
    res.json(scenario.toJSON());
  } catch (err) {
    console.error('[POST /scenarios/:id/publish]', err);
    res.status(500).json({ error: 'Failed to publish scenario', details: err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/scenarios/:id/archive
// published → archived
// ─────────────────────────────────────────────
router.post('/:id/archive', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    if (scenario.metadata.status !== 'published') {
      return res.status(400).json({ error: 'Only published scenarios can be archived' });
    }

    await scenario.archive();
    await removeFromGameScenarios(scenario.scenario_id);
    res.json(scenario.toJSON());
  } catch (err) {
    console.error('[POST /scenarios/:id/archive]', err);
    res.status(500).json({ error: 'Failed to archive scenario', details: err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/scenarios/:id/restore
// archived → published
// ─────────────────────────────────────────────
router.post('/:id/restore', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    if (scenario.metadata.status !== 'archived') {
      return res.status(400).json({ error: 'Only archived scenarios can be restored' });
    }

    scenario.metadata.status = 'published';
    await scenario.save();
    await syncToGameScenarios(scenario);
    res.json(scenario.toJSON());
  } catch (err) {
    console.error('[POST /scenarios/:id/restore]', err);
    res.status(500).json({ error: 'Failed to restore scenario', details: err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/scenarios/:id/save-as-template
// Save a scenario's input params as a reusable template.
// Works for any status (draft, pending_review, published, archived).
// Body: { template_name (required), description?, category?, visibility? }
// ─────────────────────────────────────────────
router.post('/:id/save-as-template', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    const { template_name, description, category, visibility } = req.body;
    if (!template_name) {
      return res.status(400).json({ error: 'template_name is required' });
    }

    const template = new ScenarioTemplateModel({
      template_id: new mongoose.Types.ObjectId().toString(),
      template_info: {
        name: template_name,
        description: description || '',
        category: category || 'General'
      },
      scenario_params: {
        topic:               scenario.basic_info.topic,
        subtopic:            scenario.basic_info.subtopic,
        difficulty:          scenario.basic_info.difficulty,
        scenario_type:       scenario.scenario_type,
        estimated_time:      scenario.basic_info.estimated_time,
        learning_objectives: scenario.basic_info.learning_objectives,
        llm_config:          scenario.llm_config || undefined
      },
      custom_instructions: scenario.custom_instructions || '',
      metadata: {
        created_by: req.instructor.instructor_id,
        created_at: new Date(),
        visibility: visibility || 'private'
      }
    });

    await template.save();
    res.status(201).json(template.toJSON());
  } catch (err) {
    console.error('[POST /scenarios/:id/save-as-template]', err);
    res.status(500).json({ error: 'Failed to save as template', details: err.message });
  }
});

module.exports = router;
