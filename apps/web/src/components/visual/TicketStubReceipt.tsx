'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Button } from '@mui/material';
import { CheckCircle2, Ticket } from 'lucide-react';
import { getEventArtwork } from '../../lib/artwork';
import { formatCurrency, formatEventDateTime } from '../../lib/formatters';
import type { BookingWithEvent } from '../../types/api';

gsap.registerPlugin(useGSAP);

interface TicketStubReceiptProps {
  booking: BookingWithEvent;
  onDone: () => void;
}

const BARCODE_WIDTHS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2];

/**
 * Perforated cinema ticket-stub confirmation receipt with miniature event artwork banner,
 * crisp barcode motif, GSAP slide-in reveal, and zero pill geometry.
 */
export function TicketStubReceipt({ booking, onDone }: TicketStubReceiptProps) {
  const stubRef = useRef<HTMLDivElement | null>(null);
  const artwork = getEventArtwork(booking.event.category);

  useGSAP(
    () => {
      if (!stubRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from(stubRef.current, {
          y: 18,
          opacity: 0,
          duration: 0.4,
          ease: 'power3.out'
        });
      });
      return () => mm.revert();
    },
    { scope: stubRef }
  );

  return (
    <div ref={stubRef} className="flex flex-col gap-5">
      <div className="overflow-hidden border border-white/15 border-l-4 border-l-[#46D369] bg-[#111111] rounded-[4px]">
        <div className="relative flex items-center justify-between border-b border-dashed border-white/20 px-5 py-4">
          <img
            src={artwork.src}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111111] via-[#111111]/85 to-[#111111]/80"
          />
          <div className="relative z-10 flex items-center gap-2 text-[#46D369]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em]">
              {booking.status.toUpperCase()}
            </span>
          </div>
          <span className="relative z-10 border border-white/20 bg-black/75 px-2 py-0.5 font-mono text-xs text-[#E5E5E5] rounded-[2px]">
            {booking.event.eventCode}
          </span>
        </div>

        <div className="p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9E9E9E]">
            ADMIT {booking.tickets} {booking.tickets === 1 ? 'GUEST' : 'GUESTS'}
          </p>
          <h3 className="mt-1 text-xl font-bold text-white">{booking.event.name}</h3>
          <p className="mt-1 text-sm text-[#B3B3B3]">
            {booking.event.venue} | {formatEventDateTime(booking.event.dateTime)}
          </p>
        </div>

        <div className="grid grid-cols-12 items-end gap-3 border-t border-dashed border-white/20 bg-[#0D0D0D] px-5 py-4">
          <div className="col-span-6">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#9E9E9E]">
              BOOKING SERIAL
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-white">{booking.id}</p>
          </div>
          <div className="col-span-3 flex items-center justify-center" data-testid="ticket-barcode">
            <div className="flex h-7 items-stretch gap-[2px]" aria-hidden="true">
              {BARCODE_WIDTHS.map((w, index) => (
                <span
                  key={index}
                  className="bg-white/75"
                  style={{ width: `${w}px` }}
                />
              ))}
            </div>
          </div>
          <div className="col-span-3 text-right">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#9E9E9E]">
              TOTAL PAID
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">
              {formatCurrency(booking.totalPrice)}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          component={Link}
          href="/bookings"
          variant="outlined"
          startIcon={<Ticket className="h-4 w-4" />}
          sx={{ borderColor: '#3A3A3A', color: '#FFFFFF' }}
        >
          View My Bookings
        </Button>
        <Button variant="contained" color="primary" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
