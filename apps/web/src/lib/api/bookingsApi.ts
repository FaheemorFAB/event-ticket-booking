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
