import { describe, expect, it } from '@jest/globals';
import request from 'supertest';
import { createMockApp } from '../../helpers/create-mock-app.js';

describe('User API with mocks', () => {
  it('creates, retrieves, updates, lists, and deletes a user', async () => {
    const { app, auth } = createMockApp();
    const created = await request(app)
      .post('/api/users')
      .send({ username: 'Ada', email: 'ADA@example.com', password: 'secret1' })
      .expect(201);
    expect(created.body).toMatchObject({
      id: 'user-1',
      username: 'Ada',
      email: 'ada@example.com',
    });
    expect(created.body).not.toHaveProperty('password');

    const retrieved = await request(app).get('/api/users/user-1').expect(200);
    expect(retrieved.body).toEqual(
      expect.objectContaining({ username: 'Ada' }),
    );
    const listed = await request(app).get('/api/users').expect(200);
    expect(listed.body).toEqual([expect.objectContaining({ id: 'user-1' })]);

    const updated = await request(app)
      .patch('/api/users/user-1')
      .send({ username: 'Ada L', email: 'new@example.com' })
      .expect(200);
    expect(updated.body).toMatchObject({
      username: 'Ada L',
      email: 'new@example.com',
    });
    expect(auth.records.get('user-1')).toBe('new@example.com');

    await request(app).delete('/api/users/user-1').expect(204);
    expect(auth.records.has('user-1')).toBe(false);
    await request(app)
      .get('/api/users/user-1')
      .expect(404, { error: 'User not found' });
  });

  it('returns useful validation errors', async () => {
    const { app } = createMockApp();
    const response = await request(app)
      .post('/api/users')
      .send({ username: '', email: 'bad', password: '1' })
      .expect(400);
    expect(response.body.error).toBe('Validation failed');
    expect(response.body.details).toHaveLength(3);
    await request(app).patch('/api/users/missing').send({}).expect(400);
  });
});
