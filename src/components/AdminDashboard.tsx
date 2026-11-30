'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import AdminOpsHub from '@/components/AdminOpsHub';
import ClassAttendanceView from '@/components/ClassAttendanceView';
import NoticeBoard from '@/components/NoticeBoard';
import StudentDatabase from '@/components/StudentDatabase';
import { useSubViewBack } from '@/lib/appSettings';
import {
  fetchLiveCampusSnapshot,
  getBackendConnectionConfig,
  publishCampusNotice,
  removeCampusNotice,
  saveBackendConnectionConfig,
  saveStudentDocument,
  triggerAutomatedCheckIn,
} from '@/lib/campusApi';
import type {
  LiveSnapshot,
  NoticeCategory,
  StudentActivityStatus,
  StudentDocument,
  StudentRecord,
} from '@/lib/campusData';

export type AdminTab = 'live' | 'classes' | 'students' | 'notices';

interface AdminDashboardProps {
  activeTab: AdminTab;
  currentUserId?: string;
  onChangeTab: (tab: AdminTab) => void;
  onSnapshotUpdate?: (snapshot: LiveSnapshot) => void;
}

function statusMeta(status: StudentActivityStatus): { label: string; className: string } {
  switch (status) {
    case 'in_class':
      return { label: 'In Class', className: 'badge-class' };
    case 'in_library':
      return { label: 'In Library', className: 'badge-library' };
    case 'on_campus':
      return { label: 'On Campus', className: 'badge-campus' };
    default:
      return { label: 'Not on Campus', className: 'badge-offline' };
  }
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter((p) => p !== 'Cadet')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function buildWhatsAppHref(phone: string, student: StudentRecord): string {
  const digits = phone.replace(/[^\d]/g, '');
  const statusText = student.currentClassCode
    ? `currently attending ${student.currentClassCode} (${student.currentRoom})`
    : student.readingBook
      ? `currently reading "${student.readingBook}" in the AFMC Central Library`
      : student.status === 'on_campus'
        ? 'currently on AFMC campus'
        : 'not checked in on AFMC campus today';

  const message = `Hello ${student.parentName}, AFMC Portal update regarding ${student.name} (${student.id}): ${statusText}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function buildSmsHref(phone: string, student: StudentRecord): string {
  const message = `AFMC update for ${student.name} (${student.id}): Attendance ${student.attendancePct}%.`;
  return `sms:${phone}?body=${encodeURIComponent(message)}`;
}

/** Mobile-first AFMC Admin Portal: Live Control Hub, Class Monitor, Student Portal, and Notice Board. */
export default function AdminDashboard({
  activeTab,
  currentUserId = 'admin@afmc.edu.bd',
  onChangeTab,
  onSnapshotUpdate,
}: AdminDashboardProps) {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState<StudentDocument['type']>('Parent NID');
  const [docNumber, setDocNumber] = useState('');
  const [docSaving, setDocSaving] = useState(false);
  const [docFeedback, setDocFeedback] = useState('');

  const [connectOpen, setConnectOpen] = useState(false);
  const [websiteApiUrl, setWebsiteApiUrl] = useState('');
  const [scannerBridgeUrl, setScannerBridgeUrl] = useState('');
  const [connectSaved, setConnectSaved] = useState('');

  useSubViewBack(Boolean(selectedStudentId), () => setSelectedStudentId(null), 40);
  useSubViewBack(connectOpen, () => setConnectOpen(false), 40);

  const fetchLive = useCallback(async () => {
    try {
      const data = await fetchLiveCampusSnapshot();
      setSnapshot(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cfg = getBackendConnectionConfig();
    setWebsiteApiUrl(cfg.websiteApiUrl);
    setScannerBridgeUrl(cfg.scannerBridgeUrl);
    fetchLive();
    const timer = window.setInterval(fetchLive, 5000);
    return () => window.clearInterval(timer);
  }, [fetchLive]);

  async function handleSimulateArrival() {
    setSimulating(true);
    try {
      const next = await triggerAutomatedCheckIn();
      setSnapshot(next);
    } finally {
      setSimulating(false);
    }
  }

  async function handleAddDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudentId || !docTitle.trim() || !docNumber.trim()) return;

    setDocSaving(true);
    setDocFeedback('');
    try {
      const next = await saveStudentDocument({
        studentId: selectedStudentId,
        title: docTitle,
        type: docType,
        documentNumber: docNumber,
      });
      setSnapshot(next);
      setDocTitle('');
      setDocNumber('');
      setDocFeedback('Document saved to student record.');
    } finally {
      setDocSaving(false);
    }
  }

  async function handlePublishNotice(input: {
    title: string;
    message: string;
    category: NoticeCategory;
    targetPhase: string;
    pinned: boolean;
  }) {
    const next = await publishCampusNotice(input);
    setSnapshot(next);
  }

  async function handleDeleteNotice(noticeId: string) {
    const next = await removeCampusNotice(noticeId);
    setSnapshot(next);
  }

  function handleSaveConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveBackendConnectionConfig({ websiteApiUrl, scannerBridgeUrl });
    setConnectSaved('Saved! App will sync with your Website & Local Scanner.');
    fetchLive();
  }

  const selectedStudent = useMemo<StudentRecord | null>(() => {
    if (!snapshot || !selectedStudentId) return null;
    return snapshot.students.find((s) => s.id === selectedStudentId) ?? null;
  }, [snapshot, selectedStudentId]);

  if (loading || !snapshot) {
    return <div className="panel-loading">Loading AFMC live monitor...</div>;
  }

  const { classes } = snapshot;

  return (
    <div className="admin-stack">
      {activeTab === 'live' && (
        <AdminOpsHub
          snapshot={snapshot}
          currentUserId={currentUserId}
          simulating={simulating}
          onSimulateArrival={handleSimulateArrival}
          onOpenConnect={() => {
            setConnectSaved('');
            setConnectOpen(true);
          }}
          onSelectStudent={(id) => setSelectedStudentId(id)}
          onChangeTab={onChangeTab}
          onSnapshotUpdate={(next) => {
            setSnapshot(next);
            onSnapshotUpdate?.(next);
          }}
        />
      )}

      {activeTab === 'classes' && (
        <ClassAttendanceView
          classes={classes}
          onSelectStudent={(id) => setSelectedStudentId(id)}
        />
      )}

      {activeTab === 'students' && (
        <StudentDatabase
          students={snapshot.students}
          role="admin"
          currentUserId={currentUserId}
          onSnapshotUpdate={(next) => {
            setSnapshot(next);
            onSnapshotUpdate?.(next);
          }}
        />
      )}

      {activeTab === 'notices' && (
        <NoticeBoard
          notices={snapshot.notices}
          canPublish
          onPublish={handlePublishNotice}
          onDelete={handleDeleteNotice}
        />
      )}

      {/* Bottom Sheet Modal: Student Details, Parent Contact & Documents */}
      {selectedStudent && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-modal-title"
          onClick={() => setSelectedStudentId(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-sheet-handle" aria-hidden="true" />
            <div className="modal-header">
              <div className="cadet-row-with-photo">
                <img
                  src={selectedStudent.photoUrl || '/cadets/cadet-m1.jpg'}
                  alt={selectedStudent.name}
                  className="cadet-avatar-row"
                  style={{ width: 48, height: 48 }}
                />
                <div>
                  <h3 id="student-modal-title">{selectedStudent.name}</h3>
                  <p className="panel-subtitle">
                    {selectedStudent.id} · {selectedStudent.department} · {selectedStudent.semester}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => setSelectedStudentId(null)}
              >
                Close
              </button>
            </div>

            <div className="modal-grid">
              <div className="info-box">
                <span>Live Location</span>
                <strong>
                  {selectedStudent.currentClassCode
                    ? `${selectedStudent.currentClassCode} (${selectedStudent.currentRoom})`
                    : selectedStudent.readingBook
                      ? `Library · ${selectedStudent.readingBook}`
                      : selectedStudent.currentRoom ?? 'Not on Campus'}
                </strong>
              </div>
              <div className="info-box">
                <span>Attendance / Missed</span>
                <strong>
                  {selectedStudent.attendancePct}% Attended · {selectedStudent.missedPct}% Missed
                </strong>
              </div>
              <div className="info-box">
                <span>Batch & Marks / GPA</span>
                <strong>
                  Batch {selectedStudent.batch ?? '2026'} · {selectedStudent.previousMarks ?? 390}/
                  {selectedStudent.previousTotalMarks ?? 500} · GPA{' '}
                  {(selectedStudent.gpa ?? 3.4).toFixed(2)} ({selectedStudent.resultStatus ?? 'Pass'})
                </strong>
              </div>
              <div className="info-box">
                <span>Parent ({selectedStudent.parentRelation})</span>
                <strong>{selectedStudent.parentName}</strong>
              </div>
              <div className="info-box">
                <span>Parent Doc & Phone</span>
                <strong>
                  {selectedStudent.parentDocumentNo} · {selectedStudent.parentPhone}
                </strong>
              </div>
            </div>

            <div className="comm-actions">
              <a className="action-btn is-call" href={`tel:${selectedStudent.parentPhone}`}>
                Call Parent
              </a>
              <a
                className="action-btn is-sms"
                href={buildSmsHref(selectedStudent.parentPhone, selectedStudent)}
              >
                Send SMS
              </a>
              <a
                className="action-btn is-whatsapp"
                href={buildWhatsAppHref(selectedStudent.parentPhone, selectedStudent)}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp
              </a>
            </div>

            <div className="docs-section">
              <h4>Student & Parent Documents Vault</h4>
              <div className="docs-list">
                {selectedStudent.documents.map((doc) => (
                  <div key={doc.id} className="doc-row">
                    <div>
                      <strong>{doc.title}</strong>
                      <span>
                        {doc.type} · Doc No: {doc.documentNumber} · {doc.updatedAt}
                      </span>
                    </div>
                    <span className="status-pill badge-class">
                      {doc.verified ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <form className="doc-upload-form" onSubmit={handleAddDocument}>
              <h4>Add New Document</h4>
              <div className="doc-form-grid">
                <input
                  type="text"
                  placeholder="Document title (e.g. Father NID)"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  required
                />
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as StudentDocument['type'])}
                  aria-label="Document type"
                >
                  <option value="Parent NID">Parent NID</option>
                  <option value="ID Card">ID Card</option>
                  <option value="Admission">Admission</option>
                  <option value="Transcript">Transcript</option>
                  <option value="Medical">Medical</option>
                </select>
                <input
                  type="text"
                  placeholder="Document No. (e.g. NID-1975...)"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  required
                />
                <button type="submit" className="btn-primary" disabled={docSaving}>
                  {docSaving ? 'Saving...' : 'Save Document'}
                </button>
              </div>
              {docFeedback ? <p className="doc-feedback">{docFeedback}</p> : null}
            </form>
          </div>
        </div>
      )}

      {/* Backend Website & Local Fingerprint Scanner Bridge Config Sheet */}
      {connectOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-modal-title"
          onClick={() => setConnectOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-sheet-handle" aria-hidden="true" />
            <div className="modal-header">
              <div>
                <h3 id="connect-modal-title">Website & Local Scanner Bridge</h3>
                <p className="panel-subtitle">
                  Connect your Next.js website & local fingerprint hardware devices
                </p>
              </div>
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => setConnectOpen(false)}
              >
                Close
              </button>
            </div>

            <form className="signin-form" onSubmit={handleSaveConnection}>
              <div className="field">
                <label htmlFor="website-api-url">Next.js Website API URL</label>
                <input
                  id="website-api-url"
                  type="url"
                  value={websiteApiUrl}
                  onChange={(e) => setWebsiteApiUrl(e.target.value)}
                  placeholder="https://portal.afmc.edu.bd (leave empty for local mode)"
                />
              </div>

              <div className="field">
                <label htmlFor="scanner-bridge-url">
                  Local Fingerprint Scanner Bridge URL
                </label>
                <input
                  id="scanner-bridge-url"
                  type="url"
                  value={scannerBridgeUrl}
                  onChange={(e) => setScannerBridgeUrl(e.target.value)}
                  placeholder="http://192.168.1.50:8080"
                />
              </div>

              <button type="submit" className="btn-primary">
                Save Connection
              </button>

              {connectSaved ? <p className="doc-feedback">{connectSaved}</p> : null}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
