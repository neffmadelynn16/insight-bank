// Decodes a JWT payload without verifying it. Supabase already verified the token;
// the claim only drives which screens the UI shows. The database enforces real access.
export function decodeJwtPayload(token) {
  const part = token.split('.')[1];
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const json = decodeURIComponent(
    atob(padded)
      .split('')
      .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
      .join('')
  );
  return JSON.parse(json);
}

export const STRATEGIST = 'ib_strategist';
export const VIEWER = 'ib_viewer';

export const ROLE_LABELS = {
  [STRATEGIST]: 'Strategist',
  [VIEWER]: 'Viewer',
};

export function roleFromSession(session) {
  if (!session?.access_token) return null;
  try {
    return decodeJwtPayload(session.access_token).role ?? null;
  } catch (err) {
    console.error('Could not decode access token', err);
    return null;
  }
}
