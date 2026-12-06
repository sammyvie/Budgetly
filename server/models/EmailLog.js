import mongoose from 'mongoose';

const emailLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['weekly', 'bill', 'budget80', 'budget100'],
      required: true,
    },
    key: {
      type: String,
      required: true,
      trim: true,
    },
    sentAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { collection: 'email_logs' }
);

emailLogSchema.index({ userId: 1, type: 1, key: 1 }, { unique: true });

export default mongoose.model('EmailLog', emailLogSchema);
