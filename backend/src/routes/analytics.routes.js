/**
 * Analytics Routes
 * Aggregates learner data from the gamification User model
 * for the Instructor Portal Dashboard and Analytics pages
 *
 * GET /api/analytics/dashboard  — Dashboard summary stats (figmaUI1)
 * GET /api/analytics/scenarios  — Per-scenario analytics (figmaUI4)
 *
 */

const express = require('express');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth.middleware');

const router = express.Router();
router.use(authMiddleware);

/**
 * Lazy-load the User model (defined inline in index.js)
 * to avoid circular dependency issues
 */
function getUserModel() {
  try {
    return mongoose.model('User');
  } catch (e) {
    return null;
  }
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function dayLabel(date) {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];
}

function weekLabel(weeksAgo) {
  return `Week ${4 - weeksAgo}`;
}

/**
 * Compute at-risk reason for a user
 * At-risk = avg hints > 5 OR completion rate < 50%
 */
function getAtRiskReason(questions) {
  if (!questions.length) return null;
  const avgHints = questions.reduce((s, q) => s + (q.hintsUsed || 0), 0) / questions.length;
  const correctCount = questions.filter(q => q.isCorrect).length;
  const completionRate = correctCount / questions.length;

  if (avgHints > 5) return `Excessive hints (avg ${avgHints.toFixed(1)} per task)`;
  if (completionRate < 0.5) return `Low completion rate (${Math.round(completionRate * 100)}%)`;

  // Check for unusually long decision times (avg timeUsed > 300s = 5min)
  const avgTime = questions.reduce((s, q) => s + (q.timeUsed || 0), 0) / questions.length;
  if (avgTime > 300) return `Long decision delays (avg ${(avgTime / 60).toFixed(1)}m)`;

  return null;
}

// ─────────────────────────────────────────────
// GET /api/analytics/dashboard
// ─────────────────────────────────────────────
router.get('/dashboard', async (req, res) => {
  const User = getUserModel();
  if (!User) {
    return res.status(500).json({ error: 'User model not available' });
  }

  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now - 14 * 24 * 60 * 60 * 1000);

    const allUsers = await User.find({});

    // Active learners: users with activity in last 7 days
    const recentUsers = allUsers.filter(u => new Date(u.updatedAt) >= sevenDaysAgo);
    const priorUsers = allUsers.filter(u => {
      const t = new Date(u.updatedAt);
      return t >= fourteenDaysAgo && t < sevenDaysAgo;
    });
    const activeLearners = recentUsers.length;
    const activeLearnersPrior = priorUsers.length;
    const activeLearnerChange = activeLearnersPrior === 0
      ? null
      : Math.round(((activeLearners - activeLearnersPrior) / activeLearnersPrior) * 100);

    // Completion rate
    const allQuestions = allUsers.flatMap(u => u.questions || []);
    const totalQ = allQuestions.length;
    const correctQ = allQuestions.filter(q => q.isCorrect).length;
    const completionRate = totalQ === 0 ? 0 : Math.round((correctQ / totalQ) * 100);

    // Avg time on task (seconds → minutes)
    const totalTime = allQuestions.reduce((s, q) => s + (q.timeUsed || 0), 0);
    const avgTimeSeconds = totalQ === 0 ? 0 : totalTime / totalQ;
    const avgTimeMinutes = Math.round(avgTimeSeconds / 60);

    // At-risk learners
    const atRiskUsers = [];
    for (const user of allUsers) {
      const questions = user.questions || [];
      if (!questions.length) continue;
      const reason = getAtRiskReason(questions);
      if (reason) {
        atRiskUsers.push({
          username: user.username,
          reason,
          totalQuestions: questions.length,
          correctAnswers: questions.filter(q => q.isCorrect).length
        });
      }
    }
    const atRiskCount = atRiskUsers.length;
    const earlyWarningIndicators = atRiskUsers.slice(0, 3);

    // Weekly participation: activity count per day for last 7 days
    const dayMap = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now - i * 24 * 60 * 60 * 1000);
      dayMap[d.toDateString()] = { day: dayLabel(d), count: 0 };
    }
    for (const user of allUsers) {
      const t = new Date(user.updatedAt);
      const key = t.toDateString();
      if (dayMap[key]) dayMap[key].count += 1;
    }
    const weeklyParticipation = Object.values(dayMap);

    // Hint usage by scenario (grouped by questionId → scenario proxy)
    const hintByScenario = {};
    for (const q of allQuestions) {
      const sid = String(q.questionId || 'unknown');
      if (!hintByScenario[sid]) hintByScenario[sid] = { count: 0, total: 0 };
      hintByScenario[sid].count += 1;
      hintByScenario[sid].total += q.hintsUsed || 0;
    }
    const hintUsageByScenario = Object.entries(hintByScenario).map(([scenario_id, d]) => ({
      scenario_id,
      avg_hints: d.count === 0 ? 0 : Math.round((d.total / d.count) * 10) / 10
    }));

    res.json({
      active_learners: { value: activeLearners, change: activeLearnerChange },
      completion_rate: { value: completionRate, change: null },
      avg_time_on_task: { value: avgTimeMinutes, change: null },
      at_risk_learners: { value: atRiskCount, change: 0 },
      weekly_participation: weeklyParticipation,
      hint_usage_by_scenario: hintUsageByScenario,
      early_warning_indicators: earlyWarningIndicators
    });
  } catch (err) {
    console.error('[GET /analytics/dashboard]', err);
    res.status(500).json({ error: 'Failed to compute dashboard stats' });
  }
});

