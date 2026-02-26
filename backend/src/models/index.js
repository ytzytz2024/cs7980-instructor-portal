/**
 * Models Index
 * Export all Mongoose models
 */

const { CTFScenarioModel, createCTFScenario, validateCTFScenarioData } = require('./CTFScenario.model');
const { QuizScenarioModel, createQuizScenario, validateQuizScenarioData } = require('./QuizScenario.model');
const { InstructorModel } = require('./Instructor.model');
const { ScenarioTemplateModel } = require('./ScenarioTemplate.model');
const { GameScenarioModel } = require('./GameScenario.model');

module.exports = {
  CTFScenarioModel,
  createCTFScenario,
  validateCTFScenarioData,
  QuizScenarioModel,
  createQuizScenario,
  validateQuizScenarioData,
  InstructorModel,
  ScenarioTemplateModel,
  GameScenarioModel
};
