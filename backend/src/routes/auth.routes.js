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

module.exports = router;
