export type StudentActivityStatus = 'in_class' | 'in_library' | 'on_campus' | 'offline';
export type BatchId = '2024' | '2025' | '2026';
export type ResultStatus = 'Pass' | 'Fail';

export interface BatchFolderMeta {
  id: BatchId;
  title: string;
  badge: string;
  subtitle: string;
  isRunning: boolean;
}

export const CADET_BATCH_FOLDERS: BatchFolderMeta[] = [
  {
    id: '2026',
    title: 'Cadet Batch 2026',
    badge: 'RUNNING',
    subtitle: 'Current active session · Live attendance & previous term records',
    isRunning: true,
  },
  {
    id: '2025',
    title: 'Cadet Batch 2025',
    badge: 'BATCH 2025',
    subtitle: '2nd Phase MBBS records · Previous prof marks, GPA & documents',
    isRunning: false,
  },
  {
    id: '2024',
    title: 'Cadet Batch 2024',
    badge: 'BATCH 2024',
    subtitle: '3rd–4th Phase archive · Previous academic transcripts & files',
    isRunning: false,
  },
];

export type DocumentType =
  | 'Birth Certificate'
  | 'NID Card'
  | 'Parent NID'
  | 'Extra Papers'
  | 'ID Card'
  | 'Admission'
  | 'Transcript'
  | 'Medical';

export interface StudentDocument {
  id: string;
  title: string;
  type: DocumentType;
  documentNumber: string;
  fileName?: string;
  fileSize?: string;
  fileDataUrl?: string;
  verified: boolean;
  reviewStatus?: 'pending' | 'success' | 'rejected';
  reviewedBy?: string;
  updatedAt: string;
}

export interface SubjectAttendance {
  code: string;
  subject: string;
  attendedPct: number;
  missedPct: number;
  totalClasses: number;
}

export interface StudentRecord {
  id: string;
  name: string;
  photoUrl?: string;
  batch?: BatchId;
  batchLabel?: string;
  department: string;
  semester: string;
  status: StudentActivityStatus;
  currentClassCode: string | null;
  currentClassTitle: string | null;
  currentRoom: string | null;
  readingBook: string | null;
  checkInTime: string | null;
  attendancePct: number;
  missedPct: number;
  previousMarks?: number;
  previousTotalMarks?: number;
  gpa?: number;
  resultStatus?: ResultStatus;
  previousExamSummary?: string;
  subjectBreakdown: SubjectAttendance[];
  parentName: string;
  parentRelation: 'Father' | 'Mother' | 'Guardian';
  parentPhone: string;
  parentDocumentNo: string;
  documents: StudentDocument[];
}

export interface CampusClass {
  code: string;
  title: string;
  department: string;
  room: string;
  instructor: string;
  schedule: string;
}

export interface ActivityEvent {
  id: string;
  studentId: string;
  studentName: string;
  action: string;
  locationLabel: string;
  category: 'class' | 'library' | 'entry';
  timestampLabel: string;
}

export type NoticeCategory = 'Urgent' | 'Academic' | 'Exam' | 'Campus';

export interface ExamResult {
  id: string;
  studentId: string;
  studentName: string;
  subjectCode: string;
  examTitle: string;
  marksObtained: number;
  totalMarks: number;
  grade: string;
  remarks: string;
  publishedBy: string;
  publishedAtLabel: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  message: string;
  category: NoticeCategory;
  targetPhase: string;
  postedBy: string;
  postedAtLabel: string;
  pinned: boolean;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  department: string;
  pages: number;
  excerpt: string;
  chapterTitle: string;
  chapterText: string;
}

interface CampusStore {
  classes: CampusClass[];
  students: StudentRecord[];
  feed: ActivityEvent[];
  notices: NoticeItem[];
  examResults: ExamResult[];
  simIndex: number;
}

const STORAGE_KEY = 'afmc_campus_live_store_v4';

export const LIBRARY_BOOKS: LibraryBook[] = [
  {
    id: 'book-1',
    title: "Gray's Anatomy for Students",
    author: 'Richard L. Drake',
    department: 'Anatomy',
    pages: 1184,
    excerpt: 'Regional anatomy, clinical correlations, and surface imaging.',
    chapterTitle: 'Chapter 1: Thorax & Mediastinum Overview',
    chapterText:
      'The thorax is an irregularly shaped cylinder with a narrow superior opening (superior thoracic aperture) and a relatively large inferior opening. The thoracic wall consists of skeletal elements (thoracic vertebrae, ribs, and sternum) and muscles extending between them, protecting vital cardiopulmonary organs within the mediastinum and pleural cavities.',
  },
  {
    id: 'book-2',
    title: 'Harper Illustrated Biochemistry',
    author: 'Victor W. Rodwell',
    department: 'Biochemistry',
    pages: 816,
    excerpt: 'Metabolic pathways, enzymes, and clinical biochemical principles.',
    chapterTitle: 'Chapter 14: Overview of Cellular Bioenergetics',
    chapterText:
      'Bioenergetics describes the transfer and utilization of energy in biologic systems. Adenosine triphosphate (ATP) serves as the primary energy currency linking catabolic oxidation of carbohydrates, lipids, and amino acids with anabolic synthesis, active ion transport, and muscular contraction.',
  },
  {
    id: 'book-3',
    title: 'Robbins Basic Pathology',
    author: 'Vinay Kumar',
    department: 'Pathology',
    pages: 952,
    excerpt: 'Cellular injury, inflammation, and systemic disease mechanisms.',
    chapterTitle: 'Chapter 2: Cell Injury, Cell Death & Adaptations',
    chapterText:
      'Cells maintain a narrow physiological range of function and structure known as homeostasis. When exposed to severe physiological stress or pathologic stimuli, cells undergo reversible adaptations such as hypertrophy, hyperplasia, atrophy, or metaplasia before progressing to irreversible cell injury.',
  },
  {
    id: 'book-4',
    title: "Davidson's Principles & Practice of Medicine",
    author: 'Ian D. Penman',
    department: 'Medicine',
    pages: 1420,
    excerpt: 'Clinical assessment, diagnostics, and evidence-based therapy.',
    chapterTitle: 'Chapter 18: Cardiology & Clinical Examination',
    chapterText:
      'Accurate cardiovascular assessment integrates focused history-taking with systematic physical examination of arterial pulses, jugular venous pressure, precordial palpation, and auscultation of heart sounds before selecting targeted ECG, echocardiography, or biomarker testing.',
  },
];

const SUBJECT_CATALOG: Record<string, SubjectAttendance> = {
  'ANA-101': { code: 'ANA-101', subject: 'Gross Anatomy', attendedPct: 95, missedPct: 5, totalClasses: 42 },
  'PHY-202': { code: 'PHY-202', subject: 'Human Physiology', attendedPct: 92, missedPct: 8, totalClasses: 38 },
  'BIO-104': { code: 'BIO-104', subject: 'Biochemistry', attendedPct: 90, missedPct: 10, totalClasses: 30 },
  'MED-305': { code: 'MED-305', subject: 'Clinical Medicine', attendedPct: 96, missedPct: 4, totalClasses: 25 },
};

