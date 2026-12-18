/**
 * URL base de la API.
 * - '/api' cuando el frontend y el backend se publican bajo el mismo dominio
 *   (nginx hace de proxy, ver nginx.conf) o en desarrollo con proxy.conf.json.
 * - Si publicas el backend en otro dominio, pon la URL completa,
 *   p. ej. 'https://api.mitienda.com/api'.
 */
export const environment = {
  apiUrl: '/api',
};
