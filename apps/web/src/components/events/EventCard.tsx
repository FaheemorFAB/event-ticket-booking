'use client';

import React from 'react';
import { Button } from '@mui/material';
import { Calendar, MapPin, Ticket } from 'lucide-react';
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
 * Rectangular Netflix-inspired event card with category top hairline,
 * monospace event-code stamp, linear seat indicator, and availability-aware Book action.
 */
export function EventCard({ event, onBook, nowMs }: EventCardProps) {
  const { bookable, reason } = isEventBookable(event, nowMs);
  const accentColor = getCategoryAccentColor(event.category);
  const capacityFill = Math.min(100, Math.max(4, Math.round((event.seatsAvailable / 200) * 100)));

  return (
    <article className="group flex h-full flex-col justify-between border border-[#2F2F2F] bg-[#181818] transition-all duration-200 hover:-translate-y-1 hover:border-[#525252] rounded-[4px]">
      <div>
        <div className="h-1 w-full" style={{ backgroundColor: accentColor }} />

        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="border border-[#2F2F2F] bg-[#1F1F1F] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#B3B3B3] rounded-[2px]">
              {event.eventCode}
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#B3B3B3]">
              {event.category}
            </span>
          </div>

          <h3 className="mt-3 line-clamp-2 text-lg font-bold leading-snug text-white group-hover:text-[#F6121D] transition-colors">
            {event.name}
          </h3>

          <div className="mt-3 flex flex-col gap-1.5 text-xs text-[#B3B3B3]">
            <p className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E50914]" aria-hidden="true" />
              <span className="truncate">{event.venue}</span>
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#B3B3B3]" aria-hidden="true" />
              <span className="font-mono tabular-nums">{formatEventDateTime(event.dateTime)}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-[#2F2F2F] bg-[#141414]/60 px-5 py-4">
        <div className="mb-3">
          <div className="mb-1 flex items-center justify-between font-mono text-[11px] tabular-nums">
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
          <div className="h-1 w-full bg-[#2A2A2A]">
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
