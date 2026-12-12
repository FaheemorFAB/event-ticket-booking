'use client';

import React from 'react';
import { Button } from '@mui/material';
import { Calendar, MapPin, Ticket } from 'lucide-react';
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

/**
 * Minimalist cinema-poster event card with 16:9 widescreen photography, dark vignette fade,
 * sharp monospace event code stamp, live seat availability bar, and zero pills.
 */
export function EventCard({ event, onBook, nowMs }: EventCardProps) {
  const { bookable, reason } = isEventBookable(event, nowMs);
  const accentColor = getCategoryAccentColor(event.category);
  const artwork = getEventArtwork(event.category);
  const capacityFill = Math.min(100, Math.max(4, Math.round((event.seatsAvailable / 200) * 100)));

  return (
    <article className="group flex h-full flex-col justify-between overflow-hidden border border-white/[0.08] bg-[#161616] transition-all duration-300 hover:-translate-y-1 hover:border-white/25 rounded-[4px]">
      <div>
        <div className="relative aspect-video w-full overflow-hidden bg-[#0E0E0E]">
          <img
            src={artwork.src}
            alt={`${event.name} — ${artwork.alt}`}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#161616] via-[#161616]/25 to-black/50"
          />
          <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
            <span className="border border-white/15 bg-black/75 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-widest text-[#E5E5E5] backdrop-blur-sm rounded-[2px]">
              {event.eventCode}
            </span>
            <span
              className="border-l-2 bg-black/70 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#D4D4D4] backdrop-blur-sm"
              style={{ borderColor: accentColor }}
            >
              {event.category}
            </span>
          </div>
        </div>

        <div className="px-4 pt-2 pb-4">
          <h3 className="line-clamp-2 text-base font-bold leading-snug text-white transition-colors group-hover:text-[#F6121D]">
            {event.name}
          </h3>

          <div className="mt-2.5 flex flex-col gap-1.5 text-xs text-[#9E9E9E]">
            <p className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E50914]" aria-hidden="true" />
              <span className="truncate">{event.venue}</span>
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#808080]" aria-hidden="true" />
              <span className="font-mono text-[11px] tabular-nums">
                {formatEventDateTime(event.dateTime)}
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/[0.06] bg-[#121212] px-4 py-3.5">
        <div className="mb-3">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
            <span
              className={
                reason === 'sold_out' || reason === 'started'
                  ? 'text-[#E50914]'
                  : event.seatsAvailable <= 10
                    ? 'text-[#F5C518]'
                    : 'text-[#46D369]'
              }
            >
              {reason === 'started'
                ? 'EVENT STARTED'
                : reason === 'sold_out'
                  ? 'SOLD OUT'
                  : `${event.seatsAvailable} SEATS LEFT`}
            </span>
            <span className="text-sm font-bold text-white">{formatCurrency(event.ticketPrice)}</span>
          </div>
          <div className="h-[2px] w-full bg-white/[0.08]">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${event.seatsAvailable > 0 ? capacityFill : 0}%`,
                backgroundColor:
                  event.seatsAvailable === 0
                    ? '#E50914'
                    : event.seatsAvailable <= 10
                      ? '#F5C518'
                      : '#46D369'
              }}
            />
          </div>
        </div>

        <Button
          variant="contained"
          color="primary"
          fullWidth
          disabled={!bookable}
          onClick={() => onBook(event)}
          startIcon={<Ticket className="h-4 w-4" />}
          aria-label={
            reason === 'sold_out'
              ? `Sold Out - ${event.name}`
              : reason === 'started'
                ? `Event Started - ${event.name}`
                : `Book ${event.name}`
          }
        >
          {reason === 'sold_out' ? 'Sold Out' : reason === 'started' ? 'Event Started' : 'Book'}
        </Button>
      </div>
    </article>
  );
}
