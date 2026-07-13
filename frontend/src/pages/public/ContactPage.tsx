import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Phone, Mail, MapPin, Clock, CheckCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Input, Textarea } from '../../components/ui';
import { FadeIn } from '../../components/ui/Motion';

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Valid email required'),
  phone: z.string().optional(),
  subject: z.string().optional(),
  message: z.string().min(10, 'Message must be at least 10 characters'),
});

type FormData = z.infer<typeof schema>;

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    await api.post('/contact', data);
    setSubmitted(true);
  };

  return (
    <div className="py-12">
      <div className="mx-auto max-w-7xl px-4">
        <FadeIn>
          <div className="text-center">
            <h1 className="section-title">Contact Us</h1>
            <p className="section-subtitle">We'd love to hear from you</p>
          </div>
        </FadeIn>

        <div className="mt-12 grid gap-12 lg:grid-cols-2">
          <FadeIn>
            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Phone className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold">Phone</h3>
                  <p className="text-gray">(555) 123-4567</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Mail className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold">Email</h3>
                  <p className="text-gray">info@autorepair.com</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold">Address</h3>
                  <p className="text-gray">123 Auto Drive, Springfield, CA 90210</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Clock className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold">Business Hours</h3>
                  <p className="text-gray">Mon-Fri: 7:30 AM - 6:00 PM</p>
                  <p className="text-gray">Sat: 8:00 AM - 4:00 PM</p>
                  <p className="text-gray">Sun: Closed</p>
                </div>
              </div>
            </div>

            <iframe
              title="Location"
              className="mt-8 h-64 w-full rounded-xl shadow-lg"
              loading="lazy"
              src="https://maps.google.com/maps?q=123+Auto+Drive+Springfield+CA&t=&z=13&ie=UTF8&iwloc=&output=embed"
            />
          </FadeIn>

          <FadeIn delay={0.2}>
            {submitted ? (
              <div className="flex h-full items-center justify-center">
                <div className="text-center">
                  <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
                  <h2 className="mt-4 text-2xl font-bold">Message Sent!</h2>
                  <p className="mt-2 text-gray">We'll get back to you soon.</p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4">
                <Input label="Name" {...register('name')} error={errors.name?.message} />
                <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
                <Input label="Phone" {...register('phone')} />
                <Input label="Subject" {...register('subject')} />
                <Textarea label="Message" {...register('message')} error={errors.message?.message} />
                <Button type="submit" loading={isSubmitting} className="w-full">Send Message</Button>
              </form>
            )}
          </FadeIn>
        </div>
      </div>
    </div>
  );
}
