import { NextResponse } from 'next/server';
import { getServerLiveSnapshot, updateServerLibraryReading } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: { studentId?: string; bookTitle?: string | null } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (!body.studentId) {
    return NextResponse.json({ error: 'studentId is required.' }, { status: 400 });
  }

  updateServerLibraryReading(body.studentId, body.bookTitle ?? null);
  return NextResponse.json({ ok: true, snapshot: getServerLiveSnapshot() });
}
