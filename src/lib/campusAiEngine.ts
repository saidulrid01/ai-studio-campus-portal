import type { UserRole } from '@/lib/auth';
import {
  CADET_BATCH_FOLDERS,
  LIBRARY_BOOKS,
  type LiveSnapshot,
  type StudentRecord,
} from '@/lib/campusData';

export interface AiChatTurn {
  sender: 'user' | 'ai';
  text: string;
}

const GEMINI_FLASH_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash',
] as const;

/** Build compact live campus context JSON for Gemini prompts across 150+ cadets. */
export function buildCampusAiContextSummary(
  snapshot: LiveSnapshot,
  role: UserRole,
  userId: string
): string {
  const pendingDocs = snapshot.students
    .flatMap((s) =>
      s.documents
        .filter((d) => (d.reviewStatus ?? (d.verified ? 'success' : 'pending')) === 'pending')
        .map((d) => ({ studentId: s.id, studentName: s.name, docTitle: d.title, docType: d.type }))
    )
    .slice(0, 20);

  const batchStats = CADET_BATCH_FOLDERS.map((folder) => {
    const members = snapshot.students.filter((s) => (s.batch ?? '2026') === folder.id);
    const passed = members.filter((s) => (s.resultStatus ?? 'Pass') === 'Pass').length;
    const failedCadets = members
      .filter((s) => s.resultStatus === 'Fail')
      .map((s) => `${s.id} ${s.name} (${s.previousMarks ?? 230}/${s.previousTotalMarks ?? 500}, GPA ${(s.gpa ?? 1.75).toFixed(2)})`);
    return {
      batch: folder.id,
      title: folder.title,
      isRunning: folder.isRunning,
      total: members.length,
      passed,
      failed: members.length - passed,
      failedCadets: failedCadets.slice(0, 10),
    };
  });

  const scopedStudents =
    role === 'student'
      ? snapshot.students.filter((s) => s.id.toLowerCase() === userId.toLowerCase())
      : snapshot.students.slice(0, 24);

  return JSON.stringify({
    role,
    userId,
    totalStudents: snapshot.students.length,
    summary: snapshot.summary,
    batches: batchStats,
    classes: snapshot.classes.map((c) => ({
      code: c.code,
      title: c.title,
      room: c.room,
      instructor: c.instructor,
      activeCount: c.activeStudentsCount,
      students: c.students.map((s) => s.name),
    })),
    sampleStudents: scopedStudents.map((s) => ({
      id: s.id,
      name: s.name,
      batch: s.batch ?? '2026',
      status: s.status,
      room: s.currentRoom,
      readingBook: s.readingBook,
      attendancePct: s.attendancePct,
      marks: `${s.previousMarks ?? 390}/${s.previousTotalMarks ?? 500}`,
      gpa: s.gpa ?? 3.4,
      resultStatus: s.resultStatus ?? 'Pass',
      parentPhone: s.parentPhone,
      totalDocs: s.documents.length,
    })),
    pendingDocs,
    notices: snapshot.notices.slice(0, 6).map((n) => ({
      category: n.category,
      title: n.title,
      message: n.message,
      targetPhase: n.targetPhase,
      postedAtLabel: n.postedAtLabel,
    })),
    examResults: snapshot.examResults.slice(0, 12),
    libraryBooks: LIBRARY_BOOKS.map((b) => ({ title: b.title, author: b.author, department: b.department })),
  });
}

