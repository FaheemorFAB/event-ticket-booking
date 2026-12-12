import { ConflictError, NotFoundError } from '../domain/errors.js';
import { toCents, type CreateEventInput, type UpdateEventInput } from '../domain/validators.js';
import type {
  IEventRepository,
  ListEventsOptions,
  UpdateEventRecord
} from '../repositories/eventRepository.js';
import type { EventRecord, EventSearchCriteria, PaginatedEvents } from '../types/domain.js';

/**
 * Orchestrates event catalog creation, lookup, search, updates, deletion, and seat top-ups.
 */
export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(input: CreateEventInput): Promise<EventRecord> {
    const existing = await this.eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new ConflictError(`Event code '${input.eventCode}' is already in use`);
    }

    return this.eventRepository.create({
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: input.dateTime,
      ticketPriceCents: toCents(input.ticketPrice),
      seatsAvailable: input.seatsAvailable
    });
  }

  async listEvents(options: ListEventsOptions = {}): Promise<PaginatedEvents> {
    return this.eventRepository.listUpcoming(options);
  }

  async searchEvents(criteria: EventSearchCriteria): Promise<PaginatedEvents> {
    return this.eventRepository.search(criteria);
  }

  async getEventById(id: string): Promise<EventRecord> {
    const event = await this.eventRepository.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    return event;
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventRecord> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (input.eventCode !== undefined) {
      const codeOwner = await this.eventRepository.findByEventCode(input.eventCode);
      if (codeOwner && codeOwner.id !== id) {
        throw new ConflictError(`Event code '${input.eventCode}' is already in use`);
      }
    }

    const patch: UpdateEventRecord = {
      ...(input.eventCode !== undefined ? { eventCode: input.eventCode } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.venue !== undefined ? { venue: input.venue } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.dateTime !== undefined ? { dateTime: input.dateTime } : {}),
      ...(input.ticketPrice !== undefined ? { ticketPriceCents: toCents(input.ticketPrice) } : {}),
      ...(input.seatsAvailable !== undefined ? { seatsAvailable: input.seatsAvailable } : {})
    };

    const updated = await this.eventRepository.update(id, patch);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const hasBookings = await this.eventRepository.hasBookings(id);
    if (hasBookings) {
      throw new ConflictError('Cannot delete event with existing booking records');
    }

    const deleted = await this.eventRepository.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    const updated = await this.eventRepository.addSeats(id, seats);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }
}
