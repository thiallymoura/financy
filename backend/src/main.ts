import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app-setup.js';
import type { Environment } from './config/environment.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  const config = app.get<ConfigService<Environment, true>>(ConfigService);
  configureApp(app);
  app.enableShutdownHooks();

  try {
    await app.listen(config.get('PORT', { infer: true }), '127.0.0.1');
  } catch (error) {
    await app.close();
    throw error;
  }
}

try {
  await bootstrap();
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'Falha ao iniciar o back-end.',
  );
  process.exitCode = 1;
}
