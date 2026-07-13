export interface ServiceSeed {
  name: string;
  slug: string;
  description: string;
  estimatedPrice: number;
  estimatedDuration: number;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function service(
  name: string,
  description: string,
  estimatedPrice: number,
  estimatedDuration: number
): ServiceSeed {
  return { name, slug: slugify(name), description, estimatedPrice, estimatedDuration };
}

export const servicesData: ServiceSeed[] = [
  service('Oil Change', 'Complete oil and filter change with multi-point inspection.', 49.99, 30),
  service('Brake Inspection', 'Full brake system inspection including pads, rotors, and fluid.', 39.99, 30),
  service('Brake Pad Replacement', 'Premium brake pad replacement for front or rear axle.', 199.99, 90),
  service('Brake Rotor Replacement', 'Brake rotor replacement and resurfacing as needed.', 299.99, 120),
  service('Engine Diagnostics', 'Advanced computer diagnostics to identify engine performance issues.', 89.99, 60),
  service('Engine Repair', 'Expert engine repair for all makes and models.', 350.0, 240),
  service('Transmission Service', 'Transmission fluid flush and filter replacement.', 149.99, 90),
  service('Transmission Repair', 'Transmission repair, rebuild, and overhaul services.', 450.0, 300),
  service('Clutch Replacement', 'Clutch kit replacement for manual transmission vehicles.', 799.99, 360),
  service('Battery Replacement', 'Battery testing, replacement, and charging system check.', 129.99, 30),
  service('Alternator Replacement', 'Alternator testing and replacement.', 249.99, 90),
  service('Starter Replacement', 'Starter motor testing and replacement.', 279.99, 120),
  service('Suspension Repair', 'Shocks, struts, and suspension component repair.', 275.0, 120),
  service('Shock & Strut Replacement', 'Shock absorber and strut replacement for improved ride quality.', 399.99, 150),
  service('Steering Repair', 'Power steering repair, rack and pinion, and tie rod service.', 225.0, 120),
  service('Wheel Alignment', 'Precision four-wheel alignment for even tire wear.', 89.99, 60),
  service('Wheel Balancing', 'Wheel balancing to eliminate vibration and extend tire life.', 49.99, 45),
  service('Tire Installation', 'New tire mounting and installation.', 79.99, 45),
  service('Tire Rotation', 'Tire rotation with pressure check and tread inspection.', 39.99, 30),
  service('Flat Tire Repair', 'Puncture repair and tire plug/patch service.', 29.99, 30),
  service('AC Service', 'Full air conditioning system inspection and service.', 149.99, 90),
  service('AC Recharge', 'A/C refrigerant recharge and leak check.', 129.99, 60),
  service('Cooling System Repair', 'Coolant flush, hose replacement, and thermostat service.', 199.99, 120),
  service('Radiator Replacement', 'Radiator removal and replacement.', 349.99, 180),
  service('Water Pump Replacement', 'Water pump replacement and coolant system service.', 299.99, 150),
  service('Timing Belt Replacement', 'Timing belt and tensioner replacement.', 449.99, 240),
  service('Timing Chain Service', 'Timing chain inspection, tensioner, and guide replacement.', 599.99, 300),
  service('Spark Plug Replacement', 'Spark plug replacement and ignition system check.', 129.99, 60),
  service('Fuel System Cleaning', 'Fuel injector cleaning and intake system service.', 89.99, 45),
  service('Fuel Pump Replacement', 'Fuel pump diagnosis and replacement.', 399.99, 180),
  service('Exhaust Repair', 'Exhaust pipe, manifold, and gasket repair.', 175.0, 90),
  service('Catalytic Converter Replacement', 'Catalytic converter replacement and emissions testing.', 899.99, 180),
  service('Muffler Replacement', 'Muffler and exhaust component replacement.', 199.99, 60),
  service('Electrical Diagnostics', 'Electrical system diagnostics and wiring troubleshooting.', 89.99, 60),
  service('Check Engine Light Diagnosis', 'OBD-II scan and diagnosis for check engine light codes.', 79.99, 45),
];
