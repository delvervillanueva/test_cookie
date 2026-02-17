export interface Student {
  id: string;
  name: string;
  program: string;
  semester: number;
}

export interface DashboardMetrics {
  attendanceRate: number;
  averageGrade: number;
  totalAttendanceRecords: number;
  totalGradeRecords: number;
}

export interface AttendanceRecord {
  studentId: string;
  className: string;
  status: 'present' | 'late' | 'absent' | string;
  timestamp: string;
}

export interface GradeRecord {
  studentId: string;
  subject: string;
  grade: number;
  timestamp: string;
}

export interface AlertRecord {
  studentId: string;
  type: string;
  message: string;
  timestamp: string;
}

export interface ParentDashboardResponse {
  student: Student;
  metrics: DashboardMetrics;
  latestAttendance: AttendanceRecord[];
  latestGrades: GradeRecord[];
  latestAlerts: AlertRecord[];
}
