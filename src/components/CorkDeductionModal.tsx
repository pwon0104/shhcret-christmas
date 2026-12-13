'use client';

import React, { useState, useEffect } from 'react';
import { KEYWORDS, MISSIONS } from '@/lib/constants';
import { ChatMessage, DeductionEntry } from './types';

interface CorkDeductionModalProps {
  open: boolean;
  targetNick: string;
  members: string[];
  memberAvatars?: Record<string, number>;
  myKeyword?: string;
  currentUser: string;
  entry: DeductionEntry;
  chatMessages: ChatMessage[];
  secretOpen: boolean;
  secretSubmitted: boolean;
  onClose: () => void;
  onSave: (targetNick: string, updated: DeductionEntry) => Promise<void>;
}

export default function CorkDeductionModal({
  open,
  targetNick,
  members,
  memberAvatars,
  myKeyword,
  currentUser,
  entry,
  chatMessages,
  secretSubmitted,
  onClose,
  onSave,
}: CorkDeductionModalProps) {
  const [tab, setTab] = useState<'notes' | 'history'>('notes');
  const [memo, setMemo] = useState(entry.memo || '');
  const [marks, setMarks] = useState<Record<string, number>>(entry.marks || {});
  const [finalGuess, setFinalGuess] = useState(entry.finalGuess || '');

  useEffect(() => {
    setMemo(entry.memo || '');
    setMarks(entry.marks || {});
    setFinalGuess(entry.finalGuess || '');
    setTab('notes');
  }, [targetNick, entry, open]);

  if (!open) return null;

  const isPartnerMode = targetNick === '__partner__';
  const charId = isPartnerMode ? 8 : memberAvatars?.[targetNick] || 1;
  const avatarSrc = `/assets/avatars/avatar_${String(charId).padStart(2, '0')}.webp`;
  const kwInfo = KEYWORDS.find(k => k.word === myKeyword);
  const filteredChats = isPartnerMode ? [] : chatMessages.filter(m => m.nick === targetNick);
  const canEditFinal = !secretSubmitted;
  const candidateNames = members.filter(m => m !== currentUser);

  const cycleMark = (name: string) => {
    const next = ((marks[name] || 0) + 1) % 3;
    const updatedMarks = { ...marks, [name]: next };
    setMarks(updatedMarks);
    onSave(targetNick, { memo, marks: updatedMarks, finalGuess });
  };

  const handleMemoBlur = () => {
    onSave(targetNick, { memo, marks, finalGuess });
  };

  const handleConfirmFinal = async () => {
    await onSave(targetNick, { memo, marks, finalGuess });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md max-h-[88svh] flex flex-col overflow-hidden rounded-[24px] border-[4px] border-[#5C3A1E] shadow-2xl bg-cover bg-center animate-pop"
        style={{ backgroundImage: "url('/assets/cork_board.webp')" }}
      >
        {/* Top Polaroid + Name */}
        <div className="relative px-4 pt-4 pb-2.5 flex items-center gap-4">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3.5 top-3.5 w-8 h-8 rounded-full bg-[#3A220F]/75 hover:bg-[#3A220F] border border-[#FDE8B0]/30 text-[#FFFDF7] flex items-center justify-center text-sm shadow"
          >
            ✕
          </button>

          <div className="relative shrink-0 w-24 sm:w-28 bg-[#FDFBF5] p-1.5 pb-3.5 rounded-[4px] shadow-[0_10px_22px_rgba(0,0,0,0.45)] -rotate-2">
            <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-gradient-to-br from-rose-400 via-red-600 to-red-900 border border-red-950/40 shadow-[0_2px_4px_rgba(0,0,0,0.5)] z-10" />
            {isPartnerMode ? (
              <div className="w-full aspect-square rounded-[2px] bg-[#132644] flex flex-col items-center justify-center text-center p-1">
                <span className="text-3xl">{kwInfo?.emoji || '🔑'}</span>
                <span className="text-sm font-extrabold text-[#FDE8B0] mt-1">{myKeyword || '?'}</span>
              </div>
            ) : (
              <img src={avatarSrc} alt={targetNick} className="w-full aspect-square object-cover rounded-[2px] bg-[#EFE5D2]" />
            )}
            <p className="mt-1 text-center text-[11px] font-extrabold text-[#3A2411] tracking-tight">
              {isPartnerMode ? '내 짝꿍' : targetNick}
            </p>
          </div>

          <div className="min-w-0 flex-1 pr-6">
            <h3 className="text-xl font-extrabold text-[#FFFDF7] leading-tight" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.65)' }}>
              {isPartnerMode ? '내 비밀 짝꿍 찾기' : `${targetNick} 미션 추리`}
            </h3>
            <p className="mt-1 text-[11px] font-semibold text-[#FFFDF7]/90" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.65)' }}>
              {isPartnerMode ? `내 키워드 '${myKeyword || '?'}'와 같은 짝꿍` : '이 친구의 비밀 미션을 맞혀보세요'}
            </p>
            {isPartnerMode && (
              <p className="mt-1.5 inline-block rounded-full bg-[#2B190B]/65 px-2.5 py-0.5 text-[10px] font-medium text-[#FDE8B0]">
                이름표: 1번 ? · 2번 X · 3번 복원
              </p>
            )}
          </div>
        </div>

        {/* Folder Tabs */}
        <div className="px-4 flex gap-1.5 border-b-2 border-[#FCF8EE]/80">
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`px-4 py-1.5 rounded-t-xl text-xs font-extrabold transition ${
              tab === 'notes' ? 'bg-[#FCF8EE] text-[#3A2411] shadow-sm' : 'bg-[#FCF8EE]/60 text-[#3A2411]/80 hover:bg-[#FCF8EE]/80'
            }`}
          >
            추리노트
          </button>
          {!isPartnerMode && (
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`px-4 py-1.5 rounded-t-xl text-xs font-extrabold transition ${
                tab === 'history' ? 'bg-[#FCF8EE] text-[#3A2411] shadow-sm' : 'bg-[#FCF8EE]/60 text-[#3A2411]/80 hover:bg-[#FCF8EE]/80'
              }`}
            >
              채팅기록
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-3.5 overflow-y-auto space-y-3 flex-1">
          {tab === 'notes' ? (
            <>
              {isPartnerMode && (
                <div className="grid grid-cols-5 gap-1.5">
                  {candidateNames.map(name => {
                    const st = marks[name] || 0;
                    if (st === 1) {
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => cycleMark(name)}
                          className="relative px-1 py-1.5 rounded-[5px] bg-[#FFE97D] border-2 border-[#D98A16] text-[11px] font-extrabold text-[#3B2614] shadow flex items-center justify-center gap-0.5"
                        >
                          <span>{name}</span>
                          <span className="text-[#B45309]">?</span>
                        </button>
                      );
                    }
                    if (st === 2) {
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => cycleMark(name)}
                          className="relative px-1 py-1.5 rounded-[5px] bg-transparent border border-dashed border-white/35 text-[11px] font-semibold text-white/45 line-through decoration-rose-500 decoration-2 flex items-center justify-center"
                        >
                          <span>{name}</span>
                        </button>
                      );
                    }
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => cycleMark(name)}
                        className="relative px-1 py-1.5 rounded-[5px] bg-[#FFF9E6] border border-[#D8C49A] text-[11px] font-bold text-[#3B2614] shadow-sm flex items-center justify-center hover:bg-[#FFFDF5]"
                      >
                        <span>{name}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="relative rounded-xl bg-[#FCF8EE] border border-[#DFD2B8] p-3 shadow-md">
                <span className="absolute top-1.5 left-2 w-2 h-2 rounded-full bg-[#C89B54] shadow-inner" />
                <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#C89B54] shadow-inner" />
                <label className="block text-[11px] font-extrabold text-[#5D3D1E] mb-1.5 pl-3">추리 메모</label>
                <textarea
                  rows={2}
                  value={memo}
                  onChange={e => setMemo(e.target.value)}
                  onBlur={handleMemoBlur}
                  placeholder={isPartnerMode ? '예: 키워드 힌트 올린 거 나랑 비슷함!' : '예: 아까 나한테 올해 감사한 일 물어봄!'}
                  className="w-full bg-transparent text-xs leading-[1.65] text-[#3A2818] placeholder-[#9B8568] focus:outline-none resize-none"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(transparent, transparent 20px, rgba(180,145,95,0.25) 20px, rgba(180,145,95,0.25) 21px)',
                  }}
                />
              </div>
            </>
          ) : filteredChats.length === 0 ? (
            <div className="rounded-xl bg-[#FCF8EE]/90 p-6 text-center text-xs font-semibold text-[#6F5233] shadow">
              아직 채팅 기록이 없어요.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredChats.map(m => (
                <div key={m.id} className="rounded-xl bg-[#FCF8EE] border border-[#DFD2B8] p-3 space-y-1 shadow">
                  <div className="text-[10px] font-semibold text-[#8C6A43]">
                    {m.date} · {m.time}
                  </div>
                  <div className="text-sm font-medium text-[#3A2411]">{m.text}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Forest-Green Decision Bar */}
        <div className="px-4 py-2.5 border-t border-[#E8B94B]/40 bg-[#153927]/95">
          <div className="flex items-center gap-2">
            <select
              disabled={!canEditFinal}
              value={finalGuess}
              onChange={e => setFinalGuess(e.target.value)}
              className="flex-1 rounded-xl border border-[#FDE8B0]/35 bg-[#0F2A1D] px-3 py-2 text-xs font-semibold text-[#FFFDF7] outline-none focus:border-[#E8B94B] disabled:opacity-50"
            >
              {isPartnerMode ? (
                <>
                  <option value="">-- 내 짝꿍 선택 --</option>
                  {candidateNames.map(n => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </>
              ) : (
                <>
                  <option value="">-- 개인 미션 선택 (안 함/미정) --</option>
                  {MISSIONS.map((ms, idx) => (
                    <option key={idx} value={ms}>
                      {idx + 1}. {ms}
                    </option>
                  ))}
                </>
              )}
            </select>
            <button
              type="button"
              disabled={!canEditFinal}
              onClick={handleConfirmFinal}
              className="shrink-0 rounded-xl bg-[#E8B94B] px-4 py-2 text-xs font-extrabold text-[#2A1B0E] shadow disabled:opacity-40"
            >
              저장
            </button>
          </div>
          {secretSubmitted && (
            <p className="mt-1 text-center text-[10px] text-[#FDE8B0]/85">✅ 이미 최종 제출이 완료되어 수정할 수 없어요</p>
          )}
        </div>
      </div>
    </div>
  );
}
