'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useGeminiConfig, useSubViewBack } from '@/lib/appSettings';
import type { UserRole } from '@/lib/auth';
import {
  askGeminiWithStatus,
  generateSmartCampusReply,
  type AiChatTurn,
} from '@/lib/campusAiEngine';
import { buildApiUrl, fetchLiveCampusSnapshot } from '@/lib/campusApi';

interface AiAssistantBubbleProps {
  role: UserRole;
  userId: string;
}

interface ChatMessage extends AiChatTurn {
  id: string;
}

/** Custom AFMC Crest + AI Monogram Logo for floating bubble & AI portal. */
function AfmcAiCrest({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="afmc-ai-svg"
    >
      <path
        d="M32 4L54 12V30C54 44.2 44.4 55.2 32 60C19.6 55.2 10 44.2 10 30V12L32 4Z"
        fill="url(#afmcCrestGrad)"
        stroke="rgba(255,255,255,0.88)"
        strokeWidth="2.4"
      />
      <path
        d="M17 24C17 35 23 44 32 48C41 44 47 35 47 24"
        stroke="rgba(191,219,254,0.65)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <text
        x="32"
        y="21"
        textAnchor="middle"
        fill="#BAE6FD"
        fontSize="8.5"
        fontWeight="800"
        letterSpacing="1.1"
      >
        AFMC
      </text>
      <text
        x="32"
        y="40.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="19"
        fontWeight="900"
        letterSpacing="0.5"
      >
        AI
      </text>
      <defs>
        <linearGradient id="afmcCrestGrad" x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0935A8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

/** Minimalist AFMC AI Chat Sheet powered by Admin-configured API Key & Voice Input. */
export default function AiAssistantBubble({ role, userId }: AiAssistantBubbleProps) {
  const { apiKey } = useGeminiConfig();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: 'Hello! How can I help you today?',
    },
  ]);

  useSubViewBack(open, () => setOpen(false), 50);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  async function askAssistant(promptText: string) {
    const clean = promptText.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const snapshot = await fetchLiveCampusSnapshot();
      const activeKey = apiKey.trim();

      // 1. Direct AI call using Admin-locked API Key (works online & inside Capacitor APK)
      if (activeKey) {
        const directRes = await askGeminiWithStatus({
          apiKey: activeKey,
          prompt: clean,
          role,
          userId,
          snapshot,
          history: messages,
        });
        if (directRes.reply) {
          setMessages((prev) => [
            ...prev,
            { id: `a-${Date.now()}`, sender: 'ai', text: directRes.reply as string },
          ]);
          return;
        }
        if (directRes.error) {
          setMessages((prev) => [
            ...prev,
            {
              id: `err-${Date.now()}`,
              sender: 'ai',
              text: `AI API error: ${directRes.error}`,
            },
          ]);
          return;
        }
      }

      // 2. Hosted Next.js server fallback (uses key or server env)
      try {
        const res = await fetch(buildApiUrl('/api/ai/assistant'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: clean,
            role,
            userId,
            apiKey: activeKey || undefined,
            history: messages.slice(-6),
          }),
        });
        const contentType = res.headers.get('content-type') ?? '';
        if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json()) as { reply?: string; mode?: string };
          if (data.reply && data.mode === 'gemini') {
            setMessages((prev) => [
              ...prev,
              { id: `a-${Date.now()}`, sender: 'ai', text: data.reply as string },
            ]);
            return;
          }
        }
      } catch {
        // Offline APK falls back cleanly below
      }

      // 3. Offline campus engine fallback when no external key is configured
      const smartReply = generateSmartCampusReply(clean, role, userId, snapshot);
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, sender: 'ai', text: smartReply },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    askAssistant(input);
  }

  function handleVoiceToggle() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const RecCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!RecCtor) {
      setMessages((prev) => [
        ...prev,
        {
          id: `v-${Date.now()}`,
          sender: 'ai',
          text: 'Voice input is not supported on this device browser.',
        },
      ]);
      return;
    }

    const rec = new RecCtor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setInput(spoken);
        askAssistant(spoken);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }

  return (
    <>
      {open && (
        <div
          className="ai-portal-backdrop"
          role="dialog"
          aria-label="AFMC AI"
          onClick={() => setOpen(false)}
        >
          <div className="ai-popup-card" onClick={(e) => e.stopPropagation()}>
            <div className="ai-popup-header">
              <div className="ai-popup-title-row">
                <AfmcAiCrest size={32} />
                <strong>AFMC AI</strong>
              </div>
              <button
                type="button"
                className="ai-close-btn"
                onClick={() => setOpen(false)}
                aria-label="Close AFMC AI"
              >
                ✕
              </button>
            </div>

            <div className="ai-messages">
              {messages.map((m) => (
                <div key={m.id} className={`ai-msg is-${m.sender}`}>
                  {m.text}
                </div>
              ))}
              {sending && <div className="ai-msg is-ai">...</div>}
              <div ref={messagesEndRef} />
            </div>

            <form className="ai-composer-shell" onSubmit={handleSubmit}>
              <div className="ai-composer-pill">
                <input
                  type="text"
                  placeholder={listening ? 'Listening...' : 'Ask AFMC AI...'}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button
                  type="button"
                  className={`ai-pill-mic ${listening ? 'is-listening' : ''}`}
                  onClick={handleVoiceToggle}
                  aria-label="Voice input"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="23" />
                  </svg>
                </button>
                <button
                  type="submit"
                  className="ai-pill-send"
                  disabled={sending || !input.trim()}
                  aria-label="Send message"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!open && (
        <button
          type="button"
          className="ai-fab-bubble"
          onClick={() => setOpen(true)}
          aria-label="Open AFMC AI"
        >
          <span className="ai-fab-ring" aria-hidden="true" />
          <AfmcAiCrest size={42} />
        </button>
      )}
    </>
  );
}
