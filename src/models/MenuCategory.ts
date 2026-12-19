import mongoose, { Schema, type Document } from 'mongoose';

export type CategoryId =
  | 'all'
  | 'sashimi'
  | 'sushi'
  | 'japa-bowl'
  | 'wagyu-bbq'
  | 'hotpot'
  | 'appetizers'
  | 'drinks';

export interface IMenuCategory extends Document {
  id: CategoryId;
  label: string;
  jpLabel: string;
  description: string;
  bannerImage?: string;
  bannerTitle?: string;
  sortOrder: number;
  isActive: boolean;
}

const menuCategorySchema = new Schema<IMenuCategory>(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      enum: ['all', 'sashimi', 'sushi', 'japa-bowl', 'wagyu-bbq', 'hotpot', 'appetizers', 'drinks'],
    },
    label: { type: String, required: true },
    jpLabel: { type: String, required: true },
    description: { type: String, required: true },
    bannerImage: { type: String },
    bannerTitle: { type: String },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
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

export const MenuCategory = mongoose.model<IMenuCategory>('MenuCategory', menuCategorySchema);
