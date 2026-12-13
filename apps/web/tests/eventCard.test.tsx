import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from '../src/components/events/EventCard';
import { netflixTheme } from '../src/theme/netflixTheme';
import type { EventRecord } from '../src/types/api';

function makeEvent(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'evt-1',
    eventCode: 'CON-2027-01',
    name: 'Midnight Neon Symphony',
    venue: 'Royal Opera Dome, Mumbai',
    category: 'concert',
    dateTime: '2028-06-15T19:30:00.000Z',
    ticketPrice: 75,
    seatsAvailable: 120,
    createdAt: '',
    updatedAt: '',
    ...overrides
  };
}

describe('EventCard', () => {
  it('renders event metadata, enabled Book button, and zero pill elements for upcoming available events', async () => {
    const onBook = vi.fn();
    const { container } = render(
      <ThemeProvider theme={netflixTheme}>
        <EventCard event={makeEvent()} onBook={onBook} nowMs={Date.parse('2027-01-01T00:00:00Z')} />
      </ThemeProvider>
    );

    expect(screen.queryByText('CON-2027-01')).not.toBeInTheDocument();
    expect(screen.getByText('Midnight Neon Symphony')).toBeInTheDocument();
    expect(screen.getByText(/Royal Opera Dome/i)).toBeInTheDocument();
    expect(screen.getByText(/120 seats left/i)).toBeInTheDocument();
    expect(screen.getByText('$75.00')).toBeInTheDocument();
    const posterImg = screen.getByRole('img', { name: /Midnight Neon Symphony/i });
    expect(posterImg).toHaveAttribute('src', '/images/category-concert.jpg');
    expect(screen.getByText(/Concert/i)).toBeInTheDocument();
    expect(screen.queryByTestId('event-date-tile')).not.toBeInTheDocument();

    const card = container.querySelector('article')!;
    fireEvent.mouseEnter(card);
    fireEvent.mouseLeave(card);

    const bookButton = screen.getByRole('button', { name: /book/i });
    expect(bookButton).toBeEnabled();
    await userEvent.click(bookButton);
    expect(onBook).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).not.toContain('rounded-full');
  });

  it('disables Book button when event is sold out', () => {
    render(
      <ThemeProvider theme={netflixTheme}>
        <EventCard
          event={makeEvent({ seatsAvailable: 0 })}
          onBook={vi.fn()}
          nowMs={Date.parse('2027-01-01T00:00:00Z')}
        />
      </ThemeProvider>
    );

    const bookButton = screen.getByRole('button', { name: /book|sold out/i });
    expect(bookButton).toBeDisabled();
  });

  it('disables Book button when event dateTime has already started or passed', () => {
    render(
      <ThemeProvider theme={netflixTheme}>
        <EventCard
          event={makeEvent({ dateTime: '2026-01-01T19:30:00.000Z', seatsAvailable: 40 })}
          onBook={vi.fn()}
          nowMs={Date.parse('2027-01-01T00:00:00Z')}
        />
      </ThemeProvider>
    );

    const bookButton = screen.getByRole('button', { name: /book|started/i });
    expect(bookButton).toBeDisabled();
  });
});