const DEPT_ENROLLED_CODES: Record<string, string[]> = {
  Anatomy: ['ANA-101', 'BIO-104'],
  Biochemistry: ['BIO-104', 'ANA-101'],
  Physiology: ['PHY-202', 'BIO-104'],
  Pathology: ['PHY-202', 'MED-305'],
  Medicine: ['MED-305', 'PHY-202'],
};

/** Build department-specific enrolled subjects so cadets only appear in classes they actually take. */
export function buildSubjectsForStudent(
  department: string,
  activeClassCode?: string | null,
  seed = 0
): SubjectAttendance[] {
  const baseCodes = [...(DEPT_ENROLLED_CODES[department] ?? ['ANA-101', 'BIO-104'])];
  if (activeClassCode && !baseCodes.includes(activeClassCode)) {
    baseCodes.push(activeClassCode);
  }
  return baseCodes
    .map((code, idx) => {
      const template = SUBJECT_CATALOG[code];
      if (!template) return null;
      const offset = (seed + idx * 3) % 7;
      const pct = Math.max(72, Math.min(98, template.attendedPct - offset));
      return { ...template, attendedPct: pct, missedPct: 100 - pct };
    })
    .filter((item): item is SubjectAttendance => item !== null);
}

export const ROOM_SUBJECT_MAP: Record<string, { code: string; subject: string; department: string }> = {
  'Room 101': { code: 'ANA-101', subject: 'Gross Anatomy & Histology', department: 'Anatomy' },
  'Room 202': { code: 'PHY-202', subject: 'Human Physiology', department: 'Physiology' },
  'Room 204': { code: 'BIO-104', subject: 'Medical Biochemistry', department: 'Biochemistry' },
  'Room 305': { code: 'MED-305', subject: 'Clinical Medicine Ward', department: 'Medicine' },
};

export const INITIAL_CLASSES: CampusClass[] = [
  {
    code: 'ANA-101',
    title: 'Gross Anatomy & Histology',
    department: 'Anatomy',
    room: 'Room 101',
    instructor: 'Col. Dr. Mahmud Hasan',
    schedule: '08:30 AM - 10:00 AM',
  },
  {
    code: 'PHY-202',
    title: 'Human Physiology',
    department: 'Physiology',
    room: 'Room 202',
    instructor: 'Brig. Gen. Prof. Nusrat Jahan',
    schedule: '09:30 AM - 11:00 AM',
  },
  {
    code: 'BIO-104',
    title: 'Medical Biochemistry',
    department: 'Biochemistry',
    room: 'Room 204',
    instructor: 'Col. Dr. Kamrun Nahar',
    schedule: '10:30 AM - 12:00 PM',
  },
  {
    code: 'MED-305',
    title: 'Clinical Medicine Ward',
    department: 'Medicine',
    room: 'Room 305',
    instructor: 'Lt. Col. Farhana Karim',
    schedule: '11:00 AM - 12:30 PM',
  },
];

export const INITIAL_NOTICES: NoticeItem[] = [
  {
    id: 'not-1',
    title: '1st & 2nd Phase Professional Exam Form Fill-up',
    message:
      'All cadets of 1st and 2nd Phase MBBS are instructed to verify their attendance clearance (minimum 75%) before Thursday 02:00 PM at the Academic Wing.',
    category: 'Exam',
    targetPhase: 'All Phases',
    postedBy: 'AFMC Academic Office',
    postedAtLabel: 'Today · 09:10 AM',
    pinned: true,
  },
  {
    id: 'not-2',
    title: 'CMH Dhaka Clinical Ward Rotation Schedule',
    message:
      '4th Phase MBBS Morning Batch reporting time at CMH Ward 03 is strictly 08:00 AM with full white coat and AFMC Cadet ID.',
    category: 'Academic',
    targetPhase: '4th Phase MBBS',
    postedBy: 'Dept. of Medicine',
    postedAtLabel: 'Today · 08:15 AM',
    pinned: false,
  },
  {
    id: 'not-3',
    title: 'AFMC Central Library Evening Access Extended',
    message:
      'The Central Library reading hall and digital book portal will remain open until 10:00 PM ahead of term assessments.',
    category: 'Campus',
    targetPhase: 'All Phases',
    postedBy: 'Chief Librarian',
    postedAtLabel: 'Yesterday',
    pinned: false,
  },
];

