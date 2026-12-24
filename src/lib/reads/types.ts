export interface Read {
  id: string;
  kind: 'book' | 'paper' | 'page' | 'film' | 'video' | 'audio' | 'laptop';
  title: string;
  subtitle?: string;
  by: string;
  year?: number;
  url?: string;
  essay?: { title: string; href: string };
  note?: string;
  quote?: string;
  quoteBy?: string;
  pages?: number;
  binding: 'hardcover' | 'paperback';
  size?: [number, number, number];
  /** How much it has been used: 0 is new, 1 is read to pieces. */
  wear: number;
  finish: 'matte' | 'gloss';
  color: string;
  ink: string;
  front?: string;
  spine?: string;
  icon?: string;
}
