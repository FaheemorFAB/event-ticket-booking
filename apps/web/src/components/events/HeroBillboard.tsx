'use client';

import React, { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Button } from '@mui/material';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { HERO_STAGE_ARTWORK, getEventArtwork } from '../../lib/artwork';
import { formatCurrency, formatEventDateTime, isEventBookable } from '../../lib/formatters';
import { ShaderSpotlightBackdrop } from '../visual/ShaderSpotlightBackdrop';
import type { EventRecord } from '../../types/api';

gsap.registerPlugin(useGSAP);

interface HeroBillboardProps {
  event: EventRecord;
  onBook: (event: EventRecord) => void;
}

/**
 * Full-bleed Netflix-style cinema premiere billboard pairing curated stage photography,
 * dark editorial vignette gradients, WebGL film-grain atmosphere, and GSAP stagger choreography.
 */
export function HeroBillboard({ event, onBook }: HeroBillboardProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const { bookable, reason } = isEventBookable(event);
  const artwork = getEventArtwork(event.category);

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
      className="relative flex min-h-[360px] items-end overflow-hidden border border-white/[0.08] bg-[#121212] p-6 sm:min-h-[420px] sm:p-10 rounded-[4px]"
    >
      <img
        src={HERO_STAGE_ARTWORK}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0F0F0F] via-[#111111]/85 to-[#111111]/25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-[#141414]/40"
      />
      <ShaderSpotlightBackdrop intensity="low" className="opacity-35 mix-blend-screen" />

      <div className="relative z-10 w-full max-w-3xl">
        <div className="hero-reveal flex flex-wrap items-center gap-3">
          <span className="border-l-2 border-[#E50914] pl-3 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-white">
            FEATURED PREMIERE
          </span>
          <span className="border border-white/15 bg-black/60 px-2 py-0.5 font-mono text-[11px] tracking-wider text-[#E5E5E5] rounded-[2px]">
            {event.eventCode}
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#B3B3B3]">
            {artwork.tagline}
          </span>
        </div>

        <h1 className="hero-reveal mt-4 font-[family-name:var(--font-display)] text-4xl leading-[0.96] tracking-wider text-white sm:text-6xl">
          {event.name}
        </h1>

        <div className="hero-reveal mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-white/10 py-3 text-sm text-[#D4D4D4]">
          <span className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#E50914]" aria-hidden="true" />
            {event.venue}
          </span>
          <span className="hidden text-white/20 sm:inline">|</span>
          <span className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <Calendar className="h-4 w-4 text-[#B3B3B3]" aria-hidden="true" />
            {formatEventDateTime(event.dateTime)}
          </span>
          <span className="hidden text-white/20 sm:inline">|</span>
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              event.seatsAvailable > 0 ? 'text-[#46D369]' : 'text-[#E50914]'
            }`}
          >
            {event.seatsAvailable > 0 ? `${event.seatsAvailable} SEATS AVAILABLE` : 'SOLD OUT'}
          </span>
        </div>

        <div className="hero-reveal mt-6 flex flex-wrap items-center gap-6">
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
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E9E9E]">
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
