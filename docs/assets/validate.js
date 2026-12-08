// Only a dedicated HTTPS panel origin, not a Pages URL or a URL containing secrets.
export function panelLink(value, currentOrigin='') {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const u = new URL(value.trim());
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || u.pathname !== '/' || u.origin === currentOrigin || /(^|\.)github\.io$/i.test(u.hostname) || /(^|\.)localhost$/i.test(u.hostname) || /^127\./.test(u.hostname) || u.hostname === '[::1]' || u.hostname === '0.0.0.0') return null;
    return u.origin + '/login.html';
  } catch { return null; }
}
