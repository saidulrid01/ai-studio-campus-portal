'use client';

import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { PORTAL_LABELS, useAppLanguage, useSubViewBack } from '@/lib/appSettings';
import {
  reviewStudentDocument,
  saveNewStudent,
  saveStudentDocument,
  updateStudentProfile,
} from '@/lib/campusApi';
import {
  AI_CADET_AVATARS,
  CADET_BATCH_FOLDERS,
  type BatchFolderMeta,
  type BatchId,
  type DocumentType,
  type LiveSnapshot,
  type ResultStatus,
  type StudentDocument,
  type StudentRecord,
} from '@/lib/campusData';

interface StudentDatabaseProps {
  students: StudentRecord[];
  role: 'admin' | 'student';
  currentUserId: string;
  onSnapshotUpdate: (snapshot: LiveSnapshot) => void;
  onOpenExamResults?: () => void;
}

const DOC_TYPES: DocumentType[] = [
  'NID Card',
  'Birth Certificate',
  'Parent NID',
  'Extra Papers',
  'ID Card',
  'Admission',
  'Transcript',
  'Medical',
];

function inferBatchId(student: StudentRecord): BatchId {
  if (student.batch === '2024' || student.batch === '2025' || student.batch === '2026') {
    return student.batch;
  }
  if (student.id.includes('-24-')) return '2024';
  if (student.id.includes('-25-')) return '2025';
  return '2026';
}

function getResultStatus(student: StudentRecord): ResultStatus {
  if (student.resultStatus === 'Pass' || student.resultStatus === 'Fail') {
    return student.resultStatus;
  }
  return (student.gpa ?? 3.2) >= 2.0 ? 'Pass' : 'Fail';
}

function buildWhatsAppHref(phone: string, student: StudentRecord): string {
  const digits = phone.replace(/[^\d]/g, '');
  const message = `Hello ${student.parentName}, AFMC Portal update regarding ${student.name} (${student.id}).`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function getReviewBadge(doc: StudentDocument): { label: string; className: string } {
  const state = doc.reviewStatus ?? (doc.verified ? 'success' : 'pending');
  if (state === 'success') {
    return { label: 'Success ✔', className: 'badge-success' };
  }
  if (state === 'rejected') {
    return { label: 'Resubmit', className: 'badge-rejected' };
  }
  return { label: 'Pending Review', className: 'badge-pending' };
}

/** Shrink custom uploaded portrait photos client-side to lightweight 220px JPEG data URLs. */
function resizePortraitImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Invalid image'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const size = 220;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Unable to load image'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Unable to read image'));
    reader.readAsDataURL(file);
  });
}

/**
 * Hierarchical Student Database with:
 * - Batch Folders (2026 Running, 2025, 2024) + "+ Add Cadet" button
 * - AI Portrait Photos on every Cadet + Admin Photo Upload & Edit Details
 * - Parent Call/SMS/WhatsApp + Documents Vault
 */
