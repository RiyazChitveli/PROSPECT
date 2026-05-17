export interface Lead {
  id: string;
  name: string;
  address: string;
  website: string;
  lat: number;
  lon: number;
  emails: string[];
  audit?: AuditResult;
  draft?: EmailDraft;
  status: 'idle' | 'scraping-emails' | 'auditing' | 'drafting' | 'completed' | 'error';
  error?: string;
}

export interface AuditResult {
  score: number;
  findings: string[];
  gap: string;
  improvementSuggestion: string;
}

export interface EmailDraft {
  subject: string;
  body: string;
  to: string;
}
