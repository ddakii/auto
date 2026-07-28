import prisma from './prisma';

export interface CustomerInput {
  fullName: string;
  email: string;
  phone: string;
  notes?: string;
}

export interface VehicleInput {
  make: string;
  model: string;
  year: number;
  vin?: string;
  licensePlate?: string;
  mileage?: number;
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] || fullName;
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
  return { firstName, lastName };
}

/** Find existing customer by email or phone; create or update. Never duplicates. */
export async function findOrCreateCustomer(input: CustomerInput) {
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  const { firstName, lastName } = splitName(input.fullName);

  const existing = await prisma.customer.findFirst({
    where: {
      OR: [
        { email: { equals: email } },
        { phone: { equals: phone } },
      ],
    },
  });

  if (existing) {
    return prisma.customer.update({
      where: { id: existing.id },
      data: {
        firstName,
        lastName,
        email,
        phone,
        notes: input.notes ?? existing.notes,
      },
    });
  }

  return prisma.customer.create({
    data: {
      firstName,
      lastName,
      email,
      phone,
      notes: input.notes,
    },
  });
}

/** Find or create a vehicle for a customer without duplicates. */
export async function findOrCreateVehicle(customerId: string, input: VehicleInput) {
  if (input.vin?.trim()) {
    const byVin = await prisma.vehicle.findFirst({
      where: { vin: input.vin.trim(), customerId },
    });
    if (byVin) {
      return prisma.vehicle.update({
        where: { id: byVin.id },
        data: {
          make: input.make,
          model: input.model,
          year: input.year,
          licensePlate: input.licensePlate ?? byVin.licensePlate,
          mileage: input.mileage ?? byVin.mileage,
        },
      });
    }
  }

  if (input.licensePlate?.trim()) {
    const byPlate = await prisma.vehicle.findFirst({
      where: { licensePlate: input.licensePlate.trim(), customerId },
    });
    if (byPlate) {
      return prisma.vehicle.update({
        where: { id: byPlate.id },
        data: {
          make: input.make,
          model: input.model,
          year: input.year,
          vin: input.vin ?? byPlate.vin,
          mileage: input.mileage ?? byPlate.mileage,
        },
      });
    }
  }

  const existing = await prisma.vehicle.findFirst({
    where: {
      customerId,
      make: input.make,
      model: input.model,
      year: input.year,
    },
  });

  if (existing) {
    return prisma.vehicle.update({
      where: { id: existing.id },
      data: {
        vin: input.vin ?? existing.vin,
        licensePlate: input.licensePlate ?? existing.licensePlate,
        mileage: input.mileage ?? existing.mileage,
      },
    });
  }

  return prisma.vehicle.create({
    data: {
      customerId,
      make: input.make,
      model: input.model,
      year: input.year,
      vin: input.vin?.trim() || null,
      licensePlate: input.licensePlate?.trim() || null,
      mileage: input.mileage,
    },
  });
}

export async function nextNumber(prefix: string, count: number): Promise<string> {
  return `${prefix}-${String(10001 + count)}`;
}
