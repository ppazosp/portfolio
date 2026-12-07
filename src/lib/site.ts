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

// Start dates inferred from git history; TODO(pablo): confirm.
export const work = [
  { org: 'Omnia', logo: '/logos/omnia.png', href: 'https://useomnia.com', role: 'Engineer', kind: 'full time', from: '2026-06' },
  { org: 'OSIX Tech', logo: '/logos/osix.png', href: 'https://osix.tech', role: 'CTO & co-founder', kind: 'co-founder', from: '2025-06', to: '2026-06' },
];

/** "7 mo", "1 yr", "1 yr 3 mo" between two YYYY-MM months (to defaults to now). */
export function duration(from: string, to?: string) {
  const [fy, fm] = from.split('-').map(Number);
  const end = to ? to.split('-').map(Number) : [new Date().getUTCFullYear(), new Date().getUTCMonth() + 1];
  const months = Math.max(1, (end[0] - fy) * 12 + (end[1] - fm));
  const y = Math.floor(months / 12), m = months % 12;
  return [y && `${y} yr`, m && `${m} mo`].filter(Boolean).join(' ');
}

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
