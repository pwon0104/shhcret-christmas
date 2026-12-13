import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_MEMBERS, DEFAULT_SCORING_WEIGHTS, ScoringWeights } from './constants';
import { generateSeedAssignments, getLogicalEventDayKST } from './game';

let supabaseInstance: SupabaseClient | null = null;
let initializedPromise: Promise<void> | null = null;

export function getSupabase(): SupabaseClient {
  if (supabaseInstance) return supabaseInstance;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('SUPABASE_URL 또는 SUPABASE_SERVICE_ROLE_KEY 환경변수가 설정되지 않았습니다.');
  }
  supabaseInstance = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseInstance;
}

export async function ensureInitialized(): Promise<SupabaseClient> {
  const sb = getSupabase();
  if (!initializedPromise) {
    initializedPromise = (async () => {
      const { data: seedRow, error } = await sb
        .from('app_config')
        .select('value')
        .eq('key', 'seed')
        .maybeSingle();

      if (error) {
        initializedPromise = null;
        throw error;
      }

      if (!seedRow) {
        const initialSeed = 20261225;
        const todayD = getLogicalEventDayKST();
        await sb.from('app_config').upsert([
          { key: 'seed', value: String(initialSeed) },
          { key: 'is_started', value: '1' },
          { key: 'seed_start_day', value: String(todayD) },
          { key: 'secret_open', value: '0' },
          { key: 'scoring_weights_json', value: JSON.stringify(DEFAULT_SCORING_WEIGHTS) },
        ]);

        const now = Date.now();
        await sb.from('members').upsert(
          DEFAULT_MEMBERS.map((name, i) => ({ name, created_at: now + i })),
          { onConflict: 'name', ignoreDuplicates: true }
        );

        await rebuildAssignmentsInDb(sb, initialSeed);
      }
    })();
  }
  await initializedPromise;
  return sb;
}

export async function rebuildAssignmentsInDb(sb: SupabaseClient, seedNum: number) {
  const { data: memberRows } = await sb
    .from('members')
    .select('name')
    .order('created_at', { ascending: true });

  const names = (memberRows || []).map(r => r.name);
  await sb.from('assignments').delete().neq('member_name', '__never__');
  if (names.length < 2) return;

  const rows = generateSeedAssignments(seedNum, names);
  await sb.from('assignments').insert(
    rows.map(r => ({
      member_name: r.member_name,
      char_id: r.char_id,
      char_name: r.char_name,
      partner_char_name: r.partner_char_name,
      partner_real_name: r.partner_real_name,
      mission: r.mission,
    }))
  );
}

export async function getConfigMap(sb: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await sb.from('app_config').select('key, value');
  const map: Record<string, string> = {};
  for (const r of data || []) map[r.key] = r.value;
  return map;
}

export async function getScoringWeights(sb: SupabaseClient): Promise<ScoringWeights> {
  const { data } = await sb
    .from('app_config')
    .select('value')
    .eq('key', 'scoring_weights_json')
    .maybeSingle();

  if (!data) return DEFAULT_SCORING_WEIGHTS;
  try {
    return { ...DEFAULT_SCORING_WEIGHTS, ...JSON.parse(data.value) };
  } catch {
    return DEFAULT_SCORING_WEIGHTS;
  }
}

export async function calculateAllScores(sb: SupabaseClient) {
  const w = await getScoringWeights(sb);
  const [{ data: membersData }, { data: assignsData }, { data: deductionsData }, { data: lettersData }, { data: attendData }] =
    await Promise.all([
      sb.from('members').select('name, own_mission_completed, partner_mission_guess').order('created_at', { ascending: true }),
      sb.from('assignments').select('member_name, char_name, partner_char_name, partner_real_name, mission'),
      sb.from('deductions').select('owner_name, target_nick, final_guess'),
      sb.from('letters').select('from_user, logical_day'),
      sb.from('attendance').select('member_name'),
    ]);

  const members = membersData || [];
  const assigns = assignsData || [];
  const assignMap = new Map(assigns.map(a => [a.member_name, a]));

  const guessMap = new Map<string, Record<string, string>>();
  for (const d of deductionsData || []) {
    if (!guessMap.has(d.owner_name)) guessMap.set(d.owner_name, {});
    if (d.final_guess) guessMap.get(d.owner_name)![d.target_nick] = d.final_guess;
  }

  const letterDayMap = new Map<string, Map<number, number>>();
  for (const l of lettersData || []) {
    if (!letterDayMap.has(l.from_user)) letterDayMap.set(l.from_user, new Map());
    const dm = letterDayMap.get(l.from_user)!;
    const day = Number((l as { logical_day?: number }).logical_day || 0);
    dm.set(day, (dm.get(day) || 0) + 1);
  }
  const letterMap = new Map<string, number>();
  for (const [user, dm] of Array.from(letterDayMap.entries())) {
    let capped = 0;
    for (const cnt of Array.from(dm.values())) {
      capped += Math.min(2, cnt);
    }
    letterMap.set(user, capped);
  }

  const attendMap = new Map<string, number>();
  for (const at of attendData || []) {
    attendMap.set(at.member_name, (attendMap.get(at.member_name) || 0) + 1);
  }

  return members
    .map(m => {
      const a = assignMap.get(m.name);
      const myGuesses = guessMap.get(m.name) || {};
      let score = 0;

      const guessedPartner = myGuesses['__partner__'] || (a ? myGuesses[a.partner_char_name] : '');
      const guessedPartnerAssign = guessedPartner ? assignMap.get(guessedPartner) : undefined;
      if (
        a &&
        guessedPartner &&
        guessedPartner !== m.name &&
        (guessedPartner === a.partner_real_name ||
          (guessedPartnerAssign && guessedPartnerAssign.partner_char_name === a.partner_char_name))
      ) {
        score += w.partnerMatch;
      }
      if (m.own_mission_completed) {
        score += w.ownMissionSuccess;
      }
      const pa = a ? assignMap.get(a.partner_real_name) : undefined;
      if (pa && m.partner_mission_guess === pa.mission) {
        score += w.partnerMission;
      }
      for (const other of members) {
        if (other.name === m.name) continue;
        const oa = assignMap.get(other.name);
        if (oa && myGuesses[other.name] === oa.mission) {
          score += w.otherMatch;
        }
      }
      const sentCount = letterMap.get(m.name) || 0;
      score += sentCount * w.letterSent;

      const attendCount = attendMap.get(m.name) || 0;
      score += attendCount * w.attendanceDay;

      let caughtCount = 0;
      if (a) {
        for (const guesser of members) {
          if (guesser.name === m.name) continue;
          const gMap = guessMap.get(guesser.name) || {};
          if (gMap[m.name] === a.mission) {
            caughtCount++;
          }
        }
      }
      score += caughtCount * w.caughtPenalty;

      return {
        name: m.name,
        charName: a?.char_name || '',
        score,
        sentCount,
        attendCount,
        caughtCount,
      };
    })
    .sort((a, b) => b.score - a.score);
}
