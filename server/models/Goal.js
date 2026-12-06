import mongoose from 'mongoose';

const contributionSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const goalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    type: {
      type: String,
      enum: ['save', 'payoff'],
      required: true,
    },
    icon: {
      type: String,
      default: 'savings',
    },
    targetAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currentAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      enum: ['PHP', 'NZD', 'AUD'],
      required: true,
      default: 'PHP',
    },
    monthlyAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    targetDate: {
      type: Date,
      default: null,
    },
    pinned: {
      type: Boolean,
      default: false,
    },
    interestRate: {
      type: Number,
      default: null,
    },
    termYears: {
      type: Number,
      default: null,
    },
    countTowardBudget: {
      type: Boolean,
      default: false,
    },
    contributions: {
      type: [contributionSchema],
      default: [],
    },
  },
  { timestamps: true, collection: 'goals' }
);

goalSchema.index({ userId: 1 });

export default mongoose.model('Goal', goalSchema);
