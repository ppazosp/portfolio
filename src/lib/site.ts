import { getCollection } from 'astro:content';

export const site = {
  name: 'Pablo Pazos',
  title: 'Pablo Pazos',
  description:
    'Engineer from Galicia, Spain. I build the unglamorous parts of AI agents: harnesses, sandboxes, durable state. Essays and projects.',
  links: [
    { label: 'GitHub', href: 'https://github.com/ppazosp' },
    { label: 'X', href: 'https://x.com/ppazosp' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/pablo-pazos-parada' },
    { label: 'Email', href: 'mailto:pablopazosp3@gmail.com' },
  ],
};

// TODO(pablo): confirm Omnia role + start date and the OSIX end date.
export const experience = [
  { org: 'Omnia', href: 'https://useomnia.com', role: 'Engineer', years: '2026 – now' },
  { org: 'OSIX Tech', href: 'https://osix.tech', role: 'CTO & co-founder', years: '2025 – 2026' },
  { org: 'Freelance', role: 'Built a padel court booking app, 150+ users', years: '2023 – 2024' },
  { org: 'USC', role: 'B.Sc. Computer Engineering', years: '2022 – 2026' },
];

export async function essays() {
  return (await getCollection('essays', (e) => !e.data.draft)).sort(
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
