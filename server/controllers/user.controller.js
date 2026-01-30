const { User, Payment } = require('../models');

exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password').populate('examHistory.examId', 'title category');
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getDashboardStats = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const totalExams = user.examHistory.length;
    const completedExams = user.examHistory.filter(h => h.score > 0).length;
    const averageScore = totalExams > 0 ? user.examHistory.reduce((sum, h) => sum + h.score, 0) / totalExams : 0;
    const totalCorrect = user.examHistory.reduce((sum, h) => sum + h.correctAnswers, 0);
    const totalQuestions = user.examHistory.reduce((sum, h) => sum + h.totalQuestions, 0);
    const overallAccuracy = totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;
    const recentExams = user.examHistory.slice(-5).reverse().map(h => ({
      examId: h.examId, score: h.score, correctAnswers: h.correctAnswers,
      totalQuestions: h.totalQuestions, completedAt: h.completedAt
    }));
    res.json({ balance: user.balance, stats: { totalExams, completedExams, averageScore: Math.round(averageScore * 100) / 100, overallAccuracy: Math.round(overallAccuracy * 100) / 100 }, recentExams });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getPaymentHistory = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const payments = await Payment.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(limit * 1).skip((page - 1) * limit);
    const count = await Payment.countDocuments({ userId: req.user._id });
    res.json({ payments, totalPages: Math.ceil(count / limit), currentPage: page, total: count });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getExamHistory = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('examHistory.examId', 'title category duration passingScore').select('examHistory');
    res.json(user.examHistory);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
