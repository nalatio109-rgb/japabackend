import mongoose, { Schema, type Document } from 'mongoose';

export interface IPromoCode extends Document {
  code: string;
  label: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  maxDiscount?: number;
  isActive: boolean;
  expiresAt?: Date;
  usageLimit?: number;
  usedCount: number;
}

const promoCodeSchema = new Schema<IPromoCode>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    label: { type: String, required: true },
    type: { type: String, required: true, enum: ['percent', 'fixed'] },
    value: { type: Number, required: true, min: 0 },
    minOrder: { type: Number, required: true, min: 0, default: 0 },
    maxDiscount: { type: Number, min: 0 },
    isActive: { type: Boolean, default: true },
    expiresAt: { type: Date },
    usageLimit: { type: Number, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const PromoCode = mongoose.model<IPromoCode>('PromoCode', promoCodeSchema);
