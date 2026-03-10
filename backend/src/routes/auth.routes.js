/**
 * Auth Routes
 * Instructor registration and login
 *
 * POST /api/instructor/register
 * POST /api/instructor/login
 *
 */

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { InstructorModel } = require('../models');
const authMiddleware = require('../middleware/auth.middleware');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'cybertrain_dev_secret';
const JWT_EXPIRES_IN = '7d';

function generateToken(instructor) {
  return jwt.sign(
    {
      instructor_id: instructor.instructor_id,
      username: instructor.username,
      name: instructor.name
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

/**
 * POST /api/instructor/register
 * Body: { username, password, name, email }
 */
router.post('/register', async (req, res) => {
  const { username, password, name, email } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'username and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  try {
    const existing = await InstructorModel.findOne({ username });
    if (existing) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const instructor = new InstructorModel({
      instructor_id: new mongoose.Types.ObjectId().toString(),
      username,
      password: passwordHash,
      name: name || username,
      email: email || ''
    });
    await instructor.save();

    const token = generateToken(instructor);
    return res.status(201).json({
      token,
      instructor: {
        instructor_id: instructor.instructor_id,
        username: instructor.username,
        name: instructor.name,
        email: instructor.email
      }
    });
  } catch (err) {
    console.error('[register]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * POST /api/instructor/login
 * Body: { username, password }
 */
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'username and password are required' });
  }

  try {
    const instructor = await InstructorModel.findOne({ username }).select('+password');
    if (!instructor) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, instructor.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(instructor);
    return res.status(200).json({
      token,
      instructor: {
        instructor_id: instructor.instructor_id,
        username: instructor.username,
        name: instructor.name,
        email: instructor.email
      }
    });
  } catch (err) {
    console.error('[login]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * GET /api/instructor/me
 * Returns the current instructor's profile (requires auth)
 */
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const instructor = await InstructorModel.findOne({ instructor_id: req.instructor.instructor_id });
    if (!instructor) return res.status(404).json({ error: 'Instructor not found' });
    res.json({ instructor: { instructor_id: instructor.instructor_id, username: instructor.username, name: instructor.name, email: instructor.email } });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * PUT /api/instructor/me
 * Update display name and/or email (requires auth)
 * Body: { name?, email? }
 */
router.put('/me', authMiddleware, async (req, res) => {
  const { name, email } = req.body;
  try {
    const instructor = await InstructorModel.findOne({ instructor_id: req.instructor.instructor_id });
    if (!instructor) return res.status(404).json({ error: 'Instructor not found' });
    if (name  !== undefined) instructor.name  = name;
    if (email !== undefined) instructor.email = email;
    await instructor.save();
    res.json({ instructor: { instructor_id: instructor.instructor_id, username: instructor.username, name: instructor.name, email: instructor.email } });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * PUT /api/instructor/me/password
 * Change password — requires verifying current password first (requires auth)
 * Body: { current_password, new_password }
 */
router.put('/me/password', authMiddleware, async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password)
    return res.status(400).json({ error: 'current_password and new_password are required' });
  if (new_password.length < 6)
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  try {
    const instructor = await InstructorModel.findOne({ instructor_id: req.instructor.instructor_id }).select('+password');
    if (!instructor) return res.status(404).json({ error: 'Instructor not found' });
    const isMatch = await bcrypt.compare(current_password, instructor.password);
    if (!isMatch) return res.status(401).json({ error: 'Current password is incorrect' });
    instructor.password = await bcrypt.hash(new_password, 10);
    await instructor.save();
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
