export interface AdminStudent {
  id: number;
  name: string;
  studentId: string;
  course: string;
  shift?: "Morning" | "Evening";
  standardFee: number;
  status?: "active" | "graduated";
  startDate?: string | null;
  enrolledAt?: string | null;
  graduatedAt?: string | null;
  graduationNotes?: string;
  email?: string;
  paidAmount: number;
  feeStatus: "Paid" | "Submitted" | "Pending";
  attendance: [boolean, boolean, boolean, boolean]; // [SUN, MON, TUE, WED]
}

export const ATTENDANCE_DAYS = [
  { day: "SUN", date: "06-12-2026", locked: true, badge: "LOCKED" },
  { day: "MON", date: "07-12-2026", locked: true, badge: "LOCKED" },
  { day: "TUE", date: "08-12-2026", locked: true, badge: "LOCKED" },
  { day: "WED", date: "09-12-2026", locked: false, badge: "CLOSED" },
] as const;

export const INITIAL_STUDENTS: AdminStudent[] = [
  { id: 1, name: "Ali Khan", studentId: "1234", course: "IELTS Academic", standardFee: 60000, paidAmount: 60000, feeStatus: "Submitted", attendance: [true, true, true, true] },
  { id: 2, name: "ali raza", studentId: "6116", course: "Spoken English & Fluency", standardFee: 60000, paidAmount: 60000, feeStatus: "Submitted", attendance: [true, true, true, true] },
  { id: 3, name: "aliya", studentId: "6910", course: "IELTS Academic", standardFee: 60000, paidAmount: 54900, feeStatus: "Submitted", attendance: [true, true, true, true] },
  { id: 4, name: "ayesha", studentId: "3386", course: "IELTS Academic", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, true, true, false] },
  { id: 5, name: "Bilal Ahmed", studentId: "4412", course: "IELTS General", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, true, false, false] },
  { id: 6, name: "Fatima Noor", studentId: "5109", course: "IELTS Academic", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, false, true, false] },
  { id: 7, name: "Hamza Tariq", studentId: "2874", course: "PTE Academic", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, true, true, false] },
  { id: 8, name: "Hira Malik", studentId: "7741", course: "IELTS Academic", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, true, false, false] },
  { id: 9, name: "Kamran Siddiqui", studentId: "8192", course: "Spoken English & Fluency", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, true, true, false] },
  { id: 10, name: "Maham Butt", studentId: "9033", course: "IELTS Academic", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [false, true, true, false] },
  { id: 11, name: "Omar Farooq", studentId: "1455", course: "IELTS General", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, true, true, false] },
  { id: 12, name: "Sana Javed", studentId: "3620", course: "IELTS Academic", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, false, true, false] },
  { id: 13, name: "Saad Qureshi", studentId: "4890", course: "IELTS Academic", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, true, false, false] },
  { id: 14, name: "Taha Mirza", studentId: "5521", course: "Spoken English & Fluency", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, true, true, false] },
  { id: 15, name: "Usman Ghani", studentId: "6734", course: "IELTS Academic", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [false, true, true, false] },
  { id: 16, name: "Zainab Raza", studentId: "7902", course: "IELTS Academic", standardFee: 60000, paidAmount: 0, feeStatus: "Pending", attendance: [true, true, true, false] },
];

export const STANDARD_FEE = 60000;
