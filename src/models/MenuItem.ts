import mongoose, { Schema, type Document } from 'mongoose';
import type { CategoryId } from './MenuCategory.js';

export type DishTag = 'chef' | 'bestseller' | 'premium' | 'spicy' | 'vegetarian' | 'gf';

export interface IDishModifierOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface IDishModifierGroup {
  id: string;
  title: string;
  required?: boolean;
  multiSelect?: boolean;
  options: IDishModifierOption[];
}

export interface IMenuItem extends Document {
  id: string;
  code: string;
  name: string;
  enName: string;
  jpName: string;
  category: Exclude<CategoryId, 'all'>;
  price: number;
  image: string;
  shortDesc: string;
  story: string;
  portion: string;
  prepTime: string;
  tags: DishTag[];
  allergens: string[];
  modifiers?: IDishModifierGroup[];
  isAvailable: boolean;
  sortOrder: number;
}

const modifierOptionSchema = new Schema<IDishModifierOption>(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    priceDelta: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const modifierGroupSchema = new Schema<IDishModifierGroup>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    required: { type: Boolean, default: false },
    multiSelect: { type: Boolean, default: false },
    options: { type: [modifierOptionSchema], default: [] },
  },
  { _id: false }
);

const menuItemSchema = new Schema<IMenuItem>(
  {
    id: { type: String, required: true, unique: true, index: true },
    code: { type: String, required: true, index: true },
    name: { type: String, required: true },
    enName: { type: String, required: true },
    jpName: { type: String, required: true },
    category: {
      type: String,
      required: true,
      enum: ['sashimi', 'sushi', 'japa-bowl', 'wagyu-bbq', 'hotpot', 'appetizers', 'drinks'],
      index: true,
    },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, required: true },
    shortDesc: { type: String, required: true },
    story: { type: String, default: '' },
    portion: { type: String, default: '' },
    prepTime: { type: String, default: '10 phút' },
    tags: {
      type: [String],
      enum: ['chef', 'bestseller', 'premium', 'spicy', 'vegetarian', 'gf'],
      default: [],
    },
    allergens: { type: [String], default: [] },
    modifiers: { type: [modifierGroupSchema], default: undefined },
    isAvailable: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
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

menuItemSchema.index({ name: 'text', enName: 'text', jpName: 'text', shortDesc: 'text', code: 'text' });

export const MenuItem = mongoose.model<IMenuItem>('MenuItem', menuItemSchema);
