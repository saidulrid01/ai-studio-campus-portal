import { NextResponse } from 'next/server';
import type { DocumentType } from '@/lib/campusData';
import {
  addServerStudentDocument,
  getServerLiveSnapshot,
  reviewServerStudentDocument,
} from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: {
    studentId?: string;
    title?: string;
    type?: DocumentType;
    documentNumber?: string;
    fileName?: string;
    fileSize?: string;
    fileDataUrl?: string;
    submittedByRole?: 'admin' | 'student';
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (!body.studentId || !body.title?.trim() || !body.documentNumber?.trim()) {
    return NextResponse.json(
      { error: 'Student ID, document title, and document number are required.' },
      { status: 400 }
    );
  }

  const updated = addServerStudentDocument({
    studentId: body.studentId,
    title: body.title,
    type: body.type ?? 'Birth Certificate',
    documentNumber: body.documentNumber,
    fileName: body.fileName,
    fileSize: body.fileSize,
    fileDataUrl: body.fileDataUrl,
    submittedByRole: body.submittedByRole ?? 'student',
  });

  if (!updated) {
    return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, student: updated, snapshot: getServerLiveSnapshot() });
}

export async function PATCH(request: Request) {
  let body: {
    role?: string;
    studentId?: string;
    documentId?: string;
    decision?: 'success' | 'rejected';
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (body.role !== 'admin') {
    return NextResponse.json(
      { error: 'Admin permission required to approve documents.' },
      { status: 403 }
    );
  }

  if (!body.studentId || !body.documentId || !body.decision) {
    return NextResponse.json(
      { error: 'studentId, documentId, and decision are required.' },
      { status: 400 }
    );
  }

  const updated = reviewServerStudentDocument({
    studentId: body.studentId,
    documentId: body.documentId,
    decision: body.decision,
  });

  if (!updated) {
    return NextResponse.json({ error: 'Student or document not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, student: updated, snapshot: getServerLiveSnapshot() });
}
