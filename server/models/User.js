import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      trim: true,
      default: '',
    },
    passwordHash: {
      type: String,
      required: true,
    },
    preferredCurrency: {
      type: String,
      enum: ['PHP', 'NZD', 'AUD'],
      default: 'PHP',
    },
    notifications: {
      weeklyDigest: {
        type: Boolean,
        default: true,
      },
      billReminders: {
        type: Boolean,
        default: true,
      },
      budgetAlerts: {
        type: Boolean,
        default: true,
      },
    },
  },
  { timestamps: true, collection: 'users' }
);

userSchema.index({ email: 1 }, { unique: true });

export default mongoose.model('User', userSchema);
