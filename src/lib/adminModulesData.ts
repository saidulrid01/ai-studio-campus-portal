import type { LiveSnapshot } from '@/lib/campusData';

export interface DormComplaint {
  id: string;
  roomNo: string;
  cadetName: string;
  issue: string;
  priority: 'High' | 'Normal';
  status: 'Pending' | 'In Progress' | 'Resolved';
  reportedAt: string;
}

export type PassKind = 'outpass' | 'weekend' | 'leave';

export interface PassRequest {
  id: string;
  kind: PassKind;
  cadetId: string;
  cadetName: string;
  reason: string;
  timeWindow: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export interface SiqRecord {
  id: string;
  cadetId: string;
  cadetName: string;
  wardBed: string;
  condition: string;
  restDays: number;
  status: 'Active SIQ' | 'Recovered';
  updatedAt: string;
}

export interface DormMealRecord {
  cadetId: string;
  cadetName: string;
  roomNo: string;
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  specialDiet: string;
}

export interface TeacherPerformanceRecord {
  id: string;
  name: string;
  department: string;
  subjectCode: string;
  classesTaken: number;
  scheduledClasses: number;
  punctualityPct: number;
  rating: number;
  remark: string;
}

export interface AdminOpsState {
  complaints: DormComplaint[];
  passes: PassRequest[];
  siqList: SiqRecord[];
  meals: DormMealRecord[];
  teachers: TeacherPerformanceRecord[];
}

const OPS_STORAGE_KEY = 'afmc_admin_ops_modules_v1';

export function createInitialAdminOpsState(): AdminOpsState {
  return {
    complaints: [
      {
        id: 'cmp-1',
        roomNo: 'Dorm B-204',
        cadetName: 'Cadet Tanvir Ahmed',
        issue: 'Ceiling fan regulator sparking',
        priority: 'High',
        status: 'Pending',
        reportedAt: 'Today · 09:40 AM',
      },
      {
        id: 'cmp-2',
        roomNo: 'Dorm A-108',
        cadetName: 'Cadet Ayesha Rahman',
        issue: 'Water tap leakage in washroom',
        priority: 'Normal',
        status: 'In Progress',
        reportedAt: 'Yesterday',
      },
      {
        id: 'cmp-3',
        roomNo: 'Dorm C-312',
        cadetName: 'Cadet Nabil Hasan',
        issue: 'Study desk lamp replacement',
        priority: 'Normal',
        status: 'Resolved',
        reportedAt: '2 days ago',
      },
    ],
    passes: [
      {
        id: 'pass-1',
        kind: 'outpass',
        cadetId: 'AFMC-26-002',
        cadetName: 'Cadet Tanvir Ahmed',
        reason: 'Medical book pickup · Nilkhet',
        timeWindow: '03:00 PM - 06:30 PM',
        status: 'Pending',
      },
      {
        id: 'pass-2',
        kind: 'outpass',
        cadetId: 'AFMC-26-004',
        cadetName: 'Cadet Sadia Islam',
        reason: 'Bank draft for exam wing',
        timeWindow: '02:00 PM - 04:00 PM',
        status: 'Approved',
      },
      {
        id: 'pass-3',
        kind: 'weekend',
        cadetId: 'AFMC-26-001',
        cadetName: 'Cadet Ayesha Rahman',
        reason: 'Weekend Family Visit · DOHS Mirpur',
        timeWindow: 'Fri 08:00 AM - Sat 08:00 PM',
        status: 'Pending',
      },
      {
        id: 'pass-4',
        kind: 'weekend',
        cadetId: 'AFMC-26-003',
        cadetName: 'Cadet Nabil Hasan',
        reason: 'Weekend Home Pass · Uttara',
        timeWindow: 'Fri 09:00 AM - Sat 07:30 PM',
        status: 'Approved',
      },
      {
        id: 'pass-5',
        kind: 'leave',
        cadetId: 'AFMC-26-005',
        cadetName: 'Cadet Rafiqul Islam',
        reason: 'Sister wedding family leave (3 days)',
        timeWindow: '02 Dec - 04 Dec',
        status: 'Pending',
      },
      {
        id: 'pass-6',
        kind: 'leave',
        cadetId: 'AFMC-26-003',
        cadetName: 'Cadet Nabil Hasan',
        reason: 'Dental follow-up · CMH Dhaka',
        timeWindow: '30 Nov (Half Day)',
        status: 'Approved',
      },
    ],
    siqList: [
      {
        id: 'siq-1',
        cadetId: 'AFMC-26-002',
        cadetName: 'Cadet Tanvir Ahmed',
        wardBed: 'SIQ Bay · Bed 03',
        condition: 'Mild viral fever (100.4°F)',
        restDays: 2,
        status: 'Active SIQ',
        updatedAt: 'Today · 08:30 AM',
      },
      {
        id: 'siq-2',
        cadetId: 'AFMC-26-004',
        cadetName: 'Cadet Sadia Islam',
        wardBed: 'Dorm A-112 Rest',
        condition: 'Right ankle sprain (PT excused)',
        restDays: 3,
        status: 'Recovered',
        updatedAt: 'Yesterday',
      },
    ],
    meals: [
      {
        cadetId: 'AFMC-26-001',
        cadetName: 'Cadet Ayesha Rahman',
        roomNo: 'A-108',
        breakfast: true,
        lunch: true,
        dinner: true,
        specialDiet: 'Standard Cadet Diet',
      },
      {
        cadetId: 'AFMC-26-002',
        cadetName: 'Cadet Tanvir Ahmed',
        roomNo: 'B-204',
        breakfast: true,
        lunch: true,
        dinner: false,
        specialDiet: 'SIQ Soft Diet (Soup/Khichuri)',
      },
      {
        cadetId: 'AFMC-26-003',
        cadetName: 'Cadet Nabil Hasan',
        roomNo: 'C-312',
        breakfast: true,
        lunch: true,
        dinner: true,
        specialDiet: 'Standard Cadet Diet',
      },
      {
        cadetId: 'AFMC-26-004',
        cadetName: 'Cadet Sadia Islam',
        roomNo: 'A-112',
        breakfast: false,
        lunch: true,
        dinner: true,
        specialDiet: 'High-Protein Recovery',
      },
      {
        cadetId: 'AFMC-26-005',
        cadetName: 'Cadet Rafiqul Islam',
        roomNo: 'D-401',
        breakfast: true,
        lunch: true,
        dinner: true,
        specialDiet: 'Standard Cadet Diet',
      },
    ],
    teachers: [
      {
        id: 'tch-1',
        name: 'Col. Dr. Mahmud Hasan',
        department: 'Anatomy',
        subjectCode: 'ANA-101',
        classesTaken: 42,
        scheduledClasses: 43,
        punctualityPct: 98,
        rating: 4.9,
        remark: 'Consistent dissection lab mentoring & 98% attendance sync.',
      },
      {
        id: 'tch-2',
        name: 'Brig. Gen. Prof. Nusrat Jahan',
        department: 'Physiology',
        subjectCode: 'PHY-202',
        classesTaken: 38,
        scheduledClasses: 40,
        punctualityPct: 95,
        rating: 4.8,
        remark: 'Strong practical viva prep; high Phase-2 engagement.',
      },
      {
        id: 'tch-3',
        name: 'Col. Dr. Kamrun Nahar',
        department: 'Biochemistry',
        subjectCode: 'BIO-104',
        classesTaken: 29,
        scheduledClasses: 31,
        punctualityPct: 94,
        rating: 4.7,
        remark: 'Updated lab worksheets & spot assessment tracking.',
      },
      {
        id: 'tch-4',
        name: 'Lt. Col. Farhana Karim',
        department: 'Medicine',
        subjectCode: 'MED-305',
        classesTaken: 25,
        scheduledClasses: 25,
        punctualityPct: 100,
        rating: 5.0,
        remark: '100% CMH ward rotation supervision on schedule.',
      },
    ],
  };
}

export function loadAdminOpsState(): AdminOpsState {
  if (typeof window === 'undefined') return createInitialAdminOpsState();
  try {
    const raw = window.localStorage.getItem(OPS_STORAGE_KEY);
    if (!raw) return createInitialAdminOpsState();
    const parsed = JSON.parse(raw) as Partial<AdminOpsState>;
    const seed = createInitialAdminOpsState();
    return {
      complaints: Array.isArray(parsed.complaints) ? parsed.complaints : seed.complaints,
      passes: Array.isArray(parsed.passes) ? parsed.passes : seed.passes,
      siqList: Array.isArray(parsed.siqList) ? parsed.siqList : seed.siqList,
      meals: Array.isArray(parsed.meals) ? parsed.meals : seed.meals,
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : seed.teachers,
    };
  } catch {
    return createInitialAdminOpsState();
  }
}

export function saveAdminOpsState(state: AdminOpsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OPS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage limits
  }
}

