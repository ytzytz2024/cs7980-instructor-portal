/**
 * Scenario Template Schema
 * Templates for quickly creating scenarios with pre-configured parameters
 *
 * @author Ying Wang
 * @date 2026-02-11
 * @version 1.0
 */

/**
 * Template Visibility
 * @typedef {'private' | 'public' | 'shared'} TemplateVisibility
 */

/**
 * Template Status
 * @typedef {'active' | 'archived'} TemplateStatus
 */

/**
 * Validation constraints for templates
 */
const TEMPLATE_CONSTRAINTS = {
  name: {
    min_length: 1,
    max_length: 100
  },
  description: {
    max_length: 500
  },
  custom_instructions: {
    max_length: 2000
  }
};

/**
 * Check if object is a ScenarioTemplate
 * @param {*} obj
 * @returns {boolean}
 */
function isScenarioTemplate(obj) {
  return obj &&
         typeof obj.template_id === 'string' &&
         obj.template_info &&
         obj.scenario_params &&
         obj.metadata;
}

/**
 * Validate template against constraints
 * @param {Object} template
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateTemplate(template) {
  const errors = [];

  // Validate name
  const nameLen = template.template_info.name.length;
  if (nameLen < TEMPLATE_CONSTRAINTS.name.min_length ||
      nameLen > TEMPLATE_CONSTRAINTS.name.max_length) {
    errors.push(`Template name must be ${TEMPLATE_CONSTRAINTS.name.min_length}-${TEMPLATE_CONSTRAINTS.name.max_length} characters`);
  }

  // Validate description if provided
  if (template.template_info.description) {
    const descLen = template.template_info.description.length;
    if (descLen > TEMPLATE_CONSTRAINTS.description.max_length) {
      errors.push(`Description must not exceed ${TEMPLATE_CONSTRAINTS.description.max_length} characters`);
    }
  }

  // Validate custom instructions if provided
  if (template.scenario_params.custom_instructions) {
    const instLen = template.scenario_params.custom_instructions.length;
    if (instLen > TEMPLATE_CONSTRAINTS.custom_instructions.max_length) {
      errors.push(`Custom instructions must not exceed ${TEMPLATE_CONSTRAINTS.custom_instructions.max_length} characters`);
    }
  }

  // Validate LLM config
  if (!template.scenario_params.llm_config) {
    errors.push('LLM configuration is required');
  }

  // Validate visibility
  const validVisibilities = ['private', 'public', 'shared'];
  if (!validVisibilities.includes(template.metadata.visibility)) {
    errors.push(`Visibility must be one of: ${validVisibilities.join(', ')}`);
  }

  // If visibility is "shared", must have shared_with list
  if (template.metadata.visibility === 'shared' &&
      (!template.metadata.shared_with || template.metadata.shared_with.length === 0)) {
    errors.push('Shared templates must specify at least one instructor to share with');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Default LLM Config for new templates
 */
const DEFAULT_TEMPLATE_LLM_CONFIG = {
  preset: 'balanced',
  creativity: 0.6,
  hint_detail_level: 0.6,
  feedback_detail_level: 0.7,
  explanation_depth: 0.6,
  hint_count: 5,
  narrative_style: 'realistic',
  communication_style: 'friendly'
};

/**
 * Template Categories (suggested categories for organization)
 */
const TEMPLATE_CATEGORIES = [
  'Web Security',
  'Network Security',
  'Cryptography',
  'System Security',
  'Cloud Security',
  'Forensics',
  'Reverse Engineering',
  'Mobile Security',
  'IoT Security',
  'General'
];

module.exports = {
  TEMPLATE_CONSTRAINTS,
  isScenarioTemplate,
  validateTemplate,
  DEFAULT_TEMPLATE_LLM_CONFIG,
  TEMPLATE_CATEGORIES
};
