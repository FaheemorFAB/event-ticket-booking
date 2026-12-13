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
    <main className="flex flex-col bg-[var(--bg-stage)]">
      {loading && !isFiltered ? (
        <Skeleton
          variant="rectangular"
          animation={false}
          className="loader-deferred skeleton-calm h-[460px] w-full sm:h-[540px]"
          sx={{ bgcolor: 'var(--bg-subtle)', borderRadius: 0 }}
        />
      ) : (
        featuredEvent &&
        !isFiltered && <HeroBillboard event={featuredEvent} onBook={setSelectedEvent} />
      )}

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6">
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
        <div className="loader-deferred grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton
              key={idx}
              variant="rectangular"
              animation={false}
              className="skeleton-calm"
              height={320}
              sx={{ bgcolor: 'var(--bg-subtle)', borderRadius: '4px' }}
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center shadow-[var(--shadow-card)] rounded-[4px]">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--text-primary)]">
            No upcoming events match your search
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Adjust your date range, price window, or category selection to explore more stages.
          </p>
          {isFiltered && (
            <Button
              variant="outlined"
              onClick={loadAllUpcoming}
              className="mt-5"
              sx={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
            >
              Reset Filters
            </Button>
          )}
        </div>
      ) : isFiltered ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-baseline gap-3 border-b border-[var(--border-hairline)] pb-3">
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Matching Results
            </h2>
            <span className="text-sm tabular-nums text-[var(--text-muted)]">{events.length}</span>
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
      </div>
    </main>
  );
}
