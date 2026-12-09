import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lightweight in-memory per-IP rate limiter (10 mints per 15 min)
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 10;
const buckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = buckets.get(ip);
  if (!entry || now > entry.resetAt) {
    buckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.ASSEMBLYAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ configured: false }, { status: 200 });
  }

  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip") || "local";
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { configured: true, error: "Rate limit exceeded (10 voice sessions / 15 min)." },
      { status: 429 }
    );
  }

  try {
    const v1Resp = await fetch("https://token.assemblyai.com/v1/token", {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        product: "streaming",
        expires_in_seconds: 60,
        access: {
          tts: { enabled: false },
          speech_to_speech: { enabled: false },
          llm_gateway: { enabled: false },
        },
      }),
    });

    if (v1Resp.ok) {
      const json = (await v1Resp.json()) as { token?: string };
      if (json.token) {
        return NextResponse.json({ configured: true, token: json.token, expiresIn: 60 });
      }
    }

    // Fallback to v3 GET token endpoint
    const v3Resp = await fetch("https://streaming.assemblyai.com/v3/token?expires_in_seconds=60", {
      method: "GET",
      headers: { Authorization: apiKey },
    });

    if (!v3Resp.ok) {
      return NextResponse.json(
        { configured: true, error: `Token mint failed (HTTP ${v3Resp.status})` },
        { status: 502 }
      );
    }

    const v3Json = (await v3Resp.json()) as { token?: string };
    return NextResponse.json({
      configured: true,
      token: v3Json.token,
      expiresIn: 60,
    });
  } catch {
    return NextResponse.json(
      { configured: true, error: "Unable to reach AssemblyAI token service." },
      { status: 502 }
    );
  }
}
