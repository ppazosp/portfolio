import { getCollection } from 'astro:content';

export const site = {
  name: 'Pablo Pazos',
  description:
    'Engineer from Galicia, Spain, chasing the 0→1. Writing and projects on AI agents: harnesses, sandboxes, durable state.',
  socials: [
    { label: 'GitHub', icon: 'github', href: 'https://github.com/ppazosp' },
    { label: 'X', icon: 'x', href: 'https://x.com/ppazosp' },
    { label: 'LinkedIn', icon: 'linkedin', href: 'https://www.linkedin.com/in/pablo-pazos-parada' },
  ] as const,
};

// TODO(pablo): confirm Omnia role + start year and the OSIX end year.
export const work = [
  { org: 'Omnia', logo: '/logos/omnia.png', href: 'https://useomnia.com', role: 'Engineer', years: '2026 – now' },
  { org: 'OSIX Tech', logo: '/logos/osix.png', href: 'https://osix.tech', role: 'CTO & co-founder', years: '2025 – 2026' },
];

export async function writing() {
  return (await getCollection('writing', (e) => !e.data.draft)).sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );
}

export async function projects() {
  return (await getCollection('projects', (p) => !p.data.draft)).sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );
}

export const formatDate = (d: Date, opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }) =>
  d.toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });

export const readingTime = (body = '') => Math.max(1, Math.round(body.split(/\s+/).length / 230));