const CORE_BATCH_2026: StudentRecord[] = [
  {
    id: 'AFMC-26-001',
    name: 'Cadet Ayesha Rahman',
    batch: '2026',
    batchLabel: 'Cadet Batch 2026 (Running)',
    department: 'Anatomy',
    semester: '1st Phase MBBS',
    status: 'in_class',
    currentClassCode: 'ANA-101',
    currentClassTitle: 'Gross Anatomy & Histology',
    currentRoom: 'Lecture Hall 01',
    readingBook: null,
    checkInTime: '08:22 AM',
    attendancePct: 94,
    missedPct: 6,
    previousMarks: 456,
    previousTotalMarks: 500,
    gpa: 3.92,
    resultStatus: 'Pass',
    previousExamSummary: '1st Term Assessment: 456/500 · Distinction in Anatomy',
    subjectBreakdown: buildSubjectsForStudent('Anatomy', 'ANA-101', 1),
    parentName: 'Md. Habibur Rahman',
    parentRelation: 'Father',
    parentPhone: '+8801711220145',
    parentDocumentNo: 'NID-197548291044',
    documents: [
      { id: 'doc-1', title: 'Cadet Birth Certificate', type: 'Birth Certificate', documentNumber: 'BRC-200611440982', fileName: 'ayesha_birth_certificate.pdf', fileSize: '420 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-2', title: 'Cadet Smart NID Card', type: 'NID Card', documentNumber: 'NID-200699184421', fileName: 'ayesha_nid_card.pdf', fileSize: '310 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-3', title: 'Father NID Card Copy', type: 'Parent NID', documentNumber: 'NID-197548291044', fileName: 'habibur_parent_nid.pdf', fileSize: '285 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-4', title: 'HSC & SSC Extra Papers', type: 'Extra Papers', documentNumber: 'EXP-2025-8841', fileName: 'ayesha_extra_academic_papers.pdf', fileSize: '1.1 MB', verified: true, updatedAt: 'Jan 2026' },
    ],
  },
  {
    id: 'AFMC-26-002',
    name: 'Cadet Tanvir Ahmed',
    batch: '2026',
    batchLabel: 'Cadet Batch 2026 (Running)',
    department: 'Biochemistry',
    semester: '1st Phase MBBS',
    status: 'in_library',
    currentClassCode: null,
    currentClassTitle: null,
    currentRoom: 'AFMC Central Library',
    readingBook: 'Harper Illustrated Biochemistry',
    checkInTime: '08:18 AM',
    attendancePct: 87,
    missedPct: 13,
    previousMarks: 412,
    previousTotalMarks: 500,
    gpa: 3.58,
    resultStatus: 'Pass',
    previousExamSummary: '1st Term Assessment: 412/500 · Passed all Viva',
    subjectBreakdown: buildSubjectsForStudent('Biochemistry', 'BIO-104', 2),
    parentName: 'Salma Begum',
    parentRelation: 'Mother',
    parentPhone: '+8801819445512',
    parentDocumentNo: 'NID-198033192845',
    documents: [
      { id: 'doc-5', title: 'Cadet Birth Certificate', type: 'Birth Certificate', documentNumber: 'BRC-200588310441', fileName: 'tanvir_birth_cert.pdf', fileSize: '390 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-6', title: 'Cadet Smart NID Card', type: 'NID Card', documentNumber: 'NID-200577412093', fileName: 'tanvir_nid.pdf', fileSize: '295 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-7', title: 'Mother NID Card Copy', type: 'Parent NID', documentNumber: 'NID-198033192845', fileName: 'salma_parent_nid.pdf', fileSize: '270 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-8', title: 'Admission & Extra Papers', type: 'Extra Papers', documentNumber: 'EXP-2025-5520', fileName: 'tanvir_extra_papers.pdf', fileSize: '940 KB', verified: true, updatedAt: 'Jan 2026' },
    ],
  },
  {
    id: 'AFMC-26-003',
    name: 'Cadet Nabil Hasan',
    batch: '2026',
    batchLabel: 'Cadet Batch 2026 (Running)',
    department: 'Physiology',
    semester: '2nd Phase MBBS',
    status: 'in_class',
    currentClassCode: 'PHY-202',
    currentClassTitle: 'Human Physiology',
    currentRoom: 'Lab Wing 204',
    readingBook: null,
    checkInTime: '09:12 AM',
    attendancePct: 90,
    missedPct: 10,
    previousMarks: 428,
    previousTotalMarks: 500,
    gpa: 3.74,
    resultStatus: 'Pass',
    previousExamSummary: '1st Prof MBBS: 428/500 · Cleared Physiology OSPE',
    subjectBreakdown: buildSubjectsForStudent('Physiology', 'PHY-202', 3),
    parentName: 'Kamrul Hasan',
    parentRelation: 'Father',
    parentPhone: '+8801912887321',
    parentDocumentNo: 'NID-197288401299',
    documents: [
      { id: 'doc-9', title: 'Cadet Birth Certificate', type: 'Birth Certificate', documentNumber: 'BRC-200499218400', fileName: 'nabil_birth_cert.pdf', fileSize: '410 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-10', title: 'Cadet Smart NID Card', type: 'NID Card', documentNumber: 'NID-200466109822', fileName: 'nabil_nid_card.pdf', fileSize: '305 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-11', title: 'Father NID Card Copy', type: 'Parent NID', documentNumber: 'NID-197288401299', fileName: 'kamrul_parent_nid.pdf', fileSize: '260 KB', verified: true, updatedAt: 'Jan 2026' },
    ],
  },
  {
    id: 'AFMC-26-004',
    name: 'Cadet Sadia Islam',
    batch: '2026',
    batchLabel: 'Cadet Batch 2026 (Running)',
    department: 'Anatomy',
    semester: '1st Phase MBBS',
    status: 'in_class',
    currentClassCode: 'ANA-101',
    currentClassTitle: 'Gross Anatomy & Histology',
    currentRoom: 'Lecture Hall 01',
    readingBook: null,
    checkInTime: '08:25 AM',
    attendancePct: 96,
    missedPct: 4,
    previousMarks: 468,
    previousTotalMarks: 500,
    gpa: 3.96,
    resultStatus: 'Pass',
    previousExamSummary: '1st Term Merit Rank #1 · 468/500',
    subjectBreakdown: buildSubjectsForStudent('Anatomy', 'ANA-101', 1),
    parentName: 'Nazrul Islam',
    parentRelation: 'Father',
    parentPhone: '+8801675990231',
    parentDocumentNo: 'NID-197619204411',
    documents: [
      { id: 'doc-12', title: 'Cadet Birth Certificate', type: 'Birth Certificate', documentNumber: 'BRC-200633198200', fileName: 'sadia_birth_cert.pdf', fileSize: '380 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-13', title: 'Medical & Extra Papers', type: 'Extra Papers', documentNumber: 'MED-2026-041', fileName: 'sadia_medical_extra.pdf', fileSize: '620 KB', verified: true, updatedAt: 'Feb 2026' },
      { id: 'doc-14', title: 'Father NID Card Copy', type: 'Parent NID', documentNumber: 'NID-197619204411', fileName: 'nazrul_parent_nid.pdf', fileSize: '250 KB', verified: true, updatedAt: 'Jan 2026' },
    ],
  },
  {
    id: 'AFMC-26-005',
    name: 'Cadet Rafiqul Islam',
    batch: '2026',
    batchLabel: 'Cadet Batch 2026 (Running)',
    department: 'Medicine',
    semester: '4th Phase MBBS',
    status: 'in_class',
    currentClassCode: 'MED-305',
    currentClassTitle: 'Clinical Medicine Ward',
    currentRoom: 'CMH Ward 03',
    readingBook: null,
    checkInTime: '09:42 AM',
    attendancePct: 83,
    missedPct: 17,
    previousMarks: 388,
    previousTotalMarks: 500,
    gpa: 3.36,
    resultStatus: 'Pass',
    previousExamSummary: '3rd Prof MBBS: 388/500 · Ward rotation cleared',
    subjectBreakdown: buildSubjectsForStudent('Medicine', 'MED-305', 5),
    parentName: 'Shafiqul Islam',
    parentRelation: 'Father',
    parentPhone: '+8801755610982',
    parentDocumentNo: 'NID-197154998201',
    documents: [
      { id: 'doc-15', title: 'Cadet Birth Certificate', type: 'Birth Certificate', documentNumber: 'BRC-200211908321', fileName: 'rafiq_birth_cert.pdf', fileSize: '405 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-16', title: 'Cadet Smart NID Card', type: 'NID Card', documentNumber: 'NID-200255189021', fileName: 'rafiq_nid.pdf', fileSize: '280 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-17', title: 'Father NID Card Copy', type: 'Parent NID', documentNumber: 'NID-197154998201', fileName: 'shafiq_parent_nid.pdf', fileSize: '295 KB', verified: true, updatedAt: 'Jan 2026' },
    ],
  },
  {
    id: 'AFMC-26-006',
    name: 'Cadet Mim Akter',
    batch: '2026',
    batchLabel: 'Cadet Batch 2026 (Running)',
    department: 'Pathology',
    semester: '3rd Phase MBBS',
    status: 'in_library',
    currentClassCode: null,
    currentClassTitle: null,
    currentRoom: 'AFMC Central Library',
    readingBook: 'Robbins Basic Pathology',
    checkInTime: '09:05 AM',
    attendancePct: 91,
    missedPct: 9,
    previousMarks: 435,
    previousTotalMarks: 500,
    gpa: 3.78,
    resultStatus: 'Pass',
    previousExamSummary: '2nd Prof MBBS: 435/500 · High Pathology Practical',
    subjectBreakdown: buildSubjectsForStudent('Pathology', null, 6),
    parentName: 'Rasheda Khatun',
    parentRelation: 'Mother',
    parentPhone: '+8801799321044',
    parentDocumentNo: 'NID-198247561903',
    documents: [
      { id: 'doc-18', title: 'Cadet Birth Certificate', type: 'Birth Certificate', documentNumber: 'BRC-200344109234', fileName: 'mim_birth_cert.pdf', fileSize: '360 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-19', title: '2nd Prof & Extra Papers', type: 'Extra Papers', documentNumber: 'TRN-2026-214', fileName: 'mim_extra_papers.pdf', fileSize: '840 KB', verified: true, updatedAt: 'Aug 2026' },
      { id: 'doc-20', title: 'Mother NID Card Copy', type: 'Parent NID', documentNumber: 'NID-198247561903', fileName: 'rasheda_parent_nid.pdf', fileSize: '240 KB', verified: true, updatedAt: 'Jan 2026' },
    ],
  },
  {
    id: 'AFMC-26-007',
    name: 'Cadet Farhan Chowdhury',
    batch: '2026',
    batchLabel: 'Cadet Batch 2026 (Running)',
    department: 'Medicine',
    semester: '4th Phase MBBS',
    status: 'on_campus',
    currentClassCode: null,
    currentClassTitle: null,
    currentRoom: 'Dhaka Cantt Main Gate',
    readingBook: null,
    checkInTime: '09:50 AM',
    attendancePct: 79,
    missedPct: 21,
    previousMarks: 348,
    previousTotalMarks: 500,
    gpa: 3.04,
    resultStatus: 'Pass',
    previousExamSummary: '3rd Prof MBBS: 348/500 · Clinical log verified',
    subjectBreakdown: buildSubjectsForStudent('Medicine', null, 7),
    parentName: 'Tariq Chowdhury',
    parentRelation: 'Father',
    parentPhone: '+8801552774109',
    parentDocumentNo: 'NID-197490812345',
    documents: [
      { id: 'doc-21', title: 'Cadet Birth Certificate', type: 'Birth Certificate', documentNumber: 'BRC-200277651209', fileName: 'farhan_birth_cert.pdf', fileSize: '375 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-22', title: 'Father NID Card Copy', type: 'Parent NID', documentNumber: 'NID-197490812345', fileName: 'tariq_parent_nid.pdf', fileSize: '270 KB', verified: true, updatedAt: 'Jan 2026' },
    ],
  },
  {
    id: 'AFMC-26-008',
    name: 'Cadet Zarin Tasnim',
    batch: '2026',
    batchLabel: 'Cadet Batch 2026 (Running)',
    department: 'Anatomy',
    semester: '1st Phase MBBS',
    status: 'offline',
    currentClassCode: null,
    currentClassTitle: null,
    currentRoom: null,
    readingBook: null,
    checkInTime: null,
    attendancePct: 72,
    missedPct: 28,
    previousMarks: 228,
    previousTotalMarks: 500,
    gpa: 1.88,
    resultStatus: 'Fail',
    previousExamSummary: 'Supplementary Required · Anatomy Theory < 60%',
    subjectBreakdown: buildSubjectsForStudent('Anatomy', 'ANA-101', 1),
    parentName: 'Mahfuza Begum',
    parentRelation: 'Guardian',
    parentPhone: '+8801833109822',
    parentDocumentNo: 'NID-197955612098',
    documents: [
      { id: 'doc-23', title: 'Cadet Birth Certificate', type: 'Birth Certificate', documentNumber: 'BRC-200690124511', fileName: 'zarin_birth_cert.pdf', fileSize: '395 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-24', title: 'Cadet Smart NID Card', type: 'NID Card', documentNumber: 'NID-200611092831', fileName: 'zarin_nid.pdf', fileSize: '315 KB', verified: true, updatedAt: 'Jan 2026' },
      { id: 'doc-25', title: 'Guardian NID Card Copy', type: 'Parent NID', documentNumber: 'NID-197955612098', fileName: 'mahfuza_guardian_nid.pdf', fileSize: '265 KB', verified: true, updatedAt: 'Jan 2026' },
    ],
  },
];