function hasBanglaChars(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

function findMatchingStudent(q: string, students: StudentRecord[]): StudentRecord | undefined {
  return students.find((s) => {
    if (q.includes(s.id.toLowerCase())) return true;
    const parts = s.name.toLowerCase().split(/\s+/).filter((p) => p.length >= 4);
    return parts.some((part) => q.includes(part));
  });
}

function formatStudentProfile(student: StudentRecord, snapshot: LiveSnapshot): string {
  const pending = student.documents.filter((d) => d.reviewStatus === 'pending');
  const exams = snapshot.examResults.filter((e) => e.studentId === student.id);
  const statusText =
    student.status === 'in_class'
      ? `In Class (${student.currentClassCode} · ${student.currentRoom})`
      : student.status === 'in_library'
        ? `In Library (reading "${student.readingBook}")`
        : student.status === 'on_campus'
          ? 'On Campus'
          : 'Not Checked In';

  const examLine =
    exams.length > 0
      ? `\n• Latest Exam: ${exams[0].subjectCode} — ${exams[0].marksObtained}/${exams[0].totalMarks} (${exams[0].grade})`
      : '';

  return (
    `Cadet Profile: ${student.name} (${student.id})\n` +
    `• Batch: ${student.batchLabel ?? `Cadet Batch ${student.batch ?? '2026'}`}\n` +
    `• Academic: ${student.previousMarks ?? 390}/${student.previousTotalMarks ?? 500} · GPA ${(student.gpa ?? 3.4).toFixed(2)} · Result: ${student.resultStatus ?? 'Pass'}\n` +
    `• Live Status: ${statusText}\n` +
    `• Attendance: ${student.attendancePct}% (Missed ${student.missedPct}%)\n` +
    `• Parent: ${student.parentName} (${student.parentRelation}) · ${student.parentPhone}\n` +
    `• Documents: ${student.documents.length} total (${pending.length} pending review)` +
    examLine
  );
}

/** Smart offline/local bilingual AFMC Campus Q&A engine backed by live snapshot data. */
export function generateSmartCampusReply(
  prompt: string,
  role: UserRole,
  userId: string,
  snapshot: LiveSnapshot
): string {
  const clean = prompt.trim();
  const q = clean.toLowerCase();
  const bn = hasBanglaChars(clean);

  // 1. Specific cadet lookup (e.g., "AFMC-26-002" or "Tasnimul")
  const matchedStudent = findMatchingStudent(q, snapshot.students);
  if (matchedStudent && (role === 'admin' || matchedStudent.id.toLowerCase() === userId.toLowerCase())) {
    return formatStudentProfile(matchedStudent, snapshot);
  }

  // 2. Greetings or help menu
  if (
    /^(hi|hello|hey|salam|assalam|help|menu)\b/i.test(q) ||
    /(হ্যালো|সালাম|আসসালামু|হাই|কেমন আছ|সাহায্য)/.test(clean)
  ) {
    return role === 'admin'
      ? bn
        ? 'ভালো আছি Admin! আপনি Batch 2024/2025/2026 (৫০ জন করে মোট ১৫০ জন), Pass/Fail সংখ্যা, Marks/GPA, লাইভ ক্লাস/রুম, অনুপস্থিত শিক্ষার্থী, পেন্ডিং NID বা নোটিশ সম্পর্কে জানতে পারেন।'
        : 'Hello Admin! Try asking about:\n• "Batch 2026 Pass/Fail summary"\n• "Batch 2024 or 2025 results"\n• "Live classes in Room 101"\n• "Pending NID reviews"\n• Cadet ID (e.g. AFMC-26-001)\n• Tap "🔑 Key" above to connect Gemini AI.'
      : bn
        ? 'হ্যালো Cadet! আপনি আপনার ক্লাস অ্যাটেনডেন্স, সাবজেক্ট মার্কস/রেজাল্ট, ডিজিটাল লাইব্রেরির বই, ডকুমেন্ট স্ট্যাটাস অথবা সর্বশেষ নোটিশ সম্পর্কে জানতে পারেন।'
        : 'Hello Cadet! Ask me about:\n• "My attendance % & subjects"\n• "My exam results"\n• "Latest notices"\n• "Library books & readers"\n• "My document status"';
  }

  // 2b. Admin Batch folders & Pass / Fail overview
  if (role === 'admin' && /(batch|2024|2025|2026|pass|fail|পাস|ফেল|ব্যাচ|জিপিএ|gpa)/.test(q)) {
    const requestedBatch = (['2026', '2025', '2024'] as const).find((b) => q.includes(b));
    const folders = requestedBatch
      ? CADET_BATCH_FOLDERS.filter((f) => f.id === requestedBatch)
      : CADET_BATCH_FOLDERS;
    const summaryLines = folders.map((f) => {
      const members = snapshot.students.filter((s) => (s.batch ?? '2026') === f.id);
      const passed = members.filter((s) => (s.resultStatus ?? 'Pass') === 'Pass').length;
      const failed = members.length - passed;
      const avgGpa =
        members.length > 0
          ? (members.reduce((sum, s) => sum + (s.gpa ?? 3.4), 0) / members.length).toFixed(2)
          : '0.00';
      return `• ${f.title}${f.isRunning ? ' [RUNNING]' : ''}: ${members.length} cadets — ${passed} Pass, ${failed} Fail (Avg GPA ${avgGpa})`;
    });
    const failedSamples = snapshot.students
      .filter((s) => (!requestedBatch || (s.batch ?? '2026') === requestedBatch) && s.resultStatus === 'Fail')
      .slice(0, 6)
      .map((s) => `• ${s.id} ${s.name}: ${s.previousMarks ?? 230}/${s.previousTotalMarks ?? 500} (GPA ${(s.gpa ?? 1.75).toFixed(2)} · Fail)`);
    return `${bn ? 'ব্যাচভিত্তিক ফলাফল ও Pass/Fail হিসাব' : 'Batch Pass/Fail & GPA Overview'}:\n${summaryLines.join('\n')}${
      failedSamples.length > 0 ? `\n\nRemedial Watch:\n${failedSamples.join('\n')}` : ''
    }`;
  }

  // 3. Exam results & marks
  if (/(exam|result|mark|grade|score|cgpa|test|পরীক্ষা|রেজাল্ট|নম্বর|মার্ক|গ্রেড)/.test(q)) {
    const relevant =
      role === 'student'
        ? snapshot.examResults.filter((e) => e.studentId.toLowerCase() === userId.toLowerCase())
        : snapshot.examResults;
    if (relevant.length === 0) {
      return bn ? 'এখনো কোনো পরীক্ষার রেজাল্ট প্রকাশিত হয়নি।' : 'No exam results have been published yet.';
    }
    const lines = relevant
      .slice(0, 5)
      .map(
        (e) =>
          `• ${role === 'admin' ? `${e.studentName} · ` : ''}${e.subjectCode} (${e.examTitle}): ${e.marksObtained}/${e.totalMarks} [${e.grade}]`
      )
      .join('\n');
    return `${bn ? 'সাম্প্রতিক পরীক্ষার ফলাফল' : 'Recent Exam Results'} (${relevant.length}):\n${lines}`;
  }

  // 4. Digital library & readers
  if (/(library|book|read|gray|harper|robbins|davidson|লাইব্রেরি|বই|পড়)/.test(q)) {
    const readers = snapshot.students.filter((s) => s.status === 'in_library');
    const readerText =
      readers.length > 0
        ? readers.map((r) => `• ${r.name} — "${r.readingBook}"`).join('\n')
        : bn
          ? '• এখন কেউ লাইভ রিডিং সেশনে নেই।'
          : '• No active reading sessions right now.';
    const booksText = LIBRARY_BOOKS.map((b) => `${b.title} (${b.department})`).join(', ');
    return `${bn ? 'AFMC সেন্ট্রাল লাইব্রেরি' : 'AFMC Central Library'} (${readers.length} reading):\n${readerText}\n\nAvailable e-Books: ${booksText}`;
  }

  // 5. Notices & alerts
  if (/(notice|alert|announcement|urgent|নোটিশ|বিজ্ঞপ্তি|ঘোষণা)/.test(q)) {
    if (snapshot.notices.length === 0) {
      return bn ? 'এখনো কোনো নোটিশ পোস্ট করা হয়নি।' : 'No notices posted yet.';
    }
    const top = snapshot.notices
      .slice(0, 4)
      .map((n) => `• [${n.category}] ${n.title} (${n.targetPhase}) — ${n.message}`)
      .join('\n');
    return `${bn ? 'সর্বশেষ নোটিশ বোর্ড' : 'Latest AFMC Notices'} (${snapshot.notices.length}):\n${top}`;
  }

  // 6. Documents, NID, Birth Certificate, Pending reviews
  if (/(document|doc|nid|birth|pending|review|verify|paper|ডকুমেন্ট|এনআইডি|জন্ম|পেন্ডিং|কাগজ)/.test(q)) {
    if (role === 'student') {
      const me =
        snapshot.students.find((s) => s.id.toLowerCase() === userId.toLowerCase()) ??
        snapshot.students[0];
      const docLines = me.documents
        .map((d) => `• ${d.type}: ${d.documentNumber} [${d.reviewStatus === 'success' || d.verified ? 'Verified ✔' : 'Pending Review'}]`)
        .join('\n');
      return `${me.name} — ${bn ? 'আপনার ডকুমেন্ট তালিকা' : 'Your Documents'}:\n${docLines}`;
    }
    const pendingList = snapshot.students.flatMap((s) =>
      s.documents
        .filter((d) => d.reviewStatus === 'pending')
        .map((d) => `• ${s.name} (${s.id}) — ${d.title || d.type}`)
    );
    const totalDocs = snapshot.students.reduce((sum, s) => sum + s.documents.length, 0);
    return pendingList.length > 0
      ? `Pending Admin Review (${pendingList.length} pending of ${totalDocs} total):\n${pendingList.join('\n')}\n\nSlide Menu -> Student Database থেকে Approve করতে পারবেন।`
      : `All ${totalDocs} cadet documents across ${snapshot.students.length} students are verified.`;
  }

  // 7. Parent / guardian contacts
  if (/(parent|father|mother|guardian|phone|call|sms|whatsapp|অভিভাবক|ফোন|বাবা|মা|কল)/.test(q)) {
    const targets =
      role === 'student'
        ? [snapshot.students.find((s) => s.id.toLowerCase() === userId.toLowerCase()) ?? snapshot.students[0]]
        : snapshot.students.slice(0, 5);
    const lines = targets
      .map((s) => `• ${s.name}: ${s.parentName} (${s.parentRelation}) — ${s.parentPhone}`)
      .join('\n');
    return `${bn ? 'অভিভাবকদের যোগাযোগের তথ্য' : 'Guardian Contacts'}:\n${lines}`;
  }

  // 8. Classes, rooms, attendance, absent, present, BMDC
  if (/(class|room|ana|phy|bio|med|attend|absent|present|bmdc|subject|live|summary|overview|ক্লাস|রুম|উপস্থিত|অনুপস্থিত|সাবজেক্ট)/.test(q)) {
    if (role === 'student') {
      const me =
        snapshot.students.find((s) => s.id.toLowerCase() === userId.toLowerCase()) ??
        snapshot.students[0];
      const subj = me.subjectBreakdown
        .map((sub) => `• ${sub.code} (${sub.subject}): ${sub.attendedPct}% (${sub.totalClasses} classes)`)
        .join('\n');
      const bmdc = me.attendancePct >= 75 ? 'Eligible (>= 75%)' : 'Below 75% BMDC threshold';
      return `${me.name} (${me.id}) — Attendance ${me.attendancePct}% · Missed ${me.missedPct}% (${bmdc}):\n${subj}`;
    }

    const offline = snapshot.students.filter((s) => s.status === 'offline');
    if (/(absent|offline|অনুপস্থিত|আসে নাই|নেই)/.test(q)) {
      return offline.length > 0
        ? `Not Checked In / Absent (${offline.length}):\n${offline.map((s) => `• ${s.name} (${s.id}) — Guardian: ${s.parentPhone}`).join('\n')}`
        : 'All tracked cadets are currently checked in on campus.';
    }

    const classLines = snapshot.classes
      .map((c) => `• ${c.code} (${c.room}): ${c.activeStudentsCount} active — ${c.title}`)
      .join('\n');
    return `AFMC Live Monitor (${snapshot.summary.activeCount}/${snapshot.summary.totalStudents} active):\n• In Class: ${snapshot.summary.inClassCount} | In Library: ${snapshot.summary.inLibraryCount} | Absent: ${snapshot.summary.absentCount}\n\n${classLines}`;
  }

  // 9. Open-ended query fallback (hide admin API Key hint from student role)
  if (role === 'student') {
    return bn
      ? `"${clean}" — আমি আপনার উপস্থিতি %, পরীক্ষার রেজাল্ট, লাইব্রেরির বই, ডকুমেন্ট স্ট্যাটাস ও ক্যাম্পাস নোটিশ সম্পর্কে লাইভ তথ্য দিতে পারি।`
      : `For "${clean}", ask me about your attendance %, exam results, notices, library books, or document status.`;
  }

  return bn
    ? `"${clean}" — এই বিষয়ে লাইভ তথ্য জানতে অনুগ্রহ করে অ্যাডমিন সেটিংস থেকে AI API Key যোগ করুন অথবা Batch 2024–2026, Attendance বা Notices সম্পর্কে জিজ্ঞেস করুন।`
    : `Ask about Batch 2024–2026, Attendance, Exams, Library, or configure your AI API Key in Admin Profile Settings for open-ended responses.`;
}

export interface GeminiCallResult {
  reply: string | null;
  model?: string;
  error?: string;
}

/** Live API Key check across supported Flash models before saving & locking in Settings. */
export async function testGeminiApiKey(
  apiKey: string
): Promise<{ ok: true; model: string } | { ok: false; error: string }> {
  const key = apiKey.trim();
  if (!key) {
    return { ok: false, error: 'Please paste a valid API Key first.' };
  }

  let lastError = 'Unable to connect to AI endpoint.';
  for (const model of GEMINI_FLASH_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
            generationConfig: { maxOutputTokens: 12 },
          }),
        }
      );
      if (res.ok) {
        return { ok: true, model };
      }
      const errJson = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (errJson?.error?.message) {
        lastError = errJson.error.message;
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          return { ok: false, error: lastError };
        }
      } else {
        lastError = `HTTP ${res.status}`;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network request failed.';
    }
  }
  return { ok: false, error: lastError };
}

