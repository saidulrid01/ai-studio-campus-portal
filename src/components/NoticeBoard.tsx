'use client';

import { useState, type FormEvent } from 'react';
import { useAppLanguage, useSubViewBack } from '@/lib/appSettings';
import type { NoticeCategory, NoticeItem } from '@/lib/campusData';

interface NoticeBoardProps {
  notices: NoticeItem[];
  canPublish?: boolean;
  onPublish?: (input: {
    title: string;
    message: string;
    category: NoticeCategory;
    targetPhase: string;
    pinned: boolean;
  }) => Promise<void>;
  onDelete?: (noticeId: string) => Promise<void>;
}

const CATEGORIES: NoticeCategory[] = ['Urgent', 'Academic', 'Exam', 'Campus'];

type NoticeFolderView = 'root' | 'latest' | 'previous' | 'compose';

/**
 * Clean 2-level AFMC Notice Board:
 * - Root shows clean Notice Logo + clickable "Latest Notice" & "Previous Notice" options (never dumps text walls upfront)
 * - Opening a folder lists concise items; clicking any item reveals full announcement details
 */
export default function NoticeBoard({
  notices,
  canPublish = false,
  onPublish,
  onDelete,
}: NoticeBoardProps) {
  const [lang] = useAppLanguage();
  const bn = lang === 'bn';

  const [view, setView] = useState<NoticeFolderView>('root');
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('Academic');
  const [targetPhase, setTargetPhase] = useState('All Phases');
  const [pinned, setPinned] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sentFeedback, setSentFeedback] = useState('');

  const latestNotices = notices.slice(0, Math.max(2, Math.ceil(notices.length / 2)));
  const previousNotices = notices.slice(Math.max(2, Math.ceil(notices.length / 2)));

  useSubViewBack(view !== 'root', () => setView('root'), 20);
  useSubViewBack(Boolean(selectedNotice), () => setSelectedNotice(null), 30);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onPublish || !title.trim() || !message.trim()) return;

    setSaving(true);
    setSentFeedback('');
    try {
      await onPublish({ title, message, category, targetPhase, pinned });
      setTitle('');
      setMessage('');
      setSentFeedback(
        bn ? 'নোটিশ সফলভাবে প্রকাশিত হয়েছে!' : 'Notice published cleanly to Latest Notices!'
      );
    } finally {
      setSaving(false);
    }
  }

  // LEVEL 1: Notice Logo + Clean Option Cards (Latest Notice / Previous Notice / Compose)
  if (view === 'root' && !selectedNotice) {
    return (
      <div className="admin-stack">
        <section className="panel-card notice-logo-hero">
          <div className="notice-emblem-circle" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </div>
          <h2 className="panel-title">{bn ? 'নোটিশ' : 'Notices'}</h2>
        </section>

        <div className="notice-folder-stack">
          <button
            type="button"
            className="notice-folder-btn"
            onClick={() => setView('latest')}
          >
            <div className="notice-folder-left">
              <span className="notice-folder-icon is-latest" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 11l18-5v12L3 14v-3z" />
                  <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
                </svg>
              </span>
              <div>
                <strong>{bn ? 'সাম্প্রতিক নোটিশ' : 'Latest Notice'}</strong>
                <span>{latestNotices.length}</span>
              </div>
            </div>
            <span className="notice-folder-arrow">›</span>
          </button>

          <button
            type="button"
            className="notice-folder-btn"
            onClick={() => setView('previous')}
          >
            <div className="notice-folder-left">
              <span className="notice-folder-icon is-prev" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </span>
              <div>
                <strong>{bn ? 'পূর্বের নোটিশ' : 'Previous Notice'}</strong>
                <span>{previousNotices.length}</span>
              </div>
            </div>
            <span className="notice-folder-arrow">›</span>
          </button>

          {canPublish && (
            <button
              type="button"
              className="notice-folder-btn"
              onClick={() => {
                setSentFeedback('');
                setView('compose');
              }}
            >
              <div className="notice-folder-left">
                <span className="notice-folder-icon is-compose" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
                <strong>{bn ? 'নতুন নোটিশ' : 'Publish Notice'}</strong>
              </div>
              <span className="notice-folder-arrow">›</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // LEVEL 2A: Compose New Notice (Admin)
  if (view === 'compose' && canPublish) {
    return (
      <div className="admin-stack">
        <section className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">{bn ? 'নতুন নোটিশ' : 'Publish Notice'}</h2>
          </div>
          <form className="notice-composer" onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder={bn ? 'নোটিশের শিরোনাম' : 'Notice title (e.g. Ward Duty Change)'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <div className="notice-form-row">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as NoticeCategory)}
                aria-label="Notice category"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={targetPhase}
                onChange={(e) => setTargetPhase(e.target.value)}
                aria-label="Target phase"
              >
                <option value="All Phases">All Phases</option>
                <option value="1st Phase MBBS">1st Phase MBBS</option>
                <option value="2nd Phase MBBS">2nd Phase MBBS</option>
                <option value="3rd Phase MBBS">3rd Phase MBBS</option>
                <option value="4th Phase MBBS">4th Phase MBBS</option>
              </select>
            </div>
            <textarea
              rows={4}
              placeholder={bn ? 'বিস্তারিত বার্তা লিখুন...' : 'Write full announcement...'}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
            <label className="pin-checkbox">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
              />
              <span>{bn ? 'সবার উপরে পিন করে রাখুন' : 'Pin notice inside Latest Notice'}</span>
            </label>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Sending...' : bn ? 'নোটিশ প্রকাশ করুন' : 'Publish Notice'}
            </button>
            {sentFeedback ? <p className="doc-feedback">{sentFeedback}</p> : null}
          </form>
        </section>
      </div>
    );
  }

  // LEVEL 2B: Inside Latest Notice or Previous Notice list (details open cleanly on tap)
  const list = view === 'latest' ? latestNotices : previousNotices;

  return (
    <div className="admin-stack">
      <div className="panel-header" style={{ padding: '0 4px' }}>
        <h2 className="panel-title">
          {view === 'latest'
            ? bn
              ? 'সাম্প্রতিক নোটিশ'
              : 'Latest Notice'
            : bn
              ? 'পূর্বের নোটিশ'
              : 'Previous Notice'}
        </h2>
      </div>

      {selectedNotice ? (
        <section className="panel-card">
          <div className="notice-card-top">
            <div className="notice-badges">
              <span className={`notice-cat-pill cat-${selectedNotice.category.toLowerCase()}`}>
                {selectedNotice.category}
              </span>
              <span className="tag-chip">{selectedNotice.targetPhase}</span>
            </div>
          </div>
          <h3 className="notice-title">{selectedNotice.title}</h3>
          <p className="notice-message">{selectedNotice.message}</p>
          <div className="notice-footer">
            <span>
              {selectedNotice.postedBy} · {selectedNotice.postedAtLabel}
            </span>
            {canPublish && onDelete && (
              <button
                type="button"
                className="btn-danger-sm"
                onClick={async () => {
                  await onDelete(selectedNotice.id);
                  setSelectedNotice(null);
                }}
              >
                Delete
              </button>
            )}
          </div>
        </section>
      ) : (
        <div className="notice-folder-stack">
          {list.length === 0 ? (
            <div className="panel-card">
              <p className="empty-state">
                {bn ? 'এই বিভাগে কোনো নোটিশ নেই।' : 'No notices available in this section.'}
              </p>
            </div>
          ) : (
            list.map((notice) => (
              <button
                key={notice.id}
                type="button"
                className="notice-folder-btn"
                onClick={() => setSelectedNotice(notice)}
              >
                <div className="notice-folder-left">
                  <span
                    className={`notice-folder-icon ${
                      notice.category === 'Urgent' ? 'is-urgent' : 'is-latest'
                    }`}
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                  </span>
                  <div>
                    <strong>{notice.title}</strong>
                    <span>
                      {notice.category} · {notice.postedAtLabel}
                    </span>
                  </div>
                </div>
                <span className="notice-folder-arrow">›</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
