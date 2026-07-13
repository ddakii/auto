import './env';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';

import authRoutes from './routes/auth';
import servicesRoutes from './routes/services';
import appointmentsRoutes from './routes/appointments';
import quotesRoutes from './routes/quotes';
import contactRoutes from './routes/contact';
import customersRoutes from './routes/customers';
import vehiclesRoutes from './routes/vehicles';
import repairsRoutes from './routes/repairs';
import inventoryRoutes from './routes/inventory';
import invoicesRoutes from './routes/invoices';
import employeesRoutes from './routes/employees';
import dashboardRoutes from './routes/dashboard';
import searchRoutes from './routes/search';
import reportsRoutes from './routes/reports';
import { verifyDatabaseConnection } from './lib/prisma';
import { isEmailConfigured } from './lib/email';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { error: 'Too many requests, please try again later' },
});
app.use('/api/', limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many login attempts, please try again later' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/services', servicesRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/quotes', quotesRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/vehicles', vehiclesRoutes);
app.use('/api/repairs', repairsRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/invoices', invoicesRoutes);
app.use('/api/employees', employeesRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/reports', reportsRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  try {
    await verifyDatabaseConnection();
    app.listen(PORT, () => {
      console.log(`🚗 Auto Repair API running on http://localhost:${PORT}`);
      console.log(`📦 Database: ${process.env.DATABASE_URL}`);
      console.log(isEmailConfigured()
        ? `📧 Email: configured (${process.env.SMTP_USER})`
        : '📧 Email: not configured — add Gmail SMTP to backend/.env to send confirmations');
    });
  } catch {
    process.exit(1);
  }
}

start();

export default app;
