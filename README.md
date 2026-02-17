# Plataforma demo: monitoreo académico + asistencia (backend + Angular)

Esta demo incluye:

1. **Servicio backend en Node.js** para autenticación con cookie HTTP-only y APIs de monitoreo académico.
2. **Código fuente de consumo en Angular** usando un interceptor HTTP para enviar cookies automáticamente (`withCredentials`).

## 1) Backend (Node.js)

### Ejecutar
```bash
npm start
```

El backend quedará en `http://localhost:3000`.

### Login de prueba (cookie desde interceptor del backend)
```bash
curl -i -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"maria.parent@example.com","password":"123456"}' \
  -c cookies.txt
```

### Consultar dashboard
```bash
curl -X GET "http://localhost:3000/api/parent/dashboard?studentId=s-01" -b cookies.txt
```

### Endpoints
- `GET /api/health`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/attendance/record`
- `GET /api/attendance/live`
- `POST /api/grades`
- `GET /api/parent/dashboard?studentId=:id`

## 2) Angular (consumo con interceptor)

El código Angular está en `angular-client/src/app` para integrarlo en tu app Angular.

### Archivos clave
- `app.config.ts`: registra `provideHttpClient(withInterceptors([credentialsInterceptor]))`.
- `core/interceptors/credentials.interceptor.ts`: fuerza `withCredentials: true` en cada request.
- `core/services/auth.service.ts`: login/logout.
- `core/services/academic-monitoring.service.ts`: dashboard, asistencia en vivo, registro de asistencia.
- `features/parent-dashboard/parent-dashboard.component.ts`: UI mínima de demo para padres.

### Integración rápida en un proyecto Angular existente
1. Copia el contenido de `angular-client/src/app` dentro de `src/app` de tu proyecto.
2. Usa `appConfig` en tu `main.ts`.
3. Levanta Angular en `http://localhost:4200` (origen permitido por el backend por defecto).
4. Asegúrate de tener `ReactiveFormsModule` disponible (ya está en el componente standalone incluido).

## Notas técnicas
- El backend aplica CORS con credenciales para `http://localhost:4200` (configurable con `ALLOWED_ORIGIN`).
- La cookie se escribe de forma centralizada por el interceptor del backend (`withCookieInterceptor`).
- El interceptor de Angular garantiza el envío de cookie en todas las llamadas HTTP al backend.
