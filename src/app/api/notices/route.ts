import { NextResponse } from 'next/server';
import type { NoticeCategory } from '@/lib/campusData';
import {
  deleteServerNotice,
  getServerLiveSnapshot,
  publishServerNotice,
} from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  const snapshot = getServerLiveSnapshot();
  return NextResponse.json(
    { notices: snapshot.notices, snapshot },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  let body: {
    title?: string;
    message?: string;
    category?: NoticeCategory;
    targetPhase?: string;
    pinned?: boolean;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (!body.title?.trim() || !body.message?.trim()) {
    return NextResponse.json(
      { error: 'Title and message are required.' },
      { status: 400 }
    );
  }

  const notice = publishServerNotice({
    title: body.title,
    message: body.message,
    category: body.category ?? 'Academic',
    targetPhase: body.targetPhase ?? 'All Phases',
    pinned: body.pinned,
  });

  return NextResponse.json({
    ok: true,
    notice,
    snapshot: getServerLiveSnapshot(),
  });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Notice id is required.' }, { status: 400 });
  }
  deleteServerNotice(id);
  return NextResponse.json({ ok: true, snapshot: getServerLiveSnapshot() });
}
