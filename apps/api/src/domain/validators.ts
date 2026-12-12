import { z } from 'zod';
import { EVENT_CATEGORIES } from '../types/domain.js';

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

const optionalTrimmedString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).max(200).optional()
);

const normalizedCategorySchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim().toLowerCase() : value),
  z.enum(EVENT_CATEGORIES, {
    errorMap: () => ({
      message: `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`
    })
  })
);

const optionalCategorySchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  normalizedCategorySchema.optional()
);

const isoTimestampSchema = z
  .string({ required_error: 'dateTime is required' })
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'dateTime must be a valid ISO date/time string')
  .transform((value) => new Date(value).toISOString());

const optionalIsoTimestampSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  isoTimestampSchema.optional()
);

const optionalNonNegativeNumber = z.preprocess(
  (value) => (value === '' || value === undefined ? undefined : value),
  z.coerce.number().finite().min(0, 'Price must be non-negative').max(1_000_000).optional()
);

const booleanQueryParam = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0' || normalized === '') return false;
  }
  return value;
}, z.boolean().default(false));

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(1, 'Name cannot be empty')
    .max(120, 'Name cannot exceed 120 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Invalid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters')
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Invalid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid event or resource ID format')
});

const eventBaseFields = {
  eventCode: z
    .string({ required_error: 'eventCode is required' })
    .trim()
    .min(1, 'eventCode cannot be empty')
    .max(50, 'eventCode cannot exceed 50 characters'),
  name: z
    .string({ required_error: 'name is required' })
    .trim()
    .min(1, 'name cannot be empty')
    .max(200, 'name cannot exceed 200 characters'),
  venue: z
    .string({ required_error: 'venue is required' })
    .trim()
    .min(1, 'venue cannot be empty')
    .max(200, 'venue cannot exceed 200 characters'),
  category: normalizedCategorySchema,
  dateTime: isoTimestampSchema,
  ticketPrice: z
    .number({ required_error: 'ticketPrice is required' })
    .finite('ticketPrice must be a finite number')
    .min(0, 'ticketPrice cannot be negative')
    .max(1_000_000, 'ticketPrice exceeds allowed limit'),
  seatsAvailable: z
    .number({ required_error: 'seatsAvailable is required' })
    .int('seatsAvailable must be a whole integer')
    .min(0, 'seatsAvailable cannot be negative')
    .max(1_000_000, 'seatsAvailable exceeds allowed limit')
};

export const createEventSchema = z.object(eventBaseFields);

export const updateEventSchema = z
  .object(eventBaseFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one event field must be provided for update'
  });

export const addSeatsSchema = z.object({
  seats: z
    .number({ required_error: 'seats is required' })
    .int('seats must be a whole integer')
    .min(1, 'seats must be at least 1')
    .max(1_000_000, 'seats exceeds allowed limit')
});

export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'tickets is required',
      invalid_type_error: 'tickets must be a whole integer'
    })
    .int('tickets must be a whole integer')
    .min(1, 'tickets must be at least 1')
    .max(1_000_000, 'tickets exceeds allowed limit')
});

export const listEventsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  includePast: booleanQueryParam
});

export const searchEventsQuerySchema = z
  .object({
    name: optionalTrimmedString,
    q: optionalTrimmedString,
    venue: optionalTrimmedString,
    category: optionalCategorySchema,
    startDate: optionalIsoTimestampSchema,
    endDate: optionalIsoTimestampSchema,
    minPrice: optionalNonNegativeNumber,
    maxPrice: optionalNonNegativeNumber,
    includePast: booleanQueryParam,
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).default(0)
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && Date.parse(data.startDate) > Date.parse(data.endDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate must be earlier than or equal to endDate'
      });
    }

    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice must be less than or equal to maxPrice'
      });
    }
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
