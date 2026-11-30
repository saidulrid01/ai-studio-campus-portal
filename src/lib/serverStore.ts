import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  INITIAL_CLASSES,
  INITIAL_EXAMS,
  INITIAL_FEED,
  INITIAL_NOTICES,
  INITIAL_STUDENTS,
  buildLiveClasses,
  buildSubjectsForStudent,
  resolveDefaultCadetPhoto,
  type ActivityEvent,
  type AddStudentInput,
  type CampusClass,
  type DocumentType,
  type ExamResult,
  type LiveSnapshot,
  type NoticeCategory,
  type NoticeItem,
  type ResultStatus,
  type StudentDocument,
  type StudentRecord,
  type UpdateStudentInput,
} from '@/lib/campusData';

interface ServerCampusStore {
  classes: CampusClass[];
  students: StudentRecord[];
  feed: ActivityEvent[];
  notices: NoticeItem[];
  examResults: ExamResult[];
  simIndex: number;
}

const IS_SERVERLESS_FS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS_FS
  ? path.join(os.tmpdir(), 'afmc-data')
  : path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'afmc-db.json');

let memoryStore: ServerCampusStore | null = null;

function createSeedStore(): ServerCampusStore {
  return {
    classes: INITIAL_CLASSES,
    students: INITIAL_STUDENTS.map((s) => ({ ...s, documents: [...s.documents] })),
    feed: INITIAL_FEED.map((f) => ({ ...f })),
    notices: INITIAL_NOTICES.map((n) => ({ ...n })),
    examResults: INITIAL_EXAMS.map((e) => ({ ...e })),
    simIndex: 0,
  };
}

function readServerStore(): ServerCampusStore {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const seed = memoryStore ?? createSeedStore();
      memoryStore = seed;
      fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as ServerCampusStore;
    if (!parsed.notices) parsed.notices = INITIAL_NOTICES;
    if (!parsed.examResults) parsed.examResults = INITIAL_EXAMS;
    if (!parsed.students || parsed.students.length < INITIAL_STUDENTS.length) {
      const existingById = new Map((parsed.students ?? []).map((s) => [s.id, s]));
      parsed.students = INITIAL_STUDENTS.map((base) => {
        const old = existingById.get(base.id);
        return old
          ? {
              ...base,
              photoUrl: old.photoUrl ?? base.photoUrl,
              documents: old.documents.length >= base.documents.length ? old.documents : base.documents,
            }
          : base;
      });
      writeServerStore(parsed);
    } else if (
      parsed.students.some((s) => !s.photoUrl || s.subjectBreakdown.length >= 4)
    ) {
      parsed.students = parsed.students.map((s, idx) => ({
        ...s,
        photoUrl: s.photoUrl ?? resolveDefaultCadetPhoto(s.name, idx),
        subjectBreakdown:
          s.subjectBreakdown.length >= 4
            ? buildSubjectsForStudent(s.department, s.currentClassCode, idx)
            : s.subjectBreakdown,
      }));
      writeServerStore(parsed);
    }
    memoryStore = parsed;
    return parsed;
  } catch {
    if (!memoryStore) memoryStore = createSeedStore();
    return memoryStore;
  }
}

function writeServerStore(store: ServerCampusStore): void {
  memoryStore = store;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch {
    // Ignore write failure on read-only serverless file systems
  }
}

export function getServerLiveSnapshot(): LiveSnapshot {
  const store = readServerStore();
  const activeStudents = store.students.filter((s) => s.status !== 'offline');
  const inClassStudents = store.students.filter((s) => s.status === 'in_class');
  const inLibraryStudents = store.students.filter((s) => s.status === 'in_library');
  const absentStudents = store.students.filter((s) => s.status === 'offline');

  const classes = buildLiveClasses(store.classes, store.students);

  const sortedNotices = [...store.notices].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned)
  );

  return {
    updatedAt: new Date().toISOString(),
    summary: {
      totalStudents: store.students.length,
      activeCount: activeStudents.length,
      inClassCount: inClassStudents.length,
      inLibraryCount: inLibraryStudents.length,
      absentCount: absentStudents.length,
    },
    classes,
    students: store.students,
    feed: store.feed,
    notices: sortedNotices,
    examResults: store.examResults,
  };
}

