'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Skeleton } from '@mui/material';
import { useAuth } from '../../context/AuthContext';
import type { BookingActionResponse } from '../../lib/api/bookingsApi';
import { ApiClientError } from '../../lib/api/client';
import {
  fetchUpcomingEvents,
  searchEvents,
  type EventSearchFilters
} from '../../lib/api/eventsApi';
import { EVENT_CATEGORIES, type EventRecord } from '../../types/api';
import { BookingModal } from './BookingModal';
import { EventCard } from './EventCard';
import { EventRail } from './EventRail';
import { HeroBillboard } from './HeroBillboard';
import { SearchFilterBar } from './SearchFilterBar';

const CATEGORY_TITLES: Record<(typeof EVENT_CATEGORIES)[number], string> = {
  concert: 'Live Concerts & Tours',
  conference: 'Tech & Design Summits',
  sports: 'Championship Sports',
  theatre: 'Stage & Theatre Premieres'
};

/**
 * Authenticated Netflix-style event discovery experience combining Featured Hero,
 * multi-criteria search/filter bar, horizontal category rails, and live booking updates.
 */
export function EventDiscoveryDashboard() {
  const { token, logout } = useAuth();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFiltered, setIsFiltered] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventRecord | null>(null);

  const loadAllUpcoming = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    setIsFiltered(false);
    try {
      const res = await fetchUpcomingEvents(token, {}, logout);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load upcoming events.');
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    void loadAllUpcoming();
  }, [loadAllUpcoming]);

  const handleApplyFilters = async (filters: EventSearchFilters) => {
    if (!token) return;
    const hasCriteria = Object.keys(filters).length > 0;
    if (!hasCriteria) {
      await loadAllUpcoming();
      return;
    }

    setLoading(true);
    setError(null);
    setIsFiltered(true);
    try {
      const res = await searchEvents(token, filters, logout);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleBookingConfirmed = (result: BookingActionResponse) => {
    setEvents((prev) =>
      prev.map((evt) => (evt.id === result.event.id ? result.event : evt))
    );
    setSelectedEvent(result.event);
  };

  const featuredEvent = events.find((e) => e.seatsAvailable > 0) ?? events[0] ?? null;

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6">
      {!loading && featuredEvent && !isFiltered && (
        <HeroBillboard event={featuredEvent} onBook={setSelectedEvent} />
      )}

      <SearchFilterBar
        onApplyFilters={handleApplyFilters}
        onResetFilters={loadAllUpcoming}
        isLoading={loading}
      />

      {error && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button color="inherit" size="small" onClick={loadAllUpcoming}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton
              key={idx}
              variant="rectangular"
              height={260}
              sx={{ bgcolor: '#1F1F1F', borderRadius: '4px' }}
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="border border-[#2F2F2F] bg-[#181818] p-10 text-center rounded-[4px]">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E50914]">
            EMPTY CATALOGUE
          </p>
          <h2 className="mt-2 text-2xl font-bold text-white">
            No upcoming events match your search
          </h2>
          <p className="mt-2 text-sm text-[#B3B3B3]">
            Adjust your date range, price window, or category selection to explore more stages.
          </p>
          {isFiltered && (
            <Button
              variant="outlined"
              onClick={loadAllUpcoming}
              className="mt-5"
              sx={{ borderColor: '#3A3A3A', color: '#FFFFFF' }}
            >
              Reset Filters
            </Button>
          )}
        </div>
      ) : isFiltered ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <h2 className="border-l-4 border-[#E50914] pl-3 text-xl font-bold uppercase tracking-wide text-white">
              Matching Results
            </h2>
            <span className="border border-[#2F2F2F] bg-[#181818] px-2 py-0.5 font-mono text-xs tabular-nums text-[#B3B3B3] rounded-[2px]">
              {String(events.length).padStart(2, '0')}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={setSelectedEvent} />
            ))}
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-10">
          <EventRail title="All Upcoming Events" events={events} onBook={setSelectedEvent} />
          {EVENT_CATEGORIES.map((category) => (
            <EventRail
              key={category}
              title={CATEGORY_TITLES[category]}
              events={events.filter((e) => e.category === category)}
              onBook={setSelectedEvent}
            />
          ))}
        </div>
      )}

      <BookingModal
        event={selectedEvent}
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        onBookingConfirmed={handleBookingConfirmed}
      />
    </main>
  );
}
