const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'AZN' },
  method: { type: String, enum: ['card', 'birbank', 'mio', 'emanat', 'million', 'cash'], required: true },
  status: { type: String, enum: ['pending', 'completed', 'failed', 'cancelled'], default: 'pending' },
  transactionId: { type: String, unique: true, sparse: true },
  description: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
  completedAt: Date
});

paymentSchema.index({ userId: 1, status: 1 });
paymentSchema.index({ transactionId: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