export function publishServerNotice(input: {
  title: string;
  message: string;
  category: NoticeCategory;
  targetPhase: string;
  pinned?: boolean;
  postedBy?: string;
}): NoticeItem {
  const store = readServerStore();
  const timeLabel = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const notice: NoticeItem = {
    id: `not-${Date.now()}`,
    title: input.title.trim(),
    message: input.message.trim(),
    category: input.category,
    targetPhase: input.targetPhase || 'All Phases',
    postedBy: input.postedBy || 'AFMC Admin',
    postedAtLabel: `Just now · ${timeLabel}`,
    pinned: Boolean(input.pinned),
  };

  store.notices = [notice, ...store.notices];
  writeServerStore(store);
  return notice;
}

export function deleteServerNotice(noticeId: string): void {
  const store = readServerStore();
  store.notices = store.notices.filter((n) => n.id !== noticeId);
  writeServerStore(store);
}

export function recordServerCheckIn(input?: {
  studentId?: string;
  classCode?: string;
}): ActivityEvent {
  const store = readServerStore();
  const nowLabel = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  let student = input?.studentId
    ? store.students.find((s) => s.id === input.studentId)
    : undefined;

  if (!student) {
    const offline = store.students.find((s) => s.status === 'offline');
    const onCampus = store.students.find((s) => s.status === 'on_campus');
    student = offline ?? onCampus ?? store.students[store.simIndex % store.students.length];
    store.simIndex += 1;
  }

  const targetClass =
    store.classes.find((c) => c.code === input?.classCode) ??
    store.classes.find((c) => c.department === student.department) ??
    store.classes[0];

  student.status = 'in_class';
  student.currentClassCode = targetClass.code;
  student.currentClassTitle = targetClass.title;
  student.currentRoom = targetClass.room;
  student.readingBook = null;
  student.checkInTime = student.checkInTime ?? nowLabel;

  const event: ActivityEvent = {
    id: `evt-${Date.now()}`,
    studentId: student.id,
    studentName: student.name,
    action: `Scanner synced arrival into ${targetClass.title}`,
    locationLabel: `${targetClass.code} · ${targetClass.room}`,
    category: 'class',
    timestampLabel: 'Just now',
  };

  store.feed = [event, ...store.feed].slice(0, 25);
  writeServerStore(store);
  return event;
}

export function addServerStudentDocument(input: {
  studentId: string;
  title: string;
  type: DocumentType;
  documentNumber: string;
  fileName?: string;
  fileSize?: string;
  fileDataUrl?: string;
  submittedByRole?: 'admin' | 'student';
}): StudentRecord | null {
  const store = readServerStore();
  const student = store.students.find((s) => s.id === input.studentId);
  if (!student) return null;

  const monthYear = new Date().toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
  const autoApproved = input.submittedByRole === 'admin';

  const newDoc: StudentDocument = {
    id: `doc-${Date.now()}`,
    title: input.title.trim(),
    type: input.type,
    documentNumber: input.documentNumber.trim(),
    fileName: input.fileName,
    fileSize: input.fileSize,
    fileDataUrl: input.fileDataUrl,
    verified: autoApproved,
    reviewStatus: autoApproved ? 'success' : 'pending',
    reviewedBy: autoApproved ? 'AFMC Admin' : undefined,
    updatedAt: monthYear,
  };

  student.documents = [newDoc, ...student.documents];
  writeServerStore(store);
  return student;
}