// ─────────────────────────────────────────────
// GET /api/analytics/scenarios
// ─────────────────────────────────────────────
router.get('/scenarios', async (req, res) => {
  const User = getUserModel();
  if (!User) {
    return res.status(500).json({ error: 'User model not available' });
  }

  try {
    const allUsers = await User.find({});
    const allQuestions = allUsers.flatMap(u => u.questions || []);
    const now = new Date();

    // Group by scenario (questionId)
    const byScenario = {};
    for (const q of allQuestions) {
      const sid = String(q.questionId || 'unknown');
      if (!byScenario[sid]) byScenario[sid] = { correct: 0, incorrect: 0, times: [], hints: [] };
      if (q.isCorrect) byScenario[sid].correct += 1;
      else byScenario[sid].incorrect += 1;
      byScenario[sid].times.push(q.timeUsed || 0);
      byScenario[sid].hints.push(q.hintsUsed || 0);
    }

    // Completion by scenario
    const completionByScenario = Object.entries(byScenario).map(([scenario_id, d]) => ({
      scenario_id,
      completed: d.correct,
      incorrect: d.incorrect,
      total: d.correct + d.incorrect
    }));

    // Avg time per scenario (seconds → minutes)
    const avgTimePerScenario = Object.entries(byScenario).map(([scenario_id, d]) => ({
      scenario_id,
      avg_time: d.times.length === 0 ? 0 : Math.round(d.times.reduce((a, b) => a + b, 0) / d.times.length / 60 * 10) / 10
    }));

    // Hint usage distribution (0-2, 3-5, 6+)
    const hintBuckets = { '0-2 hints': 0, '3-5 hints': 0, '6+ hints': 0 };
    for (const q of allQuestions) {
      const h = q.hintsUsed || 0;
      if (h <= 2) hintBuckets['0-2 hints'] += 1;
      else if (h <= 5) hintBuckets['3-5 hints'] += 1;
      else hintBuckets['6+ hints'] += 1;
    }
    const hintUsageDistribution = Object.entries(hintBuckets).map(([label, count]) => ({ label, count }));

    // Performance trend: avg score per week over last 4 weeks
    const weekBuckets = [0, 1, 2, 3].map(weeksAgo => {
      const start = new Date(now - (weeksAgo + 1) * 7 * 24 * 60 * 60 * 1000);
      const end = new Date(now - weeksAgo * 7 * 24 * 60 * 60 * 1000);
      return { label: weekLabel(weeksAgo), start, end, scores: [] };
    }).reverse();

    for (const user of allUsers) {
      for (const bucket of weekBuckets) {
        const t = new Date(user.updatedAt);
        if (t >= bucket.start && t < bucket.end) {
          bucket.scores.push(user.score || 0);
        }
      }
    }

    const performanceTrend = weekBuckets.map(b => ({
      week: b.label,
      avg_score: b.scores.length === 0 ? null : Math.round(b.scores.reduce((a, c) => a + c, 0) / b.scores.length)
    }));

    // Misconception patterns (mock data — requires LLM analysis to populate properly)
    const misconceptionPatterns = [
      {
        topic: 'SQL Injection',
        frequency: 'High Frequency',
        description: '70% of learners struggle with identifying the correct number of columns in UNION attacks',
        suggestion: 'Add more examples showing ORDER BY technique'
      },
      {
        topic: 'XSS Attack',
        frequency: 'Medium Frequency',
        description: '45% miss the difference between reflected and stored XSS',
        suggestion: 'Create side-by-side comparison exercise'
      },
      {
        topic: 'CSRF',
        frequency: 'Medium Frequency',
        description: "55% don't understand SameSite cookie attribute protection",
        suggestion: 'Include interactive cookie configuration demo'
      }
    ];

    res.json({
      completion_by_scenario: completionByScenario,
      avg_time_per_scenario: avgTimePerScenario,
      hint_usage_distribution: hintUsageDistribution,
      performance_trend: performanceTrend,
      misconception_patterns: misconceptionPatterns
    });
  } catch (err) {
    console.error('[GET /analytics/scenarios]', err);
    res.status(500).json({ error: 'Failed to compute scenario analytics' });
  }
});

module.exports = router;
