'use client';

import React, { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { IconButton } from '@mui/material';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EventCard } from './EventCard';
import type { EventRecord } from '../../types/api';

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface EventRailProps {
  title: string;
  events: EventRecord[];
  onBook: (event: EventRecord) => void;
}

/**
 * Horizontal category rail with ScrollTrigger staggered card wave reveals and keyboard-accessible scroll paddles.
 */
export function EventRail({ title, events, onBook }: EventRailProps) {
  const railRef = useRef<HTMLElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      if (!railRef.current || events.length === 0) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.rail-head', {
          x: -20,
          opacity: 0,
          duration: 0.55,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: railRef.current,
            start: 'top 92%',
            once: true
          }
        });
        gsap.from('.rail-card-item', {
          y: 36,
          opacity: 0,
          scale: 0.95,
          duration: 0.65,
          stagger: 0.09,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: scrollerRef.current,
            start: 'top 92%',
            once: true
          }
        });
      });
      return () => mm.revert();
    },
    { scope: railRef, dependencies: [events.length] }
  );

  if (events.length === 0) return null;

  const scrollByAmount = (direction: -1 | 1) => {
    scrollerRef.current?.scrollBy({ left: direction * 360, behavior: 'smooth' });
  };

  return (
    <section ref={railRef} className="flex flex-col gap-4">
      <div className="rail-head flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
        <div className="flex items-baseline gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {title}
          </h2>
          <span className="text-sm tabular-nums text-[var(--text-muted)]">{events.length}</span>
        </div>

        <div className="hidden items-center gap-1 sm:flex">
          <IconButton
            aria-label={`Scroll ${title} left`}
            onClick={() => scrollByAmount(-1)}
            size="small"
            sx={{
              border: '1px solid var(--border-subtle)',
              borderRadius: '2px',
              color: 'var(--text-primary)',
              backgroundColor: 'var(--bg-surface)'
            }}
          >
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
          <IconButton
            aria-label={`Scroll ${title} right`}
            onClick={() => scrollByAmount(1)}
            size="small"
            sx={{
              border: '1px solid var(--border-subtle)',
              borderRadius: '2px',
              color: 'var(--text-primary)',
              backgroundColor: 'var(--bg-surface)'
            }}
          >
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="grid auto-cols-[minmax(270px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-2 sm:auto-cols-[minmax(300px,320px)]"
      >
        {events.map((event) => (
          <div key={event.id} className="rail-card-item h-full">
            <EventCard event={event} onBook={onBook} />
          </div>
        ))}
      </div>
    </section>
  );
}