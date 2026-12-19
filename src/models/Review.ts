import mongoose, { Schema, type Document } from 'mongoose';

export interface IReview extends Document {
  customerName: string;
  rating: number;
  visitType: string;
  comment: string;
  isApproved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    rating: { type: Number, required: true, min: 1, max: 5, default: 5 },
    visitType: { type: String, default: 'Thực khách tại 187 Đường 30/4', trim: true, maxlength: 80 },
    comment: { type: String, required: true, trim: true, maxlength: 600 },
    isApproved: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Review = mongoose.model<IReview>('Review', reviewSchema);
