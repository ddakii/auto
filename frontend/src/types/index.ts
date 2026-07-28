export type Role = 'ADMIN' | 'MANAGER' | 'MECHANIC' | 'RECEPTIONIST';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  phone?: string;
}

export interface Service {
  id: string;
  name: string;
  slug: string;
  description: string;
  image?: string;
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
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  notes?: string;
  createdAt?: string;
  vehicles?: Vehicle[];
  appointments?: Appointment[];
  quoteRequests?: QuoteRequest[];
  repairOrders?: RepairOrder[];
  invoices?: Invoice[];
  _count?: {
    vehicles: number;
    repairOrders: number;
    appointments?: number;
    quoteRequests?: number;
  };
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
  customer?: Customer;
}

export interface RepairLaborItem {
  id?: string;
  description: string;
  hours: number;
  rate: number;
  total: number;
}

export interface RepairPartItem {
  id?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface RepairOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  vehicleId: string;
  appointmentId?: string;
  quoteRequestId?: string;
  status: string;
  customerComplaint?: string;
  technicianNotes?: string;
  internalNotes?: string;
  shopSupplies: number;
  diagnosticFee: number;
  environmentalFee: number;
  otherCharges: number;
  discountAmount: number;
  discountPercent: number;
  taxRate: number;
  laborTotal: number;
  partsTotal: number;
  feesTotal: number;
  discountTotal: number;
  taxAmount: number;
  grandTotal: number;
  beforePhotos: string[];
  afterPhotos: string[];
  documents: string[];
  createdAt: string;
  customer?: Customer;
  vehicle?: Vehicle;
  service?: Service;
  laborItems?: RepairLaborItem[];
  partItems?: RepairPartItem[];
  appointment?: { id: string; appointmentNumber: string };
  quoteRequest?: { id: string; quoteNumber: string };
  invoice?: {
    id: string;
    invoiceNumber: string;
    status: string;
    total?: number;
    amountPaid?: number;
    balanceDue?: number;
  };
}

export interface InvoiceItem {
  id: string;
  type: 'LABOR' | 'PART' | 'FEE';
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Payment {
  id: string;
  amount: number;
  method: string;
  reference?: string;
  notes?: string;
  paidAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  status: string;
  laborTotal: number;
  partsTotal: number;
  feesTotal: number;
  subtotal: number;
  discountTotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  notes?: string;
  terms?: string;
  dueDate?: string;
  createdAt: string;
  customer?: Customer;
  vehicle?: Vehicle;
  items?: InvoiceItem[];
  payments?: Payment[];
  repairOrder?: { id: string; orderNumber: string; status?: string };
}

export interface Appointment {
  id: string;
  appointmentNumber: string;
  fullName: string;
  email: string;
  phone: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: number;
  vin?: string;
  licensePlate?: string;
  serviceName: string;
  preferredDate: string;
  preferredTime: string;
  status: string;
  notes?: string;
  service?: Service;
  vehicle?: Vehicle;
  customer?: Customer;
  repairOrder?: { id: string; orderNumber: string; status: string };
}

export interface QuoteRequest {
  id: string;
  quoteNumber: string;
  name: string;
  phone: string;
  email: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: number;
  vin?: string;
  mileage?: number;
  serviceNeeded: string;
  description: string;
  notes?: string;
  photos: string[];
  preferredContact: string;
  status: string;
  quotedPrice?: number;
  quotedNotes?: string;
  createdAt: string;
  customer?: Customer;
  repairOrder?: { id: string; orderNumber: string; status: string };
}

export interface ActivityLog {
  id: string;
  action: string;
  entity: string;
  entityId?: string;
  details?: string;
  createdAt: string;
}

export interface DashboardStats {
  todayAppointments: number;
  pendingQuotes: number;
  activeRepairs: number;
  completedRepairs: number;
  unpaidInvoices: number;
  monthlyRevenue: number;
  totalCustomers: number;
  upcomingAppointments: Appointment[];
  recentActivity: ActivityLog[];
}
