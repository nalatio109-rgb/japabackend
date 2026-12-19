import mongoose, { Schema, type Document } from 'mongoose';

export type SeatingArea = 'sushi-counter' | 'main-hall' | 'moon-vip';
export type ExperiencePackage = 'alacarte' | 'bbq-party' | 'japa-night';
export type ReservationStatus = 'confirmed' | 'seated' | 'completed' | 'cancelled';

export interface IReservation extends Document {
  id: string;
  guests: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  seating: SeatingArea;
  experience: ExperiencePackage;
  customerName: string;
  phone: string;
  email: string;
  occasion: string;
  specialRequest: string;
  status: ReservationStatus;
  createdAt: Date;
  updatedAt: Date;
}

const reservationSchema = new Schema<IReservation>(
  {
    id: { type: String, required: true, unique: true, index: true },
    guests: { type: Number, required: true, min: 1, max: 30 },
    date: { type: String, required: true, index: true },
    time: { type: String, required: true },
    seating: {
      type: String,
      required: true,
      enum: ['sushi-counter', 'main-hall', 'moon-vip'],
    },
    experience: {
      type: String,
      required: true,
      enum: ['alacarte', 'bbq-party', 'japa-night'],
    },
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, default: '', trim: true },
    occasion: { type: String, default: 'Bữa tối cùng gia đình / bạn bè' },
    specialRequest: { type: String, default: '' },
    status: {
      type: String,
      enum: ['confirmed', 'seated', 'completed', 'cancelled'],
      default: 'confirmed',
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

reservationSchema.index({ date: 1, time: 1, status: 1 });

export const Reservation = mongoose.model<IReservation>('Reservation', reservationSchema);
