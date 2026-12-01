import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { configureApp } from '../src/app-setup.js';
import { requireTestDatabaseUrl } from './test-database.js';

const allowedOrigin = 'http://localhost:5173';

describe('GraphQL', () => {
  let app: INestApplication | undefined;

  beforeAll(async () => {
    requireTestDatabaseUrl();

    const { AppModule } = await import('../src/app.module.js');
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  function api() {
    if (!app) {
      throw new Error('A aplicação de teste não está inicializada.');
    }
    return request(app.getHttpServer());
  }

  it('executes the health query against the test database', async () => {
    await api()
      .post('/graphql')
      .send({ query: '{ health }' })
      .expect(200, {
        data: { health: 'ok' },
      });
  });

  it('allows credentials for the configured browser origin', async () => {
    await api()
      .options('/graphql')
      .set('Origin', allowedOrigin)
      .set('Access-Control-Request-Method', 'POST')
      .expect(204)
      .expect('Access-Control-Allow-Origin', allowedOrigin)
      .expect('Access-Control-Allow-Credentials', 'true');
  });

  it('omits the allow-origin header for another origin', async () => {
    await api()
      .options('/graphql')
      .set('Origin', 'https://unlisted.example')
      .set('Access-Control-Request-Method', 'POST')
      .expect((response) => {
        if ('access-control-allow-origin' in response.headers) {
          throw new Error('A origem não cadastrada foi permitida.');
        }
      });
  });

  it('blocks a simple GET without a preflight header', async () => {
    await api().get('/graphql').query({ query: '{ health }' }).expect(400);
  });

  it('keeps GraphiQL and introspection disabled in the test environment', async () => {
    await api().get('/graphql').set('Accept', 'text/html').expect(400);
    await api()
      .post('/graphql')
      .send({ query: '{ __schema { queryType { name } } }' })
      .expect(400);
  });
});
