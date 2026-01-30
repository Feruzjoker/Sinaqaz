const { Exam, Question, ExamSession, User } = require('../models');

exports.getExams = async (req, res) => {
  try {
    const { category, difficulty } = req.query;
    const filter = { status: 'active' };
    if (category) filter.category = category;
    if (difficulty) filter.difficulty = difficulty;
    const exams = await Exam.find(filter).select('-questions').populate('createdBy', 'fullName').sort({ createdAt: -1 });
    res.json(exams);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getExamById = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id).select('-questions');
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    const existingSession = await ExamSession.findOne({ userId: req.user._id, examId: exam._id, isCompleted: true });
    res.json({ ...exam.toObject(), hasAttempted: !!existingSession });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.startExam = async (req, res) => {
  try {
    const { examId } = req.params;
    const userId = req.user._id;
    const exam = await Exam.findById(examId);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    if (exam.status !== 'active') return res.status(400).json({ message: 'Exam is not active' });
    if (exam.price > 0 && req.user.balance < exam.price) return res.status(400).json({ message: 'Insufficient balance' });
    if (exam.maxAttempts) {
      const attemptCount = await ExamSession.countDocuments({ userId, examId, isCompleted: true });
      if (attemptCount >= exam.maxAttempts) return res.status(400).json({ message: `Maximum attempts (${exam.maxAttempts}) reached` });
    }
    const existingSession = await ExamSession.findOne({ userId, examId, isCompleted: false, expiresAt: { $gt: new Date() } });
    if (existingSession) {
      const questions = await Question.find({ _id: { $in: existingSession.questions } }).select('questionText options');
      return res.json({ sessionId: existingSession._id, questions, duration: exam.duration, expiresAt: existingSession.expiresAt, resumed: true });
    }
    let questions;
    if (exam.isRandom) {
      const matchStage = { category: exam.category, isActive: true };
      if (exam.difficulty !== 'mixed') matchStage.difficulty = exam.difficulty;
      questions = await Question.aggregate([{ $match: matchStage }, { $sample: { size: exam.totalQuestions } }]);
    } else if (exam.questionRange && exam.questionRange.start && exam.questionRange.end) {
      questions = await Question.find({ category: exam.category, isActive: true }).skip(exam.questionRange.start - 1).limit(exam.questionRange.end - exam.questionRange.start + 1);
    } else if (exam.questions && exam.questions.length > 0) {
      questions = await Question.find({ _id: { $in: exam.questions }, isActive: true });
    } else return res.status(400).json({ message: 'No questions configured for this exam' });
    if (questions.length === 0) return res.status(400).json({ message: 'No questions available' });
    if (exam.price > 0) await User.findByIdAndUpdate(userId, { $inc: { balance: -exam.price } });
    const expiresAt = new Date(Date.now() + exam.duration * 60000);
    const session = await ExamSession.create({ userId, examId, questions: questions.map(q => q._id), expiresAt });
    const questionsForClient = questions.map(q => ({ id: q._id, questionText: q.questionText, options: q.options }));
    res.json({ sessionId: session._id, questions: questionsForClient, duration: exam.duration, expiresAt });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.submitExam = async (req, res) => {
  try {
    const { sessionId, answers } = req.body;
    const session = await ExamSession.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.userId.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Unauthorized' });
    if (session.isCompleted) return res.status(400).json({ message: 'Exam already submitted' });
    const exam = await Exam.findById(session.examId);
    const questions = await Question.find({ _id: { $in: session.questions } });
    let correctCount = 0;
    const detailedResults = [];
    for (const answer of answers) {
      const question = questions.find(q => q._id.toString() === answer.questionId);
      if (!question) continue;
      const isCorrect = question.correctOption === answer.selectedOption;
      if (isCorrect) correctCount++;
      detailedResults.push({ questionId: answer.questionId, selectedOption: answer.selectedOption, correctOption: question.correctOption, isCorrect, explanation: question.explanation });
    }
    const score = (correctCount / questions.length) * 100;
    session.isCompleted = true;
    session.completedAt = new Date();
    session.answers = answers;
    session.score = score;
    session.correctCount = correctCount;
    await session.save();
    await User.findByIdAndUpdate(req.user._id, { $push: { examHistory: { examId: session.examId, score, totalQuestions: questions.length, correctAnswers: correctCount, timeSpent: Math.floor((Date.now() - session.startedAt) / 1000), completedAt: new Date(), answers: detailedResults } } });
    res.json({ score, correctCount, totalQuestions: questions.length, passed: score >= exam.passingScore, passingScore: exam.passingScore, answers: detailedResults });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getExamResults = async (req, res) => {
  try {
    const { examId } = req.params;
    const user = await User.findById(req.user._id);
    const examHistory = user.examHistory.filter(h => h.examId.toString() === examId);
    if (examHistory.length === 0) return res.status(404).json({ message: 'No results found' });
    res.json(examHistory[examHistory.length - 1]);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getExamHistory = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('examHistory.examId', 'title category');
    res.json(user.examHistory);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const categories = await Question.distinct('category');
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
