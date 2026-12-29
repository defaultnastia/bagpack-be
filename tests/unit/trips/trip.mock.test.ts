import { describe, expect, it } from '@jest/globals';
import request from 'supertest';
import { createMockApp } from '../../helpers/create-mock-app.js';
import { ChecklistType } from '../../../src/types/trip.js';

const auth = (userId: string) => ({ Authorization: `Bearer ${userId}` });
const baseTrip = {
  name: 'Barcelona Weekend',
  description: 'A weekend away',
  duration: 48,
};

describe('Trip API with mocks', () => {
  it('requires authentication and assigns defaults and authenticated ownership', async () => {
    const { app } = createMockApp();
    await request(app).post('/api/trips').send(baseTrip).expect(401);
    const response = await request(app)
      .post('/api/trips')
      .set(auth('user-owner'))
      .send({ ...baseTrip, userId: 'untrusted-user' })
      .expect(201);
    expect(response.body).toMatchObject({
      userId: 'user-owner',
      isPrivate: false,
      routePoints: [],
      checklists: [],
    });
  });

  it('limits each user to five trips and allows another after deleting one', async () => {
    const { app } = createMockApp();
    const created: string[] = [];
    for (let index = 0; index < 5; index += 1) {
      const response = await request(app)
        .post('/api/trips')
        .set(auth('user-limited'))
        .send({ ...baseTrip, name: `Trip ${index}` })
        .expect(201);
      created.push(response.body.id as string);
    }
    await request(app)
      .post('/api/trips')
      .set(auth('user-limited'))
      .send(baseTrip)
      .expect(409, { error: 'A user can have at most 5 trips' });
    await request(app)
      .post('/api/trips')
      .set(auth('user-other'))
      .send(baseTrip)
      .expect(201);
    await request(app)
      .delete(`/api/trips/${created[0]}`)
      .set(auth('user-limited'))
      .expect(204);
    await request(app)
      .post('/api/trips')
      .set(auth('user-limited'))
      .send(baseTrip)
      .expect(201);
  });

  it.each([0, -1, 1.5])('rejects invalid duration %s', async (duration) => {
    const { app } = createMockApp();
    await request(app)
      .post('/api/trips')
      .set(auth('user-owner'))
      .send({ ...baseTrip, duration })
      .expect(400);
  });

  it('enforces ownership for reads, updates, and deletes', async () => {
    const { app } = createMockApp();
    const created = await request(app)
      .post('/api/trips')
      .set(auth('user-a'))
      .send(baseTrip)
      .expect(201);
    await request(app)
      .get(`/api/trips/${created.body.id}`)
      .set(auth('user-a'))
      .expect(200);
    await request(app)
      .get(`/api/trips/${created.body.id}`)
      .set(auth('user-b'))
      .expect(404);
    await request(app)
      .patch(`/api/trips/${created.body.id}`)
      .set(auth('user-b'))
      .send({ name: 'No' })
      .expect(404);
    await request(app)
      .delete(`/api/trips/${created.body.id}`)
      .set(auth('user-b'))
      .expect(404);
  });

  it('partially updates, adds, and removes embedded values without replacing untouched values', async () => {
    const { app } = createMockApp();
    const created = await request(app)
      .post('/api/trips')
      .set(auth('user-a'))
      .send({
        ...baseTrip,
        routePoints: [
          { id: 'route-1', name: 'First', order: 2 },
          { id: 'route-2', name: 'Untouched', order: 1 },
        ],
        checklists: [
          {
            id: 'list-1',
            name: 'Clothes',
            type: ChecklistType.LUGGAGE,
            isPrivate: false,
          },
          {
            id: 'list-2',
            name: 'Documents',
            type: ChecklistType.DOCUMENTS,
            isPrivate: false,
          },
        ],
      })
      .expect(201);

    const updated = await request(app)
      .patch(`/api/trips/${created.body.id}`)
      .set(auth('user-a'))
      .send({
        name: 'Updated',
        routePoints: {
          update: [{ id: 'route-1', name: 'Renamed' }],
          remove: ['route-2'],
          add: [{ id: 'route-3', name: 'Added', order: 3 }],
        },
        checklists: {
          update: [{ id: 'list-1', isPrivate: true }],
          remove: ['list-2'],
          add: [
            {
              id: 'list-3',
              name: 'Food',
              type: ChecklistType.SNACKS,
              isPrivate: false,
            },
          ],
        },
      })
      .expect(200);

    expect(updated.body.name).toBe('Updated');
    expect(updated.body.routePoints).toEqual([
      expect.objectContaining({ id: 'route-1', name: 'Renamed', order: 2 }),
      expect.objectContaining({ id: 'route-3', name: 'Added', order: 3 }),
    ]);
    expect(updated.body.checklists).toEqual([
      expect.objectContaining({
        id: 'list-1',
        name: 'Clothes',
        isPrivate: true,
      }),
      expect.objectContaining({ id: 'list-3', name: 'Food' }),
    ]);
  });

  it('rejects updates to nonexistent embedded IDs', async () => {
    const { app } = createMockApp();
    const created = await request(app)
      .post('/api/trips')
      .set(auth('user-a'))
      .send(baseTrip)
      .expect(201);
    await request(app)
      .patch(`/api/trips/${created.body.id}`)
      .set(auth('user-a'))
      .send({ routePoints: { update: [{ id: 'missing', name: 'No' }] } })
      .expect(400, { error: "route point 'missing' does not exist" });
  });

  it('enforces public trip and checklist privacy and normalizes a private trip', async () => {
    const { app } = createMockApp();
    const publicTrip = await request(app)
      .post('/api/trips')
      .set(auth('user-a'))
      .send({
        ...baseTrip,
        checklists: [
          {
            id: 'public',
            name: 'Public',
            type: ChecklistType.CUSTOM,
            isPrivate: false,
          },
          {
            id: 'private',
            name: 'Private',
            type: ChecklistType.DOCUMENTS,
            isPrivate: true,
          },
        ],
      })
      .expect(201);
    const privateTrip = await request(app)
      .post('/api/trips')
      .set(auth('user-a'))
      .send({ ...baseTrip, name: 'Secret', isPrivate: true })
      .expect(201);

    const publicList = await request(app).get('/api/public/trips').expect(200);
    expect(publicList.body.data.map((trip: { id: string }) => trip.id)).toEqual(
      [publicTrip.body.id],
    );
    expect(publicList.body.data[0].checklists).toEqual([
      expect.objectContaining({ id: 'public' }),
    ]);
    await request(app)
      .get(`/api/public/trips/${privateTrip.body.id}`)
      .expect(404);

    const madePrivate = await request(app)
      .patch(`/api/trips/${publicTrip.body.id}`)
      .set(auth('user-a'))
      .send({ isPrivate: true })
      .expect(200);
    expect(
      madePrivate.body.checklists.every(
        (item: { isPrivate: boolean }) => item.isPrivate,
      ),
    ).toBe(true);
    await request(app)
      .get(`/api/public/trips/${publicTrip.body.id}`)
      .expect(404);
  });

  it('paginates public trips without duplicates', async () => {
    const { app } = createMockApp();
    for (let index = 0; index < 22; index += 1) {
      await request(app)
        .post('/api/trips')
        .set(auth(`user-${index}`))
        .send({ ...baseTrip, name: `Trip ${index}` })
        .expect(201);
    }
    const first = await request(app).get('/api/public/trips').expect(200);
    expect(first.body.data).toHaveLength(20);
    expect(first.body.pagination.nextCursor).toEqual(expect.any(String));
    const second = await request(app)
      .get('/api/public/trips')
      .query({ cursor: first.body.pagination.nextCursor })
      .expect(200);
    expect(second.body.data).toHaveLength(2);
    expect(second.body.pagination.nextCursor).toBeNull();
    const ids = [...first.body.data, ...second.body.data].map(
      (trip: { id: string }) => trip.id,
    );
    expect(new Set(ids).size).toBe(22);
  });

  it('cascade-deletes only the deleted user trips', async () => {
    const { app, trips } = createMockApp();
    const user = await request(app)
      .post('/api/users')
      .send({
        username: 'Owner',
        password: 'a secure password 123',
      })
      .expect(201);
    await request(app)
      .post('/api/trips')
      .set(auth(user.body.id))
      .send(baseTrip)
      .expect(201);
    await request(app)
      .post('/api/trips')
      .set(auth(user.body.id))
      .send({ ...baseTrip, name: 'Two' })
      .expect(201);
    await request(app)
      .post('/api/trips')
      .set(auth('user-other'))
      .send(baseTrip)
      .expect(201);

    await request(app)
      .delete(`/api/users/${user.body.id}`)
      .set(auth(user.body.id))
      .expect(204);
    expect([...trips.records.values()].map((trip) => trip.userId)).toEqual([
      'user-other',
    ]);
  });
});

