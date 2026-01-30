const { User, Question, Exam, Payment, ExamSession } = require('../models');
const Joi = require('joi');

const questionSchema = Joi.object({
  questionText: Joi.string().required(),
  options: Joi.array().items(Joi.string()).length(4).required(),
  correctOption: Joi.number().integer().min(0).max(3).required(),
  category: Joi.string().required(),
  subCategory: Joi.string().optional(),
  difficulty: Joi.string().valid('easy', 'medium', 'hard').default('medium'),
  explanation: Joi.string().optional()
});

const examSchema = Joi.object({
  title: Joi.string().required(),
  description: Joi.string().optional(),
  category: Joi.string().required(),
  duration: Joi.number().integer().min(1).required(),
  totalQuestions: Joi.number().integer().min(1).required(),
  passingScore: Joi.number().min(0).max(100).default(50),
  difficulty: Joi.string().valid('easy', 'medium', 'hard', 'mixed').default('mixed'),
  isRandom: Joi.boolean().default(true),
  questionRange: Joi.object({ start: Joi.number().integer(), end: Joi.number().integer() }).optional(),
  questions: Joi.array().items(Joi.string()).optional(),
  maxAttempts: Joi.number().integer().optional(),
  price: Joi.number().min(0).default(0),
  status: Joi.string().valid('active', 'inactive', 'draft').default('draft')
});

exports.getDashboardStats = async (req, res) => {
  try {
    const [totalUsers, totalQuestions, totalExams, totalPayments, recentUsers, recentQuestions, recentSessions] = await Promise.all([
      User.countDocuments(), Question.countDocuments(), Exam.countDocuments(), Payment.countDocuments({ status: 'completed' }),
      User.find().sort({ createdAt: -1 }).limit(5).select('fullName email createdAt'),
      Question.find().sort({ createdAt: -1 }).limit(5).populate('createdBy', 'fullName'),
      ExamSession.find({ isCompleted: true }).sort({ completedAt: -1 }).limit(5).populate('userId', 'fullName').populate('examId', 'title')
    ]);
    const totalRevenue = await Payment.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]);
    res.json({ stats: { totalUsers, totalQuestions, totalExams, totalPayments, totalRevenue: totalRevenue[0]?.total || 0 }, recentUsers, recentQuestions, recentSessions });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getQuestions = async (req, res) => {
  try {
    const { page = 1, limit = 20, category, search, difficulty } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (difficulty) filter.difficulty = difficulty;
    if (search) filter.questionText = { $regex: search, $options: 'i' };
    const questions = await Question.find(filter).populate('createdBy', 'fullName').sort({ createdAt: -1 }).limit(limit * 1).skip((page - 1) * limit);
    const count = await Question.countDocuments(filter);
    res.json({ questions, totalPages: Math.ceil(count / limit), currentPage: page, total: count });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getQuestionById = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id).populate('createdBy', 'fullName');
    if (!question) return res.status(404).json({ message: 'Question not found' });
    res.json(question);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.createQuestion = async (req, res) => {
  try {
    const { error } = questionSchema.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const question = new Question({ ...req.body, createdBy: req.user._id });
    await question.save();
    res.status(201).json({ message: 'Question created successfully', question });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.updateQuestion = async (req, res) => {
  try {
    const question = await Question.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!question) return res.status(404).json({ message: 'Question not found' });
    res.json({ message: 'Question updated successfully', question });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.deleteQuestion = async (req, res) => {
  try {
    const question = await Question.findByIdAndDelete(req.params.id);
    if (!question) return res.status(404).json({ message: 'Question not found' });
    res.json({ message: 'Question deleted successfully' });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.bulkImportQuestions = async (req, res) => {
  try {
    const { questions } = req.body;
    if (!Array.isArray(questions) || questions.length === 0) return res.status(400).json({ message: 'Invalid questions array' });
    const questionsToInsert = questions.map(q => ({ ...q, createdBy: req.user._id }));
    const result = await Question.insertMany(questionsToInsert);
    res.status(201).json({ message: `${result.length} questions imported successfully`, count: result.length });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getExams = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, category } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (category) filter.category = category;
    const exams = await Exam.find(filter).populate('createdBy', 'fullName').sort({ createdAt: -1 }).limit(limit * 1).skip((page - 1) * limit);
    const count = await Exam.countDocuments(filter);
    res.json({ exams, totalPages: Math.ceil(count / limit), currentPage: page, total: count });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getExamById = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id).populate('createdBy', 'fullName').populate('questions');
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    res.json(exam);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.createExam = async (req, res) => {
  try {
    const { error } = examSchema.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const exam = new Exam({ ...req.body, createdBy: req.user._id });
    await exam.save();
    res.status(201).json({ message: 'Exam created successfully', exam });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.updateExam = async (req, res) => {
  try {
    const exam = await Exam.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    res.json({ message: 'Exam updated successfully', exam });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.deleteExam = async (req, res) => {
  try {
    const exam = await Exam.findByIdAndDelete(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    res.json({ message: 'Exam deleted successfully' });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, role } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (search) filter.$or = [{ fullName: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
    const users = await User.find(filter).select('-password').sort({ createdAt: -1 }).limit(limit * 1).skip((page - 1) * limit);
    const count = await User.countDocuments(filter);
    res.json({ users, totalPages: Math.ceil(count / limit), currentPage: page, total: count });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password').populate('examHistory.examId', 'title category');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.updateUserBalance = async (req, res) => {
  try {
    const { amount, operation = 'add' } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (operation === 'add') user.balance += amount;
    else if (operation === 'subtract') user.balance -= amount;
    else if (operation === 'set') user.balance = amount;
    await user.save();
    res.json({ message: 'Balance updated successfully', balance: user.balance });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`, isActive: user.isActive });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getPayments = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, userId } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (userId) filter.userId = userId;
    const payments = await Payment.find(filter).populate('userId', 'fullName email').sort({ createdAt: -1 }).limit(limit * 1).skip((page - 1) * limit);
    const count = await Payment.countDocuments(filter);
    res.json({ payments, totalPages: Math.ceil(count / limit), currentPage: page, total: count });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};
