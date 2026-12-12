import { Router, type RequestHandler } from 'express';
import { uuidParamSchema } from '../domain/validators.js';
import { validateParams } from '../middleware/validateMiddleware.js';
import type { BookingService } from '../services/bookingService.js';

export interface BookingRouterDeps {
  bookingService: BookingService;
  requireAuth: RequestHandler;
}

/**
 * Protected /api/bookings routes for viewing logged-in user bookings and cancelling reservations.
 */
export function createBookingRouter({ bookingService, requireAuth }: BookingRouterDeps): Router {
  const router = Router();

  router.use(requireAuth);

  router.get('/me', async (req, res, next) => {
    try {
      const bookings = await bookingService.listMyBookings(req.user!.id);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/cancel', validateParams(uuidParamSchema), async (req, res, next) => {
    try {
      const { id } = req.validatedParams as { id: string };
      const result = await bookingService.cancelBooking(req.user!.id, id);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
