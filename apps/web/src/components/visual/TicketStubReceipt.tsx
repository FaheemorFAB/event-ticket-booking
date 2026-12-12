'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Button } from '@mui/material';
import { CheckCircle2, Ticket } from 'lucide-react';
import { formatCurrency, formatEventDateTime } from '../../lib/formatters';
import type { BookingWithEvent } from '../../types/api';

gsap.registerPlugin(useGSAP);

interface TicketStubReceiptProps {
  booking: BookingWithEvent;
  onDone: () => void;
}

/**
 * Perforated cinema ticket-stub confirmation card with GSAP slide-in reveal
 * and crisp rectangular architectural geometry (zero pill capsules).
 */
export function TicketStubReceipt({ booking, onDone }: TicketStubReceiptProps) {
  const stubRef = useRef<HTMLDivElement | null>(null);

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
      <div className="border border-[#2F2F2F] border-l-4 border-l-[#46D369] bg-[#141414] p-5 rounded-[4px]">
        <div className="flex items-center justify-between border-b border-dashed border-[#3A3A3A] pb-4">
          <div className="flex items-center gap-2 text-[#46D369]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em]">
              {booking.status.toUpperCase()}
            </span>
          </div>
          <span className="border border-[#2F2F2F] bg-[#1F1F1F] px-2 py-0.5 font-mono text-xs text-[#B3B3B3] rounded-[2px]">
            {booking.event.eventCode}
          </span>
        </div>

        <div className="py-4">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#B3B3B3]">
            ADMIT {booking.tickets} {booking.tickets === 1 ? 'GUEST' : 'GUESTS'}
          </p>
          <h3 className="mt-1 text-xl font-bold text-white">{booking.event.name}</h3>
          <p className="mt-1 text-sm text-[#B3B3B3]">
            {booking.event.venue} | {formatEventDateTime(booking.event.dateTime)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-dashed border-[#3A3A3A] pt-4 text-sm">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">
              BOOKING SERIAL
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-white">{booking.id}</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">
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
