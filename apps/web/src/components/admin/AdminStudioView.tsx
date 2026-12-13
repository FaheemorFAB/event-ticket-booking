'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Skeleton
} from '@mui/material';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError } from '../../lib/api/client';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  fetchUpcomingEvents,
  updateEvent,
  type CreateEventPayload
} from '../../lib/api/eventsApi';
import type { EventRecord } from '../../types/api';
import { AddSeatsDialog } from './AddSeatsDialog';
import { AdminEventTable } from './AdminEventTable';
import { EventFormDrawer } from './EventFormDrawer';

/**
 * Admin-only operational studio for creating, editing, deleting events, and adding seats.
 */
export function AdminStudioView() {
  const { token, logout } = useAuth();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventRecord | null>(null);
  const [seatsTarget, setSeatsTarget] = useState<EventRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventRecord | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAllEvents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchUpcomingEvents(token, { includePast: true, limit: 100 }, logout);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  const handleSaveEvent = async (payload: CreateEventPayload, editingId?: string) => {
    if (!token) return;
    if (editingId) {
      const res = await updateEvent(token, editingId, payload, logout);
      setEvents((prev) => prev.map((e) => (e.id === res.event.id ? res.event : e)));
    } else {
      const res = await createEvent(token, payload, logout);
      setEvents((prev) => [res.event, ...prev]);
    }
  };

  const handleConfirmAddSeats = async (eventId: string, seats: number) => {
    if (!token) return;
    const res = await addEventSeats(token, eventId, seats, logout);
    setEvents((prev) => prev.map((e) => (e.id === res.event.id ? res.event : e)));
  };

  const handleConfirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteEvent(token, deleteTarget.id, logout);
      setEvents((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete event.');
    } finally {
      setDeleting(false);
    }
  };

  const totalSeats = events.reduce((sum, e) => sum + e.seatsAvailable, 0);
  const soldOutCount = events.filter((e) => e.seatsAvailable === 0).length;

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-[var(--text-primary)]">
            Admin Studio
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {events.length} {events.length === 1 ? 'event' : 'events'} · {totalSeats} open seats ·{' '}
            {soldOutCount} sold out
          </p>
        </div>

        <Button
          variant="contained"
          color="primary"
          size="large"
          startIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            setEditingEvent(null);
            setDrawerOpen(true);
          }}
        >
          Add New Event
        </Button>
      </div>

      {error && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button color="inherit" size="small" onClick={loadAllEvents}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <Skeleton
          variant="rectangular"
          animation={false}
          className="loader-deferred skeleton-calm"
          height={280}
          sx={{ bgcolor: 'var(--bg-subtle)', borderRadius: '4px' }}
        />
      ) : events.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center shadow-[var(--shadow-card)] rounded-[4px]">
          <p className="text-base font-semibold text-[var(--text-primary)]">No events configured</p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Click &ldquo;Add New Event&rdquo; to publish your first live event.
          </p>
        </div>
      ) : (
        <AdminEventTable
          events={events}
          onEdit={(evt) => {
            setEditingEvent(evt);
            setDrawerOpen(true);
          }}
          onAddSeats={setSeatsTarget}
          onDelete={(evt) => {
            setDeleteError(null);
            setDeleteTarget(evt);
          }}
        />
      )}

      <EventFormDrawer
        open={drawerOpen}
        editingEvent={editingEvent}
        onClose={() => {
          setDrawerOpen(false);
          setEditingEvent(null);
        }}
        onSubmit={handleSaveEvent}
      />

      <AddSeatsDialog
        event={seatsTarget}
        open={Boolean(seatsTarget)}
        onClose={() => setSeatsTarget(null)}
        onConfirmSeats={handleConfirmAddSeats}
      />

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        fullWidth
        maxWidth="xs"
        slotProps={{
          paper: {
            sx: {
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '4px'
            }
          }
        }}
      >
        <DialogTitle className="border-b border-[var(--border-subtle)]">
          <p className="text-xs text-[var(--brand-crimson)]">Delete event</p>
          <p className="mt-0.5 text-lg font-bold text-[var(--text-primary)]">
            {deleteTarget?.name}
          </p>
        </DialogTitle>
        <DialogContent className="flex flex-col gap-3 pt-4">
          {deleteError && (
            <Alert severity="error" role="alert">
              {deleteError}
            </Alert>
          )}
          <p className="text-sm text-[var(--text-secondary)]">
            Deleting an event permanently removes it from the catalog. Events with existing
            bookings are protected and cannot be deleted.
          </p>
        </DialogContent>
        <DialogActions className="border-t border-[var(--border-subtle)] px-6 py-4">
          <Button
            variant="outlined"
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            sx={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            Keep Event
          </Button>
          <Button
            variant="contained"
            color="primary"
            onClick={handleConfirmDelete}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Confirm Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </main>
  );
}
