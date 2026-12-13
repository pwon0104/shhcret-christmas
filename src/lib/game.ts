import crypto from 'crypto';
import { CHARACTERS, KEYWORDS, MISSIONS } from './constants';

const SESSION_SECRET = process.env.SESSION_SECRET || 'shhcret-christmas-2026-secret-key';

export function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface AssignmentRow {
  member_name: string;
  char_id: number;
  char_name: string;
  partner_char_name: string;
  partner_real_name: string;
  mission: string;
}

export function generateSeedAssignments(seedNum: number, membersList: string[]): AssignmentRow[] {
  const rng = mulberry32(seedNum);
  const chars = seededShuffle(CHARACTERS, rng);
  const missions = seededShuffle(MISSIONS, rng);
  const keywords = seededShuffle(KEYWORDS, rng);
  const members = seededShuffle(membersList, rng);
  const rows: AssignmentRow[] = [];

  let i = 0;
  let pairIdx = 0;
  while (i < members.length) {
    const kw = keywords[pairIdx % keywords.length].word;
    const remaining = members.length - i;

    if (remaining === 3) {
      // Odd member count: last 3 share the same keyword in a cycle
      for (let k = 0; k < 3; k++) {
        const idx = i + k;
        const partnerIdx = i + ((k + 1) % 3);
        const myChar = chars[idx % chars.length];
        rows.push({
          member_name: members[idx],
          char_id: myChar.id,
          char_name: myChar.name,
          partner_char_name: kw,
          partner_real_name: members[partnerIdx],
          mission: missions[idx % missions.length],
        });
      }
      i += 3;
    } else if (remaining >= 2) {
      const idxA = i;
      const idxB = i + 1;
      const charA = chars[idxA % chars.length];
      const charB = chars[idxB % chars.length];
      rows.push({
        member_name: members[idxA],
        char_id: charA.id,
        char_name: charA.name,
        partner_char_name: kw,
        partner_real_name: members[idxB],
        mission: missions[idxA % missions.length],
      });
      rows.push({
        member_name: members[idxB],
        char_id: charB.id,
        char_name: charB.name,
        partner_char_name: kw,
        partner_real_name: members[idxA],
        mission: missions[idxB % missions.length],
      });
      i += 2;
    } else {
      const myChar = chars[i % chars.length];
      rows.push({
        member_name: members[i],
        char_id: myChar.id,
        char_name: myChar.name,
        partner_char_name: kw,
        partner_real_name: members[0],
        mission: missions[i % missions.length],
      });
      i += 1;
    }
    pairIdx++;
  }

  return rows;
}

export function getKstNow(): Date {
  const now = new Date();
  return new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
}

export function getLogicalEventDayKST(): number {
  const kst = getKstNow();
  if (kst.getHours() < 4) {
    kst.setDate(kst.getDate() - 1);
  }
  return kst.getDate();
}

export function getKstDateLabel(): string {
  const kst = getKstNow();
  const y = kst.getFullYear();
  const m = kst.getMonth() + 1;
  const d = kst.getDate();
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${y}년 ${m}월 ${d}일 ${days[kst.getDay()]}요일`;
}

export function getKstTimeLabel(): string {
  const kst = getKstNow();
  const h = kst.getHours();
  const m = String(kst.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? '오후' : '오전';
  const h12 = h % 12 || 12;
  return `${ampm} ${h12}:${m}`;
}

export function hashPin(pin: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(pin).digest('hex');
}

export interface SessionPayload {
  role: 'admin' | 'member';
  name: string;
}

export function signSession(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySession(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}
