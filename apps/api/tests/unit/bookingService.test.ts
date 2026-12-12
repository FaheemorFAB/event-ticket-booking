import { describe, expect, it, vi } from 'vitest';
import { BookingService } from '../../src/services/bookingService.js';
import type { IBookingRepository } from '../../src/repositories/bookingRepository.js';
import type { BookingWithEvent, EventRecord } from '../../src/types/domain.js';

function createFakeBookingRepo(): IBookingRepository {
  return {
    bookTickets: vi.fn(),
    listByUser: vi.fn(),
    cancelBooking: vi.fn()
  };
}

describe('BookingService', () => {
  const fixedNow = new Date('2027-01-01T10:00:00.000Z');
  const sampleEvent: EventRecord = {
    id: 'evt-1',
    eventCode: 'CON-1',
    name: 'Symphony',
    venue: 'Grand Hall',
    category: 'concert',
    dateTime: '2027-02-01T18:00:00.000Z',
    ticketPrice: 49.99,
    seatsAvailable: 8,
    createdAt: '',
    updatedAt: ''
  };
  const sampleBooking: BookingWithEvent = {
    id: 'bkg-1',
    userId: 'user-1',
    eventId: 'evt-1',
    tickets: 2,
    totalPrice: 99.98,
    status: 'confirmed',
    bookedAt: '2027-01-01T10:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'evt-1',
      eventCode: 'CON-1',
      name: 'Symphony',
      venue: 'Grand Hall',
      category: 'concert',
      dateTime: '2027-02-01T18:00:00.000Z',
      ticketPrice: 49.99,
      seatsAvailable: 8
    }
  };

  it('delegates booking creation with deterministic clock', async () => {
    const repo = createFakeBookingRepo();
    vi.mocked(repo.bookTickets).mockResolvedValue({ booking: sampleBooking, event: sampleEvent });

    const service = new BookingService(repo, () => fixedNow);
    const result = await service.bookTickets('user-1', 'evt-1', 2);

    expect(repo.bookTickets).toHaveBeenCalledWith({
      userId: 'user-1',
      eventId: 'evt-1',
      tickets: 2,
      now: fixedNow
    });
    expect(result.booking.totalPrice).toBe(99.98);
  });

  it('lists bookings for the authenticated user and cancels with deterministic clock', async () => {
    const repo = createFakeBookingRepo();
    vi.mocked(repo.listByUser).mockResolvedValue([sampleBooking]);
    vi.mocked(repo.cancelBooking).mockResolvedValue({
      booking: { ...sampleBooking, status: 'cancelled', cancelledAt: fixedNow.toISOString() },
      event: { ...sampleEvent, seatsAvailable: 10 }
    });

    const service = new BookingService(repo, () => fixedNow);
    expect(await service.listMyBookings('user-1')).toEqual([sampleBooking]);

    const cancelled = await service.cancelBooking('user-1', 'bkg-1');
    expect(repo.cancelBooking).toHaveBeenCalledWith({
      bookingId: 'bkg-1',
      userId: 'user-1',
      now: fixedNow
    });
    expect(cancelled.booking.status).toBe('cancelled');
    expect(cancelled.event.seatsAvailable).toBe(10);
  });
});
