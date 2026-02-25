/**
 * Templates Routes
 * Save and load reusable LLM generation templates
 *
 * GET    /api/templates
 * POST   /api/templates
 * GET    /api/templates/:id
 * DELETE /api/templates/:id
 */

const express = require('express');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth.middleware');
const { ScenarioTemplateModel } = require('../models');

const router = express.Router();
router.use(authMiddleware);

/**
 * GET /api/templates
 * List all templates created by the current instructor
 */
router.get('/', async (req, res) => {
  try {
    const templates = await ScenarioTemplateModel.find({
      'metadata.created_by': req.instructor.instructor_id
    }).sort({ 'metadata.created_at': -1 });

    res.json({ templates: templates.map(t => t.toJSON()), total: templates.length });
  } catch (err) {
    console.error('[GET /templates]', err);
    res.status(500).json({ error: 'Failed to fetch templates' });
  }
});

/**
 * POST /api/templates
 * Save a new template
 * Body: { template_info, scenario_params, custom_instructions?, visibility? }
 */
router.post('/', async (req, res) => {
  const { template_info, scenario_params, custom_instructions, visibility } = req.body;

  if (!template_info || !template_info.name) {
    return res.status(400).json({ error: 'template_info.name is required' });
  }
  if (!scenario_params) {
    return res.status(400).json({ error: 'scenario_params is required' });
  }

  try {
    const template = new ScenarioTemplateModel({
      template_id: new mongoose.Types.ObjectId().toString(),
      template_info,
      scenario_params,
      custom_instructions: custom_instructions || '',
      metadata: {
        created_by: req.instructor.instructor_id,
        created_at: new Date(),
        visibility: visibility || 'private',
        shared_with: []
      }
    });

    await template.save();
    res.status(201).json(template.toJSON());
  } catch (err) {
    console.error('[POST /templates]', err);
    res.status(500).json({ error: 'Failed to save template', details: err.message });
  }
});

/**
 * GET /api/templates/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const template = await ScenarioTemplateModel.findOne({ template_id: req.params.id });
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    res.json(template.toJSON());
  } catch (err) {
    console.error('[GET /templates/:id]', err);
    res.status(500).json({ error: 'Failed to fetch template' });
  }
});

/**
 * DELETE /api/templates/:id
 */
router.delete('/:id', async (req, res) => {
  try {
    const template = await ScenarioTemplateModel.findOne({ template_id: req.params.id });
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (template.metadata.created_by !== req.instructor.instructor_id) {
      return res.status(403).json({ error: 'You can only delete your own templates' });
    }

    await ScenarioTemplateModel.deleteOne({ template_id: req.params.id });
    res.json({ message: 'Template deleted successfully' });
  } catch (err) {
    console.error('[DELETE /templates/:id]', err);
    res.status(500).json({ error: 'Failed to delete template' });
  }
});

module.exports = router;
