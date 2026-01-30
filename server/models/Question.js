const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  questionText: { type: String, required: true },
  options: {
    type: [String],
    required: true,
    validate: {
      validator: function(v) { return v.length === 4; },
      message: 'Question must have exactly 4 options'
    }
  },
  correctOption: { type: Number, required: true, min: 0, max: 3 },
  category: { type: String, required: true, trim: true },
  subCategory: { type: String, trim: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  isActive: { type: Boolean, default: true },
  explanation: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now }
});

questionSchema.index({ category: 1, difficulty: 1 });
questionSchema.index({ isActive: 1 });

module.exports = mongoose.model('Question', questionSchema);
