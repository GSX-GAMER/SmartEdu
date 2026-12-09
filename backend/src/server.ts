import { createApp } from './app';
import { prisma } from './common/db/prisma';
import { env } from './config/env';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`\nSmartEdu Backend API running on http://localhost:${env.PORT}`);
  console.log(`Swagger API Docs available at http://localhost:${env.PORT}/docs`);
  console.log(`Health check available at   http://localhost:${env.PORT}/health\n`);
});

async function shutdown() {
  console.log('\nShutting down SmartEdu Backend...');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
