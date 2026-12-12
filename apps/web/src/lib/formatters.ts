import type { EventCategory } from '../types/api';

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatEventDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC'
  }).format(date) + ' UTC';
}

export function getCategoryAccentColor(category: EventCategory): string {
  switch (category) {
    case 'concert':
      return '#E50914';
    case 'conference':
      return '#46D369';
    case 'sports':
      return '#F5C518';
    case 'theatre':
      return '#E5E5E5';
  }
}

export function isEventBookable(
  event: { dateTime: string; seatsAvailable: number },
  nowMs = Date.now()
): { bookable: boolean; reason: 'ok' | 'sold_out' | 'started' } {
  if (new Date(event.dateTime).getTime() <= nowMs) {
    return { bookable: false, reason: 'started' };
  }
  if (event.seatsAvailable <= 0) {
    return { bookable: false, reason: 'sold_out' };
  }
  return { bookable: true, reason: 'ok' };
}
