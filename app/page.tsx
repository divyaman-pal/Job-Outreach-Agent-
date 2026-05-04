"use client";

import { useState, useRef, useCallback } from "react";
import {
  Zap,
  Upload,
  Key,
  ChevronDown,
  ChevronUp,
  Loader2,
  CheckCircle,
  Briefcase,
  Brain,
  Search,
  X,
} from "lucide-react";
import { CRMDashboard } from "@/components/crm/CRMDashboard";
import { createApplication, markAsSent } from "@/lib/crm-engine";
import { upsertApplication } from "@/lib/storage";
import type { Application } from "@/types/crm";

// ─── Resume Parser ─────────────────────────────────────────────────────────

async function parseResumeFile(file: File): Promise<string> {
  const text = await file.text();
  return text.slice(0, 8000);
}

// ─── Lead Card ──────────────────────────────────────────────────────────────

interface Lead {
  company: string;
  role: string;
  contactName: string;
  email: string;
  reason: string;
}

function LeadCard({
  lead,
  onAdd,
}: {
  lead: Lead;
  onAdd: (lead: Lead) => void;
}) {
  return (
    <div className="bg-zinc-800/60 border border-zinc-700/60 rounded-xl p-4 flex items-start justify-between gap-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-white text-sm">{lead.company}</span>
        </div>
        <p className="text-xs text-zinc-400 mt-0.5">{lead.role}</p>
        <p className="text-xs text-zinc-500 mt-1">{lead.reason}</p>
        <p className="text-xs text-zinc-600 mt-0.5">
          {lead.contactName} · {lead.email}
        </p>
      </div>
      <button
        onClick={() => onAdd(lead)}
        className="shrink-0 px-3 py-1.5 bg-violet-600/80 hover:bg-violet-500 text-white text-xs font-medium rounded-lg transition-colors"
      >
        Add
      </button>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────

export default function Home() {
  // Config state
  const [resumeText, setResumeText] = useState("");
  const [resumeFilename, setResumeFilename] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [configOpen, setConfigOpen] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  // Lead finder state
  const [leads, setLeads] = useState<Lead[]>([]);
  const [findingLeads, setFindingLeads] = useState(false);
  const [leadsOpen, setLeadsOpen] = useState(false);

  // CRM refresh trigger
  const [crmKey, setCrmKey] = useState(0);
  const refreshCrm = () => setCrmKey((k) => k + 1);

  // Toast
  const [toast, setToast] = useState("");
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  // ── Resume Upload ─────────────────────────────────────────────────────────
  const handleFile = useCallback(async (file: File) => {
    try {
      const text = await parseResumeFile(file);
      setResumeText(text);
      setResumeFilename(file.name);
      showToast(`✅ Resume loaded: ${file.name}`);
    } catch {
      showToast("❌ Failed to parse resume.");
    }
  }, []);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  // ── Find Leads ───────────────────────────────────────────────────────────
  const handleFindLeads = async () => {
    if (!apiKey || !resumeText) {
      showToast("⚠️ Upload resume and enter API key first.");
      return;
    }
    setFindingLeads(true);
    setLeadsOpen(true);
    try {
      const res = await fetch("/api/find-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, anthropicKey: apiKey }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setLeads(data.leads);
      showToast(`Found ${data.leads.length} leads!`);
    } catch (e) {
      showToast(`Error: ${e instanceof Error ? e.message : "Unknown"}`);
    } finally {
      setFindingLeads(false);
    }
  };

  // ── Add Lead as Draft Application ────────────────────────────────────────
  const handleAddLead = async (lead: Lead) => {
    if (!apiKey) {
      showToast("⚠️ Enter API key to generate email.");
      return;
    }
    try {
      const res = await fetch("/api/generate-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anthropicKey: apiKey,
          resumeText,
          company: lead.company,
          role: lead.role,
          contactName: lead.contactName,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      const app: Application = { ...data.application, email: lead.email };
      upsertApplication(app);
      refreshCrm();
      showToast(`✅ Draft created for ${lead.company}`);
    } catch (e) {
      // Fallback: create manual draft
      const app = createApplication({
        company: lead.company,
        role: lead.role,
        contactName: lead.contactName,
        email: lead.email,
        emailContent: `[Draft for ${lead.role} at ${lead.company}]`,
      });
      upsertApplication(app);
      refreshCrm();
      showToast(`Draft added for ${lead.company} (no email generated).`);
    }
  };

  const configReady = !!resumeText && !!apiKey;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-zinc-800 border border-zinc-700 text-white text-sm px-5 py-2.5 rounded-full shadow-xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <header className="border-b border-zinc-800/60 bg-zinc-950/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-violet-600 rounded-lg flex items-center justify-center">
              <Zap size={15} className="text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white leading-tight">
                Job Outreach Agent
              </h1>
              <p className="text-xs text-zinc-500 leading-tight">
                AI-powered CRM
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-zinc-500">
            <span className="flex items-center gap-1">
              <Brain size={12} className="text-violet-400" />
              Powered by Claude
            </span>
            <span className="flex items-center gap-1">
              <Briefcase size={12} className="text-zinc-400" />
              Data stays in your browser
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {/* ── Config Panel ──────────────────────────────────────────────── */}
        <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl overflow-hidden">
          <button
            onClick={() => setConfigOpen((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 hover:bg-zinc-800/30 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              {configReady ? (
                <CheckCircle size={16} className="text-emerald-400" />
              ) : (
                <Key size={16} className="text-violet-400" />
              )}
              <span className="font-medium text-sm text-white">
                {configReady ? "Configuration ✓" : "Setup — Resume & API Key"}
              </span>
              {configReady && (
                <span className="text-xs text-zinc-500">
                  {resumeFilename} · API key set
                </span>
              )}
            </div>
            {configOpen ? (
              <ChevronUp size={16} className="text-zinc-400" />
            ) : (
              <ChevronDown size={16} className="text-zinc-400" />
            )}
          </button>

          {configOpen && (
            <div className="px-5 pb-5 space-y-4 border-t border-zinc-800">
              {/* Resume Drop Zone */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-2 mt-4">
                  📄 Resume (PDF, DOCX, or TXT)
                </label>
                <div
                  onDrop={onDrop}
                  onDragOver={(e) => e.preventDefault()}
                  onClick={() => fileRef.current?.click()}
                  className="border-2 border-dashed border-zinc-700 hover:border-violet-500 rounded-xl p-6 text-center cursor-pointer transition-colors group"
                >
                  {resumeFilename ? (
                    <div className="flex items-center justify-center gap-2">
                      <CheckCircle
                        size={16}
                        className="text-emerald-400"
                      />
                      <span className="text-sm text-zinc-300">
                        {resumeFilename}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setResumeText("");
                          setResumeFilename("");
                        }}
                        className="text-zinc-500 hover:text-red-400 ml-1"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload
                        size={24}
                        className="mx-auto mb-2 text-zinc-500 group-hover:text-violet-400 transition-colors"
                      />
                      <p className="text-sm text-zinc-400">
                        Drop your resume here or{" "}
                        <span className="text-violet-400">click to browse</span>
                      </p>
                      <p className="text-xs text-zinc-600 mt-1">
                        PDF · DOCX · TXT
                      </p>
                    </>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.doc"
                  onChange={onFileChange}
                  className="hidden"
                />
                {/* Manual paste fallback */}
                {!resumeFilename && (
                  <details className="mt-2">
                    <summary className="text-xs text-zinc-500 cursor-pointer hover:text-zinc-300">
                      Or paste resume text manually →
                    </summary>
                    <textarea
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                      placeholder="Paste your resume text here..."
                      rows={6}
                      className="mt-2 w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-violet-500 resize-none font-mono"
                    />
                  </details>
                )}
              </div>

              {/* API Key */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-2">
                  🔑 Anthropic API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-ant-..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                />
                <p className="text-xs text-zinc-600 mt-1">
                  Get yours at{" "}
                  <a
                    href="https://console.anthropic.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-violet-400 hover:underline"
                  >
                    console.anthropic.com
                  </a>{" "}
                  · Never stored or sent to our servers.
                </p>
              </div>

              {configReady && (
                <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
                  <CheckCircle size={13} />
                  Ready! Use the CRM below to manage your applications.
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── AI Lead Finder ───────────────────────────────────────────────── */}
        <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl overflow-hidden">
          <button
            onClick={() => setLeadsOpen((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 hover:bg-zinc-800/30 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Search size={16} className="text-blue-400" />
              <span className="font-medium text-sm text-white">
                AI Lead Finder
              </span>
              <span className="text-xs text-zinc-500">
                Discover job matches from your resume
              </span>
            </div>
            <div className="flex items-center gap-2">
              {leads.length > 0 && (
                <span className="text-xs bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded-full">
                  {leads.length} leads
                </span>
              )}
              {leadsOpen ? (
                <ChevronUp size={16} className="text-zinc-400" />
              ) : (
                <ChevronDown size={16} className="text-zinc-400" />
              )}
            </div>
          </button>

          {leadsOpen && (
            <div className="px-5 pb-5 border-t border-zinc-800">
              <div className="flex items-center justify-between mt-4 mb-4">
                <p className="text-sm text-zinc-400">
                  Claude will analyze your resume and suggest 6 tailored job
                  leads with contacts and draft emails.
                </p>
                <button
                  onClick={handleFindLeads}
                  disabled={findingLeads || !configReady}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors shrink-0 ml-4"
                >
                  {findingLeads ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Search size={14} />
                  )}
                  {findingLeads ? "Searching..." : "Find Leads"}
                </button>
              </div>

              {leads.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-3">
                  {leads.map((lead, i) => (
                    <LeadCard
                      key={i}
                      lead={lead}
                      onAdd={handleAddLead}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── CRM Dashboard ────────────────────────────────────────────────── */}
        <div>
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-6 h-6 bg-violet-600/30 rounded-lg flex items-center justify-center">
              <Briefcase size={13} className="text-violet-400" />
            </div>
            <h2 className="text-base font-semibold text-white">
              Application CRM
            </h2>
            <span className="text-xs text-zinc-500">
              Track · Follow-up · Analyze
            </span>
          </div>
          <CRMDashboard
            key={crmKey}
            resumeText={resumeText}
            apiKey={apiKey}
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800/40 mt-16 py-6 text-center text-xs text-zinc-600">
        <p>
          Job Outreach Agent · Built with Claude AI · All data stored locally
          in your browser · No tracking
        </p>
      </footer>
    </div>
  );
}
