import { ConflictError, ForbiddenError } from './errors.js';
import type { BookingStatus } from '../types/domain.js';

/**
 * Calculates total booking price in integer minor units (cents) to prevent IEEE-754 rounding drift.
 */
export function calculateTotalPriceCents(ticketPriceCents: number, tickets: number): number {
  return ticketPriceCents * tickets;
}

/**
 * Enforces business invariants before decrementing seats on an event booking.
 */
export function assertBookableEvent(
  event: { dateTime: string | Date; seatsAvailable: number },
  tickets: number,
  now: Date
): void {
  const eventMs = new Date(event.dateTime).getTime();
  if (eventMs <= now.getTime()) {
    throw new ConflictError('Cannot book tickets for an event that has already started or passed');
  }

  if (tickets > event.seatsAvailable) {
    throw new ConflictError(
      `Only ${event.seatsAvailable} seat(s) remaining; cannot book ${tickets} ticket(s)`
    );
  }
}

/**
 * Enforces owner-only, single-cancellation, and pre-start invariants for booking cancellations.
 */
export function assertCancellableBooking(
  booking: { userId: string; status: BookingStatus; eventDateTime: string | Date },
  actingUserId: string,
  now: Date
): void {
  if (booking.userId !== actingUserId) {
    throw new ForbiddenError('Only the user who made this booking can cancel it');
  }

  if (booking.status === 'cancelled') {
    throw new ConflictError('This booking has already been cancelled');
  }

  const eventMs = new Date(booking.eventDateTime).getTime();
  if (eventMs <= now.getTime()) {
    throw new ConflictError('Cannot cancel a booking after the event has started');
  }
}
