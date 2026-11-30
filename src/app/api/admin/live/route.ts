import { NextResponse } from 'next/server';
import { getServerLiveSnapshot } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(getServerLiveSnapshot(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
