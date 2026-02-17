const http = require('http');
const crypto = require('crypto');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:4200';

const db = {
  users: [
    { id: 'p-01', email: 'maria.parent@example.com', password: '123456', role: 'parent', studentIds: ['s-01'] },
    { id: 'a-01', email: 'admin@universidad.edu', password: 'admin123', role: 'admin', studentIds: [] }
  ],
  students: [
    { id: 's-01', name: 'Carlos Gómez', program: 'Ingeniería de Sistemas', semester: 5 }
  ],
  attendance: [
    { studentId: 's-01', className: 'Arquitectura de Software', status: 'present', timestamp: new Date().toISOString() }
  ],
  grades: [
    { studentId: 's-01', subject: 'Bases de Datos II', grade: 4.5, timestamp: new Date().toISOString() }
  ],
  alerts: []
};

const sessions = new Map();

function parseCookies(req) {
  const header = req.headers.cookie;
  if (!header) return {};

  return header.split(';').reduce((acc, item) => {
    const [key, ...rest] = item.trim().split('=');
    acc[key] = decodeURIComponent(rest.join('='));
    return acc;
  }, {});
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        return resolve(JSON.parse(data));
      } catch (error) {
        return reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function createContext(req, res) {
  return {
    req,
    res,
    cookies: parseCookies(req),
    locals: {},
    session: null
  };
}

function applyCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
}

