import { Schema, model, models, type HydratedDocument } from 'mongoose';

// Strongly-typed Event entity
export interface Event {
  title: string;
  slug: string; // URL-friendly, auto-generated
  description: string;
  overview: string;
  image: string;
  venue: string;
  location: string;
  date: string; // ISO date (YYYY-MM-DD)
  time: string; // 24h time (HH:mm)
  mode: string; // e.g., online | offline | hybrid
  audience: string;
  agenda: string[];
  organizer: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

// Helper: non-empty string validator
const requiredString = (label: string) => ({
  type: String,
  required: [true, `${label} is required`],
  trim: true,
  validate: {
    validator: (v: string) => typeof v === 'string' && v.trim().length > 0,
    message: `${label} cannot be empty`,
  },
});

// Helper: non-empty array of non-empty strings validator
const requiredStringArray = (label: string) => ({
  type: [String],
  required: [true, `${label} is required`],
  validate: {
    validator: (arr: unknown) =>
      Array.isArray(arr) &&
      arr.length > 0 &&
      arr.every((s) => typeof s === 'string' && s.trim().length > 0),
    message: `${label} must be a non-empty array of non-empty strings`,
  },
});

// Slug generation: lowercases, trims, replaces non-alphanumerics with single '-'
function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/--+/g, '-');
}

// Date normalization: parse to ISO date (YYYY-MM-DD) or throw if invalid
function normalizeDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date format');
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

// Time normalization: supports 24h (HH:mm, H:mm, HHmm) and 12h (h[:mm] am/pm), outputs HH:mm
function normalizeTime(value: string): string {
  let v = value.trim().toLowerCase();

  // 12h format with am/pm
  let m = v.match(/^\s*(\d{1,2})(?::(\d{2}))?\s*([ap]m)\s*$/i);
  if (m) {
    let hours = parseInt(m[1], 10);
    const minutes = m[2] ? parseInt(m[2], 10) : 0;
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59)
      throw new Error('Invalid time');
    const isPM = m[3].toLowerCase() === 'pm';
    if (hours === 12) hours = 0;
    if (isPM) hours += 12;
    return `${hours.toString().padStart(2, '0')}:${minutes
      .toString()
      .padStart(2, '0')}`;
  }

  // 24h format HH:mm or H:mm
  m = v.match(/^\s*(\d{1,2}):(\d{2})\s*$/);
  if (m) {
    const hours = parseInt(m[1], 10);
    const minutes = parseInt(m[2], 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59)
      throw new Error('Invalid time');
    return `${hours.toString().padStart(2, '0')}:${minutes
      .toString()
      .padStart(2, '0')}`;
  }

  // 24h compact HHmm
  m = v.match(/^\s*(\d{2})(\d{2})\s*$/);
  if (m) {
    const hours = parseInt(m[1], 10);
    const minutes = parseInt(m[2], 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59)
      throw new Error('Invalid time');
    return `${hours.toString().padStart(2, '0')}:${minutes
      .toString()
      .padStart(2, '0')}`;
  }

  throw new Error('Invalid time format');
}

const EventSchema = new Schema<Event>(
  {
    title: requiredString('title'),
    // Unique slug derived from title
    slug: { type: String, index: true, unique: true },
    description: requiredString('description'),
    overview: requiredString('overview'),
    image: requiredString('image'),
    venue: requiredString('venue'),
    location: requiredString('location'),
    date: requiredString('date'),
    time: requiredString('time'),
    mode: requiredString('mode'),
    audience: requiredString('audience'),
    agenda: requiredStringArray('agenda'),
    organizer: requiredString('organizer'),
    tags: requiredStringArray('tags'),
  },
  { timestamps: true, strict: true }
);

// Ensure unique index on slug
EventSchema.index({ slug: 1 }, { unique: true });

// Pre-save: generate slug (only when title changes), normalize date/time
EventSchema.pre('save', function (next) {
  try {
    const doc = this as HydratedDocument<Event>;

    if (!doc.title || doc.title.trim().length === 0)
      throw new Error('title is required');

    if (doc.isModified('title') || !doc.slug) {
      doc.slug = slugify(doc.title);
    }

    if (doc.isModified('date')) {
      doc.date = normalizeDate(doc.date);
    }

    if (doc.isModified('time')) {
      doc.time = normalizeTime(doc.time);
    }

    next();
  } catch (err) {
    next(err as Error);
  }
});

export const Event = models.Event || model<Event>('Event', EventSchema);
