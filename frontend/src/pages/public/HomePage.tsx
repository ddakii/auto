import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Shield, Clock, Award, Star, Wrench } from 'lucide-react';
import { api } from '../../lib/api';
import { FadeIn } from '../../components/ui/Motion';
import type { Service } from '../../types';

const testimonials = [
  { name: 'Michael R.', text: 'Best auto shop in town! Fixed my transmission issue quickly and at a fair price.', rating: 5 },
  { name: 'Sarah L.', text: 'Professional team, transparent pricing, and excellent customer service every time.', rating: 5 },
  { name: 'David K.', text: 'They diagnosed an electrical issue other shops couldn\'t find. Highly recommend!', rating: 5 },
  { name: 'Jennifer M.', text: 'Fast oil changes and they always do a thorough inspection. Trust them with all my vehicles.', rating: 5 },
];

const galleryImages = [
  '/images/hero.jpg',
  '/images/mechanics.jpg',
  '/images/diagnostics.jpg',
  '/images/scanner.jpg',
  '/images/hero.jpg',
  '/images/mechanics.jpg',
];

export default function HomePage() {
  const { data: services } = useQuery({
    queryKey: ['services'],
    queryFn: () => api.get<Service[]>('/services'),
  });

  return (
    <>
      {/* Hero */}
      <section className="relative flex min-h-[85vh] items-center">
        <div className="absolute inset-0">
          <img src="/images/hero.jpg" alt="Auto repair shop" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/60 to-black/40" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 py-20">
          <FadeIn>
            <h1 className="max-w-2xl text-4xl font-extrabold leading-tight text-white md:text-6xl">
              Expert Auto Repair You Can <span className="text-primary">Trust</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg text-gray-300">
              Premium automotive services with certified technicians and state-of-the-art equipment. Request a free quote anytime.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link to="/booking" className="btn-primary">
                Book Appointment <ArrowRight className="h-5 w-5" />
              </Link>
              <Link to="/quote" className="btn-secondary">Get Free Quote</Link>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Intro */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <FadeIn>
              <img src="/images/mechanics.jpg" alt="Our team" className="rounded-2xl shadow-2xl" loading="lazy" />
            </FadeIn>
            <FadeIn delay={0.2}>
              <h2 className="section-title">Your Trusted Automotive Partner</h2>
              <p className="section-subtitle">
                For over 20 years, AutoRepair Pro has been delivering exceptional automotive services to our community.
              </p>
              <p className="mt-4 text-gray">
                Our ASE-certified technicians use the latest diagnostic equipment to ensure your vehicle receives the best care possible. From routine maintenance to complex repairs, we treat every vehicle as if it were our own.
              </p>
              <Link to="/services" className="btn-primary mt-6 inline-flex">
                View All Services <ArrowRight className="h-4 w-4" />
              </Link>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Featured Services */}
      <section className="bg-light py-20">
        <div className="mx-auto max-w-7xl px-4">
          <FadeIn>
            <div className="text-center">
              <h2 className="section-title">Our Services</h2>
              <p className="section-subtitle">Comprehensive automotive care for every need</p>
            </div>
          </FadeIn>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services?.slice(0, 6).map((service, i) => (
              <FadeIn key={service.id} delay={i * 0.1}>
                <div className="card group cursor-pointer">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                    <Wrench className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold">{service.name}</h3>
                  <p className="mt-2 text-sm text-gray line-clamp-2">{service.description}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <Link to="/quote" className="text-sm font-semibold text-primary hover:underline">Request Quote</Link>
                    <span className="text-sm text-gray">~{service.estimatedDuration} min</span>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link to="/services" className="btn-outline">View All Services</Link>
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4">
          <FadeIn>
            <div className="text-center">
              <h2 className="section-title">Why Choose Us</h2>
              <p className="section-subtitle">The AutoRepair Pro difference</p>
            </div>
          </FadeIn>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Shield, title: 'Certified Experts', desc: 'ASE-certified technicians with years of experience' },
              { icon: Clock, title: 'Fast Turnaround', desc: 'Most repairs completed same-day or next-day' },
              { icon: Award, title: 'Quality Guarantee', desc: '12-month/12,000-mile warranty on all repairs' },
              { icon: Star, title: '5-Star Service', desc: 'Rated #1 auto shop by our community' },
            ].map((item, i) => (
              <FadeIn key={item.title} delay={i * 0.1}>
                <div className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <item.icon className="h-8 w-8" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{item.title}</h3>
                  <p className="mt-2 text-sm text-gray">{item.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-dark py-20 text-white">
        <div className="mx-auto max-w-7xl px-4">
          <FadeIn>
            <div className="text-center">
              <h2 className="text-3xl font-bold md:text-4xl">What Our Customers Say</h2>
            </div>
          </FadeIn>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {testimonials.map((t, i) => (
              <FadeIn key={t.name} delay={i * 0.1}>
                <div className="rounded-xl bg-dark-gray p-6">
                  <div className="flex gap-1 text-primary">
                    {Array.from({ length: t.rating }).map((_, j) => (
                      <Star key={j} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-gray-300">"{t.text}"</p>
                  <p className="mt-4 font-semibold">{t.name}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Gallery */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4">
          <FadeIn>
            <div className="text-center">
              <h2 className="section-title">Recent Work</h2>
              <p className="section-subtitle">See our team in action</p>
            </div>
          </FadeIn>
          <div className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-3">
            {galleryImages.map((img, i) => (
              <FadeIn key={i} delay={i * 0.05}>
                <img src={img} alt={`Work ${i + 1}`} className="aspect-video w-full rounded-xl object-cover shadow-lg" loading="lazy" />
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Contact / Map */}
      <section className="bg-light py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-8 lg:grid-cols-2">
            <FadeIn>
              <h2 className="section-title">Visit Us</h2>
              <p className="section-subtitle">Conveniently located in Springfield</p>
              <div className="mt-6 space-y-3 text-gray">
                <p><strong className="text-dark">Address:</strong> 123 Auto Drive, Springfield, CA 90210</p>
                <p><strong className="text-dark">Phone:</strong> (555) 123-4567</p>
                <p><strong className="text-dark">Email:</strong> info@autorepair.com</p>
                <p><strong className="text-dark">Hours:</strong> Mon-Fri 7:30AM-6PM, Sat 8AM-4PM</p>
              </div>
              <Link to="/contact" className="btn-primary mt-6 inline-flex">Contact Us</Link>
            </FadeIn>
            <FadeIn delay={0.2}>
              <iframe
                title="Google Maps"
                className="h-80 w-full rounded-xl shadow-lg"
                loading="lazy"
                src="https://maps.google.com/maps?q=123+Auto+Drive+Springfield+CA&t=&z=13&ie=UTF8&iwloc=&output=embed"
              />
            </FadeIn>
          </div>
        </div>
      </section>
    </>
  );
}
