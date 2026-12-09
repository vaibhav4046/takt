import { NextRequest, NextResponse } from "next/server";
import { parseVoiceTranscriptToAction } from "@/lib/voiceActions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { transcript?: string };
    const transcript = String(body.transcript ?? "").trim().slice(0, 500);
    if (!transcript) {
      return NextResponse.json({ error: "Empty transcript" }, { status: 400 });
    }
    const parsed = parseVoiceTranscriptToAction(transcript);
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
