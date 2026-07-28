import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import { FadeIn } from '../../components/ui/Motion';
import { getServiceImage } from '../../lib/serviceImages';
import type { Service } from '../../types';

export default function ServicesPage() {
  const { data: services, isLoading } = useQuery({
    queryKey: ['services'],
    queryFn: () => api.get<Service[]>('/services'),
  });

  return (
    <div className="py-12">
      <div className="mx-auto max-w-7xl px-4">
        <FadeIn>
          <div className="text-center">
            <h1 className="section-title">Our Services</h1>
            <p className="section-subtitle">Professional automotive care — request a free quote for pricing</p>
          </div>
        </FadeIn>

        {isLoading ? (
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse rounded-xl bg-gray-200 h-80" />
            ))}
          </div>
        ) : (
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {services?.map((service, i) => (
              <FadeIn key={service.id} delay={i * 0.05}>
                <div className="card overflow-hidden p-0">
                  <img
                    src={getServiceImage(service.slug)}
                    alt={service.name}
                    className="h-48 w-full object-cover"
                    loading="lazy"
                  />
                  <div className="p-6">
                    <h3 className="text-xl font-bold">{service.name}</h3>
                    <p className="mt-2 text-sm text-gray">{service.description}</p>
                    <div className="mt-4 flex items-center gap-4 text-sm">
                      <span className="flex items-center gap-1 text-gray">
                        <Clock className="h-4 w-4" /> ~{service.estimatedDuration} min
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link to="/quote" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                        Request Quote <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link to="/booking" className="inline-flex items-center gap-1 text-sm font-semibold text-dark hover:underline">
                        Book Now
                      </Link>
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
