import { NextResponse } from 'next/server';
import type { AddStudentInput, UpdateStudentInput } from '@/lib/campusData';
import {
  addServerStudent,
  getServerLiveSnapshot,
  updateServerStudent,
} from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: Partial<AddStudentInput> = {};
  try {
    body = (await request.json()) as Partial<AddStudentInput>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (!body.name?.trim() || !body.parentName?.trim() || !body.parentPhone?.trim()) {
    return NextResponse.json(
      { error: 'Student name, parent name, and parent phone are required.' },
      { status: 400 }
    );
  }

  addServerStudent({
    id: body.id,
    name: body.name,
    batch: body.batch ?? '2026',
    department: body.department ?? 'Medicine',
    semester: body.semester,
    photoUrl: body.photoUrl,
    attendancePct: body.attendancePct,
    previousMarks: body.previousMarks,
    previousTotalMarks: body.previousTotalMarks,
    gpa: body.gpa,
    resultStatus: body.resultStatus,
    parentName: body.parentName,
    parentRelation: body.parentRelation,
    parentPhone: body.parentPhone,
    parentDocumentNo: body.parentDocumentNo,
  });

  return NextResponse.json({ snapshot: getServerLiveSnapshot() });
}

export async function PATCH(request: Request) {
  let body: Partial<UpdateStudentInput> = {};
  try {
    body = (await request.json()) as Partial<UpdateStudentInput>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (!body.studentId) {
    return NextResponse.json({ error: 'studentId is required.' }, { status: 400 });
  }

  const updated = updateServerStudent(body as UpdateStudentInput);
  if (!updated) {
    return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
  }

  return NextResponse.json({ snapshot: getServerLiveSnapshot() });
}
