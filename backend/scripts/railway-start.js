/**
 * Railway / Docker production entrypoint.
 * Pushes Prisma schema, seeds admin if empty, then starts the API.
 */
const { spawn } = require('child_process');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

async function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit', shell: true });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with ${code}`));
    });
  });
}

async function seedIfEmpty() {
  const prisma = new PrismaClient();
  try {
    const count = await prisma.user.count();
    if (count > 0) {
      console.log('Users already exist — skip seed');
      return;
    }

    const password = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 12);
    await prisma.user.create({
      data: {
        email: process.env.ADMIN_EMAIL_LOGIN || 'admin@autorepair.com',
        password,
        firstName: 'Admin',
        lastName: 'User',
        phone: '(555) 100-0001',
        role: 'ADMIN',
      },
    });

    const services = [
      ['Oil Change', 'oil-change', 'Complete oil and filter change with multi-point inspection.', 30],
      ['Brake Pad Replacement', 'brake-pad-replacement', 'Premium brake pad replacement for front or rear axle.', 90],
      ['Engine Diagnostics', 'engine-diagnostics', 'Advanced computer diagnostics to identify engine performance issues.', 60],
    ];

    for (const [name, slug, description, estimatedDuration] of services) {
      await prisma.service.upsert({
        where: { slug },
        update: {},
        create: { name, slug, description, estimatedDuration },
      });
    }

    console.log('Seeded admin@autorepair.com and base services');
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  console.log('Pushing Prisma schema...');
  await run('npx', ['prisma', 'db', 'push', '--skip-generate']);
  console.log('Checking seed...');
  await seedIfEmpty();
  console.log(`Starting API on port ${process.env.PORT || 3001}...`);
  require('../dist/index.js');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
