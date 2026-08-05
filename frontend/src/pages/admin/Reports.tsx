import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Card } from '../../components/ui';

export default function Reports() {
  const { data: servicesReport } = useQuery({
    queryKey: ['services-report'],
    queryFn: () => api.get<{ service: string; count: number; revenue: number }[]>('/reports/services'),
  });

  const downloadReport = (type: string, format: string, filename: string) => {
    api.download(`/reports/${type}?format=${format}`, filename);
  };

  const reports = [
    {
      title: 'Revenue Report',
      type: 'revenue',
      desc: 'Paid invoices with period totals and average ticket',
      formats: ['pdf', 'excel'] as const,
    },
    {
      title: 'Repairs Report',
      type: 'repairs',
      desc: 'All repair orders, statuses, and pipeline value',
      formats: ['pdf', 'excel'] as const,
    },
    {
      title: 'Customers Report',
      type: 'customers',
      desc: 'Customer list with vehicles, repairs, invoices, and lifetime value',
      formats: ['pdf', 'excel'] as const,
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold">Reports</h1>
      <p className="text-gray">Generate polished PDF and Excel exports for the shop</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {reports.map(report => (
          <Card key={report.type}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold">{report.title}</h3>
                <p className="mt-1 text-sm text-gray">{report.desc}</p>
              </div>
              <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                <FileText className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {report.formats.includes('pdf') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadReport(report.type, 'pdf', `${report.type}-report.pdf`)}
                >
                  <Download className="h-4 w-4" /> PDF
                </Button>
              )}
              {report.formats.includes('excel') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadReport(report.type, 'excel', `${report.type}-report.xlsx`)}
                >
                  <FileSpreadsheet className="h-4 w-4" /> Excel
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-8">
        <h3 className="mb-4 font-bold">Service Activity</h3>
        {!servicesReport?.length ? (
          <p className="py-6 text-center text-gray">No repair data yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b">
                <tr>
                  <th className="p-2">Service</th>
                  <th className="p-2">Repairs</th>
                  <th className="p-2">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {servicesReport.map(s => (
                  <tr key={s.service} className="border-b">
                    <td className="p-2 font-medium">{s.service}</td>
                    <td className="p-2">{s.count}</td>
                    <td className="p-2">${s.revenue.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
