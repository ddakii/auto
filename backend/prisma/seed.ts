import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { servicesData } from './services-data';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database (admin + services only)...');

  await prisma.activityLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.repairOrder.deleteMany();
  await prisma.quoteRequest.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.contactMessage.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.service.deleteMany();
  await prisma.user.deleteMany();

  const hashedPassword = await bcrypt.hash('admin123', 12);

  await prisma.user.create({
    data: {
      email: 'admin@autorepair.com',
      password: hashedPassword,
      firstName: 'Admin',
      lastName: 'User',
      phone: '(555) 100-0001',
      role: Role.ADMIN,
    },
  });

  for (const svc of servicesData) {
    await prisma.service.create({ data: svc });
  }

  console.log('✅ Seed completed!');
  console.log('   Admin login: admin@autorepair.com / admin123');
  console.log('   No demo customers, appointments, quotes, or repairs.');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
