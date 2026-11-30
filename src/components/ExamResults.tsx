'use client';

import { useState, type FormEvent } from 'react';
import { useSubViewBack } from '@/lib/appSettings';
import { publishExamResult, updateExamResult } from '@/lib/campusApi';
import type { ExamResult, LiveSnapshot, StudentRecord } from '@/lib/campusData';

interface ExamResultsProps {
  role: 'admin' | 'student';
  currentUserId: string;
  students: StudentRecord[];
  examResults: ExamResult[];
  onSnapshotUpdate: (snapshot: LiveSnapshot) => void;
}

/**
 * Class Exam & Test Results Portal:
 * - Admin ONLY: publish new scores or update existing class test marks directly on student profiles.
 * - Student: read-only view of their own published & updated class test scores.
 */
export default function ExamResults({
  role,
  currentUserId,
  students,
  examResults,
  onSnapshotUpdate,
}: ExamResultsProps) {
  const isAdmin = role === 'admin';
  const [composerOpen, setComposerOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState(students[0]?.id ?? 'AFMC-26-001');
  const [subjectCode, setSubjectCode] = useState('ANA-101');
  const [examTitle, setExamTitle] = useState('');
  const [marksObtained, setMarksObtained] = useState('');
  const [totalMarks, setTotalMarks] = useState('50');
  const [grade, setGrade] = useState('A+');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const visibleResults = isAdmin
    ? examResults
    : examResults.filter(
        (r) => r.studentId.toLowerCase() === currentUserId.trim().toLowerCase()
      );

  function startEdit(res: ExamResult) {
    setEditingId(res.id);
    setComposerOpen(true);
    setStudentId(res.studentId);
    setSubjectCode(res.subjectCode);
    setExamTitle(res.examTitle);
    setMarksObtained(String(res.marksObtained));
    setTotalMarks(String(res.totalMarks));
    setGrade(res.grade);
    setRemarks(res.remarks);
    setFeedback('');
  }

  function cancelEdit() {
    setEditingId(null);
    setExamTitle('');
    setMarksObtained('');
    setRemarks('');
  }

  useSubViewBack(composerOpen, () => {
    cancelEdit();
    setComposerOpen(false);
  }, 35);

  async function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin) return;
    const obtained = Number(marksObtained);
    const total = Number(totalMarks);
    if (Number.isNaN(obtained) || Number.isNaN(total) || total <= 0) return;

    setSaving(true);
    setFeedback('');
    try {
      if (editingId) {
        const updated = await updateExamResult({
          id: editingId,
          marksObtained: obtained,
          totalMarks: total,
          grade,
          remarks,
        });
        onSnapshotUpdate(updated);
        cancelEdit();
        setFeedback('Class test result updated on student profile!');
      } else {
        if (!examTitle.trim()) return;
        const updated = await publishExamResult({
          studentId,
          subjectCode,
          examTitle,
          marksObtained: obtained,
          totalMarks: total,
          grade,
          remarks,
        });
        onSnapshotUpdate(updated);
        cancelEdit();
        setFeedback('Result published directly to student profile!');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Exam Results</h2>
          {isAdmin && (
            <button
              type="button"
              className="btn-outline-sm"
              onClick={() => {
                if (composerOpen) cancelEdit();
                setComposerOpen((prev) => !prev);
              }}
            >
              {composerOpen ? 'Close' : '+ Add Result'}
            </button>
          )}
        </div>

        {isAdmin && composerOpen && (
          <form className="notice-composer" onSubmit={handlePublish}>
            <div className="composer-head">
              <strong>
                {editingId ? 'Update Result' : 'New Result'}
              </strong>
              {editingId && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    cancelEdit();
                    setComposerOpen(false);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="notice-form-row">
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                disabled={Boolean(editingId)}
                aria-label="Select cadet"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.id})
                  </option>
                ))}
              </select>

              <select
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                disabled={Boolean(editingId)}
                aria-label="Select subject"
              >
                <option value="ANA-101">Room 101 · ANA-101 (Anatomy)</option>
                <option value="PHY-202">Room 202 · PHY-202 (Physiology)</option>
                <option value="BIO-104">Room 204 · BIO-104 (Biochemistry)</option>
                <option value="MED-305">Room 305 · MED-305 (Medicine)</option>
              </select>
            </div>

            <input
              type="text"
              placeholder="Exam / Class Test Title (e.g. Anatomy Spot Test 02)"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              disabled={Boolean(editingId)}
              required
            />

            <div className="doc-form-grid">
              <input
                type="number"
                min="0"
                step="0.5"
                placeholder="Marks obtained"
                value={marksObtained}
                onChange={(e) => setMarksObtained(e.target.value)}
                required
              />
              <input
                type="number"
                min="1"
                step="1"
                placeholder="Total marks"
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                required
              />
              <select value={grade} onChange={(e) => setGrade(e.target.value)} aria-label="Grade">
                <option value="A+">Grade: A+</option>
                <option value="A">Grade: A</option>
                <option value="A-">Grade: A-</option>
                <option value="B+">Grade: B+</option>
                <option value="B">Grade: B</option>
                <option value="Pass">Pass</option>
                <option value="Retake">Retake</option>
              </select>
              <input
                type="text"
                placeholder="Remarks (optional)"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>

            <button type="submit" className="btn-primary" disabled={saving}>
              {saving
                ? 'Saving...'
                : editingId
                  ? 'Update Result on Profile'
                  : 'Publish Result to Student'}
            </button>
            {feedback ? <p className="doc-feedback">{feedback}</p> : null}
          </form>
        )}
      </section>

      <div className="notice-list">
        {visibleResults.length === 0 ? (
          <div className="panel-card">
            <p className="empty-state">No exam results published yet.</p>
          </div>
        ) : (
          visibleResults.map((res) => {
            const pct = Math.round((res.marksObtained / res.totalMarks) * 100);
            const isOpen = expandedId === res.id;
            return (
              <article
                key={res.id}
                className="notice-card"
                onClick={() => setExpandedId(isOpen ? null : res.id)}
              >
                <div className="notice-card-top">
                  <div className="notice-badges">
                    <span className="notice-cat-pill">{res.subjectCode}</span>
                    {isAdmin && <span className="tag-chip">{res.studentId}</span>}
                  </div>
                  <div className="bar-actions">
                    <span className="status-pill badge-class">
                      {res.marksObtained}/{res.totalMarks} ({pct}%) · {res.grade}
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        className="btn-outline-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEdit(res);
                        }}
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="notice-title">{res.examTitle}</h3>
                {isOpen && (
                  <>
                    {isAdmin && <p className="class-meta">{res.studentName}</p>}
                    <p className="notice-message">{res.remarks}</p>
                    <div className="notice-footer">
                      <span>{res.publishedBy}</span>
                      <span>{res.publishedAtLabel}</span>
                    </div>
                  </>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
