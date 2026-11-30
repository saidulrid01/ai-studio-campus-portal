'use client';

import { useState } from 'react';
import { useSubViewBack } from '@/lib/appSettings';
import type { LiveClassSummary } from '@/lib/campusData';

interface ClassAttendanceViewProps {
  classes: LiveClassSummary[];
  bn?: boolean;
  onSelectStudent: (studentId: string) => void;
}

/** Clean two-level Class Attendance folders showing Present vs Absent per enrolled class. */
export default function ClassAttendanceView({
  classes,
  bn = false,
  onSelectStudent,
}: ClassAttendanceViewProps) {
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'present' | 'absent'>('all');

  useSubViewBack(Boolean(selectedCode), () => {
    setSelectedCode(null);
    setFilter('all');
  }, 25);

  const activeClass = selectedCode
    ? classes.find((c) => c.code === selectedCode) ?? null
    : null;

  if (activeClass) {
    const enrolled = activeClass.enrolledStudents;
    const presentIds = new Set(activeClass.students.map((s) => s.id));
    const filtered = enrolled.filter((st) => {
      const isPresent = presentIds.has(st.id);
      if (filter === 'present') return isPresent;
      if (filter === 'absent') return !isPresent;
      return true;
    });

    return (
      <section className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">{activeClass.title}</h2>
          <span className="count-badge">
            {activeClass.activeStudentsCount} / {activeClass.enrolledCount}
          </span>
        </div>

        <div className="filter-pills">
          <button
            type="button"
            className={`filter-pill ${filter === 'all' ? 'is-active' : ''}`}
            onClick={() => setFilter('all')}
          >
            {bn ? 'সব' : 'All'} ({activeClass.enrolledCount})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'present' ? 'is-active' : ''}`}
            onClick={() => setFilter('present')}
          >
            {bn ? 'উপস্থিত' : 'Present'} ({activeClass.activeStudentsCount})
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'absent' ? 'is-active' : ''}`}
            onClick={() => setFilter('absent')}
          >
            {bn ? 'অনুপস্থিত' : 'Absent'} ({activeClass.absentCount})
          </button>
        </div>

        {filtered.length === 0 ? (
          <p className="empty-state">{bn ? 'কোনো শিক্ষার্থী নেই।' : 'No cadets in this view.'}</p>
        ) : (
          <div className="cadet-batch-list">
            {filtered.map((st) => {
              const isPresent = presentIds.has(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  className="cadet-batch-row"
                  onClick={() => onSelectStudent(st.id)}
                >
                  <div className="cadet-row-with-photo">
                    <img
                      src={st.photoUrl || '/cadets/cadet-m1.jpg'}
                      alt={st.name}
                      className="cadet-avatar-row"
                    />
                    <div className="cadet-row-main">
                      <strong>{st.name}</strong>
                      <span className="doc-meta-line">{st.id}</span>
                    </div>
                  </div>
                  <span
                    className={`status-pill ${isPresent ? 'badge-success' : 'badge-pending'}`}
                  >
                    {isPresent
                      ? bn
                        ? 'উপস্থিত'
                        : 'Present'
                      : bn
                        ? 'অনুপস্থিত'
                        : 'Absent'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="panel-card">
      <div className="panel-header">
        <h2 className="panel-title">{bn ? 'ক্লাস অ্যাটেন্ডেন্স' : 'Class Attendance'}</h2>
      </div>

      <div className="batch-folder-list">
        {classes.map((cls) => (
          <button
            key={cls.code}
            type="button"
            className="notice-folder-btn"
            onClick={() => {
              setSelectedCode(cls.code);
              setFilter('all');
            }}
          >
            <div className="notice-folder-left">
              <span className="notice-folder-icon is-latest" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" />
                </svg>
              </span>
              <div>
                <strong>{cls.title}</strong>
                <span>
                  {cls.code} · {cls.room}
                </span>
              </div>
            </div>
            <div className="class-folder-stats">
              <span className="status-pill badge-success">
                {cls.activeStudentsCount} {bn ? 'আছে' : 'Present'}
              </span>
              <span className="status-pill badge-pending">
                {cls.absentCount} {bn ? 'নাই' : 'Absent'}
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
