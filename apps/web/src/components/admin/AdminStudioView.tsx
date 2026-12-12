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
      <div className="flex flex-col justify-between gap-4 border-b border-[#2F2F2F] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E50914]">
            STAGEPASS OPERATIONS
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-4xl tracking-wider text-white">
            ADMIN STUDIO
          </h1>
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="border border-[#2F2F2F] bg-[#181818] p-4 rounded-[2px]">
          <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">
            TOTAL EVENTS
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
            {events.length}
          </p>
        </div>
        <div className="border border-[#2F2F2F] bg-[#181818] p-4 rounded-[2px]">
          <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">
            OPEN INVENTORY SEATS
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#46D369]">
            {totalSeats}
          </p>
        </div>
        <div className="border border-[#2F2F2F] bg-[#181818] p-4 rounded-[2px]">
          <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">
            SOLD OUT STAGES
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#E50914]">
            {soldOutCount}
          </p>
        </div>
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
          height={280}
          sx={{ bgcolor: '#1F1F1F', borderRadius: '4px' }}
        />
      ) : events.length === 0 ? (
        <div className="border border-[#2F2F2F] bg-[#181818] p-10 text-center rounded-[4px]">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#B3B3B3]">
            NO EVENTS CONFIGURED
          </p>
          <p className="mt-2 text-sm text-[#B3B3B3]">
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
              backgroundColor: '#181818',
              border: '1px solid #2F2F2F',
              borderRadius: '4px'
            }
          }
        }}
      >
        <DialogTitle className="border-b border-[#2F2F2F]">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E50914]">
            REMOVE EVENT
          </span>
          <p className="mt-1 text-lg font-bold text-white">{deleteTarget?.name}</p>
        </DialogTitle>
        <DialogContent className="flex flex-col gap-3 pt-4">
          {deleteError && (
            <Alert severity="error" role="alert">
              {deleteError}
            </Alert>
          )}
          <p className="text-sm text-[#B3B3B3]">
            Deleting an event permanently removes it from the catalog. Events with existing
            bookings are protected and cannot be deleted.
          </p>
        </DialogContent>
        <DialogActions className="border-t border-[#2F2F2F] px-6 py-4">
          <Button
            variant="outlined"
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            sx={{ borderColor: '#3A3A3A', color: '#FFFFFF' }}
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
