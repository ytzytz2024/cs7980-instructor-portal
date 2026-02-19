/**
 * Instructor Mongoose Model
 * Stores instructor accounts for the Instructor Portal
 *
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

const InstructorSchema = new Schema({
  instructor_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 50
  },
  password: {
    type: String,
    required: true
  },
  name: {
    type: String,
    trim: true,
    maxlength: 100
  },
  email: {
    type: String,
    trim: true,
    lowercase: true
  }
}, {
  timestamps: true,
  collection: 'instructors'
});

InstructorSchema.set('toJSON', {
  transform: function(doc, ret) {
    delete ret._id;
    delete ret.__v;
    delete ret.password; // Never expose password hash
    return ret;
  }
});

const InstructorModel = mongoose.model('Instructor', InstructorSchema);

module.exports = { InstructorModel };
