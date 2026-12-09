import { NextResponse } from 'next/server';
import { ensureInitialized, getConfigMap } from '@/lib/db';
import { getLogicalEventDayKST } from '@/lib/game';
import { getSession } from '@/lib/session';

export async function POST() {
  const session = getSession();
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const sb = await ensureInitialized();
  const cfg = await getConfigMap(sb);
  const startDay = Number(cfg.seed_start_day || 1);
  const logicalDay = getLogicalEventDayKST();

  if (logicalDay < startDay || logicalDay > 25) {
    return NextResponse.json({ error: '출석 기간(시드 시작일~12/25)에만 찍을 수 있어요!' }, { status: 400 });
  }

  const { data: exists } = await sb
    .from('attendance')
    .select('logical_day')
    .eq('member_name', session.name)
    .eq('logical_day', logicalDay)
    .maybeSingle();

  if (exists) {
    return NextResponse.json({ error: `12월 ${logicalDay}일 씰은 이미 모았어요!` }, { status: 400 });
  }

  await sb.from('attendance').insert({
    member_name: session.name,
    logical_day: logicalDay,
    created_at: Date.now(),
  });

  return NextResponse.json({ ok: true, logicalDay });
}
