'use client';

import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { CharacterInfo, ScoringWeights } from '@/lib/constants';
import { AdminRosterItem, RankedScore, StageProfile } from './types';

interface AdminViewProps {
  config: {
    isStarted: boolean;
    seed?: number;
    seedStartDay: number;
    secretOpen: boolean;
    scoringWeights: ScoringWeights;
  };
  roster: AdminRosterItem[];
  onRefresh: () => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenStage: () => void;
  showToast: (msg: string) => void;
}

export function AdminView({
  config,
  roster,
  onRefresh,
  onLogout,
  onOpenStage,
  showToast,
}: AdminViewProps) {
  const [newName, setNewName] = useState('');
  const [weights, setWeights] = useState<ScoringWeights>(config.scoringWeights);

  useEffect(() => {
    setWeights(config.scoringWeights);
  }, [config.scoringWeights]);

  const postAdmin = async (payload: Record<string, unknown>, msg?: string) => {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '요청 처리에 실패했습니다.');
      return null;
    }
    await onRefresh();
    if (msg) showToast(msg);
    return data;
  };

  const handleWeightChange = (key: keyof ScoringWeights, raw: string) => {
    const val = Number(raw);
    if (Number.isNaN(val)) return;
    const next = { ...weights, [key]: val };
    setWeights(next);
    fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'updateWeights', weights: next }),
    }).then(() => onRefresh());
  };

  return (
    <section className="fixed inset-0 z-40 bg-slate-950 text-slate-100 p-5 sm:p-6 overflow-y-auto font-sans">
      <div className="max-w-lg mx-auto space-y-5 pt-2 pb-10">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-xl font-bold text-white">쉿크릿 크리스마스 관리자</h2>
            <p className="text-xs text-slate-400 mt-1">명단 확정 · 시드 배정 · 당일 오픈 관리</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
          >
            나가기
          </button>
        </div>

        {/* Seed & Controls */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">현재 상태</span>
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                config.isStarted ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {config.isStarted ? '시드 배정 완료 (진행 중)' : '초기화됨 (시작 대기)'}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">확정된 시드(Seed)</span>
            <span className="font-mono font-bold text-amber-300">{config.isStarted ? `#${config.seed}` : '미정'}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">참여 인원</span>
            <span className="font-bold text-white">{roster.length}명 (중복·충돌 0건)</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">출석 시작일 (시드 기준)</span>
            <select
              value={config.seedStartDay}
              onChange={e => postAdmin({ action: 'setStartDay', day: Number(e.target.value) }, `출석 시작일을 12월 ${e.target.value}일로 설정했습니다.`)}
              className="rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1 text-xs font-bold text-amber-300 outline-none"
            >
              {[13, 14, 15, 16, 17, 18, 19, 20].map(d => (
                <option key={d} value={d}>
                  12월 {d}일
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={async () => {
                const res = await postAdmin({ action: 'startSeed' });
                if (res?.seed) showToast(`새 시드(#${res.seed})로 ${roster.length}명 배정을 확정했습니다!`);
              }}
              className="py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm transition"
            >
              시작 (새 시드 배정)
            </button>
            <button
              type="button"
              onClick={() => postAdmin({ action: 'resetSeed' }, '배정 상태를 초기화했습니다.')}
              className="py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm transition"
            >
              리셋 (초기화)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-800">
            <button
              type="button"
              onClick={() =>
                postAdmin(
                  { action: 'toggleSecretOpen', open: !config.secretOpen },
                  !config.secretOpen ? '당일 최종 추리 제출을 열었습니다!' : '당일 최종 추리 제출을 닫았습니다.'
                )
              }
              className={`mt-2 py-2.5 rounded-lg border text-xs font-bold transition ${
                config.secretOpen
                  ? 'bg-emerald-600/25 hover:bg-emerald-600/35 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              {config.secretOpen ? '당일 추리 제출: 오픈됨' : '당일 추리 제출: 닫힘'}
            </button>
            <button
              type="button"
              onClick={onOpenStage}
              className="mt-2 py-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-bold text-amber-200 transition"
            >
              🎄 당일 발표 무대
            </button>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            * <strong>시작</strong>을 누르면 새 시드가 생성되어 배정이 확정됩니다. (관리자도 함께 참여할 수 있도록 배정 결과표는 가려집니다.)
          </p>
        </div>

        {/* 5 Active Scoring Weights */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">점수 기준 가중치 설정</h3>
            <span className="text-[11px] text-slate-400">시크릿 점수표 & 발표 무대 반영</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {(
              [
                ['partnerMatch', '내 짝꿍 맞히기'],
                ['otherMatch', '타인 미션 맞히기(최대 5명)'],
                ['attendanceDay', '출석 1일'],
                ['letterSent', '편지 1통 (일 최대 2통)'],
              ] as Array<[keyof ScoringWeights, string]>
            ).map(([k, label]) => (
              <label
                key={k}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-800/80 px-3 py-2 border border-slate-700/70"
              >
                <span className="text-slate-300">{label}</span>
                <input
                  type="number"
                  value={weights[k]}
                  onChange={e => handleWeightChange(k, e.target.value)}
                  className="w-14 rounded bg-slate-900 border border-slate-600 px-1.5 py-1 text-right font-bold text-amber-300 outline-none"
                />
              </label>
            ))}
            <label className="col-span-2 flex items-center justify-between gap-2 rounded-lg bg-slate-800/80 px-3 py-2 border border-slate-700/70">
              <span className="text-slate-300">내 미션 들킴 (1명당)</span>
              <input
                type="number"
                value={weights.caughtPenalty}
                onChange={e => handleWeightChange('caughtPenalty', e.target.value)}
                className="w-14 rounded bg-slate-900 border border-slate-600 px-1.5 py-1 text-right font-bold text-rose-300 outline-none"
              />
            </label>
          </div>
        </div>

        {/* Member Roster */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">청년부원 명단 관리 ({roster.length}명)</h3>
            <span className="text-[11px] text-slate-400">첫 로그인 시 본인 PIN 자동 설정</span>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="새 인원 이름 입력 (예: 지민)"
              className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
            />
            <button
              type="button"
              onClick={async () => {
                const trimmed = newName.trim();
                if (!trimmed) return showToast('추가할 이름을 입력해 주세요.');
                const ok = await postAdmin({ action: 'addMember', name: trimmed }, `${trimmed} 님을 명단에 추가했습니다.`);
                if (ok) setNewName('');
              }}
              className="shrink-0 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition"
            >
              + 인원 추가
            </button>
          </div>

          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {roster.map(m => (
              <div
                key={m.name}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-800/75 border border-slate-700/70 px-3 py-2"
              >
                <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold text-white">{m.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      m.hasPin ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {m.hasPin ? 'PIN 설정됨' : '미설정'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      m.secretSubmitted ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-700/60 text-slate-400'
                    }`}
                  >
                    {m.secretSubmitted ? '추리 제출' : '미제출'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!m.hasPin}
                    onClick={() => postAdmin({ action: 'resetPin', name: m.name }, `${m.name} 님의 비밀번호를 초기화했습니다.`)}
                    className={`px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-[10px] font-semibold text-slate-200 ${
                      m.hasPin ? '' : 'opacity-40 cursor-default'
                    }`}
                  >
                    비번 초기화
                  </button>
                  <button
                    type="button"
                    onClick={() => postAdmin({ action: 'removeMember', name: m.name }, `${m.name} 님을 명단에서 삭제했습니다.`)}
                    className="px-2 py-1 rounded bg-rose-900/50 hover:bg-rose-800/70 text-[10px] font-semibold text-rose-200"
                  >
                    삭제
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

interface StageViewProps {
  activeCharacters: CharacterInfo[];
  onBack: () => void;
  showToast: (msg: string) => void;
}

const SLOT_CARD_W = 112;
const SLOT_STEP_X = 124;

export function StageView({ activeCharacters, onBack, showToast }: StageViewProps) {
  const [phase, setPhase] = useState<'slot' | 'reveal' | 'podium'>('slot');
  const [profiles, setProfiles] = useState<StageProfile[]>([]);
  const [rankedScores, setRankedScores] = useState<RankedScore[]>([]);
  const [revealedNicks, setRevealedNicks] = useState<string[]>([]);
  const [currentNick, setCurrentNick] = useState<string>('');
  const [cardsOpen, setCardsOpen] = useState({ baby: false, stats: false, identity: false });
  const [podiumRevealed, setPodiumRevealed] = useState<Record<number, boolean>>({ 3: false, 2: false, 1: false });
  const [prizeText, setPrizeText] = useState('스타벅스 쿠폰, 치킨 기프티콘, 수면양말 세트, 배라 파인트, 텀블러, 핫팩 박스');
  const [lottery, setLottery] = useState<Array<{ name: string; prize: string }>>([]);
  const [spinning, setSpinning] = useState(false);

  const vpRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const idleRafRef = useRef<number | null>(null);
  const spinRafRef = useRef<number | null>(null);
  const vpWidthRef = useRef(320);

  useEffect(() => {
    fetch('/api/stage')
      .then(r => r.json())
      .then(d => {
        if (d.profiles) setProfiles(d.profiles);
        if (d.rankedScores) setRankedScores(d.rankedScores);
      });
  }, []);

  useEffect(() => {
    const updateWidth = () => {
      if (vpRef.current) vpWidthRef.current = vpRef.current.clientWidth || 320;
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => {
      window.removeEventListener('resize', updateWidth);
      if (spinRafRef.current) cancelAnimationFrame(spinRafRef.current);
    };
  }, []);

  const applyTransform = () => {
    if (!stripRef.current) return;
    const cx = vpWidthRef.current / 2;
    const tx = cx - SLOT_CARD_W / 2 - offsetRef.current;
    stripRef.current.style.transform = `translate3d(${tx}px, 0, 0)`;
  };

  const stageMembers = profiles.length > 0
    ? profiles
    : activeCharacters.map(c => ({
        charId: c.id,
        charName: c.name,
        realName: c.name,
        partnerCharName: '',
        partnerRealName: '',
        mission: '',
        babyPhotoUrl: '',
        votes: [],
        sentLetters: 0,
        recvLetters: 0,
        chatCount: 0,
      }));

  useEffect(() => {
    if (phase !== 'slot' || spinning || stageMembers.length === 0) return;
    if (vpRef.current) vpWidthRef.current = vpRef.current.clientWidth || 320;
    const cycleLen = stageMembers.length * SLOT_STEP_X;
    offsetRef.current = Math.random() * cycleLen;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      offsetRef.current += 95 * dt;
      if (offsetRef.current >= cycleLen * 2) offsetRef.current -= cycleLen;
      applyTransform();
      idleRafRef.current = requestAnimationFrame(tick);
    };
    idleRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (idleRafRef.current) {
        cancelAnimationFrame(idleRafRef.current);
        idleRafRef.current = null;
      }
    };
  }, [phase, spinning, stageMembers.length]);

  const remainingMembers = stageMembers.filter(m => !revealedNicks.includes(m.realName));
  const currentProfile = profiles.find(p => p.realName === currentNick) || stageMembers.find(p => p.realName === currentNick);

  const handleSpin = () => {
    if (spinning || remainingMembers.length === 0) return;
    if (vpRef.current) vpWidthRef.current = vpRef.current.clientWidth || 320;
    if (idleRafRef.current) {
      cancelAnimationFrame(idleRafRef.current);
      idleRafRef.current = null;
    }
    if (spinRafRef.current) {
      cancelAnimationFrame(spinRafRef.current);
      spinRafRef.current = null;
    }
    setSpinning(true);

    const picked = remainingMembers[Math.floor(Math.random() * remainingMembers.length)];
    const targetIdx = stageMembers.findIndex(m => m.realName === picked.realName);
    const cycleLen = stageMembers.length * SLOT_STEP_X;
    const startOff = offsetRef.current % cycleLen;
    let targetOff = 2 * cycleLen + targetIdx * SLOT_STEP_X;
    if (targetOff - startOff < cycleLen * 1.2) targetOff += cycleLen;

    const dur = 2200;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - t, 4);
      offsetRef.current = startOff + (targetOff - startOff) * ease;
      applyTransform();
      if (t < 1) {
        spinRafRef.current = requestAnimationFrame(tick);
      } else {
        spinRafRef.current = null;
        setSpinning(false);
        setCurrentNick(picked.realName);
        setRevealedNicks(prev => (prev.includes(picked.realName) ? prev : [...prev, picked.realName]));
        setCardsOpen({ baby: false, stats: false, identity: false });
        setPhase('reveal');
        confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
      }
    };
    spinRafRef.current = requestAnimationFrame(tick);
  };

  const handleDrawPrize = () => {
    const nonTop3 = rankedScores.slice(3).map(r => r.name);
    const already = lottery.map(r => r.name);
    const pool = nonTop3.filter(n => !already.includes(n));
    if (pool.length === 0) {
      showToast(nonTop3.length === 0 ? '1~3등 외 나머지 인원이 없습니다.' : '모든 나머지 인원에게 보상을 다 뽑았어요!');
      return;
    }
    const rawPrizes = prizeText.split(',').map(s => s.trim()).filter(Boolean);
    const used = lottery.map(r => r.prize);
    const avail = rawPrizes.filter(p => !used.includes(p));
    const pickedMember = pool[Math.floor(Math.random() * pool.length)];
    const pickedPrize = avail.length > 0 ? avail[Math.floor(Math.random() * avail.length)] : `랜덤 보상 #${lottery.length + 1}`;
    setLottery(prev => [...prev, { name: pickedMember, prize: pickedPrize }]);
    confetti({ particleCount: 40, spread: 50, origin: { y: 0.7 } });
    showToast(`🎁 ${pickedMember} 님 → ${pickedPrize}!`);
  };

  return (
    <section className="space-y-4 animate-pop pb-10">
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onBack}
          className="ac-btn px-3.5 py-1.5 rounded-full bg-[#0B172A]/70 border border-[#FDE8B0]/30 text-xs text-[#FFFDF7]"
        >
          ← 관리자
        </button>
        <h2 className="text-base font-bold text-[#FDE8B0]">🎄 성탄 발표 무대</h2>
        <span className="px-2.5 py-1 rounded-full bg-[#E8B94B]/20 border border-[#E8B94B]/40 text-[10px] font-bold text-[#FDE8B0]">
          {revealedNicks.length} / {stageMembers.length} 공개
        </span>
      </div>

      {phase === 'slot' && (
        <div className="night-card p-5 space-y-4 text-center">
          <div className="space-y-1">
            <span className="inline-block px-3 py-1 rounded-full bg-[#E8B94B]/20 border border-[#E8B94B]/40 text-[11px] font-bold text-[#FDE8B0]">
              다음 주인공 추첨
            </span>
            <h3 className="text-lg font-extrabold text-[#FFFDF7]">누구의 비밀이 공개될까요?</h3>
            <p className="text-xs text-[#CBD5E1]">남은 친구들 중 한 명을 빠르게 뽑아볼게요!</p>
          </div>

          <div
            ref={vpRef}
            className="relative w-full h-[148px] rounded-2xl bg-[#070E1E]/85 border-2 border-[#E8B94B]/40 overflow-hidden flex items-center"
          >
            <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[118px] border-2 border-[#E8B94B] rounded-2xl shadow-[0_0_20px_rgba(232,185,75,0.45)] z-10" />
            <div ref={stripRef} className="flex items-center gap-[12px] will-change-transform">
              {Array.from({ length: 4 }).flatMap((_, r) =>
                stageMembers.map(m => (
                  <div
                    key={`${r}-${m.realName}`}
                    className="w-[112px] h-[126px] shrink-0 rounded-2xl bg-[#132644]/90 border border-white/15 p-2 flex flex-col items-center justify-center"
                  >
                    <img
                      src={`/assets/avatars/avatar_${String(m.charId).padStart(2, '0')}.webp`}
                      alt={m.realName}
                      decoding="async" loading="eager" className="rounded-xl object-cover"
                      style={{ width: 72, height: 72 }}
                    />
                    <span className="text-xs font-bold text-[#FFFDF7] mt-1">{m.realName}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {remainingMembers.length > 0 ? (
            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="ac-btn w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#E8B94B] via-[#F2C963] to-[#E8B94B] border-b-4 border-[#B88924] text-[#2A1B0E] font-extrabold text-base shadow-xl disabled:opacity-60"
            >
              {spinning ? '두구두구...' : '주인공 뽑기!'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPhase('podium')}
              className="ac-btn w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg"
            >
              🏆 전체 공개 완료! 최종 순위 발표하기 →
            </button>
          )}
        </div>
      )}

      {phase === 'reveal' && currentProfile && (
        <div className="space-y-3">
          <div className="night-card p-4 flex items-center gap-4">
            <img
              src={`/assets/avatars/avatar_${String(currentProfile.charId).padStart(2, '0')}.webp`}
              alt={currentProfile.realName}
              className="w-24 h-24 rounded-2xl border-2 border-[#E8B94B] object-cover shadow-lg shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="px-2 py-0.5 rounded-full bg-[#E8B94B]/20 text-[10px] font-bold text-[#FDE8B0]">오늘의 주인공</span>
              <h3 className="mt-1 text-2xl font-extrabold text-[#FFFDF7]">{currentProfile.realName}</h3>
              <p className="text-xs text-[#CBD5E1] mt-0.5">아래 카드를 원하는 순서대로 눌러 공개하세요!</p>
            </div>
          </div>

          <div className="space-y-2.5">
            {/* Baby Photo */}
            <button
              type="button"
              onClick={() => setCardsOpen(p => ({ ...p, baby: true }))}
              className="w-full text-left rounded-2xl border border-[#FDE8B0]/35 bg-[#0E1B34]/90 p-4 shadow-lg transition hover:border-[#E8B94B]"
            >
              {!cardsOpen.baby ? (
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8B94B]/20 text-lg font-extrabold text-[#FDE8B0]">?</span>
                    <div>
                      <p className="text-sm font-bold text-[#FFFDF7]">아기 사진 보기</p>
                      <p className="text-[11px] text-[#CBD5E1]">누구의 어릴 적 모습일까요?</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-bold text-[#FDE8B0]">눌러서 공개</span>
                </div>
              ) : (
                <div className="space-y-2 text-center animate-pop">
                  <p className="text-xs font-bold text-[#FDE8B0]">👶 이 아기는 누구일까요?</p>
                  {currentProfile.babyPhotoUrl ? (
                    <img src={currentProfile.babyPhotoUrl} alt="아기 사진" className="mx-auto w-44 h-44 rounded-2xl object-cover border-2 border-[#E8B94B]" />
                  ) : (
                    <div className="mx-auto w-44 h-44 rounded-2xl border-2 border-dashed border-[#FDE8B0]/45 bg-[#070E1E]/80 flex flex-col items-center justify-center p-3">
                      <span className="text-4xl">👶📸</span>
                      <span className="mt-2 text-xs font-semibold text-[#FDE8B0]">아기 사진 등록 자리</span>
                      <span className="text-[10px] text-[#CBD5E1]/75 mt-0.5">(사진 파일 추가 시 표시)</span>
                    </div>
                  )}
                </div>
              )}
            </button>

            {/* Stats */}
            <button
              type="button"
              onClick={() => setCardsOpen(p => ({ ...p, stats: true }))}
              className="w-full text-left rounded-2xl border border-[#FDE8B0]/35 bg-[#0E1B34]/90 p-4 shadow-lg transition hover:border-[#E8B94B]"
            >
              {!cardsOpen.stats ? (
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8B94B]/20 text-lg font-extrabold text-[#FDE8B0]">?</span>
                    <div>
                      <p className="text-sm font-bold text-[#FFFDF7]">모두의 추리 & 자료조사</p>
                      <p className="text-[11px] text-[#CBD5E1]">사람들은 누구로 투표했을까?</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-bold text-[#FDE8B0]">눌러서 공개</span>
                </div>
              ) : (
                <div className="space-y-2 animate-pop text-xs">
                  <p className="font-bold text-[#FDE8B0]">🔍 자료조사 결과</p>
                  <div>
                    <span className="text-[#FDE8B0] font-bold">투표 분포: </span>
                    {currentProfile.votes.length === 0 ? (
                      <span className="text-[#CBD5E1]/75">아직 제출된 추리 투표가 없어요.</span>
                    ) : (
                      currentProfile.votes.map(v => (
                        <span key={v.name} className="inline-block mr-1.5 mb-1 px-2 py-0.5 rounded-full bg-white/10">
                          {v.name} ({v.count}표)
                        </span>
                      ))
                    )}
                  </div>
                  <div className="text-[#CBD5E1]">
                    보낸 편지 {currentProfile.sentLetters}통 · 받은 편지 {currentProfile.recvLetters}통 · 채팅 {currentProfile.chatCount}회
                  </div>
                </div>
              )}
            </button>

            {/* Identity */}
            <button
              type="button"
              onClick={() => {
                if (!cardsOpen.identity) {
                  setCardsOpen(p => ({ ...p, identity: true }));
                  confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
                }
              }}
              className="w-full text-left rounded-2xl border border-[#E8B94B]/55 bg-[#152447]/95 p-4 shadow-lg transition hover:border-[#E8B94B]"
            >
              {!cardsOpen.identity ? (
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8B94B] text-lg font-extrabold text-[#2A1B0E]">!</span>
                    <div>
                      <p className="text-sm font-bold text-[#FDE8B0]">비밀 키워드 & 짝꿍 공개</p>
                      <p className="text-[11px] text-[#CBD5E1]">같은 키워드를 나눈 짝꿍과 미션을 확인해요!</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#E8B94B]/25 text-[11px] font-bold text-[#FDE8B0]">눌러서 공개</span>
                </div>
              ) : (
                <div className="space-y-2 text-center animate-pop">
                  <p className="text-xs font-bold text-[#FDE8B0]">🎉 비밀 공개!</p>
                  <p className="text-xl font-extrabold text-white">키워드 &apos;{currentProfile.partnerCharName}&apos;</p>
                  <div className="rounded-xl bg-black/30 p-3 text-xs text-[#CBD5E1] space-y-1">
                    <p>
                      내가 챙겨준 짝꿍:{' '}
                      <strong className="text-[#FDE8B0]">
                        키워드 '{currentProfile.partnerCharName}' · {currentProfile.partnerRealName}
                      </strong>
                    </p>
                    <p>내 미션: {currentProfile.mission}</p>
                  </div>
                </div>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPhase(remainingMembers.length > 0 ? 'slot' : 'podium')}
            className="ac-btn w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#E8B94B] to-[#F2C963] text-[#2A1B0E] font-extrabold text-sm shadow-xl"
          >
            {remainingMembers.length > 0 ? '다음 슬롯 돌리기 →' : '🏆 전체 공개 완료! 최종 순위 발표하기 →'}
          </button>
        </div>
      )}

      {phase === 'podium' && (
        <div className="space-y-4">
          <div className="night-card p-5 space-y-3">
            <div className="text-center space-y-1">
              <span className="px-3 py-1 rounded-full bg-[#E8B94B]/20 text-[11px] font-bold text-[#FDE8B0]">최종 순위 발표</span>
              <h3 className="text-lg font-extrabold text-[#FFFDF7]">🏆 TOP 3 시상식</h3>
              <p className="text-xs text-[#CBD5E1]">3등부터 2등, 1등 순서대로 눌러서 공개하세요!</p>
            </div>

            <div className="space-y-2.5">
              {([3, 2, 1] as const).map(rank => {
                const item = rankedScores[rank - 1];
                if (!item) return null;
                const medals = { 3: '🥉 3등', 2: '🥈 2등', 1: '🥇 1등' };
                if (!podiumRevealed[rank]) {
                  return (
                    <button
                      key={rank}
                      type="button"
                      onClick={() => {
                        setPodiumRevealed(p => ({ ...p, [rank]: true }));
                        confetti({ particleCount: rank === 1 ? 100 : 50, spread: 70, origin: { y: 0.6 } });
                      }}
                      className="w-full rounded-2xl border border-[#FDE8B0]/35 bg-[#0E1B34]/90 p-4 flex items-center justify-between transition hover:border-[#E8B94B]"
                    >
                      <span className="text-base font-extrabold text-[#FDE8B0]">{medals[rank]}</span>
                      <span className="px-3 py-1 rounded-full bg-[#E8B94B]/20 text-xs font-bold text-[#FDE8B0]">눌러서 발표!</span>
                    </button>
                  );
                }
                return (
                  <div
                    key={rank}
                    className={`rounded-2xl border-2 p-4 flex items-center justify-between animate-pop ${
                      rank === 1 ? 'border-[#E8B94B] bg-[#1E2E52]' : 'border-emerald-400/50 bg-[#12243F]'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-bold text-[#FDE8B0]">{medals[rank]}</span>
                      <p className="text-lg font-extrabold text-white">
                        {item.name} <span className="text-xs font-normal text-[#CBD5E1]"></span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-extrabold text-[#E8B94B]">{item.score}점</p>
                      <p className="text-[10px] text-[#CBD5E1]">
                        편지 {item.sentCount} · 출석 {item.attendCount} · 들킴 {item.caughtCount}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="night-card p-5 space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#FDE8B0]">🎁 나머지 인원 보상 제비뽑기</h3>
              <p className="text-[11px] text-[#CBD5E1]">1~3등을 제외한 친구들에게 랜덤 보상을 뽑아줍니다</p>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#FDE8B0]/85 mb-1">보상 목록 (쉼표로 구분)</label>
              <input
                type="text"
                value={prizeText}
                onChange={e => setPrizeText(e.target.value)}
                className="w-full rounded-xl bg-white/10 border border-white/20 px-3 py-2 text-xs text-[#FFFDF7] outline-none focus:border-[#E8B94B]"
              />
            </div>
            <button
              type="button"
              onClick={handleDrawPrize}
              className="ac-btn w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg"
            >
              🎲 다음 보상 제비뽑기!
            </button>
            <div className="space-y-1.5">
              {lottery.map((r, i) => (
                <div
                  key={r.name}
                  className="flex items-center justify-between rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs animate-pop"
                >
                  <span className="font-bold text-white">
                    {i + 1}. {r.name}
                  </span>
                  <span className="font-bold text-[#FDE8B0]">🎁 {r.prize}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
