import { NextResponse } from 'next/server';
import { ensureInitialized, calculateAllScores } from '@/lib/db';
import { CHARACTERS } from '@/lib/constants';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: '관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const sb = await ensureInitialized();
  const [
    { data: assignsData },
    { data: membersData },
    { data: deductionsData },
    { data: lettersData },
    { data: chatsData },
    rankedScores,
  ] = await Promise.all([
    sb.from('assignments').select('*'),
    sb.from('members').select('name, baby_photo_url'),
    sb.from('deductions').select('target_nick, final_guess'),
    sb.from('letters').select('from_user, to_user'),
    sb.from('chat_messages').select('nick'),
    calculateAllScores(sb),
  ]);

  const babyMap = new Map((membersData || []).map(m => [m.name, m.baby_photo_url || '']));
  const allDeductions = deductionsData || [];
  const letters = lettersData || [];
  const chats = chatsData || [];

  const profiles = (assignsData || []).map(a => {
    const ch = CHARACTERS.find(c => c.id === a.char_id) || CHARACTERS[0];
    const votes: Record<string, number> = {};
    for (const d of allDeductions) {
      if (d.target_nick === a.member_name && d.final_guess) {
        votes[d.final_guess] = (votes[d.final_guess] || 0) + 1;
      }
    }
    const voteList = Object.entries(votes)
      .sort((x, y) => y[1] - x[1])
      .map(([name, count]) => ({ name, count }));

    return {
      charId: ch.id,
      charName: a.char_name,
      realName: a.member_name,
      partnerCharName: a.partner_char_name,
      partnerRealName: a.partner_real_name,
      mission: a.mission,
      babyPhotoUrl: babyMap.get(a.member_name) || '',
      votes: voteList,
      sentLetters: letters.filter(l => l.from_user === a.member_name).length,
      recvLetters: letters.filter(l => l.to_user === a.member_name).length,
      chatCount: chats.filter(c => c.nick === a.member_name || c.nick === a.char_name).length,
    };
  });

  return NextResponse.json({
    profiles,
    rankedScores,
  });
}