const FIRST_NAMES = [
  'Farzana', 'Rashed', 'Tasnim', 'Mehedi', 'Nusrat', 'Sajjad', 'Tanjina', 'Arif',
  'Lamia', 'Fahim', 'Samira', 'Imran', 'Fabiha', 'Asif', 'Sumaiya', 'Rakib',
  'Maliha', 'Mahmud', 'Nafisa', 'Sabbir', 'Anika', 'Shafayat', 'Humayra', 'Zayed',
  'Israt', 'Tariqul', 'Sabina', 'Mubashir', 'Raisa', 'Naimur',
];

const LAST_NAMES = [
  'Karim', 'Hossain', 'Siddiqui', 'Jahan', 'Rahman', 'Chowdhury', 'Ahmed', 'Islam',
  'Talukder', 'Bhuiyan', 'Morshed', 'Zaman', 'Ferdous', 'Khan', 'Akter',
];

const PARENT_GIVEN = [
  'Abdul', 'Kamal', 'Rezaul', 'Nasreen', 'Selina', 'Mizanur', 'Delwar', 'Farida',
  'Shariful', 'Monira', 'Fazlul', 'Khadija', 'Zakir', 'Rowshan', 'Anwar',
];

const DEPTS = ['Anatomy', 'Physiology', 'Biochemistry', 'Medicine', 'Pathology'];