describe('UI trip flows', () => {
  it('lists only owned trips, including private trips, and keeps private details off public routes', async () => {
    const { app } = createMockApp();
    const privateTrip = await request(app)
      .post('/api/trips')
      .set(auth('user-owner'))
      .send({ name: 'Private weekend', duration: 48, isPrivate: true })
      .expect(201);
    await request(app)
      .post('/api/trips')
      .set(auth('user-other'))
      .send({ name: 'Another trip', duration: 24 })
      .expect(201);
    const owned = await request(app)
      .get('/api/trips')
      .set(auth('user-owner'))
      .expect(200);
    expect(owned.body.map((trip: { id: string }) => trip.id)).toEqual([
      privateTrip.body.id,
    ]);
    await request(app)
      .get(`/api/trips/${privateTrip.body.id}`)
      .set(auth('user-owner'))
      .expect(200);
    await request(app)
      .get(`/api/public/trips/${privateTrip.body.id}`)
      .expect(404);
  });

  it('validates required fields on every embedded entry', async () => {
    const { app } = createMockApp();
    await request(app)
      .post('/api/trips')
      .set(auth('user-owner'))
      .send({
        ...baseTrip,
        checklists: [
          { id: 'one', name: 'First', type: ChecklistType.CUSTOM },
          { id: 'two' },
        ],
      })
      .expect(400);
    await request(app)
      .post('/api/trips')
      .set(auth('user-owner'))
      .send({
        ...baseTrip,
        routePoints: [{ id: 'one', name: 'First', order: 1 }, { id: 'two' }],
      })
      .expect(400);
  });
});
