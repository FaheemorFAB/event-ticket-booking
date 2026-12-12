import type { BookingWithEvent, EventRecord } from '../../types/api';
import { apiFetch } from './client';

export interface BookingActionResponse {
  booking: BookingWithEvent;
  event: EventRecord;
}

export function bookEventTickets(
  token: string,
  eventId: string,
  tickets: number,
  onUnauthorized?: () => void
): Promise<BookingActionResponse> {
  return apiFetch<BookingActionResponse>(`/api/events/${eventId}/book`, {
    method: 'POST',
    body: { tickets },
    token,
    onUnauthorized
  });
}

export function fetchMyBookings(
  token: string,
  onUnauthorized?: () => void
): Promise<{ bookings: BookingWithEvent[] }> {
  return apiFetch<{ bookings: BookingWithEvent[] }>('/api/bookings/me', {
    method: 'GET',
    token,
    onUnauthorized
  });
}

export function cancelBooking(
  token: string,
  bookingId: string,
  onUnauthorized?: () => void
): Promise<BookingActionResponse> {
  return apiFetch<BookingActionResponse>(`/api/bookings/${bookingId}/cancel`, {
    method: 'POST',
    token,
    onUnauthorized
  });
}
