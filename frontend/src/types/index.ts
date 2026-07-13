export type Role = 'ADMIN' | 'MANAGER' | 'MECHANIC' | 'RECEPTIONIST' | 'CUSTOMER';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  phone?: string;
  customerId?: string;
  employeeId?: string;
  customer?: {
    id: string;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
  };
}

export interface Service {
  id: string;
  name: string;
  slug: string;
  description: string;
  image?: string;
  estimatedPrice: number;
  estimatedDuration: number;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

export interface Customer {
  id: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
    isActive?: boolean;
  };
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  notes?: string;
  _count?: { vehicles: number; repairOrders: number };
}

export interface Vehicle {
  id: string;
  customerId: string;
  make: string;
  model: string;
  year: number;
  vin?: string;
  licensePlate?: string;
  mileage?: number;
  color?: string;
  engine?: string;
  transmission?: string;
  customer?: { user: { firstName: string; lastName: string } };
}

export interface RepairOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  vehicleId: string;
  status: string;
  description?: string;
  laborHours: number;
  laborRate: number;
  estimatedCost?: number;
  finalCost?: number;
  notes?: string;
  photos: string[];
  createdAt: string;
  customer?: { user: { firstName: string; lastName: string; email: string } };
  vehicle?: Vehicle;
  service?: Service;
  technician?: { user: { firstName: string; lastName: string } };
  parts?: { part: Part; quantity: number; unitPrice: number }[];
}

export interface Part {
  id: string;
  name: string;
  sku: string;
  supplier?: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  minimumStock: number;
  description?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  status: string;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  discount: number;
  total: number;
  createdAt: string;
  customer?: { user: { firstName: string; lastName: string; email: string } };
  vehicle?: Vehicle;
  items?: InvoiceItem[];
}

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Appointment {
  id: string;
  serviceName: string;
  preferredDate: string;
  preferredTime: string;
  status: string;
  notes?: string;
  service?: Service;
  vehicle?: Vehicle;
  customer?: { user: { firstName: string; lastName: string; email: string; phone?: string } };
}

export interface QuoteRequest {
  id: string;
  name: string;
  phone: string;
  email: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: number;
  vin?: string;
  mileage?: number;
  serviceNeeded: string;
  description?: string;
  photos: string[];
  preferredContact: string;
  status: string;
  quotedPrice?: number;
  quotedNotes?: string;
  createdAt: string;
}

export interface DashboardStats {
  todayAppointments: number;
  pendingQuotes: number;
  activeRepairs: number;
  monthlyRevenue: number;
  totalCustomers: number;
  totalVehicles: number;
  lowStockAlerts: number;
}

export interface Employee {
  id: string;
  department?: string;
  salary?: number;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
    role: Role;
    isActive?: boolean;
  };
  _count?: { repairOrders: number };
}
