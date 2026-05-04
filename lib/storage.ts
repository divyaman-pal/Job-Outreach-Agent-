/**
 * Client-side localStorage persistence layer for the CRM.
 * All data lives in the browser — no backend DB required.
 */

import type { Application } from "@/types/crm";

const STORAGE_KEY = "job_outreach_crm_v1";

export function loadApplications(): Application[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Application[]) : [];
  } catch {
    return [];
  }
}

export function saveApplications(apps: Application[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(apps));
}

export function upsertApplication(app: Application): Application[] {
  const apps = loadApplications();
  const idx = apps.findIndex((a) => a.id === app.id);
  if (idx === -1) {
    apps.unshift(app); // newest first
  } else {
    apps[idx] = app;
  }
  saveApplications(apps);
  return apps;
}

export function deleteApplication(id: string): Application[] {
  const apps = loadApplications().filter((a) => a.id !== id);
  saveApplications(apps);
  return apps;
}

export function getApplication(id: string): Application | undefined {
  return loadApplications().find((a) => a.id === id);
}
