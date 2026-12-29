import { describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';
import { createMockApp } from '../../helpers/create-mock-app.js';
import { UserService } from '../../../src/services/user.service.js';
import { MAX_USERS } from '../../../src/repositories/user.repository.js';

describe('User API with mocks', () => {
  it('creates, retrieves, updates, and deletes an owned user without exposing a user list', async () => {
    const { app, auth } = createMockApp();
    const created = await request(app)
      .post('/api/users')
      .send({ username: 'Ada', password: 'a secure password 123' })
      .expect(201);
    expect(created.body).toMatchObject({
      id: 'user-1',
      username: 'ada',
      authType: 'username',
    });
    expect(created.body).not.toHaveProperty('email');
    expect(created.body).not.toHaveProperty('password');

    const retrieved = await request(app)
      .get('/api/users/user-1')
      .set('Authorization', 'Bearer user-1')
      .expect(200);
    expect(retrieved.body).toEqual(
      expect.objectContaining({ username: 'ada' }),
    );
    await request(app)
      .get('/api/users')
      .set('Authorization', 'Bearer user-1')
      .expect(404);

    const updated = await request(app)
      .patch('/api/users/user-1')
      .set('Authorization', 'Bearer user-1')
      .send({ username: 'ada' })
      .expect(200);
    expect(updated.body.username).toBe('ada');
    expect(auth.records.get('user-1')).toBe('ada@accounts.bagpack.invalid');

    await request(app)
      .delete('/api/users/user-1')
      .set('Authorization', 'Bearer user-1')
      .expect(204);
    expect(auth.records.has('user-1')).toBe(false);
    await request(app)
      .get('/api/users/user-1')
      .set('Authorization', 'Bearer user-1')
      .expect(404, { error: 'User not found' });
  });

  it('returns useful validation errors', async () => {
    const { app } = createMockApp();
    const response = await request(app)
      .post('/api/users')
      .send({ username: '', password: '1' })
      .expect(400);
    expect(response.body.error).toBe('Validation failed');
    expect(response.body.details).toHaveLength(2);
    await request(app)
      .patch('/api/users/me')
      .set('Authorization', 'Bearer user-1')
      .send({})
      .expect(400);
  });

  it(`limits username account creation to ${MAX_USERS} accounts`, async () => {
    const { users, auth } = createMockApp();
    const service = new UserService(users, auth, {
      deleteByUserId: async () => undefined,
    });
    for (let index = 0; index < MAX_USERS; index += 1) {
      await service.create({
        username: `traveler${index}`,
        password: 'a secure password 123',
      });
    }
    await expect(
      service.create({
        username: `traveler${MAX_USERS}`,
        password: 'a secure password 123',
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(users.records.size).toBe(MAX_USERS);
    expect(auth.records.size).toBe(MAX_USERS);
  });

  it('protects admin routes and supports safe temporary password, listing, and account cleanup', async () => {
    const { app, trips, auth } = createMockApp();
    const created = await request(app)
      .post('/api/users')
      .send({ username: 'riverfox', password: 'a secure password 123' })
      .expect(201);
    await request(app)
      .get('/api/admin/users')
      .set('Authorization', 'Bearer user-1')
      .expect(403);
    const listed = await request(app)
      .get('/api/admin/users')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);
    expect(listed.body.users).toEqual([
      expect.objectContaining({ username: 'riverfox', authType: 'username' }),
    ]);
    expect(JSON.stringify(listed.body)).not.toContain('password');
    await request(app)
      .post('/api/trips')
      .set('Authorization', 'Bearer user-1')
      .send({ name: 'Private trip', duration: 24, isPrivate: true })
      .expect(201);
    const reset = await request(app)
      .post('/api/admin/users/riverfox/temporary-password')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);
    expect(reset.body.temporaryPassword).toMatch(/^Bp-[A-Za-z0-9_-]{32}$/);
    await request(app)
      .delete(`/api/admin/users/${created.body.id as string}`)
      .set('Authorization', 'Bearer admin-token')
      .expect(204);
    expect(trips.records.size).toBe(0);
    expect(auth.records.has(created.body.id)).toBe(false);
  });
});

describe('Authenticated profile flows', () => {
  it('initializes a Google profile repeatedly without overwriting edits or trusting body identity', async () => {
    const { app, auth } = createMockApp();
    const header = { Authorization: 'Bearer valid-token' };
    const created = await request(app)
      .post('/api/users/me')
      .set(header)
      .send({ id: 'attacker', email: 'fake@example.com' })
      .expect(200);
    expect(created.body).toMatchObject({
      id: 'firebase-user',
      email: 'me@example.com',
      username: 'me',
    });
    expect(auth.records.size).toBe(0);
    await request(app)
      .patch('/api/users/me')
      .set(header)
      .send({ username: 'Traveler' })
      .expect(200);
    const repeated = await request(app)
      .post('/api/users/me')
      .set(header)
      .expect(200);
    expect(repeated.body.username).toBe('Traveler');
    await request(app)
      .get('/api/users/me')
      .set(header)
      .expect(200, repeated.body);
  });

  it('rejects anonymous profile access and access to another user', async () => {
    const { app } = createMockApp();
    for (const path of ['/api/users/me', '/api/users/user-other']) {
      await request(app).get(path).expect(401);
      await request(app).patch(path).send({ username: 'Changed' }).expect(401);
      await request(app).delete(path).expect(401);
    }
    await request(app).post('/api/users/me').expect(401);
    await request(app).get('/api/users').expect(401);
    await request(app)
      .get('/api/users/user-other')
      .set('Authorization', 'Bearer user-owner')
      .expect(404);
    await request(app)
      .patch('/api/users/user-other')
      .set('Authorization', 'Bearer user-owner')
      .send({ username: 'Changed' })
      .expect(404);
    await request(app)
      .delete('/api/users/user-other')
      .set('Authorization', 'Bearer user-owner')
      .expect(404);
  });

  it('allows deletion to be retried after Auth deletion fails, even without a profile', async () => {
    const { app, auth, users, trips } = createMockApp();
    auth.records.set('firebase-user', 'me@example.com');
    const header = { Authorization: 'Bearer valid-token' };
    await request(app).post('/api/users/me').set(header).expect(200);
    await request(app)
      .post('/api/trips')
      .set(header)
      .send({ name: 'Private', duration: 24, isPrivate: true })
      .expect(201);
    const original = auth.deleteUser.bind(auth);
    auth.deleteUser = async () => {
      throw new Error('Temporary Auth failure');
    };
    const errorLog = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      await request(app).delete('/api/users/me').set(header).expect(500);
      expect(errorLog).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Temporary Auth failure' }),
      );
    } finally {
      errorLog.mockRestore();
    }
    expect(auth.records.has('firebase-user')).toBe(true);
    expect(trips.records.size).toBe(0);
    expect(users.records.size).toBe(0);
    auth.deleteUser = original;
    await request(app).delete('/api/users/me').set(header).expect(204);
    expect(auth.records.has('firebase-user')).toBe(false);
    expect(trips.records.size).toBe(0);
  });
});