function buildGeneratedCadets(
  batch: BatchId,
  startRoll: number,
  endRoll: number
): StudentRecord[] {
  const shortYear = batch.slice(2);
  const isRunning = batch === '2026';
  const batchLabel = isRunning ? 'Cadet Batch 2026 (Running)' : `Cadet Batch ${batch}`;
  const semester =
    batch === '2024'
      ? '3rd–4th Phase MBBS'
      : batch === '2025'
        ? '2nd Phase MBBS'
        : '1st Phase MBBS';

  const list: StudentRecord[] = [];
  for (let roll = startRoll; roll <= endRoll; roll += 1) {
    const idx = roll + Number(shortYear) * 7;
    const first = FIRST_NAMES[idx % FIRST_NAMES.length];
    const last = LAST_NAMES[(idx * 3) % LAST_NAMES.length];
    const parentFirst = PARENT_GIVEN[(idx * 5) % PARENT_GIVEN.length];
    const dept = DEPTS[idx % DEPTS.length];
    const padded = String(roll).padStart(3, '0');
    const id = `AFMC-${shortYear}-${padded}`;

    // Deterministic Pass/Fail distribution (~92-94% Pass, ~6-8% Fail)
    const isFail = roll % 17 === 0 || roll === 49;
    const marks = isFail ? 215 + ((roll * 3) % 30) : 335 + ((roll * 13 + idx * 7) % 148);
    const total = 500;
    const gpa = isFail
      ? Number((1.75 + ((roll % 4) * 0.08)).toFixed(2))
      : Number(Math.min(4.0, 2.75 + ((marks - 335) / 148) * 1.23).toFixed(2));
    const resultStatus: ResultStatus = isFail ? 'Fail' : 'Pass';
    const attendancePct = isFail ? 69 + (roll % 5) : 82 + ((roll + idx) % 17);
    const slug = first.toLowerCase();

    list.push({
      id,
      name: `Cadet ${first} ${last}`,
      batch,
      batchLabel,
      department: dept,
      semester,
      status: isRunning ? (roll % 5 === 0 ? 'offline' : 'on_campus') : 'offline',
      currentClassCode: null,
      currentClassTitle: null,
      currentRoom: isRunning ? (roll % 5 === 0 ? null : 'AFMC Academic Wing') : 'Batch Archive',
      readingBook: null,
      checkInTime: isRunning && roll % 5 !== 0 ? '08:40 AM' : null,
      attendancePct,
      missedPct: 100 - attendancePct,
      previousMarks: marks,
      previousTotalMarks: total,
      gpa,
      resultStatus,
      previousExamSummary: isFail
        ? `Batch ${batch} Prof: ${marks}/${total} · Retake / Supplementary needed`
        : `Batch ${batch} Prof: ${marks}/${total} (GPA ${gpa.toFixed(2)}) · Cleared`,
      subjectBreakdown: buildSubjectsForStudent(dept, null, roll),
      parentName: `${parentFirst} ${last}`,
      parentRelation: roll % 3 === 0 ? 'Mother' : 'Father',
      parentPhone: `+88017${shortYear}${String(100000 + roll * 1973).slice(0, 6)}`,
      parentDocumentNo: `NID-197${shortYear}${String(400000 + roll * 791).slice(0, 6)}`,
      documents: [
        {
          id: `doc-${shortYear}-${padded}-1`,
          title: 'Cadet Birth Certificate',
          type: 'Birth Certificate',
          documentNumber: `BRC-200${shortYear}${padded}11`,
          fileName: `${slug}_${shortYear}_birth_cert.pdf`,
          fileSize: '390 KB',
          verified: true,
          reviewStatus: 'success',
          updatedAt: `Jan ${batch}`,
        },
        {
          id: `doc-${shortYear}-${padded}-2`,
          title: 'Cadet Smart NID Card',
          type: 'NID Card',
          documentNumber: `NID-200${shortYear}${padded}22`,
          fileName: `${slug}_${shortYear}_nid.pdf`,
          fileSize: '295 KB',
          verified: roll % 14 !== 0,
          reviewStatus: roll % 14 === 0 ? 'pending' : 'success',
          updatedAt: `Mar ${batch}`,
        },
        {
          id: `doc-${shortYear}-${padded}-3`,
          title: 'Parent NID Card Copy',
          type: 'Parent NID',
          documentNumber: `NID-197${shortYear}${String(400000 + roll * 791).slice(0, 6)}`,
          fileName: `${slug}_parent_nid.pdf`,
          fileSize: '260 KB',
          verified: true,
          reviewStatus: 'success',
          updatedAt: `Jan ${batch}`,
        },
        {
          id: `doc-${shortYear}-${padded}-4`,
          title: `Batch ${batch} Transcript & Extra Papers`,
          type: 'Extra Papers',
          documentNumber: `TRN-${batch}-${padded}`,
          fileName: `${slug}_${batch}_previous_records.pdf`,
          fileSize: '780 KB',
          verified: true,
          reviewStatus: 'success',
          updatedAt: `Nov ${batch}`,
        },
      ],
    });
  }
  return list;
}

export const AI_CADET_AVATARS = [
  '/cadets/cadet-f1.jpg',
  '/cadets/cadet-f2.jpg',
  '/cadets/cadet-m1.jpg',
  '/cadets/cadet-m2.jpg',
] as const;

const FEMALE_NAME_MARKERS = [
  'ayesha', 'sadia', 'mim', 'farzana', 'tasnim', 'nusrat', 'tanjina', 'lamia',
  'samira', 'fabiha', 'sumaiya', 'maliha', 'nafisa', 'anika', 'humayra',
  'israt', 'sabina', 'raisa', 'fatema', 'farhana', 'tahmina',
];

export function resolveDefaultCadetPhoto(name: string, indexSeed = 0): string {
  const lower = name.toLowerCase();
  const isFemale = FEMALE_NAME_MARKERS.some((marker) => lower.includes(marker));
  if (isFemale) {
    return indexSeed % 2 === 0 ? '/cadets/cadet-f1.jpg' : '/cadets/cadet-f2.jpg';
  }
  return indexSeed % 2 === 0 ? '/cadets/cadet-m1.jpg' : '/cadets/cadet-m2.jpg';
}

export const INITIAL_STUDENTS: StudentRecord[] = [
  ...CORE_BATCH_2026,
  ...buildGeneratedCadets('2026', 9, 50),
  ...buildGeneratedCadets('2025', 1, 50),
  ...buildGeneratedCadets('2024', 1, 50),
].map((student, idx) => ({
  ...student,
  photoUrl: student.photoUrl ?? resolveDefaultCadetPhoto(student.name, idx),
}));

