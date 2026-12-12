import type { IBookingRepository } from '../repositories/bookingRepository.js';
import type { BookingActionResult, BookingWithEvent } from '../types/domain.js';

/**
 * Coordinates atomic ticket booking, user booking lookups, and owner-restricted cancellations.
 */
export class BookingService {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly now: () => Date = () => new Date()
  ) {}

  async bookTickets(userId: string, eventId: string, tickets: number): Promise<BookingActionResult> {
    return this.bookingRepository.bookTickets({
      userId,
      eventId,
      tickets,
      now: this.now()
    });
  }

  async listMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepository.listByUser(userId);
  }

  async cancelBooking(userId: string, bookingId: string): Promise<BookingActionResult> {
    return this.bookingRepository.cancelBooking({
      bookingId,
      userId,
      now: this.now()
    });
  }
}
