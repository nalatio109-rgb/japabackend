import mongoose, { Schema, type Document } from 'mongoose';

export type FulfillmentMode = 'delivery' | 'pickup' | 'dinein';
export type PaymentMethod = 'vietqr' | 'momo' | 'card' | 'cod';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type OrderStatus = 'received' | 'preparing' | 'packing' | 'delivering' | 'completed' | 'cancelled';

export interface ISelectedModifier {
  groupId: string;
  groupTitle: string;
  optionId: string;
  optionLabel: string;
  priceDelta: number;
}

export interface IOrderItem {
  cartItemId: string;
  dish: {
    id: string;
    code: string;
    name: string;
    enName: string;
    jpName: string;
    category: string;
    price: number;
    image: string;
    shortDesc: string;
    story: string;
    portion: string;
    prepTime: string;
    tags: string[];
    allergens: string[];
  };
  quantity: number;
  selectedModifiers: ISelectedModifier[];
  note: string;
  unitPrice: number;
}

export interface IOrder extends Document {
  id: string;
  fulfillment: FulfillmentMode;
  customerName: string;
  phone: string;
  address?: string;
  deliverySlot: string;
  utensils: boolean;
  extraGingerWasabi: boolean;
  orderNote: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  vietQrUrl?: string;
  items: IOrderItem[];
  subtotal: number;
  discount: number;
  promoCode?: string;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

const selectedModifierSchema = new Schema<ISelectedModifier>(
  {
    groupId: { type: String, required: true },
    groupTitle: { type: String, required: true },
    optionId: { type: String, required: true },
    optionLabel: { type: String, required: true },
    priceDelta: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const orderItemSchema = new Schema<IOrderItem>(
  {
    cartItemId: { type: String, required: true },
    dish: {
      id: { type: String, required: true },
      code: { type: String, required: true },
      name: { type: String, required: true },
      enName: { type: String, default: '' },
      jpName: { type: String, default: '' },
      category: { type: String, required: true },
      price: { type: Number, required: true },
      image: { type: String, default: '' },
      shortDesc: { type: String, default: '' },
      story: { type: String, default: '' },
      portion: { type: String, default: '' },
      prepTime: { type: String, default: '' },
      tags: { type: [String], default: [] },
      allergens: { type: [String], default: [] },
    },
    quantity: { type: Number, required: true, min: 1 },
    selectedModifiers: { type: [selectedModifierSchema], default: [] },
    note: { type: String, default: '' },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    id: { type: String, required: true, unique: true, index: true },
    fulfillment: {
      type: String,
      required: true,
      enum: ['delivery', 'pickup', 'dinein'],
    },
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    address: { type: String, trim: true },
    deliverySlot: { type: String, required: true },
    utensils: { type: Boolean, default: true },
    extraGingerWasabi: { type: Boolean, default: true },
    orderNote: { type: String, default: '' },
    paymentMethod: {
      type: String,
      required: true,
      enum: ['vietqr', 'momo', 'card', 'cod'],
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid', 'refunded'],
      default: 'unpaid',
    },
    vietQrUrl: { type: String },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    promoCode: { type: String },
    shippingFee: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['received', 'preparing', 'packing', 'delivering', 'completed', 'cancelled'],
      default: 'preparing',
      index: true,
    },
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

export const Order = mongoose.model<IOrder>('Order', orderSchema);