export interface AiCommandOutcome {
  nextState: AdminOpsState;
  changed: boolean;
  reply: string;
}

/**
 * Total AI Performance Controller:
 * Analyzes cadet attendance + exam scores + SIQ/Meal/Teacher metrics
 * AND executes bulk or targeted Admin control actions via natural-language commands.
 */
export function runStudentPerformanceAiCommand(
  prompt: string,
  state: AdminOpsState,
  snapshot: LiveSnapshot
): AiCommandOutcome {
  const clean = prompt.trim();
  const q = clean.toLowerCase();
  const next: AdminOpsState = {
    complaints: state.complaints.map((c) => ({ ...c })),
    passes: state.passes.map((p) => ({ ...p })),
    siqList: state.siqList.map((s) => ({ ...s })),
    meals: state.meals.map((m) => ({ ...m })),
    teachers: state.teachers.map((t) => ({ ...t })),
  };

  if (/(approve|accept|allow).*(all|outpass|weekend|leave|pass)/.test(q) || /সব.*(অ্যাপ্রুভ|পাস|লিভ|উইকেন্ড)/.test(q)) {
    const filterKind: PassKind | 'all' = q.includes('outpass')
      ? 'outpass'
      : q.includes('weekend')
        ? 'weekend'
        : q.includes('leave')
          ? 'leave'
          : 'all';
    let count = 0;
    next.passes = next.passes.map((p) => {
      if (p.status === 'Pending' && (filterKind === 'all' || p.kind === filterKind)) {
        count += 1;
        return { ...p, status: 'Approved' };
      }
      return p;
    });
    return {
      nextState: next,
      changed: count > 0,
      reply:
        count > 0
          ? `AI Control Executed: Approved ${count} pending ${filterKind === 'all' ? 'Outpass / Weekend / Leave' : filterKind} request(s). Module badges updated live.`
          : 'AI Check: No pending Outpass, Weekend, or Leave requests remain.',
    };
  }

  if (/(resolve|fix|close|clear).*(dorm|complain|complaint|issue)/.test(q) || /(কমপ্লেইন|ডর্ম).*(সমাধান|রিজলভ)/.test(q)) {
    let count = 0;
    next.complaints = next.complaints.map((c) => {
      if (c.status !== 'Resolved') {
        count += 1;
        return { ...c, status: 'Resolved' };
      }
      return c;
    });
    return {
      nextState: next,
      changed: count > 0,
      reply:
        count > 0
          ? `AI Control Executed: Marked ${count} Dorm Complaint(s) as Resolved.`
          : 'AI Check: All dorm complaints are already resolved.',
    };
  }

  if (/(recover|discharge).*(siq)/.test(q)) {
    let count = 0;
    next.siqList = next.siqList.map((s) => {
      if (s.status === 'Active SIQ') {
        count += 1;
        return { ...s, status: 'Recovered', updatedAt: 'Updated by AI Control' };
      }
      return s;
    });
    return {
      nextState: next,
      changed: count > 0,
      reply:
        count > 0
          ? `AI Control Executed: Marked ${count} active SIQ cadet(s) as Recovered.`
          : 'AI Check: No active SIQ cases right now.',
    };
  }

  if (/(enable|on|activate).*(meal|dinner|lunch|breakfast)/.test(q)) {
    next.meals = next.meals.map((m) => ({ ...m, breakfast: true, lunch: true, dinner: true }));
    return {
      nextState: next,
      changed: true,
      reply: `AI Control Executed: Enabled full Breakfast, Lunch & Dinner mess roster for all ${next.meals.length} tracked cadets.`,
    };
  }

  const avgAttendance =
    snapshot.students.length > 0
      ? Math.round(
          snapshot.students.reduce((sum, s) => sum + s.attendancePct, 0) /
            snapshot.students.length
        )
      : 0;
  const lowAttendance = snapshot.students.filter((s) => s.attendancePct < 88);
  const topExam = [...snapshot.examResults].sort(
    (a, b) => b.marksObtained / b.totalMarks - a.marksObtained / a.totalMarks
  )[0];
  const activeSiq = next.siqList.filter((s) => s.status === 'Active SIQ');
  const pendingPasses = next.passes.filter((p) => p.status === 'Pending');
  const openComplaints = next.complaints.filter((c) => c.status !== 'Resolved');

  if (/(risk|bmdc|below|low|weak|watch|ঝুঁকি|কম)/.test(q)) {
    const lines =
      lowAttendance.length > 0
        ? lowAttendance
            .map((s) => `• ${s.name} (${s.id}): ${s.attendancePct}% (${s.status === 'offline' ? 'Not Checked In' : s.status})`)
            .join('\n')
        : '• All cadets are safely above 88% (75% BMDC threshold met).';
    return {
      nextState: state,
      changed: false,
      reply: `AI Risk Scan (BMDC 75% Monitor):\n${lines}\n\nWatch Alert: ${activeSiq.length} cadet(s) on Active SIQ medical rest (${activeSiq.map((s) => s.cadetName).join(', ') || 'None'}).`,
    };
  }

  if (/(meal|siq|dorm|impact|মিল|খাবার)/.test(q)) {
    const lunchCount = next.meals.filter((m) => m.lunch).length;
    const dinnerCount = next.meals.filter((m) => m.dinner).length;
    return {
      nextState: state,
      changed: false,
      reply:
        `AI Meal & SIQ Sync:\n` +
        `• Active SIQ Cases: ${activeSiq.length} (${activeSiq.map((s) => `${s.cadetName} · ${s.wardBed}`).join('; ') || 'None'})\n` +
        `• Mess Counts: Lunch ${lunchCount}/${next.meals.length} · Dinner ${dinnerCount}/${next.meals.length}\n` +
        `• Recommendation: Auto-assign Soft Diet for Active SIQ cadets & prioritize ${openComplaints.length} open dorm complaints.`,
    };
  }

  const teacherAvg =
    next.teachers.length > 0
      ? Math.round(
          next.teachers.reduce((sum, t) => sum + t.punctualityPct, 0) / next.teachers.length
        )
      : 0;

  return {
    nextState: state,
    changed: false,
    reply:
      `AI Campus Audit & Performance Summary:\n` +
      `• Avg Cadet Attendance: ${avgAttendance}% (${snapshot.summary.activeCount}/${snapshot.summary.totalStudents} active today)\n` +
      `• Top Exam Score: ${topExam ? `${topExam.studentName} — ${topExam.marksObtained}/${topExam.totalMarks} (${topExam.subjectCode})` : 'No exams yet'}\n` +
      `• Teacher Avg Punctuality: ${teacherAvg}%\n` +
      `• Action Queue: ${pendingPasses.length} pending passes · ${openComplaints.length} open dorm complaints · ${activeSiq.length} active SIQ\n\nTip: Type "Approve all outpasses", "Resolve dorm complaints", or "Flag below 88% risk" to control with AI.`,
  };
}
