import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AcademicMonitoringService } from '../../core/services/academic-monitoring.service';
import { AuthService } from '../../core/services/auth.service';
import { ParentDashboardResponse, AttendanceRecord } from '../../core/models/dashboard.model';

@Component({
  selector: 'app-parent-dashboard',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <main style="font-family: Arial, sans-serif; max-width: 920px; margin: 24px auto;">
      <h1>Monitoreo académico y asistencia</h1>

      <section style="display:flex; gap: 8px; align-items: center; margin-bottom: 16px;">
        <button (click)="quickLogin()">Login demo (padre)</button>
        <button (click)="loadDashboard()">Recargar dashboard</button>
        <button (click)="loadLiveAttendance()">Ver asistencia en vivo</button>
      </section>

      <section style="margin-bottom: 16px; padding: 12px; border: 1px solid #d8d8d8; border-radius: 8px;">
        <h3>Registrar asistencia</h3>
        <form [formGroup]="attendanceForm" (ngSubmit)="saveAttendance()" style="display:grid; gap: 8px;">
          <input formControlName="studentId" placeholder="Student ID" />
          <input formControlName="className" placeholder="Clase" />
          <select formControlName="status">
            <option value="present">present</option>
            <option value="late">late</option>
            <option value="absent">absent</option>
          </select>
          <button type="submit" [disabled]="attendanceForm.invalid">Guardar asistencia</button>
        </form>
      </section>

      <p *ngIf="statusMessage">{{ statusMessage }}</p>

      <section *ngIf="dashboard as d" style="padding: 12px; border: 1px solid #d8d8d8; border-radius: 8px; margin-bottom: 16px;">
        <h2>{{ d.student.name }} ({{ d.student.program }})</h2>
        <p>Semestre: {{ d.student.semester }}</p>
        <p>Asistencia: {{ d.metrics.attendanceRate }}%</p>
        <p>Promedio: {{ d.metrics.averageGrade }}</p>
      </section>

      <section *ngIf="liveAttendance.length" style="padding: 12px; border: 1px solid #d8d8d8; border-radius: 8px;">
        <h3>Asistencia reciente</h3>
        <ul>
          <li *ngFor="let item of liveAttendance">
            {{ item.className }} - {{ item.status }} - {{ item.timestamp }}
          </li>
        </ul>
      </section>
    </main>
  `
})
export class ParentDashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly monitoringService = inject(AcademicMonitoringService);
  private readonly fb = inject(FormBuilder);

  dashboard: ParentDashboardResponse | null = null;
  liveAttendance: AttendanceRecord[] = [];
  statusMessage = '';

  attendanceForm = this.fb.group({
    studentId: ['s-01', Validators.required],
    className: ['Programación Web', Validators.required],
    status: ['present', Validators.required]
  });

  ngOnInit(): void {
    this.quickLogin();
  }

  quickLogin(): void {
    this.authService.login({ email: 'maria.parent@example.com', password: '123456' }).subscribe({
      next: () => {
        this.statusMessage = 'Sesión iniciada, cookie enviada desde el backend.';
        this.loadDashboard();
      },
      error: () => {
        this.statusMessage = 'No se pudo iniciar sesión.';
      }
    });
  }

  loadDashboard(): void {
    this.monitoringService.getParentDashboard('s-01').subscribe({
      next: (response) => {
        this.dashboard = response;
      },
      error: () => {
        this.statusMessage = 'Error cargando dashboard';
      }
    });
  }

  loadLiveAttendance(): void {
    this.monitoringService.getLiveAttendance().subscribe({
      next: (response) => {
        this.liveAttendance = response.records;
      },
      error: () => {
        this.statusMessage = 'Error cargando asistencia en vivo';
      }
    });
  }

  saveAttendance(): void {
    if (this.attendanceForm.invalid) return;

    this.monitoringService.recordAttendance(this.attendanceForm.getRawValue() as {
      studentId: string;
      className: string;
      status: string;
    }).subscribe({
      next: () => {
        this.statusMessage = 'Asistencia guardada correctamente';
        this.loadLiveAttendance();
      },
      error: () => {
        this.statusMessage = 'Error registrando asistencia';
      }
    });
  }
}
