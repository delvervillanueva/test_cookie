import { HttpInterceptorFn } from '@angular/common/http';

/**
 * Interceptor para enviar cookies (session_token) en cada request al backend.
 */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  const reqWithCredentials = req.clone({ withCredentials: true });
  return next(reqWithCredentials);
};
