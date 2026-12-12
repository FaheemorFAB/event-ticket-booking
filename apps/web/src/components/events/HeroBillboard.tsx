'use client';

import React, { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Button } from '@mui/material';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { formatCurrency, formatEventDateTime, isEventBookable } from '../../lib/formatters';
import { ShaderSpotlightBackdrop } from '../visual/ShaderSpotlightBackdrop';
import type { EventRecord } from '../../types/api';

gsap.registerPlugin(useGSAP);

interface HeroBillboardProps {
  event: EventRecord;
  onBook: (event: EventRecord) => void;
}

/**
 * Full-width Netflix-inspired featured event billboard backed by the custom GLSL
 * spotlight shader and GSAP staggered typography reveal.
 */
export function HeroBillboard({ event, onBook }: HeroBillboardProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const { bookable, reason } = isEventBookable(event);

  useGSAP(
    () => {
      if (!heroRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.hero-reveal', {
          y: 16,
          opacity: 0,
          duration: 0.5,
          stagger: 0.08,
          ease: 'power3.out'
        });
      });
      return () => mm.revert();
    },
    { scope: heroRef, dependencies: [event.id] }
  );

  return (
    <section
      ref={heroRef}
      className="relative overflow-hidden border border-[#2F2F2F] bg-[#181818] p-7 sm:p-10 rounded-[4px]"
    >
      <ShaderSpotlightBackdrop intensity="high" />

      <div className="relative z-10 max-w-3xl">
        <div className="hero-reveal flex flex-wrap items-center gap-3">
          <span className="border-l-4 border-[#E50914] pl-3 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-white">
            FEATURED EVENT
          </span>
          <span className="border border-[#3A3A3A] bg-[#141414]/80 px-2.5 py-0.5 font-mono text-xs text-[#B3B3B3] rounded-[2px]">
            {event.eventCode}
          </span>
          <span className="font-mono text-xs uppercase tracking-widest text-[#B3B3B3]">
            {event.category}
          </span>
        </div>

        <h1 className="hero-reveal mt-4 font-[family-name:var(--font-display)] text-4xl tracking-wider text-white sm:text-6xl">
          {event.name}
        </h1>

        <div className="hero-reveal mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[#2F2F2F] py-3 text-sm text-[#B3B3B3]">
          <span className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#E50914]" aria-hidden="true" />
            {event.venue}
          </span>
          <span className="hidden text-[#3A3A3A] sm:inline">|</span>
          <span className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <Calendar className="h-4 w-4 text-[#B3B3B3]" aria-hidden="true" />
            {formatEventDateTime(event.dateTime)}
          </span>
          <span className="hidden text-[#3A3A3A] sm:inline">|</span>
          <span className="font-mono font-semibold tabular-nums text-[#46D369]">
            {event.seatsAvailable > 0 ? `${event.seatsAvailable} SEATS AVAILABLE` : 'SOLD OUT'}
          </span>
        </div>

        <div className="hero-reveal mt-6 flex flex-wrap items-center gap-5">
          <Button
            variant="contained"
            color="primary"
            size="large"
            disabled={!bookable}
            onClick={() => onBook(event)}
            startIcon={<Ticket className="h-4 w-4" />}
          >
            {reason === 'sold_out'
              ? 'Sold Out'
              : reason === 'started'
                ? 'Event Started'
                : 'Book Tickets'}
          </Button>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">
              TICKET PRICE
            </p>
            <p className="font-mono text-2xl font-bold tabular-nums text-white">
              {formatCurrency(event.ticketPrice)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
