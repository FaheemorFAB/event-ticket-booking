import { Router, type RequestHandler } from 'express';
import {
  addSeatsSchema,
  bookTicketsSchema,
  createEventSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
  uuidParamSchema,
  type ListEventsQuery,
  type SearchEventsQuery
} from '../domain/validators.js';
import { requireAdmin } from '../middleware/roleMiddleware.js';
import {
  validateBody,
  validateParams,
  validateQuery
} from '../middleware/validateMiddleware.js';
import type { BookingService } from '../services/bookingService.js';
import type { EventService } from '../services/eventService.js';

export interface EventRouterDeps {
  eventService: EventService;
  bookingService?: BookingService;
  requireAuth: RequestHandler;
}

/**
 * Protected /api/events routes with Admin-only mutation guards, search, and ticket booking.
 */
export function createEventRouter({
  eventService,
  bookingService,
  requireAuth
}: EventRouterDeps): Router {
  const router = Router();

  router.use(requireAuth);

  router.get('/', validateQuery(listEventsQuerySchema), async (req, res, next) => {
    try {
      const query = req.validatedQuery as ListEventsQuery;
      const result = await eventService.listEvents(query);
      res.status(200).json({
        events: result.events,
        meta: { total: result.total, limit: query.limit, offset: query.offset }
      });
    } catch (error) {
      next(error);
    }
  });

  // Registered before '/:id' so 'search' is never captured as an event UUID parameter.
  router.get('/search', validateQuery(searchEventsQuerySchema), async (req, res, next) => {
    try {
      const query = req.validatedQuery as SearchEventsQuery;
      const result = await eventService.searchEvents(query);
      res.status(200).json({
        events: result.events,
        meta: { total: result.total, limit: query.limit, offset: query.offset }
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', validateParams(uuidParamSchema), async (req, res, next) => {
    try {
      const { id } = req.validatedParams as { id: string };
      const event = await eventService.getEventById(id);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', requireAdmin, validateBody(createEventSchema), async (req, res, next) => {
    try {
      const event = await eventService.createEvent(req.body);
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  });

  router.put(
    '/:id',
    requireAdmin,
    validateParams(uuidParamSchema),
    validateBody(updateEventSchema),
    async (req, res, next) => {
      try {
        const { id } = req.validatedParams as { id: string };
        const event = await eventService.updateEvent(id, req.body);
        res.status(200).json({ event });
      } catch (error) {
        next(error);
      }
    }
  );

  router.delete('/:id', requireAdmin, validateParams(uuidParamSchema), async (req, res, next) => {
    try {
      const { id } = req.validatedParams as { id: string };
      await eventService.deleteEvent(id);
      res.status(200).json({ deleted: true, id });
    } catch (error) {
      next(error);
    }
  });

  router.post(
    '/:id/add-seats',
    requireAdmin,
    validateParams(uuidParamSchema),
    validateBody(addSeatsSchema),
    async (req, res, next) => {
      try {
        const { id } = req.validatedParams as { id: string };
        const event = await eventService.addSeats(id, req.body.seats);
        res.status(200).json({ event });
      } catch (error) {
        next(error);
      }
    }
  );

  if (bookingService) {
    router.post(
      '/:id/book',
      validateParams(uuidParamSchema),
      validateBody(bookTicketsSchema),
      async (req, res, next) => {
        try {
          const { id } = req.validatedParams as { id: string };
          const result = await bookingService.bookTickets(req.user!.id, id, req.body.tickets);
          res.status(201).json(result);
        } catch (error) {
          next(error);
        }
      }
    );
  }

  return router;
}
