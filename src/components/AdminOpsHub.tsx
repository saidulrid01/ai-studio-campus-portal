'use client';

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import ClassAttendanceView from '@/components/ClassAttendanceView';
import ExamResults from '@/components/ExamResults';
import {
  createInitialAdminOpsState,
  loadAdminOpsState,
  runStudentPerformanceAiCommand,
  saveAdminOpsState,
  type AdminOpsState,
  type DormComplaint,
  type PassKind,
  type PassRequest,
} from '@/lib/adminModulesData';
import {
  askGeminiWithStatus,
  generateSmartCampusReply,
  type AiChatTurn,
} from '@/lib/campusAiEngine';
import {
  PORTAL_LABELS,
  getStoredGeminiKey,
  useAppLanguage,
  useSubViewBack,
} from '@/lib/appSettings';
import { buildApiUrl, saveNewStudent, saveStudentDocument } from '@/lib/campusApi';
import {
  AI_CADET_AVATARS,
  type ActivityEvent,
  type BatchId,
  type DocumentType,
  type LiveSnapshot,
} from '@/lib/campusData';
import type { AdminTab } from '@/components/AdminDashboard';

export type AdminHubModule =
  | 'class_attendance'
  | 'result_processing'
  | 'dorm_complain'
  | 'outpass'
  | 'weekend'
  | 'leave'
  | 'summary_home'
  | 'siq_management'
  | 'dorm_meal'
  | 'teacher_performance'
  | 'student_performance_ai';

interface AdminOpsHubProps {
  snapshot: LiveSnapshot;
  currentUserId: string;
  simulating: boolean;
  onSimulateArrival: () => Promise<void>;
  onOpenConnect: () => void;
  onSelectStudent: (studentId: string) => void;
  onChangeTab: (tab: AdminTab) => void;
  onSnapshotUpdate: (snapshot: LiveSnapshot) => void;
}

interface HubTile {
  id: AdminHubModule;
  title: string;
  subtitle: string;
  badge: string;
  tone: string;
  icon: ReactNode;
}

/**
 * Modern 11-Module Admin Command Center replacing legacy Live Feed widgets
 * while keeping Bottom Navigation & all sub-modules cleanly integrated.
 */