export function reviewServerStudentDocument(input: {
  studentId: string;
  documentId: string;
  decision: 'success' | 'rejected';
}): StudentRecord | null {
  const store = readServerStore();
  const student = store.students.find((s) => s.id === input.studentId);
  if (!student) return null;

  const doc = student.documents.find((d) => d.id === input.documentId);
  if (!doc) return null;

  doc.reviewStatus = input.decision;
  doc.verified = input.decision === 'success';
  doc.reviewedBy = 'AFMC Admin';
  doc.updatedAt = `Reviewed · ${new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  writeServerStore(store);
  return student;
}

export function updateServerLibraryReading(
  studentId: string,
  bookTitle: string | null
): void {
  const store = readServerStore();
  const student = store.students.find((s) => s.id === studentId) ?? store.students[0];
  if (!student) return;

  if (bookTitle) {
    student.status = 'in_library';
    student.currentClassCode = null;
    student.currentClassTitle = null;
    student.currentRoom = 'AFMC Central Library';
    student.readingBook = bookTitle;
    student.checkInTime =
      student.checkInTime ??
      new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const evt: ActivityEvent = {
      id: `evt-${Date.now()}`,
      studentId: student.id,
      studentName: student.name,
      action: `Reading "${bookTitle}" in Digital Library`,
      locationLabel: 'AFMC Central Library',
      category: 'library',
      timestampLabel: 'Just now',
    };
    store.feed = [evt, ...store.feed].slice(0, 25);
  } else {
    student.status = 'on_campus';
    student.readingBook = null;
    student.currentRoom = 'AFMC Campus';
  }

  writeServerStore(store);
}

export function publishServerExamResult(input: {
  studentId: string;
  subjectCode: string;
  examTitle: string;
  marksObtained: number;
  totalMarks: number;
  grade: string;
  remarks?: string;
}): ExamResult | null {
  const store = readServerStore();
  const student = store.students.find((s) => s.id === input.studentId);
  if (!student) return null;

  const timeLabel = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const result: ExamResult = {
    id: `ex-${Date.now()}`,
    studentId: student.id,
    studentName: student.name,
    subjectCode: input.subjectCode.trim(),
    examTitle: input.examTitle.trim(),
    marksObtained: input.marksObtained,
    totalMarks: input.totalMarks,
    grade: input.grade.trim(),
    remarks: input.remarks?.trim() || 'Published by AFMC Admin',
    publishedBy: 'AFMC Admin',
    publishedAtLabel: `Just now · ${timeLabel}`,
  };

  store.examResults = [result, ...store.examResults];
  writeServerStore(store);
  return result;
}

export function updateServerExamResult(input: {
  id: string;
  marksObtained: number;
  totalMarks: number;
  grade: string;
  remarks?: string;
}): ExamResult | null {
  const store = readServerStore();
  const target = store.examResults.find((e) => e.id === input.id);
  if (!target) return null;

  target.marksObtained = input.marksObtained;
  target.totalMarks = input.totalMarks;
  target.grade = input.grade.trim();
  if (input.remarks !== undefined) target.remarks = input.remarks.trim();
  target.publishedAtLabel = `Updated · ${new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  writeServerStore(store);
  return target;
}

export function addServerStudent(input: AddStudentInput): StudentRecord {
  const store = readServerStore();
  const shortYear = input.batch.slice(2);
  const batchCount = store.students.filter((s) => (s.batch ?? '2026') === input.batch).length;
  const cleanId = input.id?.trim() || `AFMC-${shortYear}-${String(batchCount + 1).padStart(3, '0')}`;
  const marks = Math.max(0, Math.min(500, Number(input.previousMarks ?? 405)));
  const total = Math.max(100, Number(input.previousTotalMarks ?? 500));
  const gpa = Math.max(0, Math.min(4, Number(input.gpa ?? 3.6)));
  const resultStatus: ResultStatus = input.resultStatus ?? (gpa >= 2.0 ? 'Pass' : 'Fail');
  const att = Math.max(0, Math.min(100, Number(input.attendancePct ?? 90)));

  const created: StudentRecord = {
    id: cleanId,
    name: input.name.trim(),
    photoUrl: input.photoUrl || resolveDefaultCadetPhoto(input.name, store.students.length),
    batch: input.batch,
    batchLabel: input.batch === '2026' ? 'Cadet Batch 2026 (Running)' : `Cadet Batch ${input.batch}`,
    department: input.department.trim() || 'Medicine',
    semester:
      input.semester?.trim() ||
      (input.batch === '2026'
        ? '1st Phase MBBS'
        : input.batch === '2025'
          ? '2nd Phase MBBS'
          : '3rd–4th Phase MBBS'),
    status: input.batch === '2026' ? 'on_campus' : 'offline',
    currentClassCode: null,
    currentClassTitle: null,
    currentRoom: input.batch === '2026' ? 'AFMC Academic Wing' : 'Batch Archive',
    readingBook: null,
    checkInTime: 'Just added',
    attendancePct: att,
    missedPct: 100 - att,
    previousMarks: marks,
    previousTotalMarks: total,
    gpa,
    resultStatus,
    previousExamSummary: `Batch ${input.batch}: ${marks}/${total} (GPA ${gpa.toFixed(2)}) · ${resultStatus}`,
    subjectBreakdown: buildSubjectsForStudent(input.department.trim() || 'Medicine', null, store.students.length),
    parentName: input.parentName.trim() || 'AFMC Guardian',
    parentRelation: input.parentRelation ?? 'Father',
    parentPhone: input.parentPhone.trim() || '+8801700000000',
    parentDocumentNo: input.parentDocumentNo?.trim() || `NID-${Date.now().toString().slice(-10)}`,
    documents: [
      {
        id: `doc-new-${Date.now()}`,
        title: 'Admission & Identity Record',
        type: 'Admission',
        documentNumber: cleanId,
        fileName: `${cleanId.toLowerCase()}_admission.pdf`,
        fileSize: '340 KB',
        verified: true,
        reviewStatus: 'success',
        reviewedBy: 'AFMC Admin',
        updatedAt: 'Added Today',
      },
    ],
  };

  store.students = [created, ...store.students];
  store.feed = [
    {
      id: `evt-add-${Date.now()}`,
      studentId: created.id,
      studentName: created.name,
      action: `Added to Cadet Batch ${input.batch}`,
      locationLabel: 'Student Database',
      category: 'entry' as const,
      timestampLabel: 'Just now',
    },
    ...store.feed,
  ].slice(0, 25);

  writeServerStore(store);
  return created;
}

export function updateServerStudent(input: UpdateStudentInput): StudentRecord | null {
  const store = readServerStore();
  const target = store.students.find((s) => s.id === input.studentId);
  if (!target) return null;

  if (input.name?.trim()) target.name = input.name.trim();
  if (input.photoUrl) target.photoUrl = input.photoUrl;
  if (input.batch) {
    target.batch = input.batch;
    target.batchLabel =
      input.batch === '2026' ? 'Cadet Batch 2026 (Running)' : `Cadet Batch ${input.batch}`;
  }
  if (input.department?.trim()) target.department = input.department.trim();
  if (input.semester?.trim()) target.semester = input.semester.trim();
  if (typeof input.attendancePct === 'number' && !Number.isNaN(input.attendancePct)) {
    const pct = Math.max(0, Math.min(100, Math.round(input.attendancePct)));
    target.attendancePct = pct;
    target.missedPct = 100 - pct;
  }
  if (typeof input.previousMarks === 'number' && !Number.isNaN(input.previousMarks)) {
    target.previousMarks = Math.max(0, input.previousMarks);
  }
  if (typeof input.previousTotalMarks === 'number' && !Number.isNaN(input.previousTotalMarks)) {
    target.previousTotalMarks = Math.max(50, input.previousTotalMarks);
  }
  if (typeof input.gpa === 'number' && !Number.isNaN(input.gpa)) {
    target.gpa = Math.max(0, Math.min(4, Number(input.gpa.toFixed(2))));
  }
  if (input.resultStatus) target.resultStatus = input.resultStatus;
  if (input.parentName?.trim()) target.parentName = input.parentName.trim();
  if (input.parentPhone?.trim()) target.parentPhone = input.parentPhone.trim();
  if (input.parentDocumentNo?.trim()) target.parentDocumentNo = input.parentDocumentNo.trim();

  writeServerStore(store);
  return target;
}
