import { NextResponse } from 'next/server';
import { ensureInitialized } from '@/lib/db';
import { getKstDateLabel, getKstTimeLabel } from '@/lib/game';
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
    if (!text) return NextResponse.json({ error: '메시지를 입력해 주세요.' }, { status: 400 });

    const { data: assign } = await sb
      .from('assignments')
      .select('char_name')
      .eq('member_name', session.name)
      .maybeSingle();

    if (!assign) return NextResponse.json({ error: '배정 정보가 없습니다.' }, { status: 400 });

    const replyToJson = body.replyTo ? JSON.stringify(body.replyTo) : null;
    const { data: inserted, error } = await sb
      .from('chat_messages')
      .insert({
        date_label: getKstDateLabel(),
        time_label: getKstTimeLabel(),
        nick: assign.char_name,
        text,
        reply_to_json: replyToJson,
        reactions_json: '{}',
        created_at: Date.now(),
      })
      .select('id')
      .single();

    if (error) return NextResponse.json({ error: '메시지 저장에 실패했습니다.' }, { status: 500 });
    return NextResponse.json({ ok: true, id: inserted?.id });
  }

  if (body.action === 'react') {
    const msgId = Number(body.msgId);
    const emoji = String(body.emoji || '');
    const { data: row } = await sb
      .from('chat_messages')
      .select('reactions_json')
      .eq('id', msgId)
      .maybeSingle();

    if (!row) return NextResponse.json({ error: '메시지를 찾을 수 없습니다.' }, { status: 404 });
    const reactions = JSON.parse(row.reactions_json || '{}');
    reactions[emoji] = (reactions[emoji] || 0) + 1;
    await sb.from('chat_messages').update({ reactions_json: JSON.stringify(reactions) }).eq('id', msgId);
    return NextResponse.json({ ok: true, reactions });
  }

  return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
}
