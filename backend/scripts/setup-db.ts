/**
 * Ensures the SQLite database exists at the correct path and is seeded.
 * Run from the backend folder: npm run db:setup
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const backendRoot = path.resolve(__dirname, '..');
const correctDb = path.join(backendRoot, 'prisma', 'dev.db');
const wrongDb = path.join(backendRoot, 'prisma', 'prisma', 'dev.db');

console.log('🔧 Setting up database...\n');

// Remove incorrectly nested database from old DATABASE_URL (file:./prisma/dev.db)
if (fs.existsSync(wrongDb)) {
  console.log('   Removing old misplaced database at prisma/prisma/dev.db');
  fs.rmSync(path.dirname(wrongDb), { recursive: true, force: true });
}

process.chdir(backendRoot);

console.log('   Pushing schema to SQLite (prisma/dev.db)...');
execSync('npx prisma db push', { stdio: 'inherit' });

console.log('\n   Seeding database...');
execSync('npm run db:seed', { stdio: 'inherit' });

if (fs.existsSync(correctDb)) {
  const sizeKb = Math.round(fs.statSync(correctDb).size / 1024);
  console.log(`\n✅ Database ready at prisma/dev.db (${sizeKb} KB)`);
} else {
  console.error('\n❌ Database file was not created. Check DATABASE_URL in backend/.env');
  process.exit(1);
}
