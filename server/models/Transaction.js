import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['expense', 'income'],
      required: true,
    },
    // Always stores the ORIGINAL amount entered by the user (never a converted value)
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    // Always stores the ORIGINAL currency code
    currency: {
      type: String,
      enum: ['PHP', 'NZD', 'AUD'],
      required: true,
      default: 'PHP',
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
  },
  { timestamps: true, collection: 'transactions' }
);

transactionSchema.index({ userId: 1, date: -1 });

export default mongoose.model('Transaction', transactionSchema);
