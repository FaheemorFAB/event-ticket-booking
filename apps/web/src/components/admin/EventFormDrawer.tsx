'use client';

import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Drawer,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  TextField
} from '@mui/material';
import { X } from 'lucide-react';
import type { CreateEventPayload } from '../../lib/api/eventsApi';
import { EVENT_CATEGORIES, type EventCategory, type EventRecord } from '../../types/api';

interface EventFormDrawerProps {
  open: boolean;
  editingEvent: EventRecord | null;
  onClose: () => void;
  onSubmit: (payload: CreateEventPayload, editingId?: string) => Promise<void>;
}

function toLocalDateTimeInputValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 16);
}

/**
 * Admin slide-over drawer supporting both creating new events and updating existing events.
 */
export function EventFormDrawer({
  open,
  editingEvent,
  onClose,
  onSubmit
}: EventFormDrawerProps) {
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<EventCategory>('concert');
  const [dateTimeLocal, setDateTimeLocal] = useState('');
  const [ticketPrice, setTicketPrice] = useState('');
  const [seatsAvailable, setSeatsAvailable] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setError(null);
    if (editingEvent) {
      setEventCode(editingEvent.eventCode);
      setName(editingEvent.name);
      setVenue(editingEvent.venue);
      setCategory(editingEvent.category);
      setDateTimeLocal(toLocalDateTimeInputValue(editingEvent.dateTime));
      setTicketPrice(String(editingEvent.ticketPrice));
      setSeatsAvailable(String(editingEvent.seatsAvailable));
    } else {
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('concert');
      setDateTimeLocal('');
      setTicketPrice('');
      setSeatsAvailable('');
    }
  }, [editingEvent, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!eventCode.trim() || !name.trim() || !venue.trim() || !dateTimeLocal) {
      setError('All required event fields must be completed.');
      return;
    }

    const parsedDate = new Date(dateTimeLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please provide a valid date and time.');
      return;
    }

    const priceNum = Number(ticketPrice);
    const seatsNum = Number(seatsAvailable);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setError('Ticket price must be a non-negative number.');
      return;
    }
    if (!Number.isInteger(seatsNum) || seatsNum < 0) {
      setError('Seats available must be a whole integer >= 0.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          eventCode: eventCode.trim(),
          name: name.trim(),
          venue: venue.trim(),
          category,
          dateTime: parsedDate.toISOString(),
          ticketPrice: priceNum,
          seatsAvailable: seatsNum
        },
        editingEvent?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100%', sm: 440 },
            backgroundColor: '#141414',
            borderLeft: '1px solid #2F2F2F',
            borderRadius: 0
          }
        }
      }}
    >
      <div className="flex items-center justify-between border-b border-[#2F2F2F] px-6 py-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E50914]">
            {editingEvent ? 'UPDATE PRODUCTION' : 'NEW PRODUCTION'}
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            {editingEvent ? 'Edit Event Details' : 'Create Upcoming Event'}
          </h2>
        </div>
        <IconButton
          aria-label="Close event form"
          onClick={onClose}
          sx={{ color: '#B3B3B3', borderRadius: '2px' }}
        >
          <X className="h-5 w-5" />
        </IconButton>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
        {error && (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        )}

        <TextField
          id="admin-event-code"
          label="Event Code"
          value={eventCode}
          onChange={(e) => setEventCode(e.target.value)}
          required
          fullWidth
          placeholder="CON-2028-01"
        />

        <TextField
          id="admin-event-name"
          label="Event Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          fullWidth
        />

        <TextField
          id="admin-event-venue"
          label="Venue"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          required
          fullWidth
        />

        <FormControl fullWidth>
          <InputLabel id="admin-event-category-label">Category</InputLabel>
          <Select
            labelId="admin-event-category-label"
            id="admin-event-category"
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as EventCategory)}
          >
            {EVENT_CATEGORIES.map((cat) => (
              <MenuItem key={cat} value={cat}>
                {cat.toUpperCase()}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <TextField
          id="admin-event-datetime"
          label="Date & Time"
          type="datetime-local"
          value={dateTimeLocal}
          onChange={(e) => setDateTimeLocal(e.target.value)}
          required
          fullWidth
          slotProps={{ inputLabel: { shrink: true } }}
        />

        <div className="grid grid-cols-2 gap-3">
          <TextField
            id="admin-event-price"
            label="Ticket Price ($)"
            type="number"
            value={ticketPrice}
            onChange={(e) => setTicketPrice(e.target.value)}
            required
            slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
          />
          <TextField
            id="admin-event-seats"
            label={editingEvent ? 'Seats Available' : 'Initial Seats'}
            type="number"
            value={seatsAvailable}
            onChange={(e) => setSeatsAvailable(e.target.value)}
            required
            slotProps={{ htmlInput: { min: 0, step: 1 } }}
          />
        </div>

        <div className="mt-auto flex items-center justify-end gap-3 border-t border-[#2F2F2F] pt-5">
          <Button
            type="button"
            variant="outlined"
            onClick={onClose}
            disabled={submitting}
            sx={{ borderColor: '#3A3A3A', color: '#FFFFFF' }}
          >
            Cancel
          </Button>
          <Button type="submit" variant="contained" color="primary" disabled={submitting}>
            {submitting ? 'Saving...' : editingEvent ? 'Save Changes' : 'Create Event'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
