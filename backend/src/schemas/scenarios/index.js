/**
 * Scenario Schemas
 * Export all scenario type schemas
 */

const baseSchema = require('./base-scenario.schema');
const ctfSchema = require('./ctf-scenario.schema');
const quizSchema = require('./quiz-scenario.schema');

module.exports = {
  ...baseSchema,
  ...ctfSchema,
  ...quizSchema
};

// Future scenario types will be exported here:
// const labSchema = require('./lab-scenario.schema');
// const attackSchema = require('./attack-scenario.schema');
