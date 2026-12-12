'use client';

import React from 'react';
import { Button } from '@mui/material';
import { Ban, Calendar, MapPin, Ticket } from 'lucide-react';
import { getEventArtwork } from '../../lib/artwork';
import { formatCurrency, formatEventDateTime } from '../../lib/formatters';
import type { BookingWithEvent } from '../../types/api';

interface BookingLedgerRowProps {
  booking: BookingWithEvent;
  onRequestCancel: (booking: BookingWithEvent) => void;
  nowMs?: number;
}

/**
 * Rectangular booking ledger item showing snapshotted pricing, sharp status stamp,
 * and pre-start owner cancellation control (zero pill capsules).
 */
export function BookingLedgerRow({
  booking,
  onRequestCancel,
  nowMs = Date.now()
}: BookingLedgerRowProps) {
  const isConfirmed = booking.status === 'confirmed';
  const hasStarted = new Date(booking.event.dateTime).getTime() <= nowMs;
  const canCancel = isConfirmed && !hasStarted;
  const artwork = getEventArtwork(booking.event.category);

  const disabledLabel = !isConfirmed ? 'Cancelled' : 'Event Started';
  const cancelAriaLabel = canCancel
    ? `Cancel booking for ${booking.event.name}`
    : !isConfirmed
      ? `Already cancelled - ${booking.event.name}`
      : `Event started - ${booking.event.name}`;

  return (
    <article
      className={`flex flex-col justify-between gap-5 border border-white/[0.08] border-l-4 bg-[#161616] p-5 md:flex-row md:items-center rounded-[4px] ${
        isConfirmed ? 'border-l-[#46D369]' : 'border-l-[#525252] opacity-85'
      }`}
    >
      <div className="flex items-start gap-4">
        <div className="relative hidden aspect-video w-36 shrink-0 overflow-hidden border border-white/10 bg-[#0E0E0E] sm:block rounded-[2px]">
          <img
            src={artwork.src}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover opacity-85"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"
          />
        </div>

        <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest rounded-[2px] ${
              isConfirmed
                ? 'border-[#46D369]/60 bg-[#46D369]/10 text-[#46D369]'
                : 'border-[#525252] bg-[#1F1F1F] text-[#B3B3B3]'
            }`}
          >
            {booking.status.toUpperCase()}
          </span>
          <span className="border border-[#2F2F2F] bg-[#141414] px-2 py-0.5 font-mono text-[11px] text-[#B3B3B3] rounded-[2px]">
            {booking.event.eventCode}
          </span>
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#B3B3B3]">
            {booking.event.category}
          </span>
        </div>

        <h2 className="text-xl font-bold text-white">{booking.event.name}</h2>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#B3B3B3]">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#E50914]" aria-hidden="true" />
            {booking.event.venue}
          </span>
          <span className="hidden text-[#3A3A3A] sm:inline">|</span>
          <span className="flex items-center gap-1.5 font-mono tabular-nums">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {formatEventDateTime(booking.event.dateTime)}
          </span>
          <span className="hidden text-[#3A3A3A] sm:inline">|</span>
          <span className="font-mono text-[11px] text-[#808080]">
            Booked: {formatEventDateTime(booking.bookedAt)}
          </span>
        </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-6 border-t border-[#2F2F2F] pt-4 md:border-t-0 md:pt-0">
        <div className="flex items-center gap-6">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">PASSES</p>
            <p className="mt-0.5 flex items-center gap-1.5 font-mono text-base font-bold tabular-nums text-white">
              <Ticket className="h-4 w-4 text-[#E50914]" aria-hidden="true" />
              {booking.tickets}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">
              TOTAL PAID
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">
              {formatCurrency(booking.totalPrice)}
            </p>
          </div>
        </div>

        <Button
          variant={canCancel ? 'outlined' : 'contained'}
          disabled={!canCancel}
          onClick={() => onRequestCancel(booking)}
          aria-label={cancelAriaLabel}
          startIcon={<Ban className="h-4 w-4" />}
          sx={
            canCancel
              ? {
                  borderColor: '#E50914',
                  color: '#FFFFFF',
                  '&:hover': {
                    borderColor: '#F6121D',
                    backgroundColor: 'rgba(229, 9, 20, 0.14)'
                  }
                }
              : undefined
          }
        >
          {canCancel ? 'Cancel Booking' : disabledLabel}
        </Button>
      </div>
    </article>
  );
}
