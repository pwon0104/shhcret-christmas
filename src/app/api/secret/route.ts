import { NextResponse } from 'next/server';
import { ensureInitialized, getConfigMap } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function POST(req: Request) {
  const session = getSession();
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const body = await req.json();
  const sb = await ensureInitialized();

  if (body.action === 'saveDeduction') {
    const targetNick = String(body.targetNick || '').trim();
    if (!targetNick) return NextResponse.json({ error: '대상이 필요합니다.' }, { status: 400 });

    const { data: existing } = await sb
      .from('deductions')
      .select('memo, marks_json, final_guess')
      .eq('owner_name', session.name)
      .eq('target_nick', targetNick)
      .maybeSingle();

    const memo = typeof body.memo === 'string' ? body.memo : existing?.memo || '';
    const marksJson = body.marks ? JSON.stringify(body.marks) : existing?.marks_json || '{}';
    const finalGuess = typeof body.finalGuess === 'string' ? body.finalGuess : existing?.final_guess || '';

    if (targetNick !== '__partner__' && finalGuess && !existing?.final_guess) {
      const { data: myRows } = await sb
        .from('deductions')
        .select('target_nick, final_guess')
        .eq('owner_name', session.name);
      const countOthers = (myRows || []).filter(
        r => r.target_nick !== '__partner__' && r.target_nick !== targetNick && Boolean(r.final_guess)
      ).length;
      if (countOthers >= 5) {
        return NextResponse.json(
          { error: '다른 사람 미션 추리는 최대 5명까지만 선택할 수 있어요! 기존 선택을 해제한 뒤 골라주세요.' },
          { status: 400 }
        );
      }
    }

    await sb.from('deductions').upsert(
      {
        owner_name: session.name,
        target_nick: targetNick,
        memo,
        marks_json: marksJson,
        final_guess: finalGuess,
      },
      { onConflict: 'owner_name,target_nick' }
    );

    return NextResponse.json({ ok: true });
  }

  if (body.action === 'setPartnerMission') {
    const mission = String(body.mission || '').trim();
    await sb.from('members').update({ partner_mission_guess: mission }).eq('name', session.name);
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'toggleOwnMission') {
    const completed = Boolean(body.completed);
    await sb.from('members').update({ own_mission_completed: completed ? 1 : 0 }).eq('name', session.name);
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'submit') {
    const cfg = await getConfigMap(sb);
    if (cfg.secret_open !== '1') {
      return NextResponse.json({ error: '아직 당일 추리 제출이 열리지 않았습니다.' }, { status: 403 });
    }
    await sb.from('members').update({ secret_submitted: 1 }).eq('name', session.name);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
}
