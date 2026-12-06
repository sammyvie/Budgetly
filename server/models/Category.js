import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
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
      maxlength: 20,
    },
    type: {
      type: String,
      enum: ['expense', 'income'],
      required: true,
    },
    icon: {
      type: String,
      default: 'other',
    },
    color: {
      type: String,
      default: '#1a7f7f',
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true, collection: 'categories' }
);

categorySchema.index({ userId: 1, type: 1, name: 1 }, { unique: true });

export default mongoose.model('Category', categorySchema);