export const INITIAL_FEED: ActivityEvent[] = [
  {
    id: 'evt-1',
    studentId: 'AFMC-26-005',
    studentName: 'Cadet Rafiqul Islam',
    action: 'Checked into Clinical Medicine Ward',
    locationLabel: 'MED-305 · CMH Ward 03',
    category: 'class',
    timestampLabel: '2m ago',
  },
  {
    id: 'evt-2',
    studentId: 'AFMC-26-007',
    studentName: 'Cadet Farhan Chowdhury',
    action: 'Entered AFMC campus (scanner auto-synced)',
    locationLabel: 'Main Gate',
    category: 'entry',
    timestampLabel: '4m ago',
  },
  {
    id: 'evt-3',
    studentId: 'AFMC-26-006',
    studentName: 'Cadet Mim Akter',
    action: 'Reading "Robbins Basic Pathology"',
    locationLabel: 'AFMC Central Library',
    category: 'library',
    timestampLabel: '8m ago',
  },
  {
    id: 'evt-4',
    studentId: 'AFMC-26-003',
    studentName: 'Cadet Nabil Hasan',
    action: 'Attending Human Physiology practical',
    locationLabel: 'PHY-202 · Lab Wing 204',
    category: 'class',
    timestampLabel: '14m ago',
  },
  {
    id: 'evt-5',
    studentId: 'AFMC-26-002',
    studentName: 'Cadet Tanvir Ahmed',
    action: 'Reading "Harper Illustrated Biochemistry"',
    locationLabel: 'AFMC Central Library',
    category: 'library',
    timestampLabel: '19m ago',
  },
  {
    id: 'evt-6',
    studentId: 'AFMC-26-001',
    studentName: 'Cadet Ayesha Rahman',
    action: 'Checked into Gross Anatomy lecture',
    locationLabel: 'ANA-101 · Lecture Hall 01',
    category: 'class',
    timestampLabel: '25m ago',
  },
];

export const INITIAL_EXAMS: ExamResult[] = [
  {
    id: 'ex-1',
    studentId: 'AFMC-26-001',
    studentName: 'Cadet Ayesha Rahman',
    subjectCode: 'ANA-101',
    examTitle: 'Thorax Dissection Class Test 01',
    marksObtained: 46,
    totalMarks: 50,
    grade: 'A+',
    remarks: 'Excellent anatomical identification',
    publishedBy: 'AFMC Admin',
    publishedAtLabel: 'Today · 09:30 AM',
  },
  {
    id: 'ex-2',
    studentId: 'AFMC-26-001',
    studentName: 'Cadet Ayesha Rahman',
    subjectCode: 'PHY-202',
    examTitle: 'Cardiovascular Physiology Quiz',
    marksObtained: 41,
    totalMarks: 50,
    grade: 'A',
    remarks: 'Clear ECG interpretation',
    publishedBy: 'AFMC Admin',
    publishedAtLabel: 'Yesterday',
  },
  {
    id: 'ex-3',
    studentId: 'AFMC-26-002',
    studentName: 'Cadet Tanvir Ahmed',
    subjectCode: 'BIO-104',
    examTitle: 'Enzyme Kinetics Class Test',
    marksObtained: 39,
    totalMarks: 50,
    grade: 'A-',
    remarks: 'Good analytical accuracy',
    publishedBy: 'AFMC Admin',
    publishedAtLabel: 'Yesterday',
  },
];

function createDefaultStore(): CampusStore {
  return {
    classes: INITIAL_CLASSES,
    students: INITIAL_STUDENTS.map((s) => ({ ...s, documents: [...s.documents] })),
    feed: INITIAL_FEED.map((f) => ({ ...f })),
    notices: INITIAL_NOTICES.map((n) => ({ ...n })),
    examResults: INITIAL_EXAMS.map((e) => ({ ...e })),
    simIndex: 0,
  };
}

function readStore(): CampusStore {
  if (typeof window === 'undefined') return createDefaultStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultStore();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as CampusStore;
    if (!parsed.notices) parsed.notices = INITIAL_NOTICES.map((n) => ({ ...n }));
    if (!parsed.examResults) parsed.examResults = INITIAL_EXAMS.map((e) => ({ ...e }));
    if (!parsed.students || parsed.students.length < INITIAL_STUDENTS.length) {
      const existingById = new Map((parsed.students ?? []).map((s) => [s.id, s]));
      parsed.students = INITIAL_STUDENTS.map((base) => {
        const old = existingById.get(base.id);
        return old
          ? {
              ...base,
              photoUrl: old.photoUrl ?? base.photoUrl,
              documents: old.documents.length >= base.documents.length ? old.documents : base.documents,
            }
          : base;
      });
      writeStore(parsed);
    } else if (
      parsed.students.some((s) => !s.photoUrl || s.subjectBreakdown.length >= 4)
    ) {
      parsed.students = parsed.students.map((s, idx) => ({
        ...s,
        photoUrl: s.photoUrl ?? resolveDefaultCadetPhoto(s.name, idx),
        subjectBreakdown:
          s.subjectBreakdown.length >= 4
            ? buildSubjectsForStudent(s.department, s.currentClassCode, idx)
            : s.subjectBreakdown,
      }));
      writeStore(parsed);
    }
    return parsed;
  } catch {
    return createDefaultStore();
  }
}

function writeStore(store: CampusStore): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }
}

export interface LiveClassSummary extends CampusClass {
  activeStudentsCount: number;
  enrolledCount: number;
  absentCount: number;
  students: StudentRecord[];
  enrolledStudents: StudentRecord[];
}

export interface LiveSnapshot {
  updatedAt: string;
  summary: {
    totalStudents: number;
    activeCount: number;
    inClassCount: number;
    inLibraryCount: number;
    absentCount: number;
  };
  classes: LiveClassSummary[];
  students: StudentRecord[];
  feed: ActivityEvent[];
  notices: NoticeItem[];
  examResults: ExamResult[];
}

/** Build per-class enrollment, present count & absent count without cross-class leakage. */
export function buildLiveClasses(
  classList: CampusClass[],
  students: StudentRecord[]
): LiveClassSummary[] {
  return classList.map((cls) => {
    const enrolledStudents = students.filter(
      (s) =>
        s.currentClassCode === cls.code ||
        s.subjectBreakdown.some((sub) => sub.code === cls.code)
    );
    const presentStudents = enrolledStudents.filter(
      (s) => s.status === 'in_class' && s.currentClassCode === cls.code
    );
    return {
      ...cls,
      activeStudentsCount: presentStudents.length,
      enrolledCount: enrolledStudents.length,
      absentCount: Math.max(0, enrolledStudents.length - presentStudents.length),
      students: presentStudents,
      enrolledStudents,
    };
  });
}

/** Build the latest real-time AFMC campus snapshot from local storage. */
export function getLiveSnapshotLocal(): LiveSnapshot {
  const store = readStore();
  const activeStudents = store.students.filter((s) => s.status !== 'offline');
  const inClassStudents = store.students.filter((s) => s.status === 'in_class');
  const inLibraryStudents = store.students.filter((s) => s.status === 'in_library');
  const absentStudents = store.students.filter((s) => s.status === 'offline');

  const classes = buildLiveClasses(store.classes, store.students);

  const sortedNotices = [...store.notices].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return {
    updatedAt: new Date().toISOString(),
    summary: {
      totalStudents: store.students.length,
      activeCount: activeStudents.length,
      inClassCount: inClassStudents.length,
      inLibraryCount: inLibraryStudents.length,
      absentCount: absentStudents.length,
    },
    classes,
    students: store.students,
    feed: store.feed,
    notices: sortedNotices,
    examResults: store.examResults,
  };
}

