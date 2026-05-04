/**
 * Claude AI helpers — email generation, reply analysis, follow-up drafting.
 */

import Anthropic from "@anthropic-ai/sdk";
import type { Application, ReplyClassification } from "@/types/crm";

// ─── Factory ───────────────────────────────────────────────────────────────

function client(apiKey: string) {
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}

// ─── Outreach Email Generation ─────────────────────────────────────────────

export async function generateOutreachEmail(opts: {
  apiKey: string;
  resumeText: string;
  company: string;
  role: string;
  contactName: string;
  jobDescription?: string;
}): Promise<string> {
  const ai = client(opts.apiKey);

  const prompt = `You are an expert job application writer. Write a concise, compelling cold outreach email.

RESUME SUMMARY:
${opts.resumeText.slice(0, 3000)}

TARGET:
- Company: ${opts.company}
- Role: ${opts.role}
- Contact: ${opts.contactName}
${opts.jobDescription ? `- Job Description: ${opts.jobDescription.slice(0, 1000)}` : ""}

REQUIREMENTS:
- 150–200 words max
- Subject line included (prefix with "Subject: ")
- Personalized to the company/role
- Professional but warm tone
- End with a clear CTA (quick call or reply)
- No generic filler phrases

Write ONLY the email (subject + body). No commentary.`;

  const msg = await ai.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 600,
    messages: [{ role: "user", content: prompt }],
  });

  return (msg.content[0] as { text: string }).text.trim();
}

// ─── Reply Analysis ────────────────────────────────────────────────────────

export async function analyzeReply(opts: {
  apiKey: string;
  replyContent: string;
  company: string;
  role: string;
}): Promise<{
  classification: ReplyClassification;
  reasoning: string;
  suggestedAction: string;
}> {
  const ai = client(opts.apiKey);

  const prompt = `You are a job-search CRM assistant. Analyze this reply email and classify it.

CONTEXT: Application to ${opts.company} for ${opts.role}

REPLY:
"""
${opts.replyContent}
"""

Respond in STRICT JSON (no markdown):
{
  "classification": "positive" | "neutral" | "rejection",
  "reasoning": "1–2 sentence explanation",
  "suggestedAction": "specific next step for the applicant"
}

Classification guide:
- positive: interest, interview request, next steps, request for more info
- neutral: auto-acknowledgment, vague "we'll be in touch", no clear signal
- rejection: explicit decline, "not a fit", "moving forward with others"`;

  const msg = await ai.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 300,
    messages: [{ role: "user", content: prompt }],
  });

  const text = (msg.content[0] as { text: string }).text.trim();
  try {
    return JSON.parse(text);
  } catch {
    // Fallback parse
    const cls = text.includes("positive")
      ? "positive"
      : text.includes("rejection") || text.includes("reject")
      ? "rejection"
      : "neutral";
    return {
      classification: cls as ReplyClassification,
      reasoning: "Auto-classified based on content.",
      suggestedAction: "Review the reply and decide next steps.",
    };
  }
}

// ─── Follow-up Email Generation ────────────────────────────────────────────

export async function generateFollowUpEmail(opts: {
  apiKey: string;
  application: Application;
}): Promise<string> {
  const ai = client(opts.apiKey);
  const { application: app } = opts;

  const followUpNum = app.followUpCount + 1;
  const daysSince = app.lastContacted
    ? Math.round(
        (Date.now() - new Date(app.lastContacted).getTime()) /
          (1000 * 60 * 60 * 24)
      )
    : 7;

  const prompt = `You are an expert job-search assistant. Write follow-up #${followUpNum} for a job application.

ORIGINAL EMAIL:
"""
${app.emailContent.slice(0, 800)}
"""

CONTEXT:
- Company: ${app.company}
- Role: ${app.role}
- Contact: ${app.contactName}
- Days since last contact: ${daysSince}
- Follow-up number: ${followUpNum} of 2

REQUIREMENTS:
- 80–120 words STRICT
- Subject line (prefix "Subject: ")
- Reference the previous email naturally
- Add brief value (enthusiasm, new insight, or reminder of fit)
- Polite, not pushy, respectful of their time
- Clear but gentle CTA

Write ONLY the follow-up email. No commentary.`;

  const msg = await ai.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 400,
    messages: [{ role: "user", content: prompt }],
  });

  return (msg.content[0] as { text: string }).text.trim();
}

// ─── Job Search ────────────────────────────────────────────────────────────

export async function findJobLeads(opts: {
  apiKey: string;
  resumeText: string;
  tavilyKey?: string;
}): Promise<
  Array<{
    company: string;
    role: string;
    contactName: string;
    email: string;
    reason: string;
  }>
> {
  const ai = client(opts.apiKey);

  const prompt = `You are a job-search research assistant. Based on this resume, suggest 6 realistic job leads.

RESUME:
${opts.resumeText.slice(0, 2000)}

Return a JSON array of 6 objects:
[
  {
    "company": "Company Name",
    "role": "Specific Role Title",
    "contactName": "Hiring Manager Name (realistic)",
    "email": "realistic@company.com",
    "reason": "1 sentence why this is a good fit"
  }
]

Rules:
- Use real, well-known companies relevant to the resume skills
- Roles must match the resume's experience level
- Emails follow company format (e.g. first.last@company.com)
- Return ONLY the JSON array, no markdown, no commentary`;

  const msg = await ai.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  });

  const text = (msg.content[0] as { text: string }).text.trim();
  try {
    const clean = text.replace(/```json|```/g, "").trim();
    return JSON.parse(clean);
  } catch {
    return [];
  }
}
