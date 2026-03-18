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
const { generateMockContent, generateScenarioContent, regenerateQuestionContent } = require('../utils/mock-llm');
const { callLLM } = require('../utils/llm-client');
const { toGameFormat } = require('../schemas/scenarios/quiz-scenario.schema');
const { toCTFGameFormat } = require('../schemas/scenarios/ctf-scenario.schema');

const router = express.Router();
router.use(authMiddleware);

// ─────────────────────────────────────────────
// Helpers for game_scenarios sync
// ─────────────────────────────────────────────

/**
 * Upsert a published scenario into the game_scenarios collection.
 * Silently logs errors so a sync failure never blocks the publish response.
 */
async function syncToGameScenarios(scenario) {
  try {
    const obj = scenario.toObject();

    if (scenario.scenario_type === 'quiz') {
      // One document per question — delete old docs then upsert each question
      const docs = toGameFormat(obj);
      await GameScenarioModel.deleteMany({ scenario_id: scenario.scenario_id });
      if (docs.length > 0) {
        await GameScenarioModel.insertMany(docs.map(d => ({ ...d, published_at: new Date() })));
      }
      console.log(`[game_scenarios] synced ${docs.length} questions for ${scenario.scenario_id}`);
    } else {
      // CTF: one document per scenario, keyed by scenario_id (reuse as question_id)
      const gameData = toCTFGameFormat(obj);
      await GameScenarioModel.findOneAndUpdate(
        { question_id: scenario.scenario_id },
        { ...gameData, question_id: scenario.scenario_id, published_at: new Date() },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      console.log(`[game_scenarios] synced ${scenario.scenario_id}`);
    }
  } catch (syncErr) {
    console.error(`[game_scenarios] failed to sync ${scenario.scenario_id}:`, syncErr.message);
  }
}

/**
 * Remove a scenario from game_scenarios (called on archive or delete).
 */
async function removeFromGameScenarios(scenarioId) {
  try {
    await GameScenarioModel.deleteMany({ scenario_id: scenarioId });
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

  const buildFilter = (scenarioType) => {
    const filter = {};
    if (status) filter['metadata.status'] = status;
    if (topic) filter['basic_info.topic'] = { $regex: topic, $options: 'i' };
    if (search) filter['basic_info.title'] = { $regex: search, $options: 'i' };
    if (difficulty) {
      // CTF stores difficulty at scenario level; quiz stores it per question
      if (scenarioType === 'quiz') {
        filter['questions'] = { $elemMatch: { difficulty } };
      } else {
        filter['basic_info.difficulty'] = difficulty;
      }
    }
    return filter;
  };

  try {
    let results = [];

    if (!type || type === 'ctf') {
      const ctfScenarios = await CTFScenarioModel.find(buildFilter('ctf')).sort({ 'metadata.created_at': -1 });
      results = results.concat(ctfScenarios.map(s => s.toJSON()));
    }

    if (!type || type === 'quiz') {
      const quizScenarios = await QuizScenarioModel.find(buildFilter('quiz')).sort({ 'metadata.created_at': -1 });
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
// Create a scenario draft, with optional immediate LLM generation.
// Body for quiz: { scenario_type: 'quiz', basic_info, questions: [{task_type, difficulty, estimated_time}], llm_config?, custom_instructions?, generate? }
// Body for ctf:  { scenario_type: 'ctf',  basic_info, llm_config?, custom_instructions?, generate? }
//   generate: false (default) → save as draft only
//   generate: true            → save draft then call LLM immediately
//     quiz: generates background_story + all questions' game_content → pending_review
//     ctf:  generates game_content → pending_review
// ─────────────────────────────────────────────
router.post('/', async (req, res) => {
  const { scenario_type, basic_info, questions, llm_config, custom_instructions, gamification_config, generate } = req.body;

  if (!scenario_type || !basic_info) {
    return res.status(400).json({ error: 'scenario_type and basic_info are required' });
  }

  if (scenario_type === 'quiz') {
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'questions array (with at least 1 item) is required for quiz scenarios' });
    }
    for (const [i, q] of questions.entries()) {
      if (!q.task_type || !['mcq', 'sql', 'conceptual'].includes(q.task_type)) {
        return res.status(400).json({ error: `questions[${i}]: task_type must be mcq, sql, or conceptual` });
      }
      if (!q.difficulty || !['beginner', 'intermediate', 'advanced', 'expert'].includes(q.difficulty)) {
        return res.status(400).json({ error: `questions[${i}]: difficulty is required` });
      }
      if (!q.estimated_time || q.estimated_time < 1) {
        return res.status(400).json({ error: `questions[${i}]: estimated_time (minutes) is required` });
      }
    }
  }

  const Model = getModel(scenario_type);
  if (!Model) {
    return res.status(400).json({ error: `Invalid scenario_type: ${scenario_type}. Must be 'ctf' or 'quiz'` });
  }

  try {
    const scenarioData = {
      scenario_id: new mongoose.Types.ObjectId().toString(),
      scenario_type,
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
    };

    if (scenario_type === 'quiz') {
      scenarioData.questions = questions.map(q => ({
        question_id: new mongoose.Types.ObjectId().toString(),
        task_type: q.task_type,
        difficulty: q.difficulty,
        estimated_time: q.estimated_time,
        generated: false
        // game_content intentionally omitted — Mongoose 8 validates null subdocuments
      }));
    }

    const scenario = new Model(scenarioData);
    await scenario.save();

    // If generate: true, call LLM immediately
    if (generate === true) {
      if (!basic_info.topic || !basic_info.learning_objectives?.length) {
        return res.status(400).json({ error: 'basic_info must include topic and at least one learning_objective to generate' });
      }

      if (scenario_type === 'quiz') {
        let generated;
        try {
          const result = await callLLM({
            scenario_type: 'quiz',
            basic_info,
            questions: scenario.questions,
            llm_config: llm_config || undefined,
            custom_instructions: custom_instructions || undefined
          });
          generated = result;
        } catch (llmErr) {
          if (llmErr.message.startsWith('MOCK_MODE')) {
            generated = generateScenarioContent(basic_info, scenario.questions);
          } else {
            throw llmErr;
          }
        }

        scenario.background_story = generated.background_story;
        for (const q of scenario.questions) {
          const result = generated.questions.find(r => r.question_id === q.question_id);
          if (result) {
            q.game_content = result.game_content;
            q.generated = true;
          }
        }
        scenario.syncStatus();
        scenario.metadata.llm_generated = true;
      } else {
        // CTF
        if (!basic_info.difficulty) {
          return res.status(400).json({ error: 'basic_info.difficulty is required to generate CTF content' });
        }
        let gameContent;
        try {
          const result = await callLLM({
            scenario_type,
            topic: basic_info.topic,
            subtopic: basic_info.subtopic,
            difficulty: basic_info.difficulty,
            estimated_time: basic_info.estimated_time,
            learning_objectives: basic_info.learning_objectives,
            llm_config: llm_config || undefined,
            custom_instructions: custom_instructions || undefined
          });
          gameContent = result.game_content;
        } catch (llmErr) {
          if (llmErr.message.startsWith('MOCK_MODE')) {
            gameContent = generateMockContent(scenario_type, basic_info);
          } else {
            throw llmErr;
          }
        }
        scenario.game_content = gameContent;
        scenario.metadata.status = 'pending_review';
        scenario.metadata.llm_generated = true;
      }

      await scenario.save();
    }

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

    const { questions, questionsOnly } = req.body;

    // Published + questionsOnly=true  → update questions in-place, re-enter review flow.
    // Published + questionsOnly=false → fork: new scenario copy, original stays published.
    if (status === 'published' && !questionsOnly) {
      // ── Fork: create a new scenario with a new ID ──
      const Model = getModel(scenario.scenario_type);
      const originalData = scenario.toObject();

      const newScenarioData = {
        scenario_id: new mongoose.Types.ObjectId().toString(),
        scenario_type: originalData.scenario_type,
        basic_info: basic_info ? { ...originalData.basic_info.toObject?.() || originalData.basic_info, ...basic_info } : originalData.basic_info,
        llm_config: llm_config !== undefined ? llm_config : originalData.llm_config,
        custom_instructions: custom_instructions !== undefined ? custom_instructions : originalData.custom_instructions,
        gamification_config: gamification_config !== undefined ? gamification_config : originalData.gamification_config,
        metadata: {
          created_by: req.instructor.instructor_id,
          created_at: new Date(),
          updated_at: new Date(),
          version: 1,
          status: 'draft',
          llm_generated: false
        }
      };

      if (originalData.scenario_type === 'quiz') {
        newScenarioData.questions = (Array.isArray(questions) && questions.length > 0 ? questions : originalData.questions)
          .map(q => ({
            question_id: new mongoose.Types.ObjectId().toString(),
            task_type: q.task_type,
            difficulty: q.difficulty,
            estimated_time: q.estimated_time,
            generated: false
          }));
      } else {
        // CTF: start without generated content — needs fresh generation
      }

      const newScenario = new Model(newScenarioData);
      await newScenario.save();
      return res.status(201).json({ scenario: newScenario.toJSON(), isNewVersion: true });
    }

    // ── In-place update (draft, pending_review, or published+questionsOnly) ──

    // For published questionsOnly: remove from game first (will need re-review)
    if (status === 'published') {
      await removeFromGameScenarios(scenario.scenario_id);
    }

    // For non-questionsOnly modes, update scenario-level fields
    if (!questionsOnly) {
      if (basic_info) Object.assign(scenario.basic_info, basic_info);
      if (llm_config !== undefined) scenario.llm_config = llm_config;
      if (custom_instructions !== undefined) scenario.custom_instructions = custom_instructions;
      if (gamification_config !== undefined) scenario.gamification_config = gamification_config;
      if (game_content !== undefined && scenario.scenario_type === 'ctf') scenario.game_content = game_content;
    }

    // Quiz: update questions array, preserving generated content for unchanged questions
    if (scenario.scenario_type === 'quiz' && Array.isArray(questions) && questions.length > 0) {
      const existing = scenario.questions;
      scenario.questions = questions.map((q, i) => {
        const prev = existing[i];
        if (prev &&
            prev.task_type === q.task_type &&
            prev.difficulty === q.difficulty &&
            prev.estimated_time === q.estimated_time) {
          return prev;
        }
        return {
          question_id: new mongoose.Types.ObjectId().toString(),
          task_type: q.task_type,
          difficulty: q.difficulty,
          estimated_time: q.estimated_time,
          generated: false
        };
      });
    }

    // Recompute status
    if (status === 'published') {
      // Quiz: check questions; CTF: check game_content
      const allGenerated = scenario.scenario_type === 'quiz'
        ? scenario.questions.every(q => q.generated)
        : !!scenario.game_content;
      scenario.metadata.status = allGenerated ? 'pending_review' : 'draft';
    } else {
      scenario.syncStatus();
    }

    await scenario.save();
    return res.json({ scenario: scenario.toJSON(), isNewVersion: false });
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
// Run LLM generation for all questions → auto-transitions to pending_review if all succeed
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

    const { basic_info, scenario_type } = scenario;
    if (!basic_info.topic || !basic_info.learning_objectives?.length) {
      return res.status(400).json({ error: 'basic_info must include topic and at least one learning_objective before generating' });
    }

    if (scenario_type === 'quiz') {
      let generated;
      try {
        const result = await callLLM({
          scenario_type: 'quiz',
          basic_info,
          questions: scenario.questions,
          llm_config: scenario.llm_config || undefined,
          custom_instructions: scenario.custom_instructions || undefined
        });
        generated = result;
      } catch (llmErr) {
        if (llmErr.message.startsWith('MOCK_MODE')) {
          console.log('[generate] No LLM_SERVICE_URL, using mock content');
          generated = generateScenarioContent(basic_info.toObject(), scenario.questions);
        } else {
          throw llmErr;
        }
      }

      scenario.background_story = generated.background_story;
      for (const q of scenario.questions) {
        const result = generated.questions.find(r => r.question_id === q.question_id);
        if (result) {
          q.game_content = result.game_content;
          q.generated = true;
        }
      }
      scenario.syncStatus();
      scenario.metadata.llm_generated = true;
    } else {
      // CTF
      if (!basic_info.difficulty) {
        return res.status(400).json({ error: 'basic_info.difficulty is required to generate CTF content' });
      }
      let gameContent;
      try {
        const result = await callLLM({
          scenario_type,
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
          gameContent = generateMockContent(scenario_type, basic_info.toObject());
        } else {
          throw llmErr;
        }
      }
      scenario.game_content = gameContent;
      scenario.metadata.status = 'pending_review';
      scenario.metadata.llm_generated = true;
    }

    await scenario.save();
    res.json(scenario.toJSON());
  } catch (err) {
    console.error('[POST /scenarios/:id/generate]', err);
    res.status(500).json({ error: 'Failed to generate content', details: err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/scenarios/:id/regenerate
// Re-run LLM for ALL questions (replaces all game_content + background_story)
// Requires: scenario must be in 'draft' or 'pending_review' status
// ─────────────────────────────────────────────
router.post('/:id/regenerate', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    if (!['draft', 'pending_review'].includes(scenario.metadata.status)) {
      return res.status(400).json({ error: 'Only draft or pending_review scenarios can be regenerated' });
    }

    if (scenario.scenario_type === 'quiz') {
      let generated;
      try {
        const result = await callLLM({
          scenario_type: 'quiz',
          basic_info: scenario.basic_info,
          questions: scenario.questions,
          llm_config: scenario.llm_config || undefined,
          custom_instructions: scenario.custom_instructions || undefined
        });
        generated = result;
      } catch (llmErr) {
        if (llmErr.message.startsWith('MOCK_MODE')) {
          console.log('[regenerate] No LLM_SERVICE_URL, using mock content');
          generated = generateScenarioContent(scenario.basic_info.toObject(), scenario.questions);
        } else {
          throw llmErr;
        }
      }

      scenario.background_story = generated.background_story;
      for (const q of scenario.questions) {
        const result = generated.questions.find(r => r.question_id === q.question_id);
        if (result) {
          q.game_content = result.game_content;
          q.generated = true;
        }
      }
      scenario.syncStatus();
      scenario.metadata.llm_generated = true;
    } else {
      // CTF
      let gameContent;
      try {
        const result = await callLLM({
          scenario_type: scenario.scenario_type,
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
          gameContent = generateMockContent(scenario.scenario_type, scenario.basic_info.toObject());
        } else {
          throw llmErr;
        }
      }
      scenario.game_content = gameContent;
      scenario.metadata.llm_generated = true;
    }

    await scenario.save();
    res.json(scenario.toJSON());
  } catch (err) {
    console.error('[POST /scenarios/:id/regenerate]', err);
    res.status(500).json({ error: 'Failed to regenerate content', details: err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/scenarios/:id/questions/:qid/regenerate
// Regenerate a single question's game_content using the existing background_story as context.
// Requires: quiz scenario in draft or pending_review
// Status after: auto-recomputed by syncStatus() (stays pending_review if all still generated)
// ─────────────────────────────────────────────
router.post('/:id/questions/:qid/regenerate', async (req, res) => {
  try {
    const { scenario } = await findScenarioById(req.params.id);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }

    if (scenario.scenario_type !== 'quiz') {
      return res.status(400).json({ error: 'Single-question regenerate is only supported for quiz scenarios' });
    }

    if (!['draft', 'pending_review'].includes(scenario.metadata.status)) {
      return res.status(400).json({ error: 'Only draft or pending_review scenarios support question regeneration' });
    }

    const question = scenario.questions.find(q => q.question_id === req.params.qid);
    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    const otherQuestions = scenario.questions
      .filter(q => q.question_id !== req.params.qid)
      .map(q => ({ task_type: q.task_type, description: q.game_content?.description }));

    let result;
    try {
      const llmResult = await callLLM({
        scenario_type: 'quiz',
        mode: 'regenerate_question',
        background_story: scenario.background_story,
        question: { question_id: question.question_id, task_type: question.task_type, difficulty: question.difficulty },
        existing_questions: otherQuestions,
        llm_config: scenario.llm_config || undefined,
        custom_instructions: scenario.custom_instructions || undefined
      });
      result = llmResult;
    } catch (llmErr) {
      if (llmErr.message.startsWith('MOCK_MODE')) {
        console.log('[questions/regenerate] No LLM_SERVICE_URL, using mock content');
        result = regenerateQuestionContent(scenario.background_story, question, otherQuestions);
      } else {
        throw llmErr;
      }
    }

    question.game_content = result.game_content;
    question.generated = true;
    scenario.syncStatus();
    scenario.metadata.llm_generated = true;

    await scenario.save();
    res.json(scenario.toJSON());
  } catch (err) {
    console.error('[POST /scenarios/:id/questions/:qid/regenerate]', err);
    res.status(500).json({ error: 'Failed to regenerate question', details: err.message });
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

    const { template_name, description, visibility } = req.body;
    if (!template_name) {
      return res.status(400).json({ error: 'template_name is required' });
    }

    const scenarioParams = {
      topic:               scenario.basic_info.topic,
      subtopic:            scenario.basic_info.subtopic,
      scenario_type:       scenario.scenario_type,
      learning_objectives: scenario.basic_info.learning_objectives,
      llm_config:          scenario.llm_config || undefined
    };

    if (scenario.scenario_type === 'ctf') {
      scenarioParams.difficulty     = scenario.basic_info.difficulty;
      scenarioParams.estimated_time = scenario.basic_info.estimated_time;
    } else if (scenario.scenario_type === 'quiz') {
      scenarioParams.question_configs = scenario.questions.map(q => ({
        task_type:      q.task_type,
        difficulty:     q.difficulty,
        estimated_time: q.estimated_time
      }));
    }

    const template = new ScenarioTemplateModel({
      template_id: new mongoose.Types.ObjectId().toString(),
      template_info: {
        name: template_name,
        description: description || ''
      },
      scenario_params: scenarioParams,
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

// ─────────────────────────────────────────────
// POST /api/scenarios/batch
// Create ONE quiz scenario (storyline) containing multiple questions in one LLM call.
//
// Body:
// {
//   basic_info: { title, topic, subtopic?, learning_objectives[] },
//   llm_config?: { ... },
//   custom_instructions?: '...',
//   questions: [
//     { task_type: 'mcq',        difficulty: 'beginner',      estimated_time: 10 },
//     { task_type: 'sql',        difficulty: 'intermediate',  estimated_time: 15 },
//     { task_type: 'conceptual', difficulty: 'advanced',      estimated_time: 20 }
//   ]
// }
//
// Returns the created scenario (status: pending_review if all generated, draft if any failed)
// ─────────────────────────────────────────────
router.post('/batch', async (req, res) => {
  const { basic_info, llm_config, custom_instructions, questions } = req.body;

  if (!basic_info || !Array.isArray(questions) || questions.length === 0) {
    return res.status(400).json({ error: 'basic_info and a non-empty questions array are required' });
  }

  if (questions.length > 20) {
    return res.status(400).json({ error: 'Cannot batch more than 20 questions at once' });
  }

  for (const [i, q] of questions.entries()) {
    if (!q.task_type || !['mcq', 'sql', 'conceptual'].includes(q.task_type)) {
      return res.status(400).json({ error: `questions[${i}]: task_type must be mcq, sql, or conceptual` });
    }
    if (!q.difficulty || !['beginner', 'intermediate', 'advanced', 'expert'].includes(q.difficulty)) {
      return res.status(400).json({ error: `questions[${i}]: difficulty is required` });
    }
    if (!q.estimated_time || q.estimated_time < 1) {
      return res.status(400).json({ error: `questions[${i}]: estimated_time (minutes) is required` });
    }
  }

  const instructorId = req.instructor.instructor_id;

  try {
    // Build question stubs with assigned question_ids
    const questionStubs = questions.map(q => ({
      question_id: new mongoose.Types.ObjectId().toString(),
      task_type: q.task_type,
      difficulty: q.difficulty,
      estimated_time: q.estimated_time,
      generated: false
    }));

    // Create draft scenario
    const scenario = new QuizScenarioModel({
      scenario_id: new mongoose.Types.ObjectId().toString(),
      scenario_type: 'quiz',
      basic_info,
      questions: questionStubs,
      llm_config: llm_config || null,
      custom_instructions: custom_instructions || '',
      metadata: {
        created_by: instructorId,
        created_at: new Date(),
        updated_at: new Date(),
        version: 1,
        status: 'draft',
        llm_generated: false
      }
    });
    await scenario.save();

    // Call LLM once for background_story + all questions
    let generated;
    try {
      const result = await callLLM({
        scenario_type: 'quiz',
        basic_info,
        questions: scenario.questions,
        llm_config: llm_config || undefined,
        custom_instructions: custom_instructions || undefined
      });
      generated = result;
    } catch (llmErr) {
      if (llmErr.message.startsWith('MOCK_MODE')) {
        generated = generateScenarioContent(basic_info, scenario.questions);
      } else {
        throw llmErr;
      }
    }

    scenario.background_story = generated.background_story;
    const failed = [];

    for (const q of scenario.questions) {
      const result = generated.questions.find(r => r.question_id === q.question_id);
      if (result && result.game_content) {
        q.game_content = result.game_content;
        q.generated = true;
      } else {
        failed.push({ question_id: q.question_id, task_type: q.task_type, difficulty: q.difficulty });
      }
    }

    scenario.syncStatus();
    scenario.metadata.llm_generated = true;
    await scenario.save();

    res.status(201).json({
      scenario: scenario.toJSON(),
      failed,
      total: questions.length
    });
  } catch (err) {
    console.error('[POST /scenarios/batch]', err);
    res.status(500).json({ error: 'Failed to batch create scenario', details: err.message });
  }
});

module.exports = router;
