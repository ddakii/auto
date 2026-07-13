import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Role } from '@prisma/client';
import prisma from '../lib/prisma';
import { validateBody, getPagination, paginatedResponse } from '../middleware/validate';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate, authorize(Role.ADMIN, Role.MANAGER));

const employeeSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).optional(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
  role: z.nativeEnum(Role),
  department: z.string().optional(),
  salary: z.coerce.number().optional(),
});

router.get('/', async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query as { page?: string; limit?: string });
    const role = req.query.role as string | undefined;

    const where = role
      ? { user: { role: role as Role } }
      : { user: { role: { in: [Role.ADMIN, Role.MANAGER, Role.MECHANIC, Role.RECEPTIONIST] } } };

    const [employees, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true, role: true, isActive: true } },
          _count: { select: { repairOrders: true } },
        },
      }),
      prisma.employee.count({ where }),
    ]);

    res.json(paginatedResponse(employees, total, page, limit));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch employees' });
  }
});

router.get('/mechanics', async (_req, res) => {
  try {
    const mechanics = await prisma.employee.findMany({
      where: { user: { role: Role.MECHANIC, isActive: true } },
      include: {
        user: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    res.json(mechanics);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch mechanics' });
  }
});

router.post('/', validateBody(employeeSchema), async (req, res) => {
  try {
    const { email, password, firstName, lastName, phone, role, department, salary } = req.body;

    if (role === Role.CUSTOMER) {
      return res.status(400).json({ error: 'Cannot create customer as employee' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password || 'TempPass123!', 12);

    const employee = await prisma.employee.create({
      data: {
        department,
        salary,
        user: {
          create: { email, password: hashedPassword, firstName, lastName, phone, role },
        },
      },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true, role: true } },
      },
    });

    res.status(201).json(employee);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create employee' });
  }
});

router.put('/:id', validateBody(employeeSchema.partial()), async (req, res) => {
  try {
    const employee = await prisma.employee.findUnique({
      where: { id: String(req.params.id) },
      include: { user: true },
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const { firstName, lastName, phone, role, department, salary, email } = req.body;

    await prisma.user.update({
      where: { id: employee.userId },
      data: { firstName, lastName, phone, role, email },
    });

    const updated = await prisma.employee.update({
      where: { id: String(req.params.id) },
      data: { department, salary },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true, role: true } },
      },
    });

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update employee' });
  }
});

router.delete('/:id', authorize(Role.ADMIN), async (req, res) => {
  try {
    const employee = await prisma.employee.findUnique({ where: { id: String(req.params.id) } });
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    await prisma.user.delete({ where: { id: employee.userId } });
    res.json({ message: 'Employee deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to delete employee' });
  }
});

export default router;
