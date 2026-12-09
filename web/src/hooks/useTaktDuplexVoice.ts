"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { parseVoiceTranscriptToAction, type TaktVoiceAction } from "@/lib/voiceActions";

export type VoiceState = "IDLE" | "CONNECTING" | "LISTENING" | "THINKING" | "SPEAKING" | "BARGE_IN" | "ERROR";

const WORKLET_CODE = `
class Pcm16CaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const ch = input[0];
    const ratio = sampleRate / 16000;
    const outLen = Math.max(1, Math.floor(ch.length / ratio));
    const buf = new Int16Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const idx = Math.min(ch.length - 1, Math.floor(i * ratio));
      const s = Math.max(-1, Math.min(1, ch[idx]));
      buf[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    this.port.postMessage(buf.buffer, [buf.buffer]);
    return true;
  }
}
registerProcessor("pcm16-capture", Pcm16CaptureProcessor);
`;

const DOMAIN_KEYTERMS = [
  "QNX",
  "Takt",
  "dev takt zero",
  "devctl",
  "SCHED_FIFO",
  "Simplex",
  "slog2",
  "ESRCH",
  "AMC",
  "ONNX",
  "torque",
  "LiDAR",
  "Codelab",
  "whitepaper",
];

export function useTaktDuplexVoice(
  executeAction: (action: TaktVoiceAction, source?: "VOICE" | "MCP" | "CRON" | "CONSOLE") => string
) {
  const [voiceState, setVoiceState] = useState<VoiceState>("IDLE");
  const [partialTranscript, setPartialTranscript] = useState("");
  const [lastExecuted, setLastExecuted] = useState<string>("");
  const [voiceConfigured, setVoiceConfigured] = useState<boolean | null>(null);
  const [statusNote, setStatusNote] = useState<string>("Ready for hands-free QNX control");

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const mutedRef = useRef(false);
  const [muted, setMuted] = useState(false);

  const stopSpeechOutput = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
      } catch {
        // already stopped
      }
      activeSourceRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakResponse = useCallback(
    async (text: string) => {
      stopSpeechOutput();
      setVoiceState("SPEAKING");
      const ctrl = new AbortController();
      ttsAbortRef.current = ctrl;

      try {
        const res = await fetch("/api/voice/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
          signal: ctrl.signal,
        });

        const ct = res.headers.get("content-type") ?? "";
        if (res.ok && ct.includes("audio/wav")) {
          const arr = await res.arrayBuffer();
          if (ctrl.signal.aborted) return;
          if (!playbackCtxRef.current) {
            playbackCtxRef.current = new AudioContext();
          }
          const ctx = playbackCtxRef.current;
          if (ctx.state === "suspended") await ctx.resume();
          const decoded = await ctx.decodeAudioData(arr);
          if (ctrl.signal.aborted) return;
          const src = ctx.createBufferSource();
          src.buffer = decoded;
          src.connect(ctx.destination);
          activeSourceRef.current = src;
          src.onended = () => {
            if (activeSourceRef.current === src) activeSourceRef.current = null;
            const liveWs = wsRef.current?.readyState === WebSocket.OPEN;
            setVoiceState((cur) => (cur === "SPEAKING" ? (liveWs ? "LISTENING" : "IDLE") : cur));
          };
          src.start();
          return;
        }
      } catch {
        if (ctrl.signal.aborted) return;
      }

      // Clean browser TTS fallback if API TTS unavailable
      if (typeof window !== "undefined" && "speechSynthesis" in window && !ctrl.signal.aborted) {
        const utt = new SpeechSynthesisUtterance(text);
        utt.rate = 1.04;
        utt.onend = () => {
          const liveWs = wsRef.current?.readyState === WebSocket.OPEN;
          setVoiceState((cur) => (cur === "SPEAKING" ? (liveWs ? "LISTENING" : "IDLE") : cur));
        };
        utt.onerror = () => {
          const liveWs = wsRef.current?.readyState === WebSocket.OPEN;
          setVoiceState((cur) => (cur === "SPEAKING" ? (liveWs ? "LISTENING" : "IDLE") : cur));
        };
        window.speechSynthesis.speak(utt);
      } else {
        const liveWs = wsRef.current?.readyState === WebSocket.OPEN;
        setVoiceState((cur) => (cur === "SPEAKING" ? (liveWs ? "LISTENING" : "IDLE") : cur));
      }
    },
    [stopSpeechOutput]
  );

  const handleFinalTranscript = useCallback(
    async (transcript: string) => {
      const clean = transcript.trim();
      if (!clean) return;
      setVoiceState("THINKING");
      setPartialTranscript(clean);

      try {
        const res = await fetch("/api/voice/intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript: clean }),
        });
        const parsed = res.ok
          ? ((await res.json()) as { action: TaktVoiceAction; spokenSummary: string })
          : parseVoiceTranscriptToAction(clean);

        const summary = executeAction(parsed.action, "VOICE");
        setLastExecuted(summary);
        setStatusNote(parsed.spokenSummary);
        await speakResponse(parsed.spokenSummary);
      } catch {
        const local = parseVoiceTranscriptToAction(clean);
        const summary = executeAction(local.action, "VOICE");
        setLastExecuted(summary);
        setStatusNote(local.spokenSummary);
        await speakResponse(local.spokenSummary);
      }
    },
    [executeAction, speakResponse]
  );

  const stopSession = useCallback(() => {
    stopSpeechOutput();
    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: "Terminate" }));
        } catch {
          // ignore
        }
      }
      wsRef.current.close();
      wsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setVoiceState("IDLE");
    setPartialTranscript("");
    setStatusNote("Voice session terminated");
  }, [stopSpeechOutput]);

  const startSession = useCallback(async () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;
    setVoiceState("CONNECTING");
    setStatusNote("Minting scoped AssemblyAI v3 token...");

    try {
      const tokRes = await fetch("/api/voice/token", { method: "POST" });
      const tokData = (await tokRes.json()) as {
        configured?: boolean;
        token?: string;
        error?: string;
      };

      if (!tokData.configured) {
        setVoiceConfigured(false);
        setVoiceState("IDLE");
        setStatusNote("ASSEMBLYAI_API_KEY not configured on server; use typed command bar.");
        return;
      }
      setVoiceConfigured(true);
      if (!tokData.token) {
        setVoiceState("ERROR");
        setStatusNote(tokData.error || "Unable to acquire streaming token");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const audioCtx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;
      const blob = new Blob([WORKLET_CODE], { type: "application/javascript" });
      const workletUrl = URL.createObjectURL(blob);
      await audioCtx.audioWorklet.addModule(workletUrl);
      URL.revokeObjectURL(workletUrl);

      const wsUrl =
        "wss://streaming.assemblyai.com/v3/ws?sample_rate=16000&speech_model=assemblyai-stt-3-7-realtime-agent&token=" +
        encodeURIComponent(tokData.token);

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const source = audioCtx.createMediaStreamSource(stream);
      const worklet = new AudioWorkletNode(audioCtx, "pcm16-capture");
      worklet.port.onmessage = (ev: MessageEvent<ArrayBuffer>) => {
        if (!mutedRef.current && ws.readyState === WebSocket.OPEN) {
          ws.send(ev.data);
        }
      };
      source.connect(worklet);

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "UpdateConfiguration",
            keyterms_prompt: DOMAIN_KEYTERMS,
          })
        );
        setVoiceState("LISTENING");
        setStatusNote("Full-duplex active · Speak commands (interrupt anytime)");
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type?: string;
            transcript?: string;
            end_of_turn?: boolean;
          };
          if (msg.type === "SpeechStarted") {
            // Instant barge-in cancellation
            stopSpeechOutput();
            setVoiceState("BARGE_IN");
            window.setTimeout(() => {
              setVoiceState((cur) => (cur === "BARGE_IN" ? "LISTENING" : cur));
            }, 180);
          } else if (msg.type === "Turn") {
            const text = (msg.transcript ?? "").trim();
            if (text) setPartialTranscript(text);
            if (msg.end_of_turn && text.length > 1) {
              handleFinalTranscript(text);
            }
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setVoiceState("ERROR");
        setStatusNote("Streaming connection error");
        stopSession();
      };
      ws.onclose = () => {
        setVoiceState("IDLE");
      };
    } catch {
      setVoiceState("ERROR");
      setStatusNote("Microphone permission or AssemblyAI setup unavailable");
    }
  }, [handleFinalTranscript, stopSession, stopSpeechOutput]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      mutedRef.current = !m;
      return !m;
    });
  }, []);

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, [stopSession]);

  return {
    voiceState,
    partialTranscript,
    lastExecuted,
    voiceConfigured,
    statusNote,
    muted,
    toggleMute,
    startSession,
    stopSession,
    submitTypedCommand: handleFinalTranscript,
  };
}
