import { NextResponse } from 'next/server';
import { ensureInitialized } from '@/lib/db';
import { getLogicalEventDayKST } from '@/lib/game';
import { getSession } from '@/lib/session';

export async function POST(req: Request) {
  const session = getSession();
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const body = await req.json();
  const sb = await ensureInitialized();

  if (body.action === 'send') {
    const text = String(body.text || '').trim();
    const paperId = Number(body.paperId || 2);
    const fontId = Number(body.fontId || 1);
    if (!text) return NextResponse.json({ error: '편지 내용을 적어주세요.' }, { status: 400 });

    const logicalDay = getLogicalEventDayKST();
    const requestedTo = String(body.toUser || '').trim();
    let recipient = requestedTo;

    if (recipient) {
      if (recipient === session.name) {
        return NextResponse.json({ error: '본인에게는 편지를 보낼 수 없어요.' }, { status: 400 });
      }
      const { data: targetMem } = await sb.from('members').select('name').eq('name', recipient).maybeSingle();
      if (!targetMem) {
        return NextResponse.json({ error: '받는 분을 찾을 수 없습니다.' }, { status: 400 });
      }
    } else {
      const { data: assign } = await sb
        .from('assignments')
        .select('partner_real_name')
        .eq('member_name', session.name)
        .maybeSingle();
      if (!assign) return NextResponse.json({ error: '배정 정보가 없습니다.' }, { status: 400 });
      recipient = assign.partner_real_name;
    }

    const { data: existing } = await sb
      .from('letters')
      .select('id')
      .eq('from_user', session.name)
      .eq('to_user', recipient)
      .eq('logical_day', logicalDay)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: `${recipient} 님에게는 오늘 이미 편지를 보냈어요! 새벽 4시 이후에 다시 보낼 수 있어요.` }, { status: 400 });
    }

    await sb.from('letters').insert({
      from_user: session.name,
      to_user: recipient,
      day_label: `12월 ${logicalDay}일`,
      logical_day: logicalDay,
      paper_id: paperId,
      font_id: fontId,
      text,
      read_by_partner: 0,
      created_at: Date.now(),
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === 'markRead') {
    const letterId = Number(body.letterId);
    await sb.from('letters').update({ read_by_partner: 1 }).eq('id', letterId).eq('to_user', session.name);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
}
