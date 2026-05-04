import { NextRequest, NextResponse } from "next/server";
import { findJobLeads } from "@/lib/ai-client";

export async function POST(req: NextRequest) {
  try {
    const { resumeText, anthropicKey, tavilyKey } = await req.json();

    if (!anthropicKey || !resumeText) {
      return NextResponse.json(
        { error: "Missing required fields: anthropicKey, resumeText" },
        { status: 400 }
      );
    }

    const leads = await findJobLeads({ apiKey: anthropicKey, resumeText, tavilyKey });
    return NextResponse.json({ leads });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
