import {
  addStudentDocumentLocal,
  addStudentRecordLocal,
  deleteNoticeLocal,
  getLiveSnapshotLocal,
  publishExamResultLocal,
  publishNoticeLocal,
  recordAutomatedCheckInLocal,
  reviewStudentDocumentLocal,
  updateExamResultLocal,
  updateStudentLibraryReadingLocal,
  updateStudentProfileLocal,
  type AddStudentInput,
  type DocumentType,
  type LiveSnapshot,
  type NoticeCategory,
  type UpdateStudentInput,
} from '@/lib/campusData';

export interface BackendConnectionConfig {
  websiteApiUrl: string;
  scannerBridgeUrl: string;
}

const CONFIG_STORAGE_KEY = 'afmc_backend_connection_v1';
const ENV_API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ?? '';
const ENV_SCANNER_URL = process.env.NEXT_PUBLIC_SCANNER_BRIDGE_URL?.replace(/\/$/, '') ?? '';

export function getBackendConnectionConfig(): BackendConnectionConfig {
  if (typeof window === 'undefined') {
    return { websiteApiUrl: ENV_API_BASE, scannerBridgeUrl: ENV_SCANNER_URL };
  }
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) {
      return { websiteApiUrl: ENV_API_BASE, scannerBridgeUrl: ENV_SCANNER_URL };
    }
    const parsed = JSON.parse(raw) as Partial<BackendConnectionConfig>;
    return {
      websiteApiUrl: (parsed.websiteApiUrl ?? ENV_API_BASE).replace(/\/$/, ''),
      scannerBridgeUrl: (parsed.scannerBridgeUrl ?? ENV_SCANNER_URL).replace(/\/$/, ''),
    };
  } catch {
    return { websiteApiUrl: ENV_API_BASE, scannerBridgeUrl: ENV_SCANNER_URL };
  }
}

export function saveBackendConnectionConfig(config: BackendConnectionConfig): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(
      CONFIG_STORAGE_KEY,
      JSON.stringify({
        websiteApiUrl: config.websiteApiUrl.trim().replace(/\/$/, ''),
        scannerBridgeUrl: config.scannerBridgeUrl.trim().replace(/\/$/, ''),
      })
    );
  }
}

export function buildApiUrl(path: string): string {
  const { websiteApiUrl } = getBackendConnectionConfig();
  return websiteApiUrl ? `${websiteApiUrl}${path}` : path;
}

async function tryJsonFetch<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: 'no-store', ...init });
    const contentType = res.headers.get('content-type') ?? '';
    if (!res.ok || !contentType.includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchLiveCampusSnapshot(): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<LiveSnapshot>(buildApiUrl('/api/admin/live'));
  if (remote) return remote;
  return getLiveSnapshotLocal();
}

export async function triggerAutomatedCheckIn(input?: {
  studentId?: string;
  classCode?: string;
}): Promise<LiveSnapshot> {
  const { scannerBridgeUrl } = getBackendConnectionConfig();

  if (scannerBridgeUrl) {
    try {
      await fetch(`${scannerBridgeUrl}/status`, { cache: 'no-store' });
    } catch {
      // Non-blocking check for local scanner bridge
    }
  }

  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl('/api/hardware/fingerprint-checkin'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input ?? {}),
    }
  );
  if (remote?.snapshot) return remote.snapshot;

  recordAutomatedCheckInLocal(input);
  return getLiveSnapshotLocal();
}

export async function saveStudentDocument(input: {
  studentId: string;
  title: string;
  type: DocumentType;
  documentNumber: string;
  fileName?: string;
  fileSize?: string;
  fileDataUrl?: string;
  submittedByRole?: 'admin' | 'student';
}): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl('/api/admin/students/documents'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (remote?.snapshot) return remote.snapshot;

  addStudentDocumentLocal(input);
  return getLiveSnapshotLocal();
}

export async function reviewStudentDocument(input: {
  studentId: string;
  documentId: string;
  decision: 'success' | 'rejected';
}): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl('/api/admin/students/documents'),
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, role: 'admin' }),
    }
  );
  if (remote?.snapshot) return remote.snapshot;

  reviewStudentDocumentLocal(input);
  return getLiveSnapshotLocal();
}

export async function publishCampusNotice(input: {
  title: string;
  message: string;
  category: NoticeCategory;
  targetPhase: string;
  pinned?: boolean;
}): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl('/api/notices'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (remote?.snapshot) return remote.snapshot;

  publishNoticeLocal(input);
  return getLiveSnapshotLocal();
}

export async function removeCampusNotice(noticeId: string): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl(`/api/notices?id=${encodeURIComponent(noticeId)}`),
    { method: 'DELETE' }
  );
  if (remote?.snapshot) return remote.snapshot;

  deleteNoticeLocal(noticeId);
  return getLiveSnapshotLocal();
}

export async function setStudentReadingBook(
  studentId: string,
  bookTitle: string | null
): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl('/api/student/library'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, bookTitle }),
    }
  );
  if (remote?.snapshot) return remote.snapshot;

  updateStudentLibraryReadingLocal(studentId, bookTitle);
  return getLiveSnapshotLocal();
}

export async function publishExamResult(input: {
  studentId: string;
  subjectCode: string;
  examTitle: string;
  marksObtained: number;
  totalMarks: number;
  grade: string;
  remarks?: string;
}): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl('/api/exams'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, role: 'admin' }),
    }
  );
  if (remote?.snapshot) return remote.snapshot;

  publishExamResultLocal(input);
  return getLiveSnapshotLocal();
}

export async function updateExamResult(input: {
  id: string;
  marksObtained: number;
  totalMarks: number;
  grade: string;
  remarks?: string;
}): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl('/api/exams'),
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, role: 'admin' }),
    }
  );
  if (remote?.snapshot) return remote.snapshot;

  updateExamResultLocal(input);
  return getLiveSnapshotLocal();
}

export async function saveNewStudent(input: AddStudentInput): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl('/api/admin/students'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (remote?.snapshot) return remote.snapshot;

  addStudentRecordLocal(input);
  return getLiveSnapshotLocal();
}

export async function updateStudentProfile(input: UpdateStudentInput): Promise<LiveSnapshot> {
  const remote = await tryJsonFetch<{ snapshot: LiveSnapshot }>(
    buildApiUrl('/api/admin/students'),
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (remote?.snapshot) return remote.snapshot;

  updateStudentProfileLocal(input);
  return getLiveSnapshotLocal();
}
