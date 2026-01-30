const mongoose = require('mongoose');

const examSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
  questions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  startedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  completedAt: Date,
  isCompleted: { type: Boolean, default: false },
  answers: [{ questionId: mongoose.Schema.Types.ObjectId, selectedOption: Number }],
  score: Number,
  correctCount: Number,
  createdAt: { type: Date, default: Date.now }
});

examSessionSchema.index({ userId: 1, examId: 1 });
examSessionSchema.index({ expiresAt: 1 });

module.exports = mongoose.model('ExamSession', examSessionSchema);