/** Process an automated campus hardware check-in locally. */
export function recordAutomatedCheckInLocal(input?: {
  studentId?: string;
  classCode?: string;
}): ActivityEvent {
  const store = readStore();
  const nowLabel = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  let student = input?.studentId
    ? store.students.find((s) => s.id === input.studentId)
    : undefined;

  if (!student) {
    const offline = store.students.find((s) => s.status === 'offline');
    const onCampus = store.students.find((s) => s.status === 'on_campus');
    student = offline ?? onCampus ?? store.students[store.simIndex % store.students.length];
    store.simIndex += 1;
  }

  const targetClass =
    store.classes.find((c) => c.code === input?.classCode) ??
    store.classes.find((c) => c.department === student.department) ??
    store.classes[0];

  student.status = 'in_class';
  student.currentClassCode = targetClass.code;
  student.currentClassTitle = targetClass.title;
  student.currentRoom = targetClass.room;
  student.readingBook = null;
  student.checkInTime = student.checkInTime ?? nowLabel;

  const event: ActivityEvent = {
    id: `evt-${Date.now()}`,
    studentId: student.id,
    studentName: student.name,
    action: `Scanner synced arrival into ${targetClass.title}`,
    locationLabel: `${targetClass.code} · ${targetClass.room}`,
    category: 'class',
    timestampLabel: 'Just now',
  };

  store.feed = [event, ...store.feed].slice(0, 25);
  writeStore(store);
  return event;
}

/** Add a new student or parent document locally (pending admin review when submitted by a student). */
export function addStudentDocumentLocal(input: {
  studentId: string;
  title: string;
  type: DocumentType;
  documentNumber: string;
  fileName?: string;
  fileSize?: string;
  fileDataUrl?: string;
  submittedByRole?: 'admin' | 'student';
}): StudentRecord | null {
  const store = readStore();
  const student = store.students.find((s) => s.id === input.studentId);
  if (!student) return null;

  const monthYear = new Date().toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
  const autoApproved = input.submittedByRole === 'admin';

  const newDoc: StudentDocument = {
    id: `doc-${Date.now()}`,
    title: input.title.trim(),
    type: input.type,
    documentNumber: input.documentNumber.trim(),
    fileName: input.fileName,
    fileSize: input.fileSize,
    fileDataUrl: input.fileDataUrl,
    verified: autoApproved,
    reviewStatus: autoApproved ? 'success' : 'pending',
    reviewedBy: autoApproved ? 'AFMC Admin' : undefined,
    updatedAt: monthYear,
  };

  student.documents = [newDoc, ...student.documents];
  writeStore(store);
  return student;
}

