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

// Each role runs from its first month to its last, both counted (as LinkedIn
// does). OSIX dates inferred from git history; TODO(pablo): confirm.
export const work = [
  {
    org: 'Omnia', logo: 'omnia' as const, href: 'https://useomnia.com',
    roles: [
      { title: 'Engineer, OCTO', from: '2026-09' },
      { title: 'Associate Engineer, OCTO', from: '2026-05', to: '2026-08' },
    ],
  },
  {
    org: 'OSIX Tech', logo: 'osix' as const, href: 'https://osix.tech',
    roles: [{ title: 'CTO & co‑founder', from: '2025-06', to: '2026-05' }],
  },
];

const nowMonth = () => `${new Date().getUTCFullYear()}-${String(new Date().getUTCMonth() + 1).padStart(2, '0')}`;

/** "4 mo", "1 yr", "1 yr 3 mo" from one YYYY-MM month to another, both included (to defaults to now). */
export function duration(from: string, to = nowMonth()) {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  const months = Math.max(1, (ty - fy) * 12 + (tm - fm) + 1);
  const y = Math.floor(months / 12), m = months % 12;
  return [y && `${y} yr`, m && `${m} mo`].filter(Boolean).join(' ');
}

/** "Sep 2026" from YYYY-MM. */
export const month = (ym: string) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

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

export async function reads() {
  return (await getCollection('reads', (r) => import.meta.env.DEV || !r.data.draft)).sort((a, b) => a.data.order - b.data.order);
}

export const formatDate = (d: Date, opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }) =>
  d.toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });

export const readingTime = (body = '') => Math.max(1, Math.round(body.split(/\s+/).length / 230));
