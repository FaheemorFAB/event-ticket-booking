'use client';

import React, { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Button } from '@mui/material';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { HERO_STAGE_ARTWORK, getEventArtwork } from '../../lib/artwork';
import { formatCurrency, formatEventDateTime, isEventBookable } from '../../lib/formatters';
import type { EventRecord } from '../../types/api';

gsap.registerPlugin(useGSAP, ScrollTrigger);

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
 * Full-bleed edge-to-edge cinema billboard matching the unauthenticated Landing hero:
 * monumental display scale, GSAP clip-wipe reveal, scrubbed scroll parallax, and clean booking bar.
 */
export function HeroBillboard({ event, onBook }: HeroBillboardProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const { bookable, reason } = isEventBookable(event);
  const artwork =
    event.category === 'concert' ? HERO_STAGE_ARTWORK : getEventArtwork(event.category).src;

  useGSAP(
    () => {
      if (!heroRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.hero-bg-img', {
          scale: 1.12,
          duration: 1.4,
          ease: 'power2.out'
        });

        gsap.to('.hero-bg-img', {
          yPercent: 18,
          scale: 1.1,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true
          }
        });

        gsap.from('.hero-title-wipe', {
          yPercent: 110,
          skewY: 2.5,
          duration: 0.85,
          ease: 'power4.out',
          clearProps: 'transform'
        });

        gsap.from('.hero-reveal', {
          y: 26,
          opacity: 0,
          duration: 0.7,
          delay: 0.12,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'transform,opacity'
        });

        ScrollTrigger.refresh();
      });
      return () => mm.revert();
    },
    { scope: heroRef, dependencies: [event.id] }
  );

  return (
    <section
      ref={heroRef}
      className="relative flex min-h-[460px] w-full items-end overflow-hidden bg-[var(--bg-stage)] sm:min-h-[540px]"
    >
      <img
        src={artwork}
        alt=""
        aria-hidden="true"
        className="hero-bg-img pointer-events-none absolute inset-0 h-full w-full object-cover object-[70%_50%] will-change-transform"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E0E0E]/92 via-[#0E0E0E]/45 to-black/35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/85 via-black/40 to-transparent"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-12 pt-28 sm:px-6 sm:pb-14">
        <p className="hero-reveal flex items-center gap-2.5 text-sm font-medium text-white/85">
          <span className="inline-block h-3.5 w-1 bg-[var(--brand-crimson)]" aria-hidden="true" />
          <span>{CATEGORY_LABEL[event.category]}</span>
          <span aria-hidden="true" className="text-white/35">
            ·
          </span>
          <span className="text-white/70">Next on stage</span>
        </p>

        <h1 className="mt-3 max-w-[16ch] overflow-hidden font-[family-name:var(--font-display)] text-[clamp(2.75rem,6.5vw,5.25rem)] font-extrabold leading-[0.95] tracking-[-0.035em] text-white">
          <span className="hero-title-wipe block">{event.name}</span>
        </h1>

        <div className="hero-reveal mt-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/85 sm:text-base">
            <span className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[var(--brand-crimson)]" aria-hidden="true" />
              {event.venue}
            </span>
            <span className="flex items-center gap-2 tabular-nums text-white/70">
              <Calendar className="h-4 w-4 text-white/50" aria-hidden="true" />
              {formatEventDateTime(event.dateTime)}
            </span>
            <span
              className={`font-medium tabular-nums ${
                event.seatsAvailable > 0 ? 'text-[var(--status-available)]' : 'text-[var(--brand-crimson)]'
              }`}
            >
              {event.seatsAvailable > 0 ? `${event.seatsAvailable} seats left` : 'Sold out'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums text-white sm:text-3xl">
                {formatCurrency(event.ticketPrice)}
              </span>
              <span className="text-sm text-white/60">per ticket</span>
            </div>

            <Button
              variant="contained"
              color="primary"
              size="large"
              disabled={!bookable}
              onClick={() => onBook(event)}
              startIcon={<Ticket className="h-4 w-4" />}
              sx={{ minHeight: 52, px: 3.5, fontSize: '1rem' }}
            >
              {reason === 'sold_out'
                ? 'Sold Out'
                : reason === 'started'
                  ? 'Event Started'
                  : 'Book Tickets'}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}