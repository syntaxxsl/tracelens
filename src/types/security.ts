export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type FindingCategory =
  | 'Secrets'
  | 'CORS'
  | 'Transport'
  | 'Security headers'
  | 'Cookies'
  | 'Information disclosure';

export type SecurityRuleId =
  | 'exposed-secret'
  | 'cors-misconfig'
  | 'unencrypted-sensitive'
  | 'missing-security-headers'
  | 'insecure-cookie'
  | 'info-disclosure';

export interface SecurityFinding {
  id: string;
  entryId: string;
  ruleId: SecurityRuleId;
  title: string;
  severity: Severity;
  category: FindingCategory;
  evidence: string;
  remediation: string;
}

export type SeverityCounts = Record<Severity, number>;

export interface SecurityAnalysis {
  /** Sorted by severity (critical first), then by request order. */
  findings: SecurityFinding[];
  score: number;
  counts: SeverityCounts;
  totalFindings: number;
  affectedRequestCount: number;
}

export interface EntryFindingSummary {
  count: number;
  highestSeverity: Severity;
}

export type WorkspaceView = 'requests' | 'audit' | 'waterfall';
