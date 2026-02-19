/**
 * Models Index
 * Export all Mongoose models
 */

const { CTFScenarioModel, createCTFScenario, validateCTFScenarioData } = require('./CTFScenario.model');
const { QuizScenarioModel, createQuizScenario, validateQuizScenarioData } = require('./QuizScenario.model');
const { InstructorModel } = require('./Instructor.model');
const { ScenarioTemplateModel, TEMPLATE_CATEGORIES } = require('./ScenarioTemplate.model');

module.exports = {
  CTFScenarioModel,
  createCTFScenario,
  validateCTFScenarioData,
  QuizScenarioModel,
  createQuizScenario,
  validateQuizScenarioData,
  InstructorModel,
  ScenarioTemplateModel,
  TEMPLATE_CATEGORIES
};
