import type { EventCategory, EventRecord } from '../../types/api';
import { apiFetch } from './client';

export interface EventsListResponse {
  events: EventRecord[];
  meta: {
    total: number;
    limit: number;
    offset: number;
  };
}

export interface EventSearchFilters {
  q?: string;
  name?: string;
  venue?: string;
  category?: EventCategory | 'all';
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export function fetchUpcomingEvents(
  token: string,
  options: { includePast?: boolean; limit?: number; offset?: number } = {},
  onUnauthorized?: () => void
): Promise<EventsListResponse> {
  const params = new URLSearchParams();
  if (options.includePast) params.set('includePast', 'true');
  if (options.limit !== undefined) params.set('limit', String(options.limit));
  if (options.offset !== undefined) params.set('offset', String(options.offset));

  const query = params.toString();
  return apiFetch<EventsListResponse>(query ? `/api/events?${query}` : '/api/events', {
    method: 'GET',
    token,
    onUnauthorized
  });
}

export function searchEvents(
  token: string,
  filters: EventSearchFilters,
  onUnauthorized?: () => void
): Promise<EventsListResponse> {
  const params = new URLSearchParams();

  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.name?.trim()) params.set('name', filters.name.trim());
  if (filters.venue?.trim()) params.set('venue', filters.venue.trim());
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters.startDate?.trim()) params.set('startDate', filters.startDate.trim());
  if (filters.endDate?.trim()) params.set('endDate', filters.endDate.trim());
  if (filters.minPrice !== undefined && !Number.isNaN(filters.minPrice)) {
    params.set('minPrice', String(filters.minPrice));
  }
  if (filters.maxPrice !== undefined && !Number.isNaN(filters.maxPrice)) {
    params.set('maxPrice', String(filters.maxPrice));
  }
  if (filters.includePast) params.set('includePast', 'true');

  const query = params.toString();
  return apiFetch<EventsListResponse>(
    query ? `/api/events/search?${query}` : '/api/events/search',
    {
      method: 'GET',
      token,
      onUnauthorized
    }
  );
}

export function createEvent(
  token: string,
  payload: CreateEventPayload,
  onUnauthorized?: () => void
): Promise<{ event: EventRecord }> {
  return apiFetch<{ event: EventRecord }>('/api/events', {
    method: 'POST',
    body: payload,
    token,
    onUnauthorized
  });
}

export function updateEvent(
  token: string,
  eventId: string,
  payload: UpdateEventPayload,
  onUnauthorized?: () => void
): Promise<{ event: EventRecord }> {
  return apiFetch<{ event: EventRecord }>(`/api/events/${eventId}`, {
    method: 'PUT',
    body: payload,
    token,
    onUnauthorized
  });
}

export function deleteEvent(
  token: string,
  eventId: string,
  onUnauthorized?: () => void
): Promise<{ deleted: boolean; id: string }> {
  return apiFetch<{ deleted: boolean; id: string }>(`/api/events/${eventId}`, {
    method: 'DELETE',
    token,
    onUnauthorized
  });
}

export function addEventSeats(
  token: string,
  eventId: string,
  seats: number,
  onUnauthorized?: () => void
): Promise<{ event: EventRecord }> {
  return apiFetch<{ event: EventRecord }>(`/api/events/${eventId}/add-seats`, {
    method: 'POST',
    body: { seats },
    token,
    onUnauthorized
  });
}
