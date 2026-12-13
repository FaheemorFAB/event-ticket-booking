'use client';

import React, { useRef } from 'react';
import gsap from 'gsap';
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
 * Clean typography-first event card with tactile GSAP hover lift and poster zoom:
 * unobstructed 16:9 key art, scannable schedule and venue hierarchy, price, and calm action state.
 */
export function EventCard({ event, onBook, nowMs }: EventCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const { bookable, reason } = isEventBookable(event, nowMs);
  const accentColor = getCategoryAccentColor(event.category);
  const artwork = getEventArtwork(event.category);
  const statusColor =
    reason === 'sold_out' || reason === 'started'
      ? 'var(--status-critical)'
      : event.seatsAvailable <= 10
        ? 'var(--status-warning)'
        : 'var(--status-available)';

  const handleMouseEnter = () => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    if (cardRef.current) {
      gsap.to(cardRef.current, { y: -6, duration: 0.3, ease: 'power2.out' });
    }
    if (imgRef.current) {
      gsap.to(imgRef.current, { scale: 1.07, duration: 0.55, ease: 'power2.out' });
    }
  };

  const handleMouseLeave = () => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    if (cardRef.current) {
      gsap.to(cardRef.current, {
        y: 0,
        duration: 0.35,
        ease: 'power3.out',
        clearProps: 'transform'
      });
    }
    if (imgRef.current) {
      gsap.to(imgRef.current, {
        scale: 1,
        duration: 0.45,
        ease: 'power3.out',
        clearProps: 'transform'
      });
    }
  };

  return (
    <article
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="group flex h-full flex-col justify-between overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] transition-colors duration-300 hover:border-[var(--border-strong)] rounded-[4px]"
    >
      <div>
        <div className="relative aspect-video w-full overflow-hidden bg-[#101010]">
          <img
            ref={imgRef}
            src={artwork.src}
            alt={`${event.name} — ${artwork.alt}`}
            className="h-full w-full object-cover will-change-transform"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent"
          />
        </div>

        <div className="px-5 pt-3.5 pb-4">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span
              className="inline-block h-2.5 w-0.5 shrink-0"
              style={{ backgroundColor: accentColor }}
              aria-hidden="true"
            />
            <span className="font-medium text-[var(--text-primary)]">
              {CATEGORY_LABEL[event.category]}
            </span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">
              ·
            </span>
            <span className="tabular-nums">{formatEventDateTime(event.dateTime)}</span>
          </div>

          <h3 className="mt-2 line-clamp-2 font-[family-name:var(--font-display)] text-lg font-bold leading-snug tracking-tight text-[var(--text-primary)]">
            {event.name}
          </h3>

          <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="truncate">{event.venue}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
            {formatCurrency(event.ticketPrice)}
          </span>
          <span className="text-xs font-semibold tabular-nums" style={{ color: statusColor }}>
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
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            '&:hover': {
              borderColor: 'var(--brand-crimson)',
              backgroundColor: 'var(--brand-crimson)',
              color: '#FFFFFF'
            },
            '&.Mui-disabled': {
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-muted)'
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