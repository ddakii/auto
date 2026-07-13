import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { validateBody } from '../middleware/validate';

const router = Router();

const contactSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  subject: z.string().optional(),
  message: z.string().min(10),
});

router.post('/', validateBody(contactSchema), async (req, res) => {
  try {
    const message = await prisma.contactMessage.create({ data: req.body });
    res.status(201).json(message);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

export default router;