function withCookieInterceptor(handler) {
  return async (ctx) => {
    const result = await handler(ctx);
    const cookieToSet = ctx.locals.cookieToSet;

    if (cookieToSet) {
      const { name, value, options = {} } = cookieToSet;
      const attrs = [
        `${name}=${encodeURIComponent(value)}`,
        `Max-Age=${Math.floor((options.maxAge || 0) / 1000) || 14400}`,
        `Path=${options.path || '/'}`,
        'HttpOnly',
        `SameSite=${options.sameSite || 'Lax'}`
      ];

      if (options.secure) attrs.push('Secure');
      ctx.res.setHeader('Set-Cookie', attrs.join('; '));
    }

    return result;
  };
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  applyCorsHeaders(res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function authRequired(ctx) {
  const token = ctx.cookies.session_token;
  if (!token || !sessions.has(token)) {
    return { ok: false, response: [401, { message: 'No autenticado. Inicia sesión.' }] };
  }

  ctx.session = sessions.get(token);
  return { ok: true };
}

function parentOrAdminOnly(ctx) {
  if (!ctx.session || !['parent', 'admin'].includes(ctx.session.role)) {
    return { ok: false, response: [403, { message: 'No autorizado' }] };
  }
  return { ok: true };
}

const routes = {
  'GET /api/health': withCookieInterceptor(async () => [200, { ok: true, service: 'academic-monitoring-api', timestamp: new Date().toISOString() }]),

  'POST /api/auth/login': withCookieInterceptor(async (ctx) => {
    const body = await readJsonBody(ctx.req);
    const { email, password } = body;

    const user = db.users.find((u) => u.email === email && u.password === password);
    if (!user) return [401, { message: 'Credenciales inválidas' }];

    const token = crypto.randomUUID();
    sessions.set(token, {
      userId: user.id,
      role: user.role,
      studentIds: user.studentIds,
      loginAt: new Date().toISOString()
    });

    ctx.locals.cookieToSet = {
      name: 'session_token',
      value: token,
      options: { httpOnly: true, sameSite: 'Lax', secure: false, maxAge: 1000 * 60 * 60 * 4 }
    };

    return [200, { message: 'Login exitoso', user: { id: user.id, role: user.role, studentIds: user.studentIds } }];
  }),

  'POST /api/auth/logout': withCookieInterceptor(async (ctx) => {
    const auth = authRequired(ctx);
    if (!auth.ok) return auth.response;

    const token = ctx.cookies.session_token;
    sessions.delete(token);
    ctx.res.setHeader('Set-Cookie', 'session_token=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax');
    return [200, { message: 'Sesión cerrada' }];
  }),

  'POST /api/attendance/record': withCookieInterceptor(async (ctx) => {
    const auth = authRequired(ctx);
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(ctx.req);
    const { studentId, className, status } = body;
    if (!studentId || !className || !status) {
      return [400, { message: 'studentId, className y status son requeridos' }];
    }

    const event = { studentId, className, status, timestamp: new Date().toISOString() };
    db.attendance.push(event);

    if (status !== 'present') {
      db.alerts.push({ studentId, type: 'attendance', message: `Alerta: estado ${status} en ${className}`, timestamp: event.timestamp });
    }

    return [201, { message: 'Asistencia registrada', event }];
  }),

  'GET /api/attendance/live': withCookieInterceptor(async (ctx) => {
    const auth = authRequired(ctx);
    if (!auth.ok) return auth.response;
    const roleCheck = parentOrAdminOnly(ctx);
    if (!roleCheck.ok) return roleCheck.response;

    const last10 = db.attendance.slice(-10).reverse();
    return [200, { count: last10.length, records: last10 }];
  }),

  'POST /api/grades': withCookieInterceptor(async (ctx) => {
    const auth = authRequired(ctx);
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(ctx.req);
    const { studentId, subject, grade } = body;
    if (!studentId || !subject || typeof grade !== 'number') {
      return [400, { message: 'studentId, subject y grade(number) son requeridos' }];
    }

    const row = { studentId, subject, grade, timestamp: new Date().toISOString() };
    db.grades.push(row);
    return [201, { message: 'Nota registrada', row }];
  }),

  'GET /api/parent/dashboard': withCookieInterceptor(async (ctx) => {
    const auth = authRequired(ctx);
    if (!auth.ok) return auth.response;
    const roleCheck = parentOrAdminOnly(ctx);
    if (!roleCheck.ok) return roleCheck.response;

    const url = new URL(ctx.req.url, 'http://localhost');
    const studentId = url.searchParams.get('studentId');
    if (!studentId) return [400, { message: 'studentId es requerido en query param' }];

    if (ctx.session.role === 'parent' && !ctx.session.studentIds.includes(studentId)) {
      return [403, { message: 'No tienes acceso a este estudiante' }];
    }

    const student = db.students.find((s) => s.id === studentId);
    if (!student) return [404, { message: 'Estudiante no encontrado' }];

    const attendance = db.attendance.filter((a) => a.studentId === studentId);
    const grades = db.grades.filter((g) => g.studentId === studentId);
    const alerts = db.alerts.filter((a) => a.studentId === studentId).slice(-5).reverse();

    const presentCount = attendance.filter((a) => a.status === 'present').length;
    const attendanceRate = attendance.length ? Number(((presentCount / attendance.length) * 100).toFixed(1)) : 0;

    const averageGrade = grades.length ? Number((grades.reduce((acc, g) => acc + g.grade, 0) / grades.length).toFixed(2)) : 0;

    return [200, {
      student,
      metrics: {
        attendanceRate,
        averageGrade,
        totalAttendanceRecords: attendance.length,
        totalGradeRecords: grades.length
      },
      latestAttendance: attendance.slice(-5).reverse(),
      latestGrades: grades.slice(-5).reverse(),
      latestAlerts: alerts
    }];
  })
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    applyCorsHeaders(res);
    res.end();
    return;
  }

  try {
    const pathKey = `${req.method} ${url.pathname}`;
    const route = routes[pathKey] || (url.pathname === '/api/parent/dashboard' ? routes['GET /api/parent/dashboard'] : null);

    if (!route) {
      return sendJson(res, 404, { message: 'Ruta no encontrada' });
    }

    const ctx = createContext(req, res);
    const [statusCode, payload] = await route(ctx);
    return sendJson(res, statusCode, payload);
  } catch (error) {
    return sendJson(res, 400, { message: error.message || 'Error inesperado' });
  }
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`API lista en http://localhost:${PORT}`);
});
