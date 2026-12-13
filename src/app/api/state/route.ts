import { NextResponse } from 'next/server';
import { ensureInitialized, getConfigMap, getScoringWeights } from '@/lib/db';
import { CHARACTERS } from '@/lib/constants';
import { getLogicalEventDayKST } from '@/lib/game';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ authenticated: false });
  }

  const sb = await ensureInitialized();
  const [cfg, scoringWeights, { data: memberRowsData }, { data: assignRowsData }] = await Promise.all([
    getConfigMap(sb),
    getScoringWeights(sb),
    sb.from('members').select('name, pin_hash, baby_photo_url, secret_submitted, has_drawn').order('created_at', { ascending: true }),
    sb.from('assignments').select('member_name, char_id'),
  ]);

  const logicalDay = getLogicalEventDayKST();
  const memberRows = memberRowsData || [];
  const members = memberRows.map(r => r.name);
  const activeCharIds = new Set((assignRowsData || []).map(r => r.char_id));
  const memberAvatars: Record<string, number> = {};
  for (const r of assignRowsData || []) memberAvatars[r.member_name] = r.char_id;
  const activeCharacters = CHARACTERS.filter(c => activeCharIds.has(c.id));

  if (session.role === 'admin') {
    return NextResponse.json({
      authenticated: true,
      role: 'admin',
      name: session.name,
      config: {
        isStarted: cfg.is_started === '1',
        seed: Number(cfg.seed || 20261225),
        seedStartDay: Number(cfg.seed_start_day || logicalDay),
        secretOpen: cfg.secret_open === '1',
        logicalDay,
        scoringWeights,
      },
      members,
      activeCharacters,
      adminRoster: memberRows.map(r => ({
        name: r.name,
        hasPin: Boolean(r.pin_hash),
        secretSubmitted: Boolean(r.secret_submitted),
        babyPhotoUrl: r.baby_photo_url || '',
      })),
    });
  }

  const [
    { data: me },
    { data: myAssign },
    { data: chatRows },
    { data: letterRows },
    { data: sentTodayRows },
    { data: attendRows },
    { data: deductRows },
  ] = await Promise.all([
    sb.from('members').select('*').eq('name', session.name).maybeSingle(),
    sb.from('assignments').select('char_id, char_name, partner_char_name, mission').eq('member_name', session.name).maybeSingle(),
    sb.from('chat_messages').select('*').order('id', { ascending: true }),
    sb.from('letters').select('*').or(`from_user.eq.${session.name},to_user.eq.${session.name}`).order('id', { ascending: true }),
    sb.from('letters').select('to_user').eq('from_user', session.name).eq('logical_day', logicalDay),
    sb.from('attendance').select('logical_day').eq('member_name', session.name).order('logical_day', { ascending: true }),
    sb.from('deductions').select('target_nick, memo, marks_json, final_guess').eq('owner_name', session.name),
  ]);

  if (!me) {
    return NextResponse.json({ authenticated: false });
  }

  const deductions: Record<string, { memo: string; marks: Record<string, number>; finalGuess: string }> = {};
  for (const d of deductRows || []) {
    deductions[d.target_nick] = {
      memo: d.memo || '',
      marks: JSON.parse(d.marks_json || '{}'),
      finalGuess: d.final_guess || '',
    };
  }

  return NextResponse.json({
    authenticated: true,
    role: 'member',
    name: me.name,
    config: {
      isStarted: cfg.is_started === '1',
      seedStartDay: Number(cfg.seed_start_day || logicalDay),
      secretOpen: cfg.secret_open === '1',
      logicalDay,
      scoringWeights,
    },
    members,
    drawnMembers: (memberRows || []).filter(r => Boolean(r.has_drawn)).map(r => r.name),
    memberAvatars,
    activeCharacters,
    myAssignment: myAssign
      ? {
          myCharId: myAssign.char_id,
          myCharName: myAssign.char_name,
          partnerCharName: myAssign.partner_char_name,
          mission: myAssign.mission,
        }
      : null,
    memberState: {
      hasDrawn: Boolean(me.has_drawn),
      slotStage: me.slot_stage,
      revealed: JSON.parse(me.revealed_json || '{"me":false,"partner":false,"mission":false}'),
      ownMissionCompleted: Boolean(me.own_mission_completed),
      secretSubmitted: Boolean(me.secret_submitted),
      partnerMissionGuess: me.partner_mission_guess || '',
    },
    chatMessages: (chatRows || []).map(c => ({
      id: c.id,
      date: c.date_label,
      time: c.time_label,
      nick: c.nick,
      text: c.text,
      replyTo: c.reply_to_json ? JSON.parse(c.reply_to_json) : undefined,
      reactions: JSON.parse(c.reactions_json || '{}'),
    })),
    letters: (letterRows || []).map(l => ({
      id: l.id,
      day: l.day_label,
      side: l.from_user === me.name ? 'me' : 'partner',
      toUser: l.to_user,
      read: l.from_user === me.name ? true : Boolean(l.read_by_partner),
      paperId: l.paper_id,
      fontId: l.font_id,
      text: l.text,
    })),
    sentToday: false,
    sentTodayTo: (sentTodayRows || []).map(r => r.to_user),
    attendanceDays: (attendRows || []).map(r => r.logical_day),
    deductions,
  });
}