/** Query active Gemini Flash models with live campus context and return detailed status. */
export async function askGeminiWithStatus(input: {
  apiKey: string;
  prompt: string;
  role: UserRole;
  userId: string;
  snapshot: LiveSnapshot;
  history?: AiChatTurn[];
}): Promise<GeminiCallResult> {
  const key = input.apiKey.trim();
  if (!key) return { reply: null };

  const contextSummary = buildCampusAiContextSummary(input.snapshot, input.role, input.userId);
  const systemText =
    `You are AFMC AI, the intelligent assistant inside Armed Forces Medical College (AFMC) mobile app. ` +
    `Answer any general, medical, academic, or campus question naturally, accurately, and concisely in the user's language (Bangla, English, or mixed). ` +
    `Signed-in role: ${input.role} (${input.userId}).\n` +
    `Live AFMC campus snapshot JSON: ${contextSummary}`;

  const contents = [
    ...(input.history ?? []).slice(-6).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    })),
    { role: 'user', parts: [{ text: input.prompt }] },
  ];

  let lastError = 'API call failed.';
  for (const model of GEMINI_FLASH_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents,
          }),
        }
      );
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        lastError = errJson?.error?.message ?? `HTTP ${res.status}`;
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          return { reply: null, error: lastError };
        }
        continue;
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return { reply: text, model };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error';
    }
  }
  return { reply: null, error: lastError };
}

/** Query active Gemini Flash models with fallback + live campus context. */
export async function askGeminiDirect(input: {
  apiKey: string;
  prompt: string;
  role: UserRole;
  userId: string;
  snapshot: LiveSnapshot;
  history?: AiChatTurn[];
}): Promise<string | null> {
  const res = await askGeminiWithStatus(input);
  return res.reply;
}
