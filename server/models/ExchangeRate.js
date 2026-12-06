import mongoose from 'mongoose';

const exchangeRateSchema = new mongoose.Schema(
  {
    base: {
      type: String,
      enum: ['EUR', 'PHP', 'NZD', 'AUD'],
      default: 'EUR',
    },
    rates: {
      type: Map,
      of: Number,
      required: true,
    },
    rateDate: {
      type: String,
      default: '',
    },
    fetchedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    source: {
      type: String,
      default: 'frankfurter',
    },
  },
  { timestamps: true, collection: 'exchange_rates' }
);

exchangeRateSchema.index({ fetchedAt: -1 });

export default mongoose.model('ExchangeRate', exchangeRateSchema);
