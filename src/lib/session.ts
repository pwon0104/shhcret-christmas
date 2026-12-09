import { cookies } from 'next/headers';
import { SessionPayload, verifySession } from './game';

export const SESSION_COOKIE_NAME = 'shhcret_session';

export function getSession(): SessionPayload | null {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value;
  return verifySession(token);
}
