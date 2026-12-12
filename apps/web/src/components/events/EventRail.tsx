'use client';

import React, { useRef } from 'react';
import { IconButton } from '@mui/material';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EventCard } from './EventCard';
import type { EventRecord } from '../../types/api';

interface EventRailProps {
  title: string;
  events: EventRecord[];
  onBook: (event: EventRecord) => void;
}

/**
 * Horizontal Netflix-style category rail with keyboard-accessible scroll paddles
 * and responsive card columns.
 */
export function EventRail({ title, events, onBook }: EventRailProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  if (events.length === 0) return null;

  const scrollByAmount = (direction: -1 | 1) => {
    scrollerRef.current?.scrollBy({ left: direction * 360, behavior: 'smooth' });
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
        <div className="flex items-baseline gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-white">
            {title}
          </h2>
          <span className="text-sm tabular-nums text-[#737373]">{events.length}</span>
        </div>

        <div className="hidden items-center gap-1 sm:flex">
          <IconButton
            aria-label={`Scroll ${title} left`}
            onClick={() => scrollByAmount(-1)}
            size="small"
            sx={{ border: '1px solid #2F2F2F', borderRadius: '2px', color: '#FFFFFF' }}
          >
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
          <IconButton
            aria-label={`Scroll ${title} right`}
            onClick={() => scrollByAmount(1)}
            size="small"
            sx={{ border: '1px solid #2F2F2F', borderRadius: '2px', color: '#FFFFFF' }}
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
          <EventCard key={event.id} event={event} onBook={onBook} />
        ))}
      </div>
    </section>
  );
}
