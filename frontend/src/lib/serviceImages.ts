const IMAGES = {
  mechanics: '/images/mechanics.jpg',
  hero: '/images/hero.jpg',
  diagnostics: '/images/diagnostics.jpg',
  scanner: '/images/scanner.jpg',
} as const;

export function getServiceImage(slug: string): string {
  if (slug.includes('brake') || slug.includes('oil')) return IMAGES.mechanics;
  if (slug.includes('engine') || slug.includes('transmission') || slug.includes('clutch') ||
      slug.includes('timing') || slug.includes('exhaust') || slug.includes('muffler') ||
      slug.includes('catalytic') || slug.includes('fuel-pump') || slug.includes('radiator') ||
      slug.includes('water-pump') || slug.includes('suspension') || slug.includes('shock') ||
      slug.includes('steering')) return IMAGES.hero;
  if (slug.includes('diagnostic') || slug.includes('electrical') || slug.includes('check-engine')) {
    return IMAGES.diagnostics;
  }
  if (slug.includes('battery') || slug.includes('alternator') || slug.includes('starter') ||
      slug.includes('tire') || slug.includes('wheel') || slug.includes('alignment') ||
      slug.includes('balancing') || slug.includes('flat-tire')) return IMAGES.scanner;
  if (slug.includes('ac') || slug.includes('cooling') || slug.includes('spark') ||
      slug.includes('fuel-system')) return IMAGES.mechanics;
  return IMAGES.mechanics;
}