export default function StudentDatabase({
  students,
  role,
  currentUserId,
  onSnapshotUpdate,
  onOpenExamResults,
}: StudentDatabaseProps) {
  const isAdmin = role === 'admin';
  const [lang] = useAppLanguage();
  const bn = lang === 'bn';
  const t = PORTAL_LABELS[lang];

  const [selectedBatch, setSelectedBatch] = useState<BatchId | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    isAdmin
      ? null
      : students.find((s) => s.id.toLowerCase() === currentUserId.toLowerCase())?.id ??
          students[0]?.id ??
          null
  );
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState<'all' | 'Pass' | 'Fail'>('all');
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);

  // Add Student Modal State
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newBatch, setNewBatch] = useState<BatchId>('2026');
  const [newDept, setNewDept] = useState('Medicine');
  const [newMarks, setNewMarks] = useState('412');
  const [newGpa, setNewGpa] = useState('3.65');
  const [newParentName, setNewParentName] = useState('');
  const [newParentPhone, setNewParentPhone] = useState('+88017');
  const [newPhotoUrl, setNewPhotoUrl] = useState<string>(AI_CADET_AVATARS[0]);
  const [addingStudent, setAddingStudent] = useState(false);

  // Edit Existing Student & Photo Upload State (Admin only)
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editMarks, setEditMarks] = useState('');
  const [editGpa, setEditGpa] = useState('');
  const [editAtt, setEditAtt] = useState('');
  const [editResult, setEditResult] = useState<ResultStatus>('Pass');
  const [editParentName, setEditParentName] = useState('');
  const [editParentPhone, setEditParentPhone] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Document Upload Form State
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState<DocumentType>('NID Card');
  const [docNumber, setDocNumber] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [fileDataUrl, setFileDataUrl] = useState<string | undefined>(undefined);
  const [showDocUpload, setShowDocUpload] = useState(false);

  useSubViewBack(isAdmin && Boolean(selectedBatch), () => {
    setSelectedBatch(null);
    setSearch('');
    setResultFilter('all');
  }, 20);
  useSubViewBack(isAdmin && Boolean(selectedStudentId), () => {
    setSelectedStudentId(null);
    setEditMode(false);
    setShowDocUpload(false);
  }, 30);
  useSubViewBack(isAdmin && editMode, () => setEditMode(false), 35);
  useSubViewBack(showDocUpload, () => setShowDocUpload(false), 35);
  useSubViewBack(Boolean(previewDocId), () => setPreviewDocId(null), 42);
  useSubViewBack(addModalOpen, () => setAddModalOpen(false), 42);
  const [uploading, setUploading] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const batchSummaries = useMemo(() => {
    return CADET_BATCH_FOLDERS.map((folder: BatchFolderMeta) => {
      const members = students.filter((s) => inferBatchId(s) === folder.id);
      const passedCount = members.filter((s) => getResultStatus(s) === 'Pass').length;
      const failedCount = members.length - passedCount;
      const avgGpa =
        members.length > 0
          ? (members.reduce((sum, s) => sum + (s.gpa ?? 3.4), 0) / members.length).toFixed(2)
          : '0.00';
      const pendingDocs = members.reduce(
        (sum, s) =>
          sum +
          s.documents.filter(
            (d) => (d.reviewStatus ?? (d.verified ? 'success' : 'pending')) === 'pending'
          ).length,
        0
      );
      return { ...folder, members, passedCount, failedCount, avgGpa, pendingDocs };
    });
  }, [students]);

  const activeBatchSummary = useMemo(
    () => batchSummaries.find((b) => b.id === selectedBatch) ?? null,
    [batchSummaries, selectedBatch]
  );

  const batchFilteredStudents = useMemo(() => {
    if (!activeBatchSummary) return [];
    const q = search.trim().toLowerCase();
    return activeBatchSummary.members.filter((s) => {
      const res = getResultStatus(s);
      if (resultFilter !== 'all' && res !== resultFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.parentPhone.toLowerCase().includes(q)
      );
    });
  }, [activeBatchSummary, resultFilter, search]);

  const selectedStudent = useMemo(() => {
    if (!isAdmin) {
      return (
        students.find((s) => s.id.toLowerCase() === currentUserId.toLowerCase()) ??
        students[0] ??
        null
      );
    }
    if (!selectedStudentId) return null;
    return students.find((s) => s.id === selectedStudentId) ?? null;
  }, [isAdmin, students, currentUserId, selectedStudentId]);

  const previewDoc =
    selectedStudent?.documents.find((d) => d.id === previewDocId) ?? null;

  function openEditStudent(student: StudentRecord) {
    setEditName(student.name);
    setEditDept(student.department);
    setEditMarks(String(student.previousMarks ?? 390));
    setEditGpa(String(student.gpa ?? 3.5));
    setEditAtt(String(student.attendancePct));
    setEditResult(getResultStatus(student));
    setEditParentName(student.parentName);
    setEditParentPhone(student.parentPhone);
    setEditPhotoUrl(student.photoUrl ?? AI_CADET_AVATARS[0]);
    setEditMode(true);
  }

  async function handleAddStudentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newName.trim() || !newParentName.trim() || !newParentPhone.trim()) return;
    setAddingStudent(true);
    try {
      const marksNum = Number(newMarks) || 400;
      const gpaNum = Number(newGpa) || 3.5;
      const updated = await saveNewStudent({
        name: newName.trim().startsWith('Cadet') ? newName.trim() : `Cadet ${newName.trim()}`,
        batch: newBatch,
        department: newDept.trim() || 'Medicine',
        photoUrl: newPhotoUrl,
        previousMarks: marksNum,
        previousTotalMarks: 500,
        gpa: gpaNum,
        resultStatus: gpaNum >= 2.0 ? 'Pass' : 'Fail',
        parentName: newParentName.trim(),
        parentPhone: newParentPhone.trim(),
      });
      onSnapshotUpdate(updated);
      setNewName('');
      setNewParentName('');
      setAddModalOpen(false);
      setSelectedBatch(newBatch);
    } finally {
      setAddingStudent(false);
    }
  }

  async function handleSaveStudentEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent) return;
    setSavingEdit(true);
    try {
      const updated = await updateStudentProfile({
        studentId: selectedStudent.id,
        name: editName,
        department: editDept,
        previousMarks: Number(editMarks) || undefined,
        gpa: Number(editGpa) || undefined,
        attendancePct: Number(editAtt) || undefined,
        resultStatus: editResult,
        parentName: editParentName,
        parentPhone: editParentPhone,
        photoUrl: editPhotoUrl,
      });
      onSnapshotUpdate(updated);
      setEditMode(false);
      setFeedback(bn ? 'শিক্ষার্থীর তথ্য ও ছবি আপডেট হয়েছে!' : 'Student profile & photo updated!');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleQuickPhotoUpload(event: ChangeEvent<HTMLInputElement>, target: 'new' | 'edit') {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const resizedUrl = await resizePortraitImage(file);
      if (target === 'new') {
        setNewPhotoUrl(resizedUrl);
      } else {
        setEditPhotoUrl(resizedUrl);
        if (selectedStudent && !editMode) {
          const updated = await updateStudentProfile({
            studentId: selectedStudent.id,
            photoUrl: resizedUrl,
          });
          onSnapshotUpdate(updated);
          setFeedback(bn ? 'নতুন ছবি সেভ হয়েছে!' : 'Student photo updated live!');
        }
      }
    } catch {
      // Ignore corrupt images
    }
  }

  function handleFilePick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const kb = Math.max(1, Math.round(file.size / 1024));
    setFileSize(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
    if (!docTitle.trim()) {
      setDocTitle(file.name.replace(/\.[^.]+$/, ''));
    }

    if (file.size <= 350 * 1024 && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') setFileDataUrl(reader.result);
      };
      reader.readAsDataURL(file);
    } else {
      setFileDataUrl(undefined);
    }
  }

  async function handleUploadSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent || !docTitle.trim() || !docNumber.trim()) return;

    setUploading(true);
    setFeedback('');
    try {
      const updated = await saveStudentDocument({
        studentId: selectedStudent.id,
        title: docTitle,
        type: docType,
        documentNumber: docNumber,
        fileName: fileName || `${docType.toLowerCase().replace(/\s+/g, '_')}.pdf`,
        fileSize: fileSize || '320 KB',
        fileDataUrl,
        submittedByRole: role,
      });
      onSnapshotUpdate(updated);
      setDocTitle('');
      setDocNumber('');
      setFileName('');
      setFileSize('');
      setFileDataUrl(undefined);
      setFeedback(
        isAdmin
          ? 'Document added & marked Success!'
          : 'Document submitted! Pending Admin review.'
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleReview(documentId: string, decision: 'success' | 'rejected') {
    if (!isAdmin || !selectedStudent) return;
    setReviewingId(documentId);
    try {
      const updated = await reviewStudentDocument({
        studentId: selectedStudent.id,
        documentId,
        decision,
      });
      onSnapshotUpdate(updated);
    } finally {
      setReviewingId(null);
    }
  }

  // Shared Add Student Modal
  const addStudentModal = addModalOpen ? (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={() => setAddModalOpen(false)}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-sheet-handle" aria-hidden="true" />
        <div className="modal-header">
          <h3>{bn ? 'নতুন শিক্ষার্থী যোগ' : 'Add Student'}</h3>
          <button type="button" className="btn-outline-sm" onClick={() => setAddModalOpen(false)}>
            Close
          </button>
        </div>

        <form className="doc-upload-form" onSubmit={handleAddStudentSubmit}>
          <div className="photo-picker-bar">
            <img src={newPhotoUrl} alt="Selected Cadet Portrait" className="cadet-avatar-lg" />
            <div className="photo-picker-controls">
              <div className="avatar-presets-row">
                {AI_CADET_AVATARS.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    className={`avatar-preset-btn ${newPhotoUrl === url ? 'is-selected' : ''}`}
                    onClick={() => setNewPhotoUrl(url)}
                    aria-label={`AI Cadet Avatar ${idx + 1}`}
                  >
                    <img src={url} alt={`Preset ${idx + 1}`} />
                  </button>
                ))}
              </div>
              <label className="btn-outline-sm" style={{ textAlign: 'center', cursor: 'pointer' }}>
                Upload Custom Photo
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleQuickPhotoUpload(e, 'new')}
                />
              </label>
            </div>
          </div>

          <div className="doc-form-grid">
            <input
              type="text"
              placeholder="Cadet Full Name (e.g. Cadet Rahim Uddin)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
            <select
              value={newBatch}
              onChange={(e) => setNewBatch(e.target.value as BatchId)}
              aria-label="Select Batch"
            >
              <option value="2026">Cadet Batch 2026 (Running)</option>
              <option value="2025">Cadet Batch 2025</option>
              <option value="2024">Cadet Batch 2024</option>
            </select>
            <input
              type="text"
              placeholder="Department (e.g. Anatomy / Medicine)"
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
              required
            />
            <div className="notice-form-row">
              <input
                type="number"
                min={0}
                max={500}
                placeholder="Marks (/500)"
                value={newMarks}
                onChange={(e) => setNewMarks(e.target.value)}
                required
              />
              <input
                type="number"
                step="0.01"
                min={0}
                max={4}
                placeholder="GPA (0-4.00)"
                value={newGpa}
                onChange={(e) => setNewGpa(e.target.value)}
                required
              />
            </div>
            <input
              type="text"
              placeholder="Parent / Guardian Name"
              value={newParentName}
              onChange={(e) => setNewParentName(e.target.value)}
              required
            />
            <input
              type="tel"
              placeholder="Parent Phone (+88017...)"
              value={newParentPhone}
              onChange={(e) => setNewParentPhone(e.target.value)}
              required
            />
            <button type="submit" className="btn-primary" disabled={addingStudent}>
              {addingStudent ? 'Adding...' : bn ? '+ শিক্ষার্থী যোগ করুন' : '+ Save New Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  ) : null;

  // LEVEL 1 (Admin Default View): Clean Batch Folders + "+ Add Student"
  if (isAdmin && !selectedBatch && !selectedStudent) {
    return (
      <div className="admin-stack">
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">{t.batchFoldersTitle}</h2>
            <button
              type="button"
              className="btn-primary"
              style={{ width: 'auto', padding: '7px 12px', fontSize: '0.78rem' }}
              onClick={() => {
                setNewBatch('2026');
                setAddModalOpen(true);
              }}
            >
              + {bn ? 'নতুন শিক্ষার্থী' : 'Add Student'}
            </button>
          </div>

          <div className="batch-folder-list">
            {batchSummaries.map((folder) => {
              const passPct =
                folder.members.length > 0
                  ? Math.round((folder.passedCount / folder.members.length) * 100)
                  : 0;
              return (
                <button
                  key={folder.id}
                  type="button"
                  className={`batch-folder-card ${folder.isRunning ? 'is-running' : ''}`}
                  onClick={() => {
                    setSelectedBatch(folder.id);
                    setSelectedStudentId(null);
                    setResultFilter('all');
                    setSearch('');
                    setFeedback('');
                  }}
                >
                  <div className="batch-folder-top">
                    <div className="batch-folder-title-wrap">
                      <span className="batch-folder-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" />
                        </svg>
                      </span>
                      <div className="batch-name-line">
                        <h3>{folder.title}</h3>
                        <span
                          className={
                            folder.isRunning ? 'batch-running-pill' : 'batch-archive-pill'
                          }
                        >
                          {folder.badge}
                        </span>
                      </div>
                    </div>
                    <span className="count-badge">{folder.members.length}</span>
                  </div>

                  <div className="batch-progress-track" aria-hidden="true">
                    <div className="batch-progress-fill" style={{ width: `${passPct}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
        {addStudentModal}
      </div>
    );
  }

  // LEVEL 2 (Admin Inside a Batch Folder): Clean Student List
  if (isAdmin && activeBatchSummary && !selectedStudent) {
    return (
      <div className="admin-stack">
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">{activeBatchSummary.title}</h2>
            <div className="bar-actions">
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => {
                  setNewBatch(activeBatchSummary.id);
                  setAddModalOpen(true);
                }}
              >
                + {bn ? 'যোগ' : 'Add'}
              </button>
            </div>
          </div>

          <input
            type="search"
            className="search-input"
            placeholder={bn ? 'নাম বা আইডি খুঁজুন...' : 'Search name or roll...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="filter-pills">
            <button
              type="button"
              className={`filter-pill ${resultFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setResultFilter('all')}
            >
              All ({activeBatchSummary.members.length})
            </button>
            <button
              type="button"
              className={`filter-pill ${resultFilter === 'Pass' ? 'is-active' : ''}`}
              onClick={() => setResultFilter('Pass')}
            >
              Pass ({activeBatchSummary.passedCount})
            </button>
            <button
              type="button"
              className={`filter-pill ${resultFilter === 'Fail' ? 'is-active' : ''}`}
              onClick={() => setResultFilter('Fail')}
            >
              Fail ({activeBatchSummary.failedCount})
            </button>
          </div>

          <div className="cadet-batch-list">
            {batchFilteredStudents.map((st) => {
              const resStatus = getResultStatus(st);
              return (
                <button
                  key={st.id}
                  type="button"
                  className="cadet-batch-row"
                  onClick={() => {
                    setSelectedStudentId(st.id);
                    setEditMode(false);
                    setShowDocUpload(false);
                    setFeedback('');
                  }}
                >
                  <div className="cadet-row-with-photo">
                    <img
                      src={st.photoUrl || AI_CADET_AVATARS[0]}
                      alt={st.name}
                      className="cadet-avatar-row"
                    />
                    <div className="cadet-row-main">
                      <strong>{st.name}</strong>
                      <span className="doc-meta-line">
                        {st.id} · {st.department}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`status-pill ${
                      resStatus === 'Pass' ? 'result-pass-pill' : 'result-fail-pill'
                    }`}
                  >
                    {resStatus}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        {addStudentModal}
      </div>
    );
  }

  // LEVEL 3 (Selected Cadet Profile with Portrait Photo, Admin Photo Upload, Edit Details & Docs)
  if (!selectedStudent) {
    return <div className="panel-loading">No cadet records found.</div>;
  }

  const studentBatch = inferBatchId(selectedStudent);
  const studentBatchLabel =
    selectedStudent.batchLabel ??
    CADET_BATCH_FOLDERS.find((f) => f.id === studentBatch)?.title ??
    `Cadet Batch ${studentBatch}`;
  const studentResult = getResultStatus(selectedStudent);

  return (
    <div className="admin-stack">
      {/* Portrait Photo + Academic Summary */}
      <section className="panel-card">
        <div className="cadet-profile-photo-hero">
          <img
            src={selectedStudent.photoUrl || AI_CADET_AVATARS[0]}
            alt={selectedStudent.name}
            className="cadet-avatar-lg"
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="doc-title-line">
              <span className="class-code">{selectedStudent.id}</span>
              <span
                className={studentBatch === '2026' ? 'batch-running-pill' : 'batch-archive-pill'}
              >
                {studentBatchLabel}
              </span>
              <span
                className={`status-pill ${
                  studentResult === 'Pass' ? 'result-pass-pill' : 'result-fail-pill'
                }`}
              >
                {studentResult}
              </span>
            </div>
            <h3 className="student-card-name" style={{ marginTop: 4 }}>
              {selectedStudent.name}
            </h3>
            <p className="class-meta">
              {selectedStudent.department} · {selectedStudent.semester}
            </p>
            {isAdmin && (
              <div className="bar-actions" style={{ marginTop: 8 }}>
                {!editMode && (
                  <label className="btn-outline-sm" style={{ cursor: 'pointer' }}>
                    📷 Photo
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => handleQuickPhotoUpload(e, 'edit')}
                    />
                  </label>
                )}
                <button
                  type="button"
                  className="btn-outline-sm"
                  onClick={() => (editMode ? setEditMode(false) : openEditStudent(selectedStudent))}
                >
                  {editMode ? 'Cancel' : '✏️ Edit'}
                </button>
                {!editMode && onOpenExamResults && (
                  <button type="button" className="btn-outline-sm" onClick={onOpenExamResults}>
                    Results
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Admin Inline Edit Details + AI / Upload Photo Selector */}
        {isAdmin && editMode ? (
          <form className="doc-upload-form" onSubmit={handleSaveStudentEdit}>
            <h4>{bn ? 'শিক্ষার্থীর তথ্য ও ছবি এডিট করুন' : 'Edit Cadet Details & Portrait'}</h4>
            <div className="photo-picker-bar">
              <img src={editPhotoUrl} alt="Cadet Preview" className="cadet-avatar-row" />
              <div className="avatar-presets-row">
                {AI_CADET_AVATARS.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    className={`avatar-preset-btn ${editPhotoUrl === url ? 'is-selected' : ''}`}
                    onClick={() => setEditPhotoUrl(url)}
                  >
                    <img src={url} alt={`AI Avatar ${idx + 1}`} />
                  </button>
                ))}
                <label className="btn-outline-sm" style={{ cursor: 'pointer' }}>
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => handleQuickPhotoUpload(e, 'edit')}
                  />
                </label>
              </div>
            </div>
            <div className="doc-form-grid">
              <input
                type="text"
                placeholder="Full Name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Department"
                value={editDept}
                onChange={(e) => setEditDept(e.target.value)}
                required
              />
              <div className="notice-form-row">
                <input
                  type="number"
                  placeholder="Marks"
                  value={editMarks}
                  onChange={(e) => setEditMarks(e.target.value)}
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="GPA"
                  value={editGpa}
                  onChange={(e) => setEditGpa(e.target.value)}
                />
              </div>
              <div className="notice-form-row">
                <input
                  type="number"
                  placeholder="Attendance %"
                  value={editAtt}
                  onChange={(e) => setEditAtt(e.target.value)}
                />
                <select
                  value={editResult}
                  onChange={(e) => setEditResult(e.target.value as ResultStatus)}
                  aria-label="Pass or Fail"
                >
                  <option value="Pass">Pass</option>
                  <option value="Fail">Fail</option>
                </select>
              </div>
              <input
                type="text"
                placeholder="Parent Name"
                value={editParentName}
                onChange={(e) => setEditParentName(e.target.value)}
              />
              <input
                type="tel"
                placeholder="Parent Phone"
                value={editParentPhone}
                onChange={(e) => setEditParentPhone(e.target.value)}
              />
              <button type="submit" className="btn-primary" disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        ) : (
          <div className="academic-summary-grid">
            <div className="info-box">
              <span>Previous Marks</span>
              <strong>
                {selectedStudent.previousMarks ?? 390} / {selectedStudent.previousTotalMarks ?? 500}
              </strong>
            </div>
            <div className="info-box">
              <span>GPA (4.00 Scale)</span>
              <strong>{(selectedStudent.gpa ?? 3.4).toFixed(2)}</strong>
            </div>
            <div className="info-box">
              <span>Result Status</span>
              <strong>{studentResult === 'Pass' ? 'Passed ✔' : 'Failed · Supplementary'}</strong>
            </div>
            <div className="info-box">
              <span>Attendance</span>
              <strong>{selectedStudent.attendancePct}% Present</strong>
            </div>
          </div>
        )}

        {feedback ? <p className="doc-feedback">{feedback}</p> : null}
      </section>

      {/* Parent Contact + Direct Call Section */}
      <section className="panel-card">
        <div className="parent-box">
          <div className="parent-box-row">
            <span className="parent-label">Parent ({selectedStudent.parentRelation})</span>
            <strong>{selectedStudent.parentName}</strong>
          </div>
          <div className="parent-box-row">
            <span className="parent-label">Parent NID No.</span>
            <code>{selectedStudent.parentDocumentNo}</code>
          </div>
          <div className="parent-box-row">
            <span className="parent-label">Parent Mobile</span>
            <strong>{selectedStudent.parentPhone}</strong>
          </div>
        </div>

        <div className="comm-actions">
          <a className="action-btn is-call" href={`tel:${selectedStudent.parentPhone}`}>
            Call Parent
          </a>
          <a
            className="action-btn is-sms"
            href={`sms:${selectedStudent.parentPhone}?body=${encodeURIComponent(
              `AFMC Portal update for ${selectedStudent.name} (${selectedStudent.id}).`
            )}`}
          >
            SMS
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
      </section>

      {/* Documents Section */}
      <section className="panel-card">
        <div className="panel-header">
          <h3 className="panel-title">{bn ? 'ডকুমেন্ট' : 'Documents'}</h3>
          <button
            type="button"
            className="btn-outline-sm"
            onClick={() => setShowDocUpload((prev) => !prev)}
          >
            {showDocUpload ? 'Close' : '+ Add Document'}
          </button>
        </div>

        <div className="docs-list">
          {selectedStudent.documents.map((doc) => {
            const badge = getReviewBadge(doc);
            const isPending =
              (doc.reviewStatus ?? (doc.verified ? 'success' : 'pending')) === 'pending';

            return (
              <div key={doc.id} className="doc-row-stack">
                <div className="doc-row-top">
                  <div>
                    <div className="doc-title-line">
                      <strong>{doc.title}</strong>
                      <span className={`status-pill ${badge.className}`}>{badge.label}</span>
                    </div>
                    <span className="doc-meta-line">
                      {doc.type} · {doc.documentNumber}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-outline-sm"
                    onClick={() => setPreviewDocId(doc.id)}
                  >
                    View
                  </button>
                </div>

                {isAdmin && isPending && (
                  <div className="review-actions-row">
                    <button
                      type="button"
                      className="action-btn is-approve"
                      disabled={reviewingId === doc.id}
                      onClick={() => handleReview(doc.id, 'success')}
                    >
                      {reviewingId === doc.id ? 'Approving...' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      className="action-btn is-reject"
                      disabled={reviewingId === doc.id}
                      onClick={() => handleReview(doc.id, 'rejected')}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {showDocUpload && (
          <form className="doc-upload-form" onSubmit={handleUploadSubmit}>
            <label className="file-drop-label">
              <span>{fileName ? `${fileName} (${fileSize})` : 'Choose File'}</span>
              <input type="file" accept=".pdf,image/*" onChange={handleFilePick} />
            </label>
            <div className="doc-form-grid">
              <input
                type="text"
                placeholder="Document title"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                required
              />
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                aria-label="Document category"
              >
                {DOC_TYPES.map((tOpt) => (
                  <option key={tOpt} value={tOpt}>
                    {tOpt}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Document No."
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                required
              />
              <button type="submit" className="btn-primary" disabled={uploading}>
                {uploading ? 'Saving...' : 'Submit'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* File Preview Modal */}
      {previewDoc && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewDocId(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-sheet-handle" aria-hidden="true" />
            <div className="modal-header">
              <div>
                <h3>{previewDoc.title}</h3>
                <p className="panel-subtitle">
                  {previewDoc.type} · {previewDoc.documentNumber}
                </p>
              </div>
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => setPreviewDocId(null)}
              >
                Close
              </button>
            </div>

            {previewDoc.fileDataUrl ? (
              <img
                src={previewDoc.fileDataUrl}
                alt={previewDoc.title}
                className="doc-preview-img"
              />
            ) : (
              <div className="doc-preview-box">
                <strong>{previewDoc.fileName ?? 'document.pdf'}</strong>
                <span>
                  Size: {previewDoc.fileSize ?? '320 KB'} · Status:{' '}
                  {getReviewBadge(previewDoc).label}
                </span>
                <span>Updated: {previewDoc.updatedAt}</span>
              </div>
            )}

            {isAdmin &&
              (previewDoc.reviewStatus ?? (previewDoc.verified ? 'success' : 'pending')) !==
                'success' && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleReview(previewDoc.id, 'success')}
                >
                  Approve & Mark Success
                </button>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
