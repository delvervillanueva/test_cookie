import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ParentDashboardResponse, AttendanceRecord } from '../models/dashboard.model';

interface AttendanceLiveResponse {
  count: number;
  records: AttendanceRecord[];
}

interface AttendancePayload {
  studentId: string;
  className: string;
  status: 'present' | 'late' | 'absent' | string;
}

@Injectable({ providedIn: 'root' })
export class AcademicMonitoringService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = 'http://localhost:3000/api';

  getParentDashboard(studentId: string): Observable<ParentDashboardResponse> {
    const params = new HttpParams().set('studentId', studentId);
    return this.http.get<ParentDashboardResponse>(`${this.apiBaseUrl}/parent/dashboard`, { params });
  }

  getLiveAttendance(): Observable<AttendanceLiveResponse> {
    return this.http.get<AttendanceLiveResponse>(`${this.apiBaseUrl}/attendance/live`);
  }

  recordAttendance(payload: AttendancePayload): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiBaseUrl}/attendance/record`, payload);
  }
}
