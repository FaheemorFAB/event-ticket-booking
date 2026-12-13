'use client';

import React, { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Button, Tab, Tabs, TextField } from '@mui/material';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import type { EventSearchFilters } from '../../lib/api/eventsApi';
import type { EventCategory } from '../../types/api';

gsap.registerPlugin(useGSAP);

interface SearchFilterBarProps {
  onApplyFilters: (filters: EventSearchFilters) => void;
  onResetFilters: () => void;
  isLoading?: boolean;
}

/**
 * Multi-criteria StagePass command bar supporting name/code search, venue,
 * underlined category tabs (zero pills), date range, and price range filtering.
 */
export function SearchFilterBar({
  onApplyFilters,
  onResetFilters,
  isLoading = false
}: SearchFilterBarProps) {
  const barRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<EventCategory | 'all'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  useGSAP(
    () => {
      if (!barRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from(barRef.current, {
          y: 12,
          opacity: 0,
          duration: 0.45,
          ease: 'power2.out',
          clearProps: 'transform,opacity'
        });
      });
      return () => mm.revert();
    },
    { scope: barRef }
  );

  const buildPayload = (nextCategory: EventCategory | 'all' = category): EventSearchFilters => {
    return {
      ...(query.trim() ? { q: query.trim() } : {}),
      ...(venue.trim() ? { venue: venue.trim() } : {}),
      ...(nextCategory !== 'all' ? { category: nextCategory } : {}),
      ...(startDate ? { startDate: `${startDate}T00:00:00.000Z` } : {}),
      ...(endDate ? { endDate: `${endDate}T23:59:59.999Z` } : {}),
      ...(minPrice !== '' ? { minPrice: Number(minPrice) } : {}),
      ...(maxPrice !== '' ? { maxPrice: Number(maxPrice) } : {})
    };
  };

  const handleCategoryChange = (
    _event: React.SyntheticEvent,
    nextCategory: EventCategory | 'all'
  ) => {
    setCategory(nextCategory);
    onApplyFilters(buildPayload(nextCategory));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onApplyFilters(buildPayload());
  };

  const handleReset = () => {
    setQuery('');
    setVenue('');
    setCategory('all');
    setStartDate('');
    setEndDate('');
    setMinPrice('');
    setMaxPrice('');
    onResetFilters();
  };

  return (
    <section
      ref={barRef}
      aria-label="Event search and filters"
      className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] rounded-[4px]"
    >
      <div className="mb-4 flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] overflow-x-auto">
        <Tabs
          value={category}
          onChange={handleCategoryChange}
          variant="scrollable"
          scrollButtons="auto"
          slotProps={{ indicator: { sx: { backgroundColor: 'var(--brand-crimson)', height: 3 } } }}
          aria-label="Filter by event category"
        >
          <Tab value="all" label="All events" />
          <Tab value="concert" label="Concerts" />
          <Tab value="conference" label="Conferences" />
          <Tab value="sports" label="Sports" />
          <Tab value="theatre" label="Theatre" />
        </Tabs>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
          <div className="md:col-span-4">
            <TextField
              id="filter-search"
              label="Search Events"
              placeholder="Name, venue, or event code..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              fullWidth
              size="small"
            />
          </div>
          <div className="md:col-span-3">
            <TextField
              id="filter-venue"
              label="Venue"
              placeholder="City or stadium..."
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              fullWidth
              size="small"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:col-span-5 md:flex-nowrap md:justify-end">
            <Button
              type="button"
              variant="outlined"
              size="small"
              onClick={() => setShowAdvanced((prev) => !prev)}
              startIcon={<SlidersHorizontal className="h-4 w-4" />}
              sx={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
                whiteSpace: 'nowrap'
              }}
            >
              {showAdvanced ? 'Hide Range' : 'Date & Price'}
            </Button>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              size="small"
              disabled={isLoading}
              startIcon={<Search className="h-4 w-4" />}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Apply Filters
            </Button>
            <Button
              type="button"
              variant="outlined"
              size="small"
              onClick={handleReset}
              startIcon={<RotateCcw className="h-4 w-4" />}
              sx={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap'
              }}
            >
              Reset
            </Button>
          </div>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 md:grid-cols-4">
            <TextField
              id="filter-start-date"
              label="From Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              size="small"
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              id="filter-end-date"
              label="To Date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              size="small"
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              id="filter-min-price"
              label="Min Price ($)"
              type="number"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              size="small"
              slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
            />
            <TextField
              id="filter-max-price"
              label="Max Price ($)"
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              size="small"
              slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
            />
          </div>
        )}
      </form>
    </section>
  );
}
