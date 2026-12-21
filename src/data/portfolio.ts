import data from './portfolio.json';

export interface PortfolioEntry {
  id: string;
  title: string;
  organization?: string;
  location?: string;
  date?: string;
  summary: string;
  details?: string[];
  role?: string;
  techStack?: string[];
  links?: { label: string; href: string }[];
  hideIcon?: boolean;
  model?: 'housing' | 'robot' | 'memo';
}

export interface PortfolioSection {
  id: string;
  title: string;
  entries: PortfolioEntry[];
}

export const { profile, portfolioFacts, contacts, honors, toolkit } = data;
export const sections: PortfolioSection[] = [
  { id: 'education', title: 'Education', entries: data.education },
  { id: 'experience', title: 'Experience', entries: data.experience },
  { id: 'projects', title: 'Projects', entries: data.projects },
];

export function metadataFor(entry: PortfolioEntry) {
  return [entry.role, entry.organization].filter(Boolean).join(' · ');
}

export function formatPortfolioDate(date: string) {
  return date.replace(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b\.?(?=\s+\d{4}\b)/gi,
    (_, month: string) => month.slice(0, 3).toUpperCase());
}
