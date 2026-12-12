'use client';

import React from 'react';
import { Button } from '@mui/material';
import { MapPin, Ticket } from 'lucide-react';
import { getEventArtwork } from '../../lib/artwork';
import {
  formatCurrency,
  formatEventDateTime,
  getCategoryAccentColor,
  isEventBookable
} from '../../lib/formatters';
import type { EventRecord } from '../../types/api';

interface EventCardProps {
  event: EventRecord;
  onBook: (event: EventRecord) => void;
  nowMs?: number;
}

const CATEGORY_LABEL: Record<EventRecord['category'], string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre'
};

/**
 * Clean typography-first event card inspired by DICE and MUBI:
 * unobstructed 16:9 key art, scannable schedule and venue hierarchy, price, and calm action state.
 */
export function EventCard({ event, onBook, nowMs }: EventCardProps) {
  const { bookable, reason } = isEventBookable(event, nowMs);
  const accentColor = getCategoryAccentColor(event.category);
  const artwork = getEventArtwork(event.category);
  const statusColor =
    reason === 'sold_out' || reason === 'started'
      ? '#E50914'
      : event.seatsAvailable <= 10
        ? '#F5C518'
        : '#46D369';

  return (
    <article className="group flex h-full flex-col justify-between overflow-hidden border border-white/[0.08] bg-[#181818] transition-all duration-300 hover:-translate-y-1 hover:border-white/25 rounded-[4px]">
      <div>
        <div className="relative aspect-video w-full overflow-hidden bg-[#101010]">
          <img
            src={artwork.src}
            alt={`${event.name} — ${artwork.alt}`}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#181818] via-transparent to-transparent"
          />
        </div>

        <div className="px-5 pt-3 pb-4">
          <div className="flex items-center gap-2 text-xs text-[#A3A3A3]">
            <span
              className="inline-block h-2.5 w-0.5 shrink-0"
              style={{ backgroundColor: accentColor }}
              aria-hidden="true"
            />
            <span className="font-medium text-[#D4D4D4]">{CATEGORY_LABEL[event.category]}</span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span className="tabular-nums">{formatEventDateTime(event.dateTime)}</span>
          </div>

          <h3 className="mt-2 line-clamp-2 font-[family-name:var(--font-display)] text-lg font-bold leading-snug tracking-tight text-white">
            {event.name}
          </h3>

          <p className="mt-2 flex items-center gap-1.5 text-sm text-[#9E9E9E]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#737373]" aria-hidden="true" />
            <span className="truncate">{event.venue}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-white/[0.06] bg-[#151515] px-5 py-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-lg font-bold tabular-nums text-white">
            {formatCurrency(event.ticketPrice)}
          </span>
          <span className="text-xs font-medium tabular-nums" style={{ color: statusColor }}>
            {reason === 'started'
              ? 'Event started'
              : reason === 'sold_out'
                ? 'Sold out'
                : `${event.seatsAvailable} seats left`}
          </span>
        </div>

        <Button
          variant="outlined"
          fullWidth
          disabled={!bookable}
          onClick={() => onBook(event)}
          startIcon={<Ticket className="h-4 w-4" />}
          sx={{
            minHeight: 42,
            borderColor: 'rgba(255, 255, 255, 0.14)',
            backgroundColor: 'rgba(255, 255, 255, 0.06)',
            color: '#FFFFFF',
            '&:hover': {
              borderColor: '#E50914',
              backgroundColor: '#E50914'
            },
            '&.Mui-disabled': {
              borderColor: 'rgba(255, 255, 255, 0.06)',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              color: 'rgba(255, 255, 255, 0.35)'
            }
          }}
          aria-label={
            reason === 'sold_out'
              ? `Sold Out - ${event.name}`
              : reason === 'started'
                ? `Event Started - ${event.name}`
                : `Book ${event.name}`
          }
        >
          {reason === 'sold_out'
            ? 'Sold Out'
            : reason === 'started'
              ? 'Event Started'
              : 'Book Tickets'}
        </Button>
      </div>
    </article>
  );
}