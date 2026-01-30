const mongoose = require('mongoose');

const examSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, trim: true },
  category: { type: String, required: true, trim: true },
  questionRange: { start: Number, end: Number },
  duration: { type: Number, required: true, min: 1 },
  totalQuestions: { type: Number, required: true, min: 1 },
  passingScore: { type: Number, default: 50, min: 0, max: 100 },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'mixed'], default: 'mixed' },
  isRandom: { type: Boolean, default: true },
  questions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  status: { type: String, enum: ['active', 'inactive', 'draft'], default: 'draft' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now },
  maxAttempts: { type: Number, default: null },
  price: { type: Number, default: 0 }
});

examSchema.index({ category: 1, status: 1 });

module.exports = mongoose.model('Exam', examSchema);
