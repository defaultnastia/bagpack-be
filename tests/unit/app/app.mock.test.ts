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

describe('Browser integration', () => {
  it('allows configured UI origins and bearer-token preflights only', async () => {
    const { app } = createMockApp(['http://localhost:5173']);
    await request(app)
      .options('/api/users/me')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'PATCH')
      .set('Access-Control-Request-Headers', 'authorization,content-type')
      .expect('Access-Control-Allow-Origin', 'http://localhost:5173')
      .expect('Access-Control-Allow-Headers', 'Authorization, Content-Type')
      .expect(204);
    await request(app)
      .get('/api/public/trips')
      .set('Origin', 'http://localhost:5173')
      .expect('Access-Control-Allow-Origin', 'http://localhost:5173')
      .expect(200);
    const denied = await request(app)
      .options('/api/users/me')
      .set('Origin', 'https://other.example')
      .expect(204);
    if (denied.headers['access-control-allow-origin'])
      throw new Error('Unconfigured origin allowed');
  });
});
