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

const CATEGORY_LABEL: Record<EventRecord['category'], string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre'
};

/**
 * Full-bleed cinema premiere billboard inspired by Netflix and Criterion Channel:
 * unobstructed stage photography, directional scrim, editorial typography, and one clear CTA.
 */
export function HeroBillboard({ event, onBook }: HeroBillboardProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const { bookable, reason } = isEventBookable(event);
  const artwork = event.category === 'concert' ? HERO_STAGE_ARTWORK : getEventArtwork(event.category).src;

  useGSAP(
    () => {
      if (!heroRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.hero-reveal', {
          y: 16,
          opacity: 0,
          duration: 0.55,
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
      className="relative flex min-h-[380px] items-end overflow-hidden border border-white/10 bg-[#101010] px-6 py-10 sm:min-h-[450px] sm:px-12 sm:py-12 rounded-[4px]"
    >
      <img
        src={artwork}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-65"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0E0E0E] via-[#0E0E0E]/85 to-[#0E0E0E]/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-black/30"
      />
      <ShaderSpotlightBackdrop intensity="low" className="opacity-25 mix-blend-screen" />

      <div className="relative z-10 max-w-2xl">
        <p className="hero-reveal flex items-center gap-2.5 text-sm font-medium text-[#D4D4D4]">
          <span className="inline-block h-3.5 w-1 bg-[#E50914]" aria-hidden="true" />
          <span className="text-white">{CATEGORY_LABEL[event.category]}</span>
          <span aria-hidden="true" className="text-white/35">
            ·
          </span>
          <span className="text-[#B3B3B3]">Featured event</span>
        </p>

        <h1 className="hero-reveal mt-3 font-[family-name:var(--font-display)] text-4xl font-bold leading-[0.98] tracking-[-0.03em] text-white sm:text-6xl">
          {event.name}
        </h1>

        <div className="hero-reveal mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#D4D4D4]">
          <span className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#E50914]" aria-hidden="true" />
            {event.venue}
          </span>
          <span className="flex items-center gap-2 tabular-nums text-[#B3B3B3]">
            <Calendar className="h-4 w-4 text-[#808080]" aria-hidden="true" />
            {formatEventDateTime(event.dateTime)}
          </span>
          <span
            className={`font-medium tabular-nums ${
              event.seatsAvailable > 0 ? 'text-[#46D369]' : 'text-[#E50914]'
            }`}
          >
            {event.seatsAvailable > 0 ? `${event.seatsAvailable} seats left` : 'Sold out'}
          </span>
        </div>

        <div className="hero-reveal mt-7 flex flex-wrap items-center gap-5">
          <Button
            variant="contained"
            color="primary"
            size="large"
            disabled={!bookable}
            onClick={() => onBook(event)}
            startIcon={<Ticket className="h-4 w-4" />}
            sx={{ minHeight: 46, px: 3 }}
          >
            {reason === 'sold_out'
              ? 'Sold Out'
              : reason === 'started'
                ? 'Event Started'
                : 'Book Tickets'}
          </Button>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-white">
              {formatCurrency(event.ticketPrice)}
            </span>
            <span className="text-sm text-[#9E9E9E]">per ticket</span>
          </div>
        </div>
      </div>
    </section>
  );
}