import { PrismaClient, Role, RepairStatus, AppointmentStatus, QuoteStatus, InvoiceStatus, PaymentMethod } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { servicesData } from './services-data';

const prisma = new PrismaClient();

const makes = ['Toyota', 'Honda', 'Ford', 'Chevrolet', 'BMW', 'Mercedes-Benz', 'Audi', 'Nissan', 'Hyundai', 'Kia', 'Volkswagen', 'Mazda'];
const models: Record<string, string[]> = {
  Toyota: ['Camry', 'Corolla', 'RAV4', 'Highlander', 'Tacoma'],
  Honda: ['Civic', 'Accord', 'CR-V', 'Pilot', 'Odyssey'],
  Ford: ['F-150', 'Mustang', 'Explorer', 'Escape', 'Focus'],
  Chevrolet: ['Silverado', 'Malibu', 'Equinox', 'Traverse', 'Camaro'],
  BMW: ['3 Series', '5 Series', 'X3', 'X5', 'M3'],
  'Mercedes-Benz': ['C-Class', 'E-Class', 'GLC', 'GLE', 'A-Class'],
  Audi: ['A4', 'A6', 'Q5', 'Q7', 'A3'],
  Nissan: ['Altima', 'Sentra', 'Rogue', 'Pathfinder', 'Maxima'],
  Hyundai: ['Elantra', 'Sonata', 'Tucson', 'Santa Fe', 'Kona'],
  Kia: ['Optima', 'Forte', 'Sportage', 'Sorento', 'Telluride'],
  Volkswagen: ['Jetta', 'Passat', 'Tiguan', 'Atlas', 'Golf'],
  Mazda: ['Mazda3', 'Mazda6', 'CX-5', 'CX-9', 'MX-5'],
};

const colors = ['Black', 'White', 'Silver', 'Gray', 'Red', 'Blue', 'Green', 'Brown'];
const firstNames = ['James', 'Mary', 'John', 'Patricia', 'Robert', 'Jennifer', 'Michael', 'Linda', 'David', 'Elizabeth', 'William', 'Barbara', 'Richard', 'Susan', 'Joseph', 'Jessica', 'Thomas', 'Sarah', 'Charles', 'Karen'];
const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee'];

const parts = [
  { name: 'Oil Filter', sku: 'OF-001', supplier: 'Fram', purchasePrice: 5.99, sellingPrice: 12.99, stock: 50, minimumStock: 10 },
  { name: 'Brake Pads (Front)', sku: 'BP-F001', supplier: 'Brembo', purchasePrice: 35.00, sellingPrice: 79.99, stock: 30, minimumStock: 8 },
  { name: 'Brake Pads (Rear)', sku: 'BP-R001', supplier: 'Brembo', purchasePrice: 30.00, sellingPrice: 69.99, stock: 25, minimumStock: 8 },
  { name: 'Air Filter', sku: 'AF-001', supplier: 'K&N', purchasePrice: 12.00, sellingPrice: 24.99, stock: 40, minimumStock: 10 },
  { name: 'Spark Plugs (Set of 4)', sku: 'SP-004', supplier: 'NGK', purchasePrice: 20.00, sellingPrice: 45.99, stock: 35, minimumStock: 8 },
  { name: 'Battery 12V', sku: 'BAT-12V', supplier: 'Interstate', purchasePrice: 89.00, sellingPrice: 149.99, stock: 15, minimumStock: 5 },
  { name: 'Alternator', sku: 'ALT-001', supplier: 'Denso', purchasePrice: 120.00, sellingPrice: 249.99, stock: 8, minimumStock: 3 },
  { name: 'Water Pump', sku: 'WP-001', supplier: 'Gates', purchasePrice: 45.00, sellingPrice: 99.99, stock: 12, minimumStock: 4 },
  { name: 'Serpentine Belt', sku: 'SB-001', supplier: 'Gates', purchasePrice: 18.00, sellingPrice: 39.99, stock: 20, minimumStock: 5 },
  { name: 'Coolant (Gallon)', sku: 'CL-001', supplier: 'Prestone', purchasePrice: 8.00, sellingPrice: 16.99, stock: 30, minimumStock: 10 },
  { name: 'Transmission Fluid (Qt)', sku: 'TF-001', supplier: 'Valvoline', purchasePrice: 6.00, sellingPrice: 12.99, stock: 40, minimumStock: 10 },
  { name: 'Shock Absorber', sku: 'SA-001', supplier: 'Monroe', purchasePrice: 55.00, sellingPrice: 119.99, stock: 16, minimumStock: 4 },
  { name: 'Wheel Bearing', sku: 'WB-001', supplier: 'Timken', purchasePrice: 35.00, sellingPrice: 79.99, stock: 14, minimumStock: 4 },
  { name: 'Oxygen Sensor', sku: 'OS-001', supplier: 'Bosch', purchasePrice: 40.00, sellingPrice: 89.99, stock: 10, minimumStock: 3 },
  { name: 'Wiper Blades (Pair)', sku: 'WB-P001', supplier: 'Bosch', purchasePrice: 12.00, sellingPrice: 24.99, stock: 45, minimumStock: 10 },
];

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function main() {
  console.log('🌱 Seeding database...');

  await prisma.activityLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.repairOrderPart.deleteMany();
  await prisma.repairOrder.deleteMany();
  await prisma.quoteRequest.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.contactMessage.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.part.deleteMany();
  await prisma.service.deleteMany();
  await prisma.user.deleteMany();

  const hashedPassword = await bcrypt.hash('admin123', 12);

  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@autorepair.com',
      password: hashedPassword,
      firstName: 'Admin',
      lastName: 'User',
      phone: '(555) 100-0001',
      role: Role.ADMIN,
    },
  });

  await prisma.employee.create({
    data: { userId: adminUser.id, department: 'Management', salary: 75000 },
  });

  const managerUser = await prisma.user.create({
    data: {
      email: 'manager@autorepair.com',
      password: hashedPassword,
      firstName: 'Sarah',
      lastName: 'Manager',
      phone: '(555) 100-0002',
      role: Role.MANAGER,
    },
  });
  await prisma.employee.create({
    data: { userId: managerUser.id, department: 'Management', salary: 65000 },
  });

  const mechanics = [];
  for (let i = 0; i < 4; i++) {
    const user = await prisma.user.create({
      data: {
        email: `mechanic${i + 1}@autorepair.com`,
        password: hashedPassword,
        firstName: randomItem(firstNames),
        lastName: randomItem(lastNames),
        phone: `(555) 200-${String(i + 1).padStart(4, '0')}`,
        role: Role.MECHANIC,
      },
    });
    const emp = await prisma.employee.create({
      data: { userId: user.id, department: 'Service', salary: 55000 + i * 2000 },
    });
    mechanics.push(emp);
  }

  const receptionist = await prisma.user.create({
    data: {
      email: 'reception@autorepair.com',
      password: hashedPassword,
      firstName: 'Emily',
      lastName: 'Reception',
      phone: '(555) 100-0003',
      role: Role.RECEPTIONIST,
    },
  });
  await prisma.employee.create({
    data: { userId: receptionist.id, department: 'Front Desk', salary: 42000 },
  });

  for (const svc of servicesData) {
    await prisma.service.create({ data: svc });
  }
  const createdServices = await prisma.service.findMany();

  for (const part of parts) {
    await prisma.part.create({ data: part });
  }
  const createdParts = await prisma.part.findMany();

  const customers = [];
  for (let i = 0; i < 50; i++) {
    const firstName = randomItem(firstNames);
    const lastName = randomItem(lastNames);
    const user = await prisma.user.create({
      data: {
        email: `customer${i + 1}@example.com`,
        password: hashedPassword,
        firstName,
        lastName,
        phone: `(555) ${String(300 + i).padStart(3, '0')}-${String(randomInt(1000, 9999))}`,
        role: Role.CUSTOMER,
      },
    });
    const customer = await prisma.customer.create({
      data: {
        userId: user.id,
        address: `${randomInt(100, 9999)} Main St`,
        city: randomItem(['Springfield', 'Portland', 'Austin', 'Denver', 'Seattle']),
        state: randomItem(['CA', 'TX', 'OR', 'CO', 'WA']),
        zipCode: String(randomInt(10000, 99999)),
      },
    });
    customers.push(customer);
  }

  const vehicles = [];
  for (let i = 0; i < 100; i++) {
    const make = randomItem(makes);
    const model = randomItem(models[make]);
    const vehicle = await prisma.vehicle.create({
      data: {
        customerId: randomItem(customers).id,
        make,
        model,
        year: randomInt(2015, 2025),
        vin: `1HGBH41JXMN${String(100000 + i).slice(-6)}`,
        licensePlate: `${randomItem(['CA', 'TX', 'OR'])}${randomInt(100, 999)}${String.fromCharCode(65 + randomInt(0, 25))}${String.fromCharCode(65 + randomInt(0, 25))}${String.fromCharCode(65 + randomInt(0, 25))}`,
        mileage: randomInt(5000, 150000),
        color: randomItem(colors),
        engine: randomItem(['2.0L I4', '2.5L I4', '3.0L V6', '3.5L V6', '5.0L V8']),
        transmission: randomItem(['Automatic', 'Manual', 'CVT']),
      },
    });
    vehicles.push(vehicle);
  }

  const repairStatuses: RepairStatus[] = ['SCHEDULED', 'DIAGNOSING', 'WAITING_FOR_PARTS', 'IN_PROGRESS', 'READY_FOR_PICKUP', 'COMPLETED'];
  for (let i = 0; i < 20; i++) {
    const customer = randomItem(customers);
    const customerVehicles = vehicles.filter(v => v.customerId === customer.id);
    const vehicle = customerVehicles.length > 0 ? randomItem(customerVehicles) : randomItem(vehicles);
    const service = randomItem(createdServices);
    const status = randomItem(repairStatuses);
    const laborHours = randomInt(1, 8);
    const laborRate = 85;

    const repairOrder = await prisma.repairOrder.create({
      data: {
        orderNumber: `RO-${String(10001 + i)}`,
        customerId: customer.id,
        vehicleId: vehicle.id,
        serviceId: service.id,
        technicianId: randomItem(mechanics).id,
        status,
        description: `${service.name} for ${vehicle.year} ${vehicle.make} ${vehicle.model}`,
        laborHours,
        laborRate,
        estimatedCost: service.estimatedPrice,
        finalCost: status === 'COMPLETED' ? service.estimatedPrice + randomInt(0, 200) : null,
        notes: 'Customer reported issue during last visit.',
        startedAt: status !== 'SCHEDULED' ? new Date(Date.now() - randomInt(1, 14) * 86400000) : null,
        completedAt: status === 'COMPLETED' ? new Date(Date.now() - randomInt(0, 7) * 86400000) : null,
      },
    });

    const numParts = randomInt(1, 3);
    let partsCost = 0;
    const shuffledParts = [...createdParts].sort(() => Math.random() - 0.5);
    const selectedParts = shuffledParts.slice(0, numParts);
    for (const part of selectedParts) {
      const qty = randomInt(1, 2);
      partsCost += part.sellingPrice * qty;
      await prisma.repairOrderPart.create({
        data: {
          repairOrderId: repairOrder.id,
          partId: part.id,
          quantity: qty,
          unitPrice: part.sellingPrice,
        },
      });
    }

    if (status === 'COMPLETED') {
      const laborCost = laborHours * laborRate;
      const subtotal = laborCost + partsCost;
      const taxAmount = subtotal * 0.08;
      const total = subtotal + taxAmount;

      const invoice = await prisma.invoice.create({
        data: {
          invoiceNumber: `INV-${String(20001 + i)}`,
          customerId: customer.id,
          vehicleId: vehicle.id,
          repairOrderId: repairOrder.id,
          status: InvoiceStatus.PAID,
          subtotal,
          taxRate: 0.08,
          taxAmount,
          total,
          paidAt: new Date(),
          dueDate: new Date(),
        },
      });

      await prisma.invoiceItem.create({
        data: {
          invoiceId: invoice.id,
          description: `Labor (${laborHours} hrs @ $${laborRate}/hr)`,
          quantity: 1,
          unitPrice: laborCost,
          total: laborCost,
        },
      });

      await prisma.payment.create({
        data: {
          invoiceId: invoice.id,
          amount: total,
          method: randomItem([PaymentMethod.CASH, PaymentMethod.CREDIT_CARD, PaymentMethod.DEBIT_CARD]),
        },
      });
    }
  }

  const timeSlots = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];
  const usedSlots = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const date = new Date();
    date.setDate(date.getDate() + randomInt(1, 30));
    date.setHours(0, 0, 0, 0);
    const time = randomItem(timeSlots);
    const slotKey = `${date.toISOString().split('T')[0]}-${time}`;
    if (usedSlots.has(slotKey)) continue;
    usedSlots.add(slotKey);

    const customer = randomItem(customers);
    const service = randomItem(createdServices);
    await prisma.appointment.create({
      data: {
        customerId: customer.id,
        serviceId: service.id,
        serviceName: service.name,
        preferredDate: date,
        preferredTime: time,
        status: randomItem([AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]),
        notes: 'Regular maintenance appointment',
      },
    });
  }

  for (let i = 0; i < 15; i++) {
    const make = randomItem(makes);
    await prisma.quoteRequest.create({
      data: {
        name: `${randomItem(firstNames)} ${randomItem(lastNames)}`,
        phone: `(555) ${randomInt(400, 499)}-${randomInt(1000, 9999)}`,
        email: `quote${i + 1}@example.com`,
        vehicleMake: make,
        vehicleModel: randomItem(models[make]),
        vehicleYear: randomInt(2015, 2024),
        mileage: randomInt(10000, 120000),
        serviceNeeded: randomItem(createdServices).name,
        description: 'Need a quote for the listed service.',
        status: randomItem([QuoteStatus.PENDING, QuoteStatus.REVIEWING, QuoteStatus.QUOTED]),
        quotedPrice: randomInt(100, 500),
      },
    });
  }

  console.log('✅ Seed completed!');
  console.log('   Admin login: admin@autorepair.com / admin123');
  console.log('   Manager: manager@autorepair.com / admin123');
  console.log('   Customer: customer1@example.com / admin123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
