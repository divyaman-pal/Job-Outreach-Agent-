// ─── Core CRM Types ────────────────────────────────────────────────────────

export type ApplicationStatus =
  | "draft"
  | "sent"
  | "replied"
  | "interview"
  | "rejected"
  | "no_response";

export type ReplyClassification = "positive" | "neutral" | "rejection";

export type NextAction =
  | "Send follow-up"
  | "Wait"
  | "Move on"
  | "Prepare for interview"
  | "Schedule follow-up"
  | "Archive";

export interface Application {
  id: string;
  company: string;
  role: string;
  contactName: string;
  email: string;
  status: ApplicationStatus;
  dateApplied: string | null;       // ISO timestamp
  lastContacted: string | null;     // ISO timestamp
  followUpDue: string | null;       // ISO timestamp (+5–7 days from lastContacted)
  followUpCount: number;            // 0 | 1 | 2
  emailContent: string;
  notes: string;
  replyContent?: string;
  replyClassification?: ReplyClassification;
  createdAt: string;                // ISO timestamp
  updatedAt: string;                // ISO timestamp
}

// ─── API Payloads ──────────────────────────────────────────────────────────

export interface CreateApplicationPayload {
  company: string;
  role: string;
  contactName: string;
  email: string;
  emailContent: string;
  notes?: string;
}

export interface UpdateStatusPayload {
  id: string;
  status: ApplicationStatus;
}

export interface LogReplyPayload {
  id: string;
  replyContent: string;
}

export interface GenerateEmailPayload {
  resumeText: string;
  company: string;
  role: string;
  contactName: string;
  jobDescription?: string;
  anthropicKey: string;
}

export interface GenerateFollowUpPayload {
  applicationId: string;
  anthropicKey: string;
}

export interface SendEmailPayload {
  applicationId: string;
  senderEmail: string;
  appPassword: string;
  resumeBase64?: string;
  resumeFilename?: string;
}

export interface AnalyzeReplyPayload {
  applicationId: string;
  replyContent: string;
  anthropicKey: string;
}

// ─── Response Shapes ───────────────────────────────────────────────────────

export interface StatusInsights {
  total: number;
  draft: number;
  sent: number;
  replied: number;
  interview: number;
  rejected: number;
  no_response: number;
  responseRate: number;           // %
  pendingFollowUps: number;
  highPriorityLeads: Application[];
}

export interface FollowUpDecision {
  applicationId: string;
  company: string;
  role: string;
  daysSinceContact: number;
  followUpCount: number;
  recommendation: "send" | "skip" | "max_reached" | "rejected";
  reason: string;
}

export interface CRMDashboardOutput {
  insights: StatusInsights;
  followUpDecisions: FollowUpDecision[];
  suggestedActions: Array<{
    applicationId: string;
    company: string;
    role: string;
    action: NextAction;
    reason: string;
  }>;
}
