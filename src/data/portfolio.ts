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
