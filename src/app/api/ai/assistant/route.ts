import { NextResponse } from 'next/server';
import type { UserRole } from '@/lib/auth';
import {
  askGeminiDirect,
  generateSmartCampusReply,
  type AiChatTurn,
} from '@/lib/campusAiEngine';
import { getServerLiveSnapshot } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: {
    prompt?: string;
    role?: UserRole;
    userId?: string;
    apiKey?: string;
    history?: AiChatTurn[];
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const prompt = body.prompt?.trim();
  if (!prompt) {
    return NextResponse.json({ error: 'Prompt is required.' }, { status: 400 });
  }

  const role: UserRole = body.role === 'admin' ? 'admin' : 'student';
  const userId = body.userId ?? (role === 'admin' ? 'admin@afmc.edu.bd' : 'AFMC-26-001');
  const snapshot = getServerLiveSnapshot();

  const geminiKey = body.apiKey?.trim() || process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const text = await askGeminiDirect({
        apiKey: geminiKey,
        prompt,
        role,
        userId,
        snapshot,
        history: body.history,
      });
      if (text) {
        return NextResponse.json({ reply: text, mode: 'gemini' });
      }
    } catch {
      // Fall back cleanly to smart campus engine
    }
  }

  return NextResponse.json({
    reply: generateSmartCampusReply(prompt, role, userId, snapshot),
    mode: 'live-local',
  });
}
