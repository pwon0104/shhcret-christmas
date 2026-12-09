import { NextResponse } from 'next/server';
import { ensureInitialized } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function POST(req: Request) {
  const session = getSession();
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const body = await req.json();
  const sb = await ensureInitialized();

  const patch: Record<string, unknown> = {};
  if (typeof body.slotStage === 'number') patch.slot_stage = body.slotStage;
  if (typeof body.hasDrawn === 'boolean') patch.has_drawn = body.hasDrawn ? 1 : 0;
  if (body.revealed && typeof body.revealed === 'object') patch.revealed_json = JSON.stringify(body.revealed);

  if (Object.keys(patch).length > 0) {
    await sb.from('members').update(patch).eq('name', session.name);
  }

  return NextResponse.json({ ok: true });
}
