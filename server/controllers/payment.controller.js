const { Payment, User } = require('../models');
const Joi = require('joi');

const paymentSchema = Joi.object({ amount: Joi.number().min(1).required(), method: Joi.string().valid('card', 'birbank', 'mio', 'emanat', 'million').required(), description: Joi.string().optional() });

exports.createPayment = async (req, res) => {
  try {
    const { error } = paymentSchema.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const { amount, method, description } = req.body;
    const transactionId = `TXN${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const payment = new Payment({ userId: req.user._id, amount, method, description, transactionId, status: 'pending' });
    await payment.save();
    setTimeout(async () => { await completePayment(payment._id); }, 2000);
    res.status(201).json({ message: 'Payment initiated', payment: { id: payment._id, amount: payment.amount, method: payment.method, status: payment.status, transactionId: payment.transactionId } });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

async function completePayment(paymentId) {
  try {
    const payment = await Payment.findById(paymentId);
    if (!payment || payment.status !== 'pending') return;
    payment.status = 'completed';
    payment.completedAt = new Date();
    await payment.save();
    await User.findByIdAndUpdate(payment.userId, { $inc: { balance: payment.amount } });
  } catch (error) { console.error('Complete payment error:', error); }
}

exports.verifyPayment = async (req, res) => {
  try {
    const { transactionId, status } = req.body;
    const payment = await Payment.findOne({ transactionId });
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    if (status === 'completed' && payment.status === 'pending') {
      payment.status = 'completed';
      payment.completedAt = new Date();
      await payment.save();
      await User.findByIdAndUpdate(payment.userId, { $inc: { balance: payment.amount } });
    } else if (status === 'failed') { payment.status = 'failed'; await payment.save(); }
    res.json({ message: 'Payment verified', payment });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getPaymentStatus = async (req, res) => {
  try {
    const payment = await Payment.findOne({ _id: req.params.id, userId: req.user._id });
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    res.json(payment);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getPayments = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const payments = await Payment.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(limit * 1).skip((page - 1) * limit);
    const count = await Payment.countDocuments({ userId: req.user._id });
    res.json({ payments, totalPages: Math.ceil(count / limit), currentPage: page, total: count });
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};

exports.getPaymentMethods = async (req, res) => {
  try {
    const methods = [
      { id: 'card', name: 'Bank Kartı', icon: 'credit-card', enabled: true },
      { id: 'birbank', name: 'Birbank', icon: 'building', enabled: true },
      { id: 'mio', name: 'Mio', icon: 'wallet', enabled: true },
      { id: 'emanat', name: 'E-manat', icon: 'store', enabled: true },
      { id: 'million', name: 'MilliOn', icon: 'money-bill', enabled: true }
    ];
    res.json(methods);
  } catch (error) { res.status(500).json({ message: 'Server error' }); }
};
