import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2, Upload, FileText } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Input, Textarea, Select, Card } from '../../components/ui';
import { Skeleton } from '../../components/ui/Motion';
import { calculateTotals, fileUrl, money } from '../../lib/totals';
import type { RepairOrder } from '../../types';

const statuses = [
  'PENDING',
  'SCHEDULED',
  'VEHICLE_ARRIVED',
  'DIAGNOSING',
  'WAITING_FOR_PARTS',
  'IN_PROGRESS',
  'COMPLETED',
  'DELIVERED',
  'CANCELLED',
];

export default function RepairDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');

  const { data: order, isLoading } = useQuery({
    queryKey: ['repair', id],
    queryFn: () => api.get<RepairOrder>(`/repairs/${id}`),
    enabled: !!id,
  });

  const [status, setStatus] = useState('PENDING');
  const [customerComplaint, setCustomerComplaint] = useState('');
  const [technicianNotes, setTechnicianNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [mileage, setMileage] = useState('');
  const [laborItems, setLaborItems] = useState([{ description: '', hours: 1, rate: 85 }]);
  const [partItems, setPartItems] = useState([{ name: '', quantity: 1, unitPrice: 0 }]);
  const [shopSupplies, setShopSupplies] = useState(0);
  const [diagnosticFee, setDiagnosticFee] = useState(0);
  const [environmentalFee, setEnvironmentalFee] = useState(0);
  const [otherCharges, setOtherCharges] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [taxRate, setTaxRate] = useState(0.08);

  useEffect(() => {
    if (!order) return;
    setStatus(order.status);
    setCustomerComplaint(order.customerComplaint || '');
    setTechnicianNotes(order.technicianNotes || '');
    setInternalNotes(order.internalNotes || '');
    setMileage(order.vehicle?.mileage != null ? String(order.vehicle.mileage) : '');
    setLaborItems(order.laborItems?.length
      ? order.laborItems.map(i => ({ description: i.description, hours: i.hours, rate: i.rate }))
      : [{ description: '', hours: 1, rate: 85 }]);
    setPartItems(order.partItems?.length
      ? order.partItems.map(i => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice }))
      : [{ name: '', quantity: 1, unitPrice: 0 }]);
    setShopSupplies(order.shopSupplies || 0);
    setDiagnosticFee(order.diagnosticFee || 0);
    setEnvironmentalFee(order.environmentalFee || 0);
    setOtherCharges(order.otherCharges || 0);
    setDiscountAmount(order.discountAmount || 0);
    setDiscountPercent(order.discountPercent || 0);
    setTaxRate(order.taxRate ?? 0.08);
  }, [order]);

  const totals = useMemo(() => calculateTotals({
    laborItems,
    partItems,
    shopSupplies,
    diagnosticFee,
    environmentalFee,
    otherCharges,
    discountAmount,
    discountPercent,
    taxRate,
  }), [laborItems, partItems, shopSupplies, diagnosticFee, environmentalFee, otherCharges, discountAmount, discountPercent, taxRate]);

  const save = useMutation({
    mutationFn: () => {
      const formData = new FormData();
      formData.append('status', status);
      formData.append('customerComplaint', customerComplaint);
      formData.append('technicianNotes', technicianNotes);
      formData.append('internalNotes', internalNotes);
      formData.append('mileage', mileage);
      formData.append('shopSupplies', String(shopSupplies));
      formData.append('diagnosticFee', String(diagnosticFee));
      formData.append('environmentalFee', String(environmentalFee));
      formData.append('otherCharges', String(otherCharges));
      formData.append('discountAmount', String(discountAmount));
      formData.append('discountPercent', String(discountPercent));
      formData.append('taxRate', String(taxRate));
      formData.append('laborItems', JSON.stringify(laborItems.filter(i => i.description.trim())));
      formData.append('partItems', JSON.stringify(partItems.filter(i => i.name.trim())));
      return api.put<RepairOrder>(`/repairs/${id}`, formData);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['repair', id], data);
      queryClient.invalidateQueries({ queryKey: ['repairs'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setMessage('Repair order saved');
    },
  });

  const uploadFiles = useMutation({
    mutationFn: ({ field, files }: { field: 'beforePhotos' | 'afterPhotos' | 'documents'; files: FileList }) => {
      const formData = new FormData();
      Array.from(files).forEach(f => formData.append(field, f));
      return api.put<RepairOrder>(`/repairs/${id}`, formData);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['repair', id], data);
      setMessage('Files uploaded');
    },
  });

  const generateInvoice = useMutation({
    mutationFn: () => api.post<{ id: string; invoiceNumber: string }>(`/repairs/${id}/generate-invoice`, {}),
    onSuccess: (invoice) => {
      queryClient.invalidateQueries({ queryKey: ['repair', id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setMessage(`Invoice ${invoice.invoiceNumber} created`);
      navigate(`/admin/invoices/${invoice.id}`);
    },
  });

  if (isLoading || !order) {
    return <Skeleton className="h-96" />;
  }

  const canInvoice = (status === 'COMPLETED' || status === 'DELIVERED') && !order.invoice;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/repairs" className="mb-2 inline-flex items-center gap-1 text-sm text-gray hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Back to Repair Orders
          </Link>
          <h1 className="text-2xl font-bold">{order.orderNumber}</h1>
          <p className="text-gray">Repair workspace</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => save.mutate()} loading={save.isPending}>Save Changes</Button>
          {canInvoice && (
            <Button size="lg" onClick={() => generateInvoice.mutate()} loading={generateInvoice.isPending}>
              <FileText className="h-5 w-5" /> Generate Invoice
            </Button>
          )}
          {order.invoice && (
            <Button variant="outline" onClick={() => navigate(`/admin/invoices/${order.invoice!.id}`)}>
              View {order.invoice.invoiceNumber}
            </Button>
          )}
        </div>
      </div>

      {message && <p className="text-sm text-green-600">{message}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">Customer Information</h2>
          <div className="space-y-1 text-sm">
            <p><strong>Name:</strong> {order.customer?.firstName} {order.customer?.lastName}</p>
            <p><strong>Phone:</strong> {order.customer?.phone}</p>
            <p><strong>Email:</strong> {order.customer?.email}</p>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Vehicle Information</h2>
          <div className="space-y-1 text-sm">
            <p><strong>Vehicle:</strong> {order.vehicle?.year} {order.vehicle?.make} {order.vehicle?.model}</p>
            <p><strong>VIN:</strong> {order.vehicle?.vin || '-'}</p>
            <p><strong>License Plate:</strong> {order.vehicle?.licensePlate || '-'}</p>
            <Input label="Mileage" type="number" value={mileage} onChange={e => setMileage(e.target.value)} />
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 font-bold">Repair Information</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <Select
            label="Status"
            options={statuses.map(s => ({ value: s, label: s.replace(/_/g, ' ') }))}
            value={status}
            onChange={e => setStatus(e.target.value)}
          />
          <div className="text-sm text-gray self-end">
            {order.appointment && <p>From appointment {order.appointment.appointmentNumber}</p>}
            {order.quoteRequest && <p>From quote {order.quoteRequest.quoteNumber}</p>}
          </div>
          <Textarea label="Customer Complaint" value={customerComplaint} onChange={e => setCustomerComplaint(e.target.value)} />
          <Textarea label="Technician Notes" value={technicianNotes} onChange={e => setTechnicianNotes(e.target.value)} />
          <Textarea className="lg:col-span-2" label="Internal Notes" value={internalNotes} onChange={e => setInternalNotes(e.target.value)} />
        </div>
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Labor</h2>
          <Button size="sm" variant="outline" onClick={() => setLaborItems([...laborItems, { description: '', hours: 1, rate: 85 }])}>
            <Plus className="h-4 w-4" /> Add Labor
          </Button>
        </div>
        <div className="space-y-3">
          {laborItems.map((item, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <Input placeholder="Job description" value={item.description} onChange={e => {
                  const next = [...laborItems];
                  next[index] = { ...item, description: e.target.value };
                  setLaborItems(next);
                }} />
              </div>
              <div className="sm:col-span-2">
                <Input type="number" step="0.1" placeholder="Hours" value={item.hours} onChange={e => {
                  const next = [...laborItems];
                  next[index] = { ...item, hours: Number(e.target.value) };
                  setLaborItems(next);
                }} />
              </div>
              <div className="sm:col-span-2">
                <Input type="number" step="0.01" placeholder="Rate" value={item.rate} onChange={e => {
                  const next = [...laborItems];
                  next[index] = { ...item, rate: Number(e.target.value) };
                  setLaborItems(next);
                }} />
              </div>
              <div className="flex items-center justify-between gap-2 sm:col-span-3">
                <span className="font-semibold">{money(totals.laborItems[index]?.total)}</span>
                <button type="button" className="text-red-500" onClick={() => setLaborItems(laborItems.filter((_, i) => i !== index))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-right font-bold">Labor Total: {money(totals.laborTotal)}</p>
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Parts</h2>
          <Button size="sm" variant="outline" onClick={() => setPartItems([...partItems, { name: '', quantity: 1, unitPrice: 0 }])}>
            <Plus className="h-4 w-4" /> Add Part
          </Button>
        </div>
        <div className="space-y-3">
          {partItems.map((item, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <Input placeholder="Part name" value={item.name} onChange={e => {
                  const next = [...partItems];
                  next[index] = { ...item, name: e.target.value };
                  setPartItems(next);
                }} />
              </div>
              <div className="sm:col-span-2">
                <Input type="number" step="1" placeholder="Qty" value={item.quantity} onChange={e => {
                  const next = [...partItems];
                  next[index] = { ...item, quantity: Number(e.target.value) };
                  setPartItems(next);
                }} />
              </div>
              <div className="sm:col-span-2">
                <Input type="number" step="0.01" placeholder="Unit price" value={item.unitPrice} onChange={e => {
                  const next = [...partItems];
                  next[index] = { ...item, unitPrice: Number(e.target.value) };
                  setPartItems(next);
                }} />
              </div>
              <div className="flex items-center justify-between gap-2 sm:col-span-3">
                <span className="font-semibold">{money(totals.partItems[index]?.total)}</span>
                <button type="button" className="text-red-500" onClick={() => setPartItems(partItems.filter((_, i) => i !== index))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-right font-bold">Parts Total: {money(totals.partsTotal)}</p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">Extra Charges</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Shop Supplies" type="number" step="0.01" value={shopSupplies} onChange={e => setShopSupplies(Number(e.target.value))} />
            <Input label="Diagnostic Fee" type="number" step="0.01" value={diagnosticFee} onChange={e => setDiagnosticFee(Number(e.target.value))} />
            <Input label="Environmental Fee" type="number" step="0.01" value={environmentalFee} onChange={e => setEnvironmentalFee(Number(e.target.value))} />
            <Input label="Other Charges" type="number" step="0.01" value={otherCharges} onChange={e => setOtherCharges(Number(e.target.value))} />
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Discount & Tax</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Discount ($)" type="number" step="0.01" value={discountAmount} onChange={e => setDiscountAmount(Number(e.target.value))} />
            <Input label="Discount (%)" type="number" step="0.1" value={discountPercent} onChange={e => setDiscountPercent(Number(e.target.value))} />
            <Input label="Tax Rate (e.g. 0.08)" type="number" step="0.001" value={taxRate} onChange={e => setTaxRate(Number(e.target.value))} />
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 font-bold">Totals</h2>
        <div className="ml-auto max-w-sm space-y-1 text-sm">
          <div className="flex justify-between"><span>Labor Total</span><span>{money(totals.laborTotal)}</span></div>
          <div className="flex justify-between"><span>Parts Total</span><span>{money(totals.partsTotal)}</span></div>
          <div className="flex justify-between"><span>Extra Charges</span><span>{money(totals.feesTotal)}</span></div>
          <div className="flex justify-between text-red-600"><span>Discount</span><span>-{money(totals.discountTotal)}</span></div>
          <div className="flex justify-between"><span>Tax</span><span>{money(totals.taxAmount)}</span></div>
          <div className="flex justify-between border-t pt-2 text-lg font-bold text-primary">
            <span>Grand Total</span><span>{money(totals.grandTotal)}</span>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {([
          ['beforePhotos', 'Before Photos', order.beforePhotos],
          ['afterPhotos', 'After Photos', order.afterPhotos],
          ['documents', 'Documents / PDFs', order.documents],
        ] as const).map(([field, label, files]) => (
          <Card key={field}>
            <h2 className="mb-3 font-bold">{label}</h2>
            <div className="mb-3 flex flex-wrap gap-2">
              {(files || []).map((file, i) => (
                file.match(/\.(png|jpe?g|gif|webp)$/i)
                  ? <img key={i} src={fileUrl(file)} alt="" className="h-16 w-16 rounded object-cover" />
                  : <a key={i} href={fileUrl(file)} target="_blank" rel="noreferrer" className="text-sm text-primary underline">File {i + 1}</a>
              ))}
              {!files?.length && <span className="text-sm text-gray">None</span>}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-primary hover:underline">
              <Upload className="h-4 w-4" /> Upload
              <input
                type="file"
                multiple
                className="hidden"
                accept={field === 'documents' ? 'image/*,.pdf,.doc,.docx' : 'image/*'}
                onChange={e => {
                  if (e.target.files?.length) uploadFiles.mutate({ field, files: e.target.files });
                }}
              />
            </label>
          </Card>
        ))}
      </div>

      {canInvoice && (
        <Card className="border-2 border-primary bg-primary/5 text-center">
          <h2 className="text-xl font-bold">Repair Completed</h2>
          <p className="mt-1 text-gray">Generate an invoice from this repair order — no retyping needed.</p>
          <Button className="mt-4" size="lg" onClick={() => generateInvoice.mutate()} loading={generateInvoice.isPending}>
            <FileText className="h-5 w-5" /> Generate Invoice
          </Button>
        </Card>
      )}
    </div>
  );
}