/** Admin-only: review a submitted document and mark it Success or Rejected. */
export function reviewStudentDocumentLocal(input: {
  studentId: string;
  documentId: string;
  decision: 'success' | 'rejected';
}): StudentRecord | null {
  const store = readStore();
  const student = store.students.find((s) => s.id === input.studentId);
  if (!student) return null;

  const doc = student.documents.find((d) => d.id === input.documentId);
  if (!doc) return null;

  doc.reviewStatus = input.decision;
  doc.verified = input.decision === 'success';
  doc.reviewedBy = 'AFMC Admin';
  doc.updatedAt = `Reviewed · ${new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  writeStore(store);
  return student;
}

/** Publish a campus notice visible to every AFMC student. */
export function publishNoticeLocal(input: {
  title: string;
  message: string;
  category: NoticeCategory;
  targetPhase: string;
  pinned?: boolean;
  postedBy?: string;
}): NoticeItem {
  const store = readStore();
  const timeLabel = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const notice: NoticeItem = {
    id: `not-${Date.now()}`,
    title: input.title.trim(),
    message: input.message.trim(),
    category: input.category,
    targetPhase: input.targetPhase || 'All Phases',
    postedBy: input.postedBy || 'AFMC Admin',
    postedAtLabel: `Just now · ${timeLabel}`,
    pinned: Boolean(input.pinned),
  };

  store.notices = [notice, ...store.notices];
  writeStore(store);
  return notice;
}

/** Delete a notice by ID. */
export function deleteNoticeLocal(noticeId: string): void {
  const store = readStore();
  store.notices = store.notices.filter((n) => n.id !== noticeId);
  writeStore(store);
}

/** Update live reading status when a student opens or closes a book in the Library. */
export function updateStudentLibraryReadingLocal(
  studentId: string,
  bookTitle: string | null
): void {
  const store = readStore();
  const student = store.students.find((s) => s.id === studentId) ?? store.students[0];
  if (!student) return;

  if (bookTitle) {
    student.status = 'in_library';
    student.currentClassCode = null;
    student.currentClassTitle = null;
    student.currentRoom = 'AFMC Central Library';
    student.readingBook = bookTitle;
    student.checkInTime =
      student.checkInTime ??
      new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const evt: ActivityEvent = {
      id: `evt-${Date.now()}`,
      studentId: student.id,
      studentName: student.name,
      action: `Reading "${bookTitle}" in Digital Library`,
      locationLabel: 'AFMC Central Library',
      category: 'library',
      timestampLabel: 'Just now',
    };
    store.feed = [evt, ...store.feed].slice(0, 25);
  } else {
    student.status = 'on_campus';
    student.readingBook = null;
    student.currentRoom = 'AFMC Campus';
  }

  writeStore(store);
}

/** Publish a class exam/test result directly to a student's portal (Admin only). */
export function publishExamResultLocal(input: {
  studentId: string;
  subjectCode: string;
  examTitle: string;
  marksObtained: number;
  totalMarks: number;
  grade: string;
  remarks?: string;
}): ExamResult | null {
  const store = readStore();
  const student = store.students.find((s) => s.id === input.studentId);
  if (!student) return null;

  const timeLabel = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const result: ExamResult = {
    id: `ex-${Date.now()}`,
    studentId: student.id,
    studentName: student.name,
    subjectCode: input.subjectCode.trim(),
    examTitle: input.examTitle.trim(),
    marksObtained: input.marksObtained,
    totalMarks: input.totalMarks,
    grade: input.grade.trim(),
    remarks: input.remarks?.trim() || 'Published by AFMC Admin',
    publishedBy: 'AFMC Admin',
    publishedAtLabel: `Just now · ${timeLabel}`,
  };

  store.examResults = [result, ...store.examResults];
  writeStore(store);
  return result;
}

/** Update an existing class test / exam result so the student profile reflects the latest marks. */
export function updateExamResultLocal(input: {
  id: string;
  marksObtained: number;
  totalMarks: number;
  grade: string;
  remarks?: string;
}): ExamResult | null {
  const store = readStore();
  const target = store.examResults.find((e) => e.id === input.id);
  if (!target) return null;

  target.marksObtained = input.marksObtained;
  target.totalMarks = input.totalMarks;
  target.grade = input.grade.trim();
  if (input.remarks !== undefined) target.remarks = input.remarks.trim();
  target.publishedAtLabel = `Updated · ${new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  writeStore(store);
  return target;
}

export interface AddStudentInput {
  id?: string;
  name: string;
  batch: BatchId;
  department: string;
  semester?: string;
  photoUrl?: string;
  attendancePct?: number;
  previousMarks?: number;
  previousTotalMarks?: number;
  gpa?: number;
  resultStatus?: ResultStatus;
  parentName: string;
  parentRelation?: 'Father' | 'Mother' | 'Guardian';
  parentPhone: string;
  parentDocumentNo?: string;
}

/** Add a new Cadet / Person record directly to the AFMC Student Database (Admin). */
export function addStudentRecordLocal(input: AddStudentInput): StudentRecord {
  const store = readStore();
  const shortYear = input.batch.slice(2);
  const batchCount = store.students.filter((s) => (s.batch ?? '2026') === input.batch).length;
  const generatedId = `AFMC-${shortYear}-${String(batchCount + 1).padStart(3, '0')}`;
  const cleanId = input.id?.trim() || generatedId;
  const marks = Math.max(0, Math.min(500, Number(input.previousMarks ?? 405)));
  const total = Math.max(100, Number(input.previousTotalMarks ?? 500));
  const gpa = Math.max(0, Math.min(4, Number(input.gpa ?? 3.6)));
  const resultStatus: ResultStatus = input.resultStatus ?? (gpa >= 2.0 ? 'Pass' : 'Fail');
  const att = Math.max(0, Math.min(100, Number(input.attendancePct ?? 90)));

  const created: StudentRecord = {
    id: cleanId,
    name: input.name.trim(),
    photoUrl: input.photoUrl || resolveDefaultCadetPhoto(input.name, store.students.length),
    batch: input.batch,
    batchLabel: input.batch === '2026' ? 'Cadet Batch 2026 (Running)' : `Cadet Batch ${input.batch}`,
    department: input.department.trim() || 'Medicine',
    semester:
      input.semester?.trim() ||
      (input.batch === '2026'
        ? '1st Phase MBBS'
        : input.batch === '2025'
          ? '2nd Phase MBBS'
          : '3rd–4th Phase MBBS'),
    status: input.batch === '2026' ? 'on_campus' : 'offline',
    currentClassCode: null,
    currentClassTitle: null,
    currentRoom: input.batch === '2026' ? 'AFMC Academic Wing' : 'Batch Archive',
    readingBook: null,
    checkInTime: 'Just added',
    attendancePct: att,
    missedPct: 100 - att,
    previousMarks: marks,
    previousTotalMarks: total,
    gpa,
    resultStatus,
    previousExamSummary: `Batch ${input.batch}: ${marks}/${total} (GPA ${gpa.toFixed(2)}) · ${resultStatus}`,
    subjectBreakdown: buildSubjectsForStudent(input.department.trim() || 'Medicine', null, store.students.length),
    parentName: input.parentName.trim() || 'AFMC Guardian',
    parentRelation: input.parentRelation ?? 'Father',
    parentPhone: input.parentPhone.trim() || '+8801700000000',
    parentDocumentNo: input.parentDocumentNo?.trim() || `NID-${Date.now().toString().slice(-10)}`,
    documents: [
      {
        id: `doc-new-${Date.now()}`,
        title: 'Admission & Identity Record',
        type: 'Admission',
        documentNumber: cleanId,
        fileName: `${cleanId.toLowerCase()}_admission.pdf`,
        fileSize: '340 KB',
        verified: true,
        reviewStatus: 'success',
        reviewedBy: 'AFMC Admin',
        updatedAt: 'Added Today',
      },
    ],
  };

  store.students = [created, ...store.students];
  store.feed = [
    {
      id: `evt-add-${Date.now()}`,
      studentId: created.id,
      studentName: created.name,
      action: `Added to Cadet Batch ${input.batch}`,
      locationLabel: 'Student Database',
      category: 'entry' as const,
      timestampLabel: 'Just now',
    },
    ...store.feed,
  ].slice(0, 25);

  writeStore(store);
  return created;
}

export interface UpdateStudentInput {
  studentId: string;
  name?: string;
  photoUrl?: string;
  batch?: BatchId;
  department?: string;
  semester?: string;
  attendancePct?: number;
  previousMarks?: number;
  previousTotalMarks?: number;
  gpa?: number;
  resultStatus?: ResultStatus;
  parentName?: string;
  parentPhone?: string;
  parentDocumentNo?: string;
}

/** Update any student's profile details or photo (Admin). */
export function updateStudentProfileLocal(input: UpdateStudentInput): StudentRecord | null {
  const store = readStore();
  const target = store.students.find((s) => s.id === input.studentId);
  if (!target) return null;

  if (input.name?.trim()) target.name = input.name.trim();
  if (input.photoUrl) target.photoUrl = input.photoUrl;
  if (input.batch) {
    target.batch = input.batch;
    target.batchLabel =
      input.batch === '2026' ? 'Cadet Batch 2026 (Running)' : `Cadet Batch ${input.batch}`;
  }
  if (input.department?.trim()) target.department = input.department.trim();
  if (input.semester?.trim()) target.semester = input.semester.trim();
  if (typeof input.attendancePct === 'number' && !Number.isNaN(input.attendancePct)) {
    const pct = Math.max(0, Math.min(100, Math.round(input.attendancePct)));
    target.attendancePct = pct;
    target.missedPct = 100 - pct;
  }
  if (typeof input.previousMarks === 'number' && !Number.isNaN(input.previousMarks)) {
    target.previousMarks = Math.max(0, input.previousMarks);
  }
  if (typeof input.previousTotalMarks === 'number' && !Number.isNaN(input.previousTotalMarks)) {
    target.previousTotalMarks = Math.max(50, input.previousTotalMarks);
  }
  if (typeof input.gpa === 'number' && !Number.isNaN(input.gpa)) {
    target.gpa = Math.max(0, Math.min(4, Number(input.gpa.toFixed(2))));
  }
  if (input.resultStatus) target.resultStatus = input.resultStatus;
  if (input.parentName?.trim()) target.parentName = input.parentName.trim();
  if (input.parentPhone?.trim()) target.parentPhone = input.parentPhone.trim();
  if (input.parentDocumentNo?.trim()) target.parentDocumentNo = input.parentDocumentNo.trim();

  writeStore(store);
  return target;
}

export {
  getLiveSnapshotLocal as getLiveSnapshot,
  recordAutomatedCheckInLocal as recordAutomatedCheckIn,
  addStudentDocumentLocal as addStudentDocument,
};
