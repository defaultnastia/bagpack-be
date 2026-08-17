import { describe, it } from '@jest/globals';
import request from 'supertest';
import { createMockApp } from '../../helpers/create-mock-app.js';

describe('App API with mocks', () => {
  it('reports health', async () => {
    const { app } = createMockApp();
    await request(app).get('/health').expect(200, { status: 'ok' });
  });

  it('protects /api/me and returns verified token claims', async () => {
    const { app } = createMockApp();
    await request(app).get('/api/me').expect(401);
    await request(app)
      .get('/api/me')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
    await request(app)
      .get('/api/me')
      .set('Authorization', 'Bearer valid-token')
      .expect(200, { user: { uid: 'firebase-user', email: 'me@example.com' } });
  });
});
