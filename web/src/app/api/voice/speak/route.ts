import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 40;
const ttsBuckets = new Map<string, { count: number; resetAt: number }>();

function checkTtsLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ttsBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    ttsBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX) return false;
  entry.count += 1;
  return true;
}

function buildWavFromPcm16(pcm: Uint8Array, sampleRate = 24000): Uint8Array {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcm.byteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, pcm.byteLength, true);

  const out = new Uint8Array(44 + pcm.byteLength);
  out.set(new Uint8Array(header), 0);
  out.set(pcm, 44);
  return out;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.ASSEMBLYAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ fallback: true, reason: "no_key" }, { status: 200 });
  }

  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip") || "local";
  if (!checkTtsLimit(ip)) {
    return NextResponse.json({ fallback: true, reason: "rate_limit" }, { status: 200 });
  }

  let text = "";
  try {
    const body = (await req.json()) as { text?: string };
    text = String(body.text ?? "").trim().slice(0, 400);
  } catch {
    return NextResponse.json({ fallback: true, reason: "invalid_body" }, { status: 400 });
  }

  if (!text) {
    return NextResponse.json({ fallback: true, reason: "empty_text" }, { status: 400 });
  }

  try {
    const tokRes = await fetch("https://token.assemblyai.com/v1/token", {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ product: "tts", expires_in_seconds: 60 }),
    });
    if (!tokRes.ok) {
      return NextResponse.json({ fallback: true, reason: "token_error" }, { status: 200 });
    }
    const { token } = (await tokRes.json()) as { token?: string };
    if (!token) {
      return NextResponse.json({ fallback: true, reason: "empty_token" }, { status: 200 });
    }

    const wsUrl =
      "wss://tts.eu.assemblyai.com/v1/ws?voice_id=aai-kyla&language=english&sample_rate=24000&encoding=pcm_s16le&token=" +
      encodeURIComponent(token);

    const pcmChunks = await new Promise<Buffer[]>((resolve) => {
      const chunks: Buffer[] = [];
      let settled = false;
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          resolve(chunks);
        }
      }, 6500);

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: "Generate", text }));
        ws.send(JSON.stringify({ type: "Flush" }));
      };

      ws.onmessage = (ev) => {
        if (typeof ev.data !== "string") return;
        try {
          const msg = JSON.parse(ev.data) as { type?: string; audio?: string };
          if (msg.type === "Audio" && msg.audio) {
            chunks.push(Buffer.from(msg.audio, "base64"));
          } else if (msg.type === "FlushDone" || msg.type === "Error") {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              ws.close();
              resolve(chunks);
            }
          }
        } catch {
          // ignore malformed frame
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(chunks);
        }
      };
      ws.onclose = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(chunks);
        }
      };
    });

    if (pcmChunks.length === 0) {
      return NextResponse.json({ fallback: true, reason: "no_audio" }, { status: 200 });
    }

    const merged = Buffer.concat(pcmChunks);
    const wavBytes = buildWavFromPcm16(new Uint8Array(merged.buffer, merged.byteOffset, merged.byteLength), 24000);
    const arrayBuf = wavBytes.buffer.slice(
      wavBytes.byteOffset,
      wavBytes.byteOffset + wavBytes.byteLength
    ) as ArrayBuffer;

    return new NextResponse(arrayBuf, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ fallback: true, reason: "tts_exception" }, { status: 200 });
  }
}
