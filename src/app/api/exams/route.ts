import { NextResponse } from 'next/server';
import {
  getServerLiveSnapshot,
  publishServerExamResult,
  updateServerExamResult,
} from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  const snapshot = getServerLiveSnapshot();
  return NextResponse.json(
    { examResults: snapshot.examResults, snapshot },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  let body: {
    studentId?: string;
    subjectCode?: string;
    examTitle?: string;
    marksObtained?: number;
    totalMarks?: number;
    grade?: string;
    remarks?: string;
    role?: string;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (body.role !== 'admin') {
    return NextResponse.json(
      { error: 'Admin access required to publish exam results.' },
      { status: 403 }
    );
  }

  if (
    !body.studentId ||
    !body.subjectCode?.trim() ||
    !body.examTitle?.trim() ||
    typeof body.marksObtained !== 'number' ||
    typeof body.totalMarks !== 'number' ||
    !body.grade?.trim()
  ) {
    return NextResponse.json(
      { error: 'Missing required exam result fields.' },
      { status: 400 }
    );
  }

  const created = publishServerExamResult({
    studentId: body.studentId,
    subjectCode: body.subjectCode,
    examTitle: body.examTitle,
    marksObtained: body.marksObtained,
    totalMarks: body.totalMarks,
    grade: body.grade,
    remarks: body.remarks,
  });

  if (!created) {
    return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, result: created, snapshot: getServerLiveSnapshot() });
}

export async function PUT(request: Request) {
  let body: {
    id?: string;
    marksObtained?: number;
    totalMarks?: number;
    grade?: string;
    remarks?: string;
    role?: string;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (body.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  if (
    !body.id ||
    typeof body.marksObtained !== 'number' ||
    typeof body.totalMarks !== 'number' ||
    !body.grade?.trim()
  ) {
    return NextResponse.json({ error: 'Missing required update fields.' }, { status: 400 });
  }

  const updated = updateServerExamResult({
    id: body.id,
    marksObtained: body.marksObtained,
    totalMarks: body.totalMarks,
    grade: body.grade,
    remarks: body.remarks,
  });

  if (!updated) {
    return NextResponse.json({ error: 'Exam result not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, result: updated, snapshot: getServerLiveSnapshot() });
}
