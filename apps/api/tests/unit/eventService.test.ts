import { describe, expect, it, vi } from 'vitest';
import { EventService } from '../../src/services/eventService.js';
import type { IEventRepository } from '../../src/repositories/eventRepository.js';
import { ConflictError, NotFoundError } from '../../src/domain/errors.js';
import type { EventRecord } from '../../src/types/domain.js';

function makeEvent(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    eventCode: 'EVT-100',
    name: 'Midnight Symphony',
    venue: 'Grand Hall',
    category: 'concert',
    dateTime: '2027-07-01T19:00:00.000Z',
    ticketPrice: 75,
    seatsAvailable: 120,
    createdAt: '2026-12-12T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
    ...overrides
  };
}

function createMockEventRepo(): IEventRepository {
  return {
    create: vi.fn(),
    findById: vi.fn(),
    findByEventCode: vi.fn(),
    listUpcoming: vi.fn(),
    search: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    addSeats: vi.fn(),
    hasBookings: vi.fn()
  };
}

describe('EventService', () => {
  it('creates an event when eventCode is unique and converts price cleanly', async () => {
    const repo = createMockEventRepo();
    const created = makeEvent();
    vi.mocked(repo.findByEventCode).mockResolvedValue(null);
    vi.mocked(repo.create).mockResolvedValue(created);

    const service = new EventService(repo);
    const result = await service.createEvent({
      eventCode: 'EVT-100',
      name: 'Midnight Symphony',
      venue: 'Grand Hall',
      category: 'concert',
      dateTime: '2027-07-01T19:00:00.000Z',
      ticketPrice: 75,
      seatsAvailable: 120
    });

    expect(result).toEqual(created);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        eventCode: 'EVT-100',
        ticketPriceCents: 7500
      })
    );
  });

  it('rejects duplicate eventCode on create with ConflictError', async () => {
    const repo = createMockEventRepo();
    vi.mocked(repo.findByEventCode).mockResolvedValue(makeEvent());

    const service = new EventService(repo);
    await expect(
      service.createEvent({
        eventCode: 'evt-100',
        name: 'Other Show',
        venue: 'Arena',
        category: 'concert',
        dateTime: '2027-07-02T19:00:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 10
      })
    ).rejects.toThrow(ConflictError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('allows updating an event with its own eventCode, but rejects another event code collision', async () => {
    const repo = createMockEventRepo();
    const targetId = '550e8400-e29b-41d4-a716-446655440000';
    const otherId = '550e8400-e29b-41d4-a716-446655440001';
    const existing = makeEvent({ id: targetId, eventCode: 'EVT-100' });

    vi.mocked(repo.findById).mockResolvedValue(existing);
    vi.mocked(repo.findByEventCode).mockResolvedValueOnce(existing);
    vi.mocked(repo.update).mockResolvedValue({ ...existing, venue: 'New Arena' });

    const service = new EventService(repo);
    const updated = await service.updateEvent(targetId, { eventCode: 'EVT-100', venue: 'New Arena' });
    expect(updated.venue).toBe('New Arena');

    vi.mocked(repo.findByEventCode).mockResolvedValueOnce(
      makeEvent({ id: otherId, eventCode: 'EVT-200' })
    );
    await expect(service.updateEvent(targetId, { eventCode: 'EVT-200' })).rejects.toThrow(ConflictError);
  });

  it('throws NotFoundError when updating, deleting, or adding seats to a missing event', async () => {
    const repo = createMockEventRepo();
    vi.mocked(repo.findById).mockResolvedValue(null);
    vi.mocked(repo.addSeats).mockResolvedValue(null);

    const service = new EventService(repo);
    await expect(service.getEventById('missing-id')).rejects.toThrow(NotFoundError);
    await expect(service.updateEvent('missing-id', { name: 'X' })).rejects.toThrow(NotFoundError);
    await expect(service.deleteEvent('missing-id')).rejects.toThrow(NotFoundError);
    await expect(service.addSeats('missing-id', 25)).rejects.toThrow(NotFoundError);
  });

  it('rejects deleting an event that has existing bookings with ConflictError', async () => {
    const repo = createMockEventRepo();
    const id = '550e8400-e29b-41d4-a716-446655440000';
    vi.mocked(repo.findById).mockResolvedValue(makeEvent({ id }));
    vi.mocked(repo.hasBookings).mockResolvedValue(true);

    const service = new EventService(repo);
    await expect(service.deleteEvent(id)).rejects.toThrow(ConflictError);
    expect(repo.delete).not.toHaveBeenCalled();
  });
});
