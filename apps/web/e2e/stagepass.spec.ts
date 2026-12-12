import { expect, test, type Page } from '@playwright/test';
import type { BookingWithEvent, EventRecord, UserProfile } from '../src/types/api';

function setupStatefulApiHarness(page: Page) {
  const patron: UserProfile = {
    id: 'user-patron-1',
    name: 'Ada Patron',
    email: 'patron@stagepass.local',
    role: 'user',
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z'
  };
  const admin: UserProfile = {
    id: 'user-admin-1',
    name: 'StagePass Admin',
    email: 'admin@stagepass.local',
    role: 'admin',
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z'
  };

  let events: EventRecord[] = [
    {
      id: 'evt-1',
      eventCode: 'CON-2028-01',
      name: 'Midnight Neon Symphony',
      venue: 'Royal Opera Dome, Mumbai',
      category: 'concert',
      dateTime: '2028-08-15T19:30:00.000Z',
      ticketPrice: 75,
      seatsAvailable: 40,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z'
    },
    {
      id: 'evt-2',
      eventCode: 'SPT-2028-02',
      name: 'Sold Out Cup Final',
      venue: 'National Stadium',
      category: 'sports',
      dateTime: '2028-09-10T18:00:00.000Z',
      ticketPrice: 110,
      seatsAvailable: 0,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z'
    }
  ];

  let bookings: BookingWithEvent[] = [];

  return page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname;
    const method = req.method();
    const authHeader = req.headers()['authorization'] ?? '';
    const activeUser = authHeader.includes('admin-jwt')
      ? admin
      : authHeader.includes('patron-jwt')
        ? patron
        : null;

    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = req.postDataJSON() as { email: string };
      const isAdmin = body.email.toLowerCase().includes('admin');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: isAdmin ? admin : patron,
          token: isAdmin ? 'admin-jwt' : 'patron-jwt'
        })
      });
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      if (!activeUser) {
        return route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } })
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: activeUser })
      });
    }

    if (!activeUser) {
      return route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } })
      });
    }

    if (pathname === '/api/events' && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ events, meta: { total: events.length, limit: 50, offset: 0 } })
      });
    }

    if (pathname === '/api/events' && method === 'POST') {
      const body = req.postDataJSON() as Omit<EventRecord, 'id' | 'createdAt' | 'updatedAt'>;
      const created: EventRecord = {
        ...body,
        id: `evt-${events.length + 1}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      events = [created, ...events];
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ event: created })
      });
    }

    const addSeatsMatch = pathname.match(/^\/api\/events\/([^/]+)\/add-seats$/);
    if (addSeatsMatch && method === 'POST') {
      const { seats } = req.postDataJSON() as { seats: number };
      const id = addSeatsMatch[1]!;
      events = events.map((e) =>
        e.id === id ? { ...e, seatsAvailable: e.seatsAvailable + seats } : e
      );
      const updated = events.find((e) => e.id === id);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ event: updated })
      });
    }

    const bookMatch = pathname.match(/^\/api\/events\/([^/]+)\/book$/);
    if (bookMatch && method === 'POST') {
      const { tickets } = req.postDataJSON() as { tickets: number };
      const id = bookMatch[1]!;
      const evt = events.find((e) => e.id === id)!;
      const updatedEvt: EventRecord = {
        ...evt,
        seatsAvailable: evt.seatsAvailable - tickets
      };
      events = events.map((e) => (e.id === id ? updatedEvt : e));
      const booking: BookingWithEvent = {
        id: `bkg-${bookings.length + 1}`,
        userId: activeUser.id,
        eventId: evt.id,
        tickets,
        totalPrice: Number((evt.ticketPrice * tickets).toFixed(2)),
        status: 'confirmed',
        bookedAt: new Date().toISOString(),
        cancelledAt: null,
        event: {
          id: updatedEvt.id,
          eventCode: updatedEvt.eventCode,
          name: updatedEvt.name,
          venue: updatedEvt.venue,
          category: updatedEvt.category,
          dateTime: updatedEvt.dateTime,
          ticketPrice: updatedEvt.ticketPrice,
          seatsAvailable: updatedEvt.seatsAvailable
        }
      };
      bookings = [booking, ...bookings];
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ booking, event: updatedEvt })
      });
    }

    const eventMatch = pathname.match(/^\/api\/events\/([^/]+)$/);
    if (eventMatch && method === 'PUT') {
      const id = eventMatch[1]!;
      const patch = req.postDataJSON() as Partial<EventRecord>;
      events = events.map((e) => (e.id === id ? { ...e, ...patch } : e));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ event: events.find((e) => e.id === id) })
      });
    }
    if (eventMatch && method === 'DELETE') {
      const id = eventMatch[1]!;
      events = events.filter((e) => e.id !== id);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ deleted: true, id })
      });
    }

    if (pathname === '/api/bookings/me' && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ bookings })
      });
    }

    const cancelMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
    if (cancelMatch && method === 'POST') {
      const bookingId = cancelMatch[1]!;
      const existing = bookings.find((b) => b.id === bookingId)!;
      const evt = events.find((e) => e.id === existing.eventId)!;
      const updatedEvt: EventRecord = {
        ...evt,
        seatsAvailable: evt.seatsAvailable + existing.tickets
      };
      events = events.map((e) => (e.id === evt.id ? updatedEvt : e));
      const updatedBooking: BookingWithEvent = {
        ...existing,
        status: 'cancelled',
        cancelledAt: new Date().toISOString()
      };
      bookings = bookings.map((b) => (b.id === bookingId ? updatedBooking : b));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ booking: updatedBooking, event: updatedEvt })
      });
    }

    return route.fulfill({ status: 404, body: JSON.stringify({ error: { message: 'Unhandled' } }) });
  });
}

async function assertNoPillsInDom(page: Page) {
  const pillCount = await page.evaluate(() => {
    const elements = Array.from(document.querySelectorAll('button, a, span, div'));
    return elements.filter((el) => {
      if (el.className && typeof el.className === 'string' && el.className.includes('rounded-full')) {
        return true;
      }
      const radius = window.getComputedStyle(el).borderRadius;
      return radius === '9999px' || radius === '999px';
    }).length;
  });
  expect(pillCount).toBe(0);
}

test.describe('StagePass Full-Stack Browser E2E', () => {
  test('Patron signs in, books tickets, inspects stub, and cancels on My Bookings with zero pills', async ({
    page
  }) => {
    await setupStatefulApiHarness(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/login');
    await assertNoPillsInDom(page);

    await page.getByLabel(/email address/i).fill('patron@stagepass.local');
    await page.getByLabel(/^password/i).fill('Password123!');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await expect(
      page.getByRole('heading', { level: 1, name: /Midnight Neon Symphony/i })
    ).toBeVisible();
    await assertNoPillsInDom(page);

    const searchBox = await page.locator('#filter-search').boundingBox();
    expect(searchBox).not.toBeNull();
    expect(searchBox!.height).toBeGreaterThanOrEqual(36);

    await expect(
      page.getByRole('button', { name: /sold out - sold out cup final/i }).first()
    ).toBeDisabled();

    await page.getByRole('button', { name: /book midnight neon symphony/i }).first().click();
    await page.getByRole('button', { name: /increase tickets/i }).click();
    await expect(page.getByTestId('booking-total-due')).toHaveText('$150.00');
    await page.getByRole('button', { name: /confirm booking/i }).click();

    await expect(page.getByText('CONFIRMED', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: /view my bookings/i }).click();

    await expect(page.getByRole('heading', { name: /MY BOOKINGS/i })).toBeVisible();
    await expect(page.getByText('Midnight Neon Symphony')).toBeVisible();
    await assertNoPillsInDom(page);

    await page.getByRole('button', { name: /cancel booking for midnight neon symphony/i }).click();
    await page.getByRole('button', { name: /confirm cancellation/i }).click();

    await expect(
      page.getByRole('button', { name: /already cancelled - midnight neon symphony/i })
    ).toBeDisabled();
  });

  test('Admin manages events & seats cleanly on desktop and mobile viewports without overflow', async ({
    page
  }) => {
    await setupStatefulApiHarness(page);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('admin@stagepass.local');
    await page.getByLabel(/^password/i).fill('AdminPassword123!');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await expect(
      page.getByRole('heading', { level: 1, name: /Midnight Neon Symphony/i })
    ).toBeVisible();
    const hasMobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasMobileOverflow).toBe(false);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('link', { name: /admin studio/i }).click();
    await expect(page.getByRole('heading', { name: /ADMIN STUDIO/i })).toBeVisible();
    await assertNoPillsInDom(page);

    await page.getByRole('button', { name: /add new event/i }).click();
    await page.getByLabel(/event code/i).fill('E2E-99');
    await page.getByLabel(/event name/i).fill('Playwright Gala');
    await page.getByLabel(/venue/i).fill('Chrome Arena');
    await page.getByLabel(/date & time/i).fill('2028-11-10T20:00');
    await page.getByLabel(/ticket price/i).fill('95');
    await page.getByLabel(/initial seats/i).fill('60');
    await page.getByRole('button', { name: /create event/i }).click();

    await expect(page.getByText('Playwright Gala')).toBeVisible();

    await page.getByRole('button', { name: /add seats to playwright gala/i }).click();
    await page.getByRole('button', { name: /\+50 seats/i }).click();
    await page.getByRole('button', { name: /confirm seats/i }).click();
    await expect(page.getByText('110', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /delete playwright gala/i }).click();
    await page.getByRole('button', { name: /confirm delete/i }).click();
    await expect(
      page.getByLabel('Admin events inventory table').getByText('Playwright Gala')
    ).not.toBeVisible();
  });
});
