import { defineConfig } from 'prisma/config';
import config from './prisma.config.js';
import { requireTestDatabaseUrl } from './test/test-database.js';

export default defineConfig({
  ...config,
  datasource: { url: requireTestDatabaseUrl() },
});
