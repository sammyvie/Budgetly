import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // null = regular monthly default budget; "YYYY-MM" = single-month override
    month: {
      type: String,
      default: null,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      enum: ['PHP', 'NZD', 'AUD'],
      required: true,
      default: 'PHP',
    },
  },
  { timestamps: true, collection: 'budgets' }
);

budgetSchema.index({ userId: 1, month: 1 }, { unique: true });

export default mongoose.model('Budget', budgetSchema);
