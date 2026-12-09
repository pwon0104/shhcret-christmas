import { NextResponse } from 'next/server';
import { ensureInitialized } from '@/lib/db';
import { hashPin, signSession } from '@/lib/game';
import { SESSION_COOKIE_NAME } from '@/lib/session';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const pin = String(body.pin || '').trim();

    if (!name) {
      return NextResponse.json({ error: '이름을 입력해 주세요.' }, { status: 400 });
    }
    if (!/^\d{4}$/.test(pin)) {
      return NextResponse.json({ error: '비밀번호 숫자 4자리를 입력해 주세요.' }, { status: 400 });
    }

    const adminName = process.env.ADMIN_NAME || '관리자';
    const adminPin = process.env.ADMIN_PIN || '7777';

    if (name === adminName && pin === adminPin) {
      const token = signSession({ role: 'admin', name: adminName });
      const res = NextResponse.json({ ok: true, role: 'admin', name: adminName, message: '관리자 모드로 입장합니다.' });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
      return res;
    }

    const sb = await ensureInitialized();
    const { data: member } = await sb
      .from('members')
      .select('name, pin_hash')
      .eq('name', name)
      .maybeSingle();

    if (!member) {
      return NextResponse.json({ error: '관리자 명단에 등록되지 않은 이름이에요.' }, { status: 403 });
    }

    const pinHash = hashPin(pin);
    let message = `${name} 님, 어서 오세요!`;

    if (!member.pin_hash) {
      await sb.from('members').update({ pin_hash: pinHash }).eq('name', name);
      message = `${name} 님, 첫 로그인 PIN이 등록되었어요!`;
    } else if (member.pin_hash !== pinHash) {
      return NextResponse.json({ error: '비밀번호가 일치하지 않습니다. (초기화는 관리자에게 요청)' }, { status: 401 });
    }

    const token = signSession({ role: 'member', name });
    const res = NextResponse.json({ ok: true, role: 'member', name, message });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch {
    return NextResponse.json({ error: '로그인 처리 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
