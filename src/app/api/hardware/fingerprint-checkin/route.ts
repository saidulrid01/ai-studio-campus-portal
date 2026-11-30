import { NextResponse } from 'next/server';
import { getServerLiveSnapshot, recordServerCheckIn } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Scanner-Key',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function POST(request: Request) {
  let body: {
    studentId?: string;
    biometricId?: string;
    scannerId?: string;
    classCode?: string;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    // Allow empty demo payloads
  }

  const event = recordServerCheckIn({
    studentId: body.studentId ?? body.biometricId,
    classCode: body.classCode,
  });

  return NextResponse.json(
    {
      ok: true,
      scannerId: body.scannerId ?? 'LOCAL-GATE-01',
      event,
      snapshot: getServerLiveSnapshot(),
    },
    { headers: corsHeaders }
  );
}
