import { NextResponse } from 'next/server';
import { DEFAULT_SCORING_WEIGHTS } from '@/lib/constants';
import { ensureInitialized, rebuildAssignmentsInDb } from '@/lib/db';
import { getLogicalEventDayKST } from '@/lib/game';
import { getSession } from '@/lib/session';

export async function POST(req: Request) {
  const session = getSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: '관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const body = await req.json();
  const sb = await ensureInitialized();

  if (body.action === 'addMember') {
    const name = String(body.name || '').trim();
    if (!name || name === '관리자') {
      return NextResponse.json({ error: '올바른 이름을 입력해 주세요.' }, { status: 400 });
    }
    const { data: exists } = await sb.from('members').select('name').eq('name', name).maybeSingle();
    if (exists) {
      return NextResponse.json({ error: '이미 등록된 이름입니다.' }, { status: 400 });
    }
    await sb.from('members').insert({ name, created_at: Date.now() });
    const { data: seedRow } = await sb.from('app_config').select('value').eq('key', 'seed').maybeSingle();
    await rebuildAssignmentsInDb(sb, Number(seedRow?.value || 20261225));
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'removeMember') {
    const name = String(body.name || '').trim();
    const { count } = await sb.from('members').select('name', { count: 'exact', head: true });
    if ((count || 0) <= 3) {
      return NextResponse.json({ error: '최소 3명 이상이어야 합니다.' }, { status: 400 });
    }
    await Promise.all([
      sb.from('members').delete().eq('name', name),
      sb.from('deductions').delete().eq('owner_name', name),
      sb.from('attendance').delete().eq('member_name', name),
    ]);
    const { data: seedRow } = await sb.from('app_config').select('value').eq('key', 'seed').maybeSingle();
    await rebuildAssignmentsInDb(sb, Number(seedRow?.value || 20261225));
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'resetPin') {
    const name = String(body.name || '').trim();
    await sb.from('members').update({ pin_hash: null }).eq('name', name);
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'startSeed') {
    const newSeed = Math.floor(10000000 + Math.random() * 89999999);
    const todayD = getLogicalEventDayKST();
    await sb.from('app_config').upsert([
      { key: 'seed', value: String(newSeed) },
      { key: 'is_started', value: '1' },
      { key: 'seed_start_day', value: String(todayD) },
    ]);
    await sb
      .from('members')
      .update({
        has_drawn: 0,
        slot_stage: 1,
        revealed_json: '{"me":false,"partner":false,"mission":false}',
      })
      .neq('name', '__never__');
    await rebuildAssignmentsInDb(sb, newSeed);
    return NextResponse.json({ ok: true, seed: newSeed });
  }

  if (body.action === 'resetSeed') {
    await Promise.all([
      sb.from('app_config').upsert([
        { key: 'is_started', value: '0' },
        { key: 'secret_open', value: '0' },
        { key: 'scoring_weights_json', value: JSON.stringify(DEFAULT_SCORING_WEIGHTS) },
      ]),
      sb.from('chat_messages').delete().neq('id', -1),
      sb.from('letters').delete().neq('id', -1),
      sb.from('attendance').delete().neq('logical_day', -1),
      sb.from('deductions').delete().neq('owner_name', '__never__'),
      sb
        .from('members')
        .update({
          has_drawn: 0,
          slot_stage: 1,
          revealed_json: '{"me":false,"partner":false,"mission":false}',
          own_mission_completed: 0,
          partner_mission_guess: null,
          secret_submitted: 0,
        })
        .neq('name', '__never__'),
    ]);
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'setStartDay') {
    const day = Math.min(25, Math.max(1, Number(body.day || 14)));
    await sb.from('app_config').upsert({ key: 'seed_start_day', value: String(day) });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'toggleSecretOpen') {
    const open = Boolean(body.open);
    await sb.from('app_config').upsert({ key: 'secret_open', value: open ? '1' : '0' });
    if (!open) {
      await sb.from('members').update({ secret_submitted: 0 }).neq('name', '__never__');
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'updateWeights') {
    await sb.from('app_config').upsert({
      key: 'scoring_weights_json',
      value: JSON.stringify(body.weights),
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: '알 수 없는 관리자 명령입니다.' }, { status: 400 });
}
