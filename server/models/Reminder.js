import mongoose from 'mongoose';

const reminderSchema = new mongoose.Schema(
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
    dueDate: {
      type: Date,
      required: true,
    },
    repeat: {
      type: String,
      enum: ['once', 'weekly', 'monthly'],
      default: 'monthly',
    },
    icon: {
      type: String,
      default: 'bills',
    },
    paid: {
      type: Boolean,
      default: false,
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, collection: 'reminders' }
);

reminderSchema.index({ userId: 1, dueDate: 1 });

export default mongoose.model('Reminder', reminderSchema);
