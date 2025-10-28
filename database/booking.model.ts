import { Schema, model, models, Types, type HydratedDocument } from 'mongoose';
import { Event } from './event.model';

// Strongly-typed Booking entity
export interface Booking {
  eventId: Types.ObjectId; // Reference to Event
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BookingSchema = new Schema<Booking>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'eventId is required'],
      index: true, // faster queries by event
    },
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true,
      validate: {
        validator: (v: string) => EMAIL_REGEX.test(v),
        message: 'Invalid email address',
      },
    },
  },
  { timestamps: true, strict: true }
);

// Explicit index on eventId for performance
BookingSchema.index({ eventId: 1 });

// Pre-save: validate referenced Event exists and email format
BookingSchema.pre('save', async function (next) {
  try {
    const doc = this as HydratedDocument<Booking>;

    // Normalize email and validate
    if (doc.isModified('email')) {
      doc.email = doc.email.trim().toLowerCase();
      if (!EMAIL_REGEX.test(doc.email)) {
        throw new Error('Invalid email address');
      }
    }

    // Verify the referenced Event exists
    if (!doc.eventId) throw new Error('eventId is required');

    const exists = await Event.exists({ _id: doc.eventId });
    if (!exists) throw new Error('Referenced event does not exist');

    next();
  } catch (err) {
    next(err as Error);
  }
});

export const Booking = models.Booking || model<Booking>('Booking', BookingSchema);
