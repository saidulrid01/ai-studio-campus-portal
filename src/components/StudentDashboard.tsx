'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import ExamResults from '@/components/ExamResults';
import NoticeBoard from '@/components/NoticeBoard';
import StudentCanteen from '@/components/StudentCanteen';
import { useAppLanguage, useSubViewBack } from '@/lib/appSettings';
import { fetchLiveCampusSnapshot, setStudentReadingBook } from '@/lib/campusApi';
import { LIBRARY_BOOKS, type LibraryBook, type LiveSnapshot } from '@/lib/campusData';

export type StudentTab = 'attendance' | 'library' | 'canteen' | 'exams' | 'notices';

interface StudentDashboardProps {
  studentId: string;
  activeTab: StudentTab;
  onChangeTab: (tab: StudentTab) => void;
  onSnapshotUpdate?: (snapshot: LiveSnapshot) => void;
}

/** Clean, minimal Student Dashboard: Present/Student bar, Overview Donut, Click-to-view Subjects, Library & Canteen. */
export default function StudentDashboard({
  studentId,
  activeTab,
  onSnapshotUpdate,
}: StudentDashboardProps) {
  const [lang] = useAppLanguage();
  const bn = lang === 'bn';
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const [bookSearch, setBookSearch] = useState('');
  const [activeBook, setActiveBook] = useState<LibraryBook | null>(null);
  const [savedBooks, setSavedBooks] = useState<string[]>(['book-1']);

  const loadSnapshot = useCallback(async () => {
    const data = await fetchLiveCampusSnapshot();
    setSnapshot(data);
    onSnapshotUpdate?.(data);
  }, [onSnapshotUpdate]);

  useEffect(() => {
    loadSnapshot();
    const timer = window.setInterval(loadSnapshot, 3000);
    return () => window.clearInterval(timer);
  }, [loadSnapshot]);

  const student = useMemo(() => {
    if (!snapshot) return null;
    return (
      snapshot.students.find(
        (s) => s.id.toLowerCase() === studentId.trim().toLowerCase()
      ) ?? snapshot.students[0]
    );
  }, [snapshot, studentId]);

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return LIBRARY_BOOKS;
    return LIBRARY_BOOKS.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.department.toLowerCase().includes(q)
    );
  }, [bookSearch]);

  async function handleOpenBook(book: LibraryBook) {
    setActiveBook(book);
    const updated = await setStudentReadingBook(student?.id ?? studentId, book.title);
    setSnapshot(updated);
    onSnapshotUpdate?.(updated);
  }

  async function handleCloseBook() {
    setActiveBook(null);
    const updated = await setStudentReadingBook(student?.id ?? studentId, null);
    setSnapshot(updated);
    onSnapshotUpdate?.(updated);
  }

  useSubViewBack(activeTab === 'library' && Boolean(activeBook), () => {
    void handleCloseBook();
  }, 20);

  function toggleBookmark(bookId: string) {
    setSavedBooks((prev) =>
      prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId]
    );
  }

  if (!snapshot || !student) {
    return <div className="panel-loading">Loading student portal...</div>;
  }

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const attendedStroke = (student.attendancePct / 100) * circumference;

  return (
    <div className="admin-stack">
      {activeTab === 'attendance' && (
        <>
          <div className="live-status-bar">
            <div className="live-indicator">
              <span
                className={student.status === 'offline' ? 'offline-dot' : 'pulse-dot'}
                aria-hidden="true"
              />
              <strong>
                {student.status === 'offline'
                  ? bn
                    ? 'ক্যাম্পাসে নেই'
                    : 'Not Checked In'
                  : bn
                    ? 'ক্যাম্পাসে উপস্থিত'
                    : 'Present on Campus'}
              </strong>
            </div>
            <strong className="student-bar-name">{student.name}</strong>
          </div>

          <section className="panel-card attendance-hero-card">
            <h2 className="panel-title">
              {bn ? 'ক্লাস অ্যাটেন্ডেন্স ওভারভিউ' : 'Class Attendance Overview'}
            </h2>

            <div className="donut-row">
              <div className="donut-wrap" aria-label={`Attendance ${student.attendancePct}%`}>
                <svg viewBox="0 0 128 128" className="donut-svg">
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke="#fed7aa"
                    strokeWidth="12"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke="#0d5ff9"
                    strokeWidth="12"
                    strokeDasharray={`${attendedStroke} ${circumference}`}
                    strokeLinecap="round"
                    transform="rotate(-90 64 64)"
                  />
                </svg>
                <div className="donut-center">
                  <strong>{student.attendancePct}%</strong>
                  <span>{bn ? 'উপস্থিত' : 'Attended'}</span>
                </div>
              </div>

              <div className="attendance-stats-col">
                <div className="att-stat-box is-attended">
                  <span>{bn ? 'উপস্থিত' : 'Attended'}</span>
                  <strong>{student.attendancePct}%</strong>
                </div>
                <div className="att-stat-box is-missed">
                  <span>{bn ? 'অনুপস্থিত' : 'Missed'}</span>
                  <strong>{student.missedPct}%</strong>
                </div>
              </div>
            </div>
          </section>

          <section className="panel-card">
            <div className="panel-header">
              <h2 className="panel-title">{bn ? 'বিষয়সমূহ' : 'Subjects'}</h2>
            </div>

            <div className="subject-list">
              {student.subjectBreakdown.map((sub) => {
                const isExpanded = expandedSubject === sub.code;
                return (
                  <button
                    key={sub.code}
                    type="button"
                    className="subject-row is-clickable"
                    onClick={() =>
                      setExpandedSubject(isExpanded ? null : sub.code)
                    }
                  >
                    <div className="subject-row-top">
                      <div>
                        <span className="class-code">{sub.code}</span>{' '}
                        <strong>{sub.subject}</strong>
                      </div>
                      <span className="subject-pct">{sub.attendedPct}%</span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${sub.attendedPct}%` }}
                      />
                    </div>
                    {isExpanded && (
                      <div className="subject-detail-inline">
                        <span>
                          {bn ? 'উপস্থিত' : 'Attended'}: <b>{sub.attendedPct}%</b> ·{' '}
                          {bn ? 'অনুপস্থিত' : 'Missed'}: <b>{sub.missedPct}%</b> ·{' '}
                          {bn ? 'মোট ক্লাস' : 'Total'}: <b>{sub.totalClasses}</b>
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}

      {activeTab === 'library' && (
        <>
          {activeBook ? (
            <section className="panel-card reader-card">
              <div className="reader-top">
                <div>
                  <span className="class-code">{activeBook.department}</span>
                  <h2 className="panel-title">{activeBook.title}</h2>
                </div>
                <button
                  type="button"
                  className="btn-outline-sm"
                  onClick={handleCloseBook}
                >
                  {bn ? 'বন্ধ' : 'Close'}
                </button>
              </div>

              <article className="reader-body">
                <h3>{activeBook.chapterTitle}</h3>
                <p>{activeBook.chapterText}</p>
              </article>
            </section>
          ) : (
            <section className="panel-card">
              <div className="panel-header">
                <h2 className="panel-title">{bn ? 'লাইব্রেরি' : 'Library'}</h2>
                <input
                  type="search"
                  className="search-input"
                  placeholder={bn ? 'বই খুঁজুন...' : 'Search books...'}
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                />
              </div>

              <div className="book-list">
                {filteredBooks.map((book) => {
                  const isSaved = savedBooks.includes(book.id);
                  return (
                    <article key={book.id} className="book-card">
                      <div className="book-card-head">
                        <span className="class-code">{book.department}</span>
                        <button
                          type="button"
                          className="btn-outline-sm"
                          onClick={() => toggleBookmark(book.id)}
                        >
                          {isSaved ? '★' : '☆'}
                        </button>
                      </div>
                      <h3 className="book-title">{book.title}</h3>
                      <p className="class-meta">{book.author}</p>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => handleOpenBook(book)}
                      >
                        {bn ? 'পড়ুন' : 'Read'}
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      {activeTab === 'canteen' && <StudentCanteen student={student} />}

      {activeTab === 'exams' && (
        <ExamResults
          role="student"
          currentUserId={student.id}
          students={snapshot.students}
          examResults={snapshot.examResults}
          onSnapshotUpdate={(next) => {
            setSnapshot(next);
            onSnapshotUpdate?.(next);
          }}
        />
      )}

      {activeTab === 'notices' && (
        <NoticeBoard notices={snapshot.notices} canPublish={false} />
      )}
    </div>
  );
}