export default function AdminOpsHub({
  snapshot,
  currentUserId,
  simulating,
  onSimulateArrival,
  onOpenConnect,
  onSelectStudent,
  onChangeTab,
  onSnapshotUpdate,
}: AdminOpsHubProps) {
  const [ops, setOps] = useState<AdminOpsState>(() => createInitialAdminOpsState());
  const [lang] = useAppLanguage();
  const bn = lang === 'bn';
  const t = PORTAL_LABELS[lang];
  const [activeModule, setActiveModule] = useState<AdminHubModule | null>(null);
  const [summaryFilter, setSummaryFilter] = useState<'all' | ActivityEvent['category']>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedOpsId, setExpandedOpsId] = useState<string | null>(null);
  const [quickModal, setQuickModal] = useState<'none' | 'add_person' | 'add_doc'>('none');

  useSubViewBack(Boolean(activeModule), () => {
    setActiveModule(null);
    setShowAddForm(false);
    setExpandedOpsId(null);
  }, 20);
  useSubViewBack(showAddForm, () => setShowAddForm(false), 35);
  useSubViewBack(quickModal !== 'none', () => setQuickModal('none'), 40);

  // Form states for quick admin additions inside modules
  const [cmpRoom, setCmpRoom] = useState('');
  const [cmpIssue, setCmpIssue] = useState('');
  const [cmpPriority, setCmpPriority] = useState<'High' | 'Normal'>('Normal');

  const [passCadetId, setPassCadetId] = useState(snapshot.students[0]?.id ?? 'AFMC-26-001');
  const [passReason, setPassReason] = useState('');
  const [passWindow, setPassWindow] = useState('');

  const [siqCadetId, setSiqCadetId] = useState(snapshot.students[0]?.id ?? 'AFMC-26-001');
  const [siqWard, setSiqWard] = useState('SIQ Bay · Bed 04');
  const [siqCondition, setSiqCondition] = useState('');
  const [siqDays, setSiqDays] = useState('2');

  // Total AI Student Performance Controls
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [aiRunning, setAiRunning] = useState(false);
  const [aiMessages, setAiMessages] = useState<Array<AiChatTurn & { id: string }>>([]);

  // Quick Add Person & Add Document Modal Controls (Available across all Hub modules)
  const [qPersonName, setQPersonName] = useState('');
  const [qPersonBatch, setQPersonBatch] = useState<BatchId>('2026');
  const [qPersonDept, setQPersonDept] = useState('Medicine');
  const [qPersonParent, setQPersonParent] = useState('');
  const [qPersonPhone, setQPersonPhone] = useState('+88017');
  const [qPersonPhoto, setQPersonPhoto] = useState<string>(AI_CADET_AVATARS[0]);
  const [qDocStudentId, setQDocStudentId] = useState(snapshot.students[0]?.id ?? 'AFMC-26-001');
  const [qDocTitle, setQDocTitle] = useState('');
  const [qDocType, setQDocType] = useState<DocumentType>('NID Card');
  const [qDocNum, setQDocNum] = useState('');
  const [qSaving, setQSaving] = useState(false);
  const [qFeedback, setQFeedback] = useState('');

  useEffect(() => {
    setOps(loadAdminOpsState());
  }, []);

  function updateOps(updater: (prev: AdminOpsState) => AdminOpsState) {
    setOps((prev) => {
      const next = updater(prev);
      saveAdminOpsState(next);
      return next;
    });
  }

  const pendingComplaints = ops.complaints.filter((c) => c.status !== 'Resolved').length;
  const pendingOutpass = ops.passes.filter((p) => p.kind === 'outpass' && p.status === 'Pending').length;
  const pendingWeekend = ops.passes.filter((p) => p.kind === 'weekend' && p.status === 'Pending').length;
  const pendingLeave = ops.passes.filter((p) => p.kind === 'leave' && p.status === 'Pending').length;
  const activeSiqCount = ops.siqList.filter((s) => s.status === 'Active SIQ').length;
  const lunchMeals = ops.meals.filter((m) => m.lunch).length;
  const teacherAvg =
    ops.teachers.length > 0
      ? Math.round(
          ops.teachers.reduce((sum, t) => sum + t.punctualityPct, 0) / ops.teachers.length
        )
      : 0;
  const totalPassedCount = snapshot.students.filter(
    (s) => (s.resultStatus ?? ((s.gpa ?? 3.4) >= 2.0 ? 'Pass' : 'Fail')) === 'Pass'
  ).length;

  const tiles: HubTile[] = useMemo(
    () => [
      {
        id: 'class_attendance',
        title: 'Class Attendance',
        subtitle: `${snapshot.classes.length} active rooms`,
        badge: `${snapshot.summary.inClassCount} In Class`,
        tone: 'blue',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="4" width="18" height="17" rx="3" />
            <path d="M8 2v4M16 2v4M3 10h18M9 15l2 2 4-4" />
          </svg>
        ),
      },
      {
        id: 'result_processing',
        title: 'Result Processing',
        subtitle: 'Publish & edit marks',
        badge: `${snapshot.examResults.length} Records`,
        tone: 'indigo',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        ),
      },
      {
        id: 'dorm_complain',
        title: 'Dorm Complain Management',
        subtitle: 'Hostel & room issues',
        badge: `${pendingComplaints} Open`,
        tone: 'orange',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
          </svg>
        ),
      },
      {
        id: 'outpass',
        title: 'Outpass',
        subtitle: 'Short gate exit passes',
        badge: `${pendingOutpass} Pending`,
        tone: 'cyan',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        ),
      },
      {
        id: 'weekend',
        title: 'Weekend',
        subtitle: 'Weekend home passes',
        badge: `${pendingWeekend} Pending`,
        tone: 'violet',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 3" />
          </svg>
        ),
      },
      {
        id: 'leave',
        title: 'Leave',
        subtitle: 'Medical & earned leave',
        badge: `${pendingLeave} Pending`,
        tone: 'rose',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="8" y1="13" x2="16" y2="13" />
            <line x1="8" y1="17" x2="13" y2="17" />
          </svg>
        ),
      },
      {
        id: 'summary_home',
        title: 'Summary in Home',
        subtitle: 'KPIs, live feed & bridge',
        badge: `${snapshot.summary.activeCount}/${snapshot.summary.totalStudents} Active`,
        tone: 'emerald',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
          </svg>
        ),
      },
      {
        id: 'siq_management',
        title: 'SIQ Management',
        subtitle: 'Sick in Quarters roster',
        badge: `${activeSiqCount} Active SIQ`,
        tone: 'teal',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M12 8v8M8 12h8" />
          </svg>
        ),
      },
      {
        id: 'dorm_meal',
        title: 'Dorm Meal Management',
        subtitle: 'Cadet mess & diet menu',
        badge: `${lunchMeals}/${ops.meals.length} Lunch`,
        tone: 'amber',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 3v7a4 4 0 0 0 4 4v7M10 3v18M16 3v7a4 4 0 0 0 4 4v7" />
          </svg>
        ),
      },
      {
        id: 'teacher_performance',
        title: 'Teacher Performance',
        subtitle: 'Faculty classes & scores',
        badge: `${teacherAvg}% Punctual`,
        tone: 'sky',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        ),
      },
    ],
    [
      snapshot,
      pendingComplaints,
      pendingOutpass,
      pendingWeekend,
      pendingLeave,
      activeSiqCount,
      lunchMeals,
      ops.meals.length,
      teacherAvg,
    ]
  );

  function handlePassAction(id: string, status: PassRequest['status']) {
    updateOps((prev) => ({
      ...prev,
      passes: prev.passes.map((p) => (p.id === id ? { ...p, status } : p)),
    }));
  }

  function handleAddPass(event: FormEvent<HTMLFormElement>, kind: PassKind) {
    event.preventDefault();
    if (!passReason.trim() || !passWindow.trim()) return;
    const student = snapshot.students.find((s) => s.id === passCadetId) ?? snapshot.students[0];
    const req: PassRequest = {
      id: `pass-${Date.now()}`,
      kind,
      cadetId: student.id,
      cadetName: student.name,
      reason: passReason.trim(),
      timeWindow: passWindow.trim(),
      status: 'Pending',
    };
    updateOps((prev) => ({ ...prev, passes: [req, ...prev.passes] }));
    setPassReason('');
    setPassWindow('');
  }

  function handleAddComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cmpRoom.trim() || !cmpIssue.trim()) return;
    const item: DormComplaint = {
      id: `cmp-${Date.now()}`,
      roomNo: cmpRoom.trim(),
      cadetName: 'AFMC Dorm Warden',
      issue: cmpIssue.trim(),
      priority: cmpPriority,
      status: 'Pending',
      reportedAt: 'Just now',
    };
    updateOps((prev) => ({ ...prev, complaints: [item, ...prev.complaints] }));
    setCmpRoom('');
    setCmpIssue('');
  }

  function handleAddSiq(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!siqCondition.trim()) return;
    const student = snapshot.students.find((s) => s.id === siqCadetId) ?? snapshot.students[0];
    updateOps((prev) => ({
      ...prev,
      siqList: [
        {
          id: `siq-${Date.now()}`,
          cadetId: student.id,
          cadetName: student.name,
          wardBed: siqWard.trim() || 'SIQ Bay',
          condition: siqCondition.trim(),
          restDays: Math.max(1, Number(siqDays) || 1),
          status: 'Active SIQ',
          updatedAt: 'Just now',
        },
        ...prev.siqList,
      ],
    }));
    setSiqCondition('');
  }

  async function handleQuickAddPerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!qPersonName.trim() || !qPersonParent.trim() || !qPersonPhone.trim()) return;
    setQSaving(true);
    setQFeedback('');
    try {
      const updated = await saveNewStudent({
        name: qPersonName.trim().startsWith('Cadet') ? qPersonName.trim() : `Cadet ${qPersonName.trim()}`,
        batch: qPersonBatch,
        department: qPersonDept.trim() || 'Medicine',
        photoUrl: qPersonPhoto,
        parentName: qPersonParent.trim(),
        parentPhone: qPersonPhone.trim(),
      });
      onSnapshotUpdate(updated);
      setQPersonName('');
      setQPersonParent('');
      setQFeedback('New person added to AFMC Database!');
      setQuickModal('none');
    } finally {
      setQSaving(false);
    }
  }

  async function handleQuickAddDoc(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!qDocStudentId || !qDocTitle.trim() || !qDocNum.trim()) return;
    setQSaving(true);
    setQFeedback('');
    try {
      const updated = await saveStudentDocument({
        studentId: qDocStudentId,
        title: qDocTitle.trim(),
        type: qDocType,
        documentNumber: qDocNum.trim(),
        submittedByRole: 'admin',
      });
      onSnapshotUpdate(updated);
      setQDocTitle('');
      setQDocNum('');
      setQFeedback('Document attached & marked Success!');
      setQuickModal('none');
    } finally {
      setQSaving(false);
    }
  }

  async function executeAiControl(promptText: string) {
    const clean = promptText.trim();
    if (!clean || aiRunning) return;
    setAiRunning(true);
    setAiPrompt('');
    const userTurn = { id: `hu-${Date.now()}`, sender: 'user' as const, text: clean };
    const nextHistory = [...aiMessages, userTurn];
    setAiMessages(nextHistory);

    const pushReply = (replyText: string) => {
      setAiResponse(replyText);
      setAiMessages((prev) => [...prev, { id: `ha-${Date.now()}`, sender: 'ai', text: replyText }]);
    };

    try {
      const outcome = runStudentPerformanceAiCommand(clean, ops, snapshot);
      if (outcome.changed) {
        updateOps(() => outcome.nextState);
        pushReply(outcome.reply);
        return;
      }

      // Check Admin-configured API Key from Settings or server-side .env.local key
      const savedKey = getStoredGeminiKey().trim();
      if (savedKey) {
        const geminiRes = await askGeminiWithStatus({
          apiKey: savedKey,
          prompt: clean,
          role: 'admin',
          userId: currentUserId,
          snapshot,
          history: nextHistory,
        });
        if (geminiRes.reply) {
          pushReply(geminiRes.reply);
          return;
        }
        if (geminiRes.error) {
          pushReply(`AI API error: ${geminiRes.error}`);
          return;
        }
      }

      try {
        const res = await fetch(buildApiUrl('/api/ai/assistant'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: clean,
            role: 'admin',
            userId: currentUserId,
            apiKey: savedKey || undefined,
            history: nextHistory,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { reply?: string; mode?: string };
          if (data.mode === 'gemini' && data.reply) {
            pushReply(data.reply);
            return;
          }
        }
      } catch {
        // Offline APK or static export falls back cleanly below
      }

      const fallbackReply = /(batch|2024|2025|2026|pass|fail|gpa|mark|হ্যালো|কেমন|সালাম|পাস|ফেল|ব্যাচ)/i.test(clean)
        ? generateSmartCampusReply(clean, 'admin', currentUserId, snapshot)
        : outcome.reply;
      pushReply(fallbackReply);
    } finally {
      setAiRunning(false);
    }
  }

  function renderPassModule(kind: PassKind, heading: string, windowPlaceholder: string) {
    const filtered = ops.passes.filter((p) => p.kind === kind);
    return (
      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">{heading}</h2>
          <button
            type="button"
            className="btn-outline-sm"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            {showAddForm ? 'Close' : `+ ${heading}`}
          </button>
        </div>

        {showAddForm && (
          <form className="doc-upload-form" onSubmit={(e) => { handleAddPass(e, kind); setShowAddForm(false); }}>
            <div className="doc-form-grid">
              <select
                value={passCadetId}
                onChange={(e) => setPassCadetId(e.target.value)}
                aria-label="Select cadet"
              >
                {snapshot.students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.id})
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder={windowPlaceholder}
                value={passWindow}
                onChange={(e) => setPassWindow(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Reason"
                value={passReason}
                onChange={(e) => setPassReason(e.target.value)}
                required
              />
              <button type="submit" className="btn-primary">
                Save
              </button>
            </div>
          </form>
        )}

        <div className="ops-list">
          {filtered.map((item) => {
            const isOpen = expandedOpsId === item.id;
            return (
              <div
                key={item.id}
                className="ops-row-card"
                onClick={() => setExpandedOpsId(isOpen ? null : item.id)}
              >
                <div className="ops-row-top">
                  <div>
                    <strong>{item.cadetName}</strong>
                    <span className="doc-meta-line">{item.cadetId}</span>
                  </div>
                  <span
                    className={`status-pill ${
                      item.status === 'Approved'
                        ? 'badge-success'
                        : item.status === 'Rejected'
                          ? 'badge-rejected'
                          : 'badge-pending'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                {isOpen && (
                  <>
                    <p className="feed-action">
                      {item.reason} · {item.timeWindow}
                    </p>
                    <div className="review-actions-row" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="action-btn is-approve"
                        onClick={() => handlePassAction(item.id, 'Approved')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="action-btn is-reject"
                        onClick={() => handlePassAction(item.id, 'Rejected')}
                      >
                        Reject
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  const quickActionModal =
    quickModal !== 'none' ? (
      <div
        className="modal-backdrop"
        role="dialog"
        aria-modal="true"
        onClick={() => setQuickModal('none')}
      >
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-sheet-handle" aria-hidden="true" />
          <div className="modal-header">
            <div>
              <h3>
                {quickModal === 'add_person'
                  ? bn
                    ? 'নতুন শিক্ষার্থী / ব্যক্তি যোগ করুন'
                    : 'Add New Student / Person'
                  : bn
                    ? 'শিক্ষার্থীর ডকুমেন্ট যোগ করুন'
                    : 'Attach Student Document'}
              </h3>
              <p className="panel-subtitle">
                {quickModal === 'add_person'
                  ? 'Assign AI photo & save directly into batch'
                  : 'Verify NID, Birth Certificate or Extra Papers'}
              </p>
            </div>
            <button type="button" className="btn-outline-sm" onClick={() => setQuickModal('none')}>
              Close
            </button>
          </div>

          {quickModal === 'add_person' ? (
            <form className="doc-upload-form" onSubmit={handleQuickAddPerson}>
              <div className="avatar-presets-row">
                {AI_CADET_AVATARS.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    className={`avatar-preset-btn ${qPersonPhoto === url ? 'is-selected' : ''}`}
                    onClick={() => setQPersonPhoto(url)}
                  >
                    <img src={url} alt={`AI Cadet ${idx + 1}`} />
                  </button>
                ))}
              </div>
              <div className="doc-form-grid">
                <input
                  type="text"
                  placeholder="Cadet / Person Name"
                  value={qPersonName}
                  onChange={(e) => setQPersonName(e.target.value)}
                  required
                />
                <select
                  value={qPersonBatch}
                  onChange={(e) => setQPersonBatch(e.target.value as BatchId)}
                  aria-label="Batch"
                >
                  <option value="2026">Cadet Batch 2026 (Running)</option>
                  <option value="2025">Cadet Batch 2025</option>
                  <option value="2024">Cadet Batch 2024</option>
                </select>
                <input
                  type="text"
                  placeholder="Department (e.g. Medicine)"
                  value={qPersonDept}
                  onChange={(e) => setQPersonDept(e.target.value)}
                  required
                />
                <input
                  type="text"
                  placeholder="Parent Name"
                  value={qPersonParent}
                  onChange={(e) => setQPersonParent(e.target.value)}
                  required
                />
                <input
                  type="tel"
                  placeholder="Parent Phone"
                  value={qPersonPhone}
                  onChange={(e) => setQPersonPhone(e.target.value)}
                  required
                />
                <button type="submit" className="btn-primary" disabled={qSaving}>
                  {qSaving ? 'Saving...' : '+ Add Person'}
                </button>
              </div>
            </form>
          ) : (
            <form className="doc-upload-form" onSubmit={handleQuickAddDoc}>
              <div className="doc-form-grid">
                <select
                  value={qDocStudentId}
                  onChange={(e) => setQDocStudentId(e.target.value)}
                  aria-label="Select Student"
                >
                  {snapshot.students.slice(0, 60).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.id})
                    </option>
                  ))}
                </select>
                <select
                  value={qDocType}
                  onChange={(e) => setQDocType(e.target.value as DocumentType)}
                  aria-label="Document Type"
                >
                  <option value="NID Card">NID Card</option>
                  <option value="Birth Certificate">Birth Certificate</option>
                  <option value="Parent NID">Parent NID</option>
                  <option value="Extra Papers">Extra Papers</option>
                  <option value="Medical">Medical</option>
                </select>
                <input
                  type="text"
                  placeholder="Document Title"
                  value={qDocTitle}
                  onChange={(e) => setQDocTitle(e.target.value)}
                  required
                />
                <input
                  type="text"
                  placeholder="Document / NID No."
                  value={qDocNum}
                  onChange={(e) => setQDocNum(e.target.value)}
                  required
                />
                <button type="submit" className="btn-primary" disabled={qSaving}>
                  {qSaving ? 'Saving...' : '+ Attach & Verify Document'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    ) : null;

  // Root Grid View: Clean Rounded Blue Logo + Option Name Grid (matching reference UI kit)
  if (!activeModule) {
    return (
      <div className="ops-hub">
        <div className="kit-hub-banner">
          <div>
            <h2 className="kit-hub-title">{t.hubTitle}</h2>
            <p className="kit-hub-sub">
              {snapshot.summary.totalStudents} {t.cadetsLabel}
            </p>
          </div>
          <span className="kit-hub-emblem" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </span>
        </div>

        {qFeedback ? <p className="doc-feedback">{qFeedback}</p> : null}

        {/* Pure Icon Logo + Name Grid (2 columns, zero front clutter) */}
        <div className="kit-logo-grid">
          {tiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              className="kit-logo-tile"
              onClick={() => {
                setAiResponse('');
                setShowAddForm(false);
                setExpandedOpsId(null);
                setActiveModule(tile.id);
              }}
            >
              <span className="kit-logo-icon">{tile.icon}</span>
              <strong className="kit-logo-name">{tile.title}</strong>
            </button>
          ))}

          {/* Add Person / Cadet Tile */}
          <button
            type="button"
            className="kit-logo-tile is-add-tile"
            onClick={() => {
              setQFeedback('');
              setQuickModal('add_person');
            }}
          >
            <span className="kit-logo-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <path d="M20 8v6M17 11h6" />
              </svg>
            </span>
            <strong className="kit-logo-name">
              {bn ? 'শিক্ষার্থী যোগ (Add)' : 'Add Student'}
            </strong>
          </button>

          {/* AFMC AI Assistant Monogram Tile */}
          <button
            type="button"
            className="kit-logo-tile is-ai-tile"
            onClick={() => {
              setActiveModule('student_performance_ai');
              setAiResponse('');
            }}
          >
            <span className="kit-logo-icon">
              <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.8">
                <path d="M32 6L52 14V30C52 43 43 53 32 58C21 53 12 43 12 30V14L32 6Z" />
                <text x="32" y="24" textAnchor="middle" fill="currentColor" stroke="none" fontSize="9" fontWeight="800">
                  AFMC
                </text>
                <text x="32" y="42" textAnchor="middle" fill="currentColor" stroke="none" fontSize="18" fontWeight="900">
                  AI
                </text>
              </svg>
            </span>
            <strong className="kit-logo-name">AFMC AI</strong>
          </button>
        </div>

        {quickActionModal}
      </div>
    );
  }

  const summaryFeed = snapshot.feed.filter(
    (item) => summaryFilter === 'all' || item.category === summaryFilter
  );

  return (
    <div className="ops-hub">
      {qFeedback ? <p className="doc-feedback">{qFeedback}</p> : null}
      {quickActionModal}

      {activeModule === 'class_attendance' && (
        <ClassAttendanceView
          classes={snapshot.classes}
          bn={bn}
          onSelectStudent={onSelectStudent}
        />
      )}

      {activeModule === 'result_processing' && (
        <ExamResults
          role="admin"
          currentUserId={currentUserId}
          students={snapshot.students}
          examResults={snapshot.examResults}
          onSnapshotUpdate={onSnapshotUpdate}
        />
      )}

      {activeModule === 'dorm_complain' && (
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">Dorm Complaints</h2>
            <button
              type="button"
              className="btn-outline-sm"
              onClick={() => setShowAddForm((prev) => !prev)}
            >
              {showAddForm ? 'Close' : '+ Add'}
            </button>
          </div>

          {showAddForm && (
            <form className="doc-upload-form" onSubmit={(e) => { handleAddComplaint(e); setShowAddForm(false); }}>
              <div className="doc-form-grid">
                <input
                  type="text"
                  placeholder="Dorm / Room"
                  value={cmpRoom}
                  onChange={(e) => setCmpRoom(e.target.value)}
                  required
                />
                <select
                  value={cmpPriority}
                  onChange={(e) => setCmpPriority(e.target.value as 'High' | 'Normal')}
                  aria-label="Priority"
                >
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                </select>
                <input
                  type="text"
                  placeholder="Complaint details"
                  value={cmpIssue}
                  onChange={(e) => setCmpIssue(e.target.value)}
                  required
                />
                <button type="submit" className="btn-primary">
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="ops-list">
            {ops.complaints.map((cmp) => {
              const isOpen = expandedOpsId === cmp.id;
              return (
                <div
                  key={cmp.id}
                  className="ops-row-card"
                  onClick={() => setExpandedOpsId(isOpen ? null : cmp.id)}
                >
                  <div className="ops-row-top">
                    <div>
                      <strong>{cmp.roomNo}</strong>
                      <span className="doc-meta-line">{cmp.cadetName}</span>
                    </div>
                    <span
                      className={`status-pill ${
                        cmp.status === 'Resolved' ? 'badge-success' : 'badge-pending'
                      }`}
                    >
                      {cmp.status}
                    </span>
                  </div>
                  {isOpen && (
                    <>
                      <p className="feed-action">{cmp.issue}</p>
                      <div className="review-actions-row" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="action-btn is-approve"
                          onClick={() =>
                            updateOps((prev) => ({
                              ...prev,
                              complaints: prev.complaints.map((c) =>
                                c.id === cmp.id ? { ...c, status: 'Resolved' } : c
                              ),
                            }))
                          }
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          className="action-btn is-docs"
                          onClick={() =>
                            updateOps((prev) => ({
                              ...prev,
                              complaints: prev.complaints.map((c) =>
                                c.id === cmp.id ? { ...c, status: 'In Progress' } : c
                              ),
                            }))
                          }
                        >
                          In Progress
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeModule === 'outpass' &&
        renderPassModule('outpass', 'Outpass', 'Time window')}

      {activeModule === 'weekend' &&
        renderPassModule('weekend', 'Weekend', 'Weekend dates')}

      {activeModule === 'leave' &&
        renderPassModule('leave', 'Leave', 'Leave dates')}

      {activeModule === 'summary_home' && (
        <>
          <div className="live-status-bar">
            <div className="live-indicator">
              <span className="pulse-dot" aria-hidden="true" />
              <strong>SUMMARY</strong>
            </div>
            <div className="bar-actions">
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => onChangeTab('notices')}
              >
                + Notice
              </button>
              <button type="button" className="btn-outline-sm" onClick={onOpenConnect}>
                Connect
              </button>
              <button
                type="button"
                className="btn-outline-sm"
                onClick={onSimulateArrival}
                disabled={simulating}
              >
                {simulating ? 'Syncing...' : 'Scan'}
              </button>
            </div>
          </div>

          <div className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-label">Active Now</span>
              <strong className="kpi-value">{snapshot.summary.activeCount}</strong>
            </div>
            <div className="kpi-card is-blue">
              <span className="kpi-label">In Class</span>
              <strong className="kpi-value">{snapshot.summary.inClassCount}</strong>
            </div>
            <div className="kpi-card is-teal">
              <span className="kpi-label">In Library</span>
              <strong className="kpi-value">{snapshot.summary.inLibraryCount}</strong>
            </div>
            <div className="kpi-card is-amber">
              <span className="kpi-label">Absent</span>
              <strong className="kpi-value">{snapshot.summary.absentCount}</strong>
            </div>
          </div>

          <section className="panel-card">
            <div className="panel-header">
              <h2 className="panel-title">Activity</h2>
            </div>
            <div className="filter-pills">
              {(
                [
                  ['all', 'All'],
                  ['class', 'Class'],
                  ['library', 'Library'],
                  ['entry', 'Entry'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={`filter-pill ${summaryFilter === k ? 'is-active' : ''}`}
                  onClick={() => setSummaryFilter(k)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="feed-list">
              {summaryFeed.map((item) => (
                <article key={item.id} className="feed-item">
                  <div className="feed-body">
                    <div className="feed-top">
                      <button
                        type="button"
                        className="feed-name-btn"
                        onClick={() => onSelectStudent(item.studentId)}
                      >
                        {item.studentName}
                      </button>
                      <span className="feed-time">{item.timestampLabel}</span>
                    </div>
                    <p className="feed-action">{item.action}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      {activeModule === 'siq_management' && (
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">SIQ Management</h2>
            <button
              type="button"
              className="btn-outline-sm"
              onClick={() => setShowAddForm((prev) => !prev)}
            >
              {showAddForm ? 'Close' : '+ Admit'}
            </button>
          </div>

          {showAddForm && (
            <form className="doc-upload-form" onSubmit={(e) => { handleAddSiq(e); setShowAddForm(false); }}>
              <div className="doc-form-grid">
                <select
                  value={siqCadetId}
                  onChange={(e) => setSiqCadetId(e.target.value)}
                  aria-label="Cadet"
                >
                  {snapshot.students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.id})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Ward / Bed"
                  value={siqWard}
                  onChange={(e) => setSiqWard(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Condition"
                  value={siqCondition}
                  onChange={(e) => setSiqCondition(e.target.value)}
                  required
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Days"
                  value={siqDays}
                  onChange={(e) => setSiqDays(e.target.value)}
                />
                <button type="submit" className="btn-primary">
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="ops-list">
            {ops.siqList.map((siq) => {
              const isOpen = expandedOpsId === siq.id;
              return (
                <div
                  key={siq.id}
                  className="ops-row-card"
                  onClick={() => setExpandedOpsId(isOpen ? null : siq.id)}
                >
                  <div className="ops-row-top">
                    <div>
                      <strong>{siq.cadetName}</strong>
                      <span className="doc-meta-line">{siq.wardBed}</span>
                    </div>
                    <span
                      className={`status-pill ${
                        siq.status === 'Recovered' ? 'badge-success' : 'badge-pending'
                      }`}
                    >
                      {siq.status}
                    </span>
                  </div>
                  {isOpen && (
                    <>
                      <p className="feed-action">
                        {siq.condition} · {siq.restDays}d
                      </p>
                      <div className="review-actions-row" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="action-btn is-approve"
                          onClick={() =>
                            updateOps((prev) => ({
                              ...prev,
                              siqList: prev.siqList.map((x) =>
                                x.id === siq.id
                                  ? {
                                      ...x,
                                      status: x.status === 'Active SIQ' ? 'Recovered' : 'Active SIQ',
                                      updatedAt: 'Updated now',
                                    }
                                  : x
                              ),
                            }))
                          }
                        >
                          {siq.status === 'Active SIQ' ? 'Mark Recovered' : 'Re-open'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeModule === 'dorm_meal' && (
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">Dorm Meal</h2>
          </div>

          <div className="ops-list">
            {ops.meals.map((meal) => (
              <div key={meal.cadetId} className="ops-row-card">
                <div className="ops-row-top">
                  <div>
                    <strong>{meal.cadetName}</strong>
                    <span className="doc-meta-line">Room {meal.roomNo}</span>
                  </div>
                </div>
                <div className="meal-toggle-row">
                  {(['breakfast', 'lunch', 'dinner'] as const).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={`meal-pill ${meal[slot] ? 'is-on' : 'is-off'}`}
                      onClick={() =>
                        updateOps((prev) => ({
                          ...prev,
                          meals: prev.meals.map((m) =>
                            m.cadetId === meal.cadetId ? { ...m, [slot]: !m[slot] } : m
                          ),
                        }))
                      }
                    >
                      {slot.toUpperCase()}: {meal[slot] ? 'ON' : 'OFF'}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeModule === 'teacher_performance' && (
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">Teacher Performance</h2>
          </div>

          <div className="ops-list">
            {ops.teachers.map((t) => {
              const isOpen = expandedOpsId === t.id;
              return (
                <div
                  key={t.id}
                  className="ops-row-card"
                  onClick={() => setExpandedOpsId(isOpen ? null : t.id)}
                >
                  <div className="ops-row-top">
                    <div>
                      <strong>{t.name}</strong>
                      <span className="doc-meta-line">
                        {t.subjectCode} · {t.department}
                      </span>
                    </div>
                    <span className="status-pill badge-success">
                      ★ {t.rating.toFixed(1)} · {t.punctualityPct}%
                    </span>
                  </div>
                  {isOpen && <p className="feed-action">{t.remark}</p>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeModule === 'student_performance_ai' && (
        <div className="admin-stack">
          <section className="ai-mono-hero">
            <div className="ai-mono-crest" aria-hidden="true">
              <span>AFMC</span>
              <strong>AI</strong>
            </div>
            <h2 className="panel-title">AFMC AI</h2>

            <form
              style={{ width: '100%' }}
              onSubmit={(e) => {
                e.preventDefault();
                executeAiControl(aiPrompt);
              }}
            >
              <div className="ai-composer-pill">
                <input
                  type="text"
                  placeholder={bn ? 'AFMC AI-কে জিজ্ঞেস করুন...' : 'Ask AFMC AI...'}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                />
                <button
                  type="button"
                  className="ai-pill-mic"
                  aria-label="Speak command to AFMC AI"
                  onClick={() => {
                    const win = window as unknown as {
                      SpeechRecognition?: new () => {
                        lang: string;
                        interimResults: boolean;
                        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
                        start: () => void;
                      };
                      webkitSpeechRecognition?: new () => {
                        lang: string;
                        interimResults: boolean;
                        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
                        start: () => void;
                      };
                    };
                    const Rec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
                    if (!Rec) {
                      executeAiControl('Batch 2026 Pass/Fail');
                      return;
                    }
                    const rec = new Rec();
                    rec.lang = bn ? 'bn-BD' : 'en-US';
                    rec.interimResults = false;
                    rec.onresult = (ev) => {
                      const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
                      if (spoken) executeAiControl(spoken);
                    };
                    try {
                      rec.start();
                    } catch {
                      // Ignore mic busy state
                    }
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="23" />
                  </svg>
                </button>
                <button
                  type="submit"
                  className="ai-pill-send"
                  disabled={aiRunning || !aiPrompt.trim()}
                  aria-label="Send"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                </button>
              </div>
            </form>
          </section>

          {aiMessages.length > 0 ? (
            <div className="ai-hub-thread">
              {aiMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`ai-hub-turn ${msg.sender === 'user' ? 'is-user' : 'is-ai'}`}
                >
                  {msg.text}
                </div>
              ))}
            </div>
          ) : (
            aiResponse && <div className="ai-ctrl-output">{aiResponse}</div>
          )}

          {/* Show matched cadet cards only when user searches/asks about a name, ID or batch */}
          {aiMessages.length > 0 &&
            (() => {
              const lastUser = [...aiMessages].reverse().find((m) => m.sender === 'user')?.text ?? '';
              const q = lastUser.trim().toLowerCase();
              const hits = q
                ? snapshot.students
                    .filter(
                      (s) =>
                        s.id.toLowerCase().includes(q) ||
                        s.name.toLowerCase().includes(q) ||
                        (q.includes('fail') && s.resultStatus === 'Fail')
                    )
                    .slice(0, 5)
                : [];
              if (hits.length === 0) return null;
              return (
                <section className="panel-card">
                  <div className="ops-list">
                    {hits.map((st) => (
                      <div key={st.id} className="ops-row-card">
                        <div className="ops-row-top">
                          <div className="cadet-row-with-photo">
                            <img
                              src={st.photoUrl || AI_CADET_AVATARS[0]}
                              alt={st.name}
                              className="cadet-avatar-row"
                            />
                            <div>
                              <strong>{st.name}</strong>
                              <span className="doc-meta-line">
                                {st.id} · Marks {st.previousMarks ?? 390}/
                                {st.previousTotalMarks ?? 500} · GPA {(st.gpa ?? 3.4).toFixed(2)} (
                                {st.resultStatus ?? 'Pass'})
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn-outline-sm"
                            onClick={() => onSelectStudent(st.id)}
                          >
                            Open
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })()}
        </div>
      )}
    </div>
  );
}
