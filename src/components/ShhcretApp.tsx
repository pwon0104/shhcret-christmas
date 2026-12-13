'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { User, KeyRound, Sparkles, ArrowLeft, Music2, Volume2, VolumeX } from 'lucide-react';
import {
  CHARACTERS,
  KEYWORDS,
  LETTER_FONTS,
  LETTER_PAPERS,
  MISSIONS,
  SEAL_LABELS,
} from '@/lib/constants';
import { BGM_TRACKS, playSfx, SfxType } from '@/lib/audio';
import { getBrowserSupabase } from '@/lib/supabaseClient';
import { AdminView, StageView } from './AdminStageViews';
import CorkDeductionModal from './CorkDeductionModal';
import { AppStateResponse, DeductionEntry, LetterItem } from './types';

type TabView = 'entry' | 'hub' | 'partner' | 'chat' | 'mailbox' | 'secret' | 'attendance' | 'admin' | 'stage';

const SLOT_CARD_W = 112;
const SLOT_STEP_X = 124;
const MISSION_CARD_H = 84;
const MISSION_STEP_Y = 92;

export default function ShhcretApp() {
  const [appState, setAppState] = useState<AppStateResponse>({ authenticated: false });
  const [activeTab, setActiveTab] = useState<TabView>('entry');
  const [toastMsg, setToastMsg] = useState('');
  const [showToastFlag, setShowToastFlag] = useState(false);

  // Entry intro state
  const [introTitleVisible, setIntroTitleVisible] = useState(false);
  const [introLoginVisible, setIntroLoginVisible] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [loginName, setLoginName] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [sceneOffsetY, setSceneOffsetY] = useState(0);
  const [sceneTransition, setSceneTransition] = useState('none');
  const sceneTrackRef = useRef<HTMLDivElement>(null);
  const sceneImgRef = useRef<HTMLImageElement>(null);
  const snowCanvasRef = useRef<HTMLCanvasElement>(null);

  // Partner slot reel state
  const [slotPhase, setSlotPhase] = useState<'idle' | 'spinning' | 'done'>('idle');
  const [slotBtnText, setSlotBtnText] = useState('뽑기!');
  const [showListModal, setShowListModal] = useState(false);
  const [listModalTab, setListModalTab] = useState<'chars' | 'missions'>('chars');
  const slotVpRef = useRef<HTMLDivElement>(null);
  const slotStripRef = useRef<HTMLDivElement>(null);
  const missionVpRef = useRef<HTMLDivElement>(null);
  const missionStripRef = useRef<HTMLDivElement>(null);
  const slotOffsetRef = useRef(0);
  const slotRafRef = useRef<number | null>(null);

  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [replyTarget, setReplyTarget] = useState<{ nick: string; text: string } | null>(null);
  const [activeMsgMenuId, setActiveMsgMenuId] = useState<number | null>(null);
  const [lastSeenChatId, setLastSeenChatId] = useState<number>(0);
  const chatBoxRef = useRef<HTMLDivElement>(null);

  // Mailbox state
  const [mailboxMode, setMailboxMode] = useState<'menu' | 'write' | 'inbox'>('menu');
  const [writePickerTab, setWritePickerTab] = useState<'paper' | 'font'>('paper');
  const [selectedPaperId, setSelectedPaperId] = useState(2);
  const [selectedFontId, setSelectedFontId] = useState(1);
  const [noteContent, setNoteContent] = useState('');
  const [letterToUser, setLetterToUser] = useState('');
  const [openingLetter, setOpeningLetter] = useState<LetterItem | null>(null);
  const [letterOpenedStep, setLetterOpenedStep] = useState(false);

  // Secret & Deduction state
  const [deductTargetNick, setDeductTargetNick] = useState('');
  const [deductOpen, setDeductOpen] = useState(false);
  const [showMissionModal, setShowMissionModal] = useState(false);
  const [tempMissionGuess, setTempMissionGuess] = useState(MISSIONS[0]);

  // Attendance zoom modal
  const [justStampedDay, setJustStampedDay] = useState<number | null>(null);
  const [zoomSeal, setZoomSeal] = useState<{ day: number; idx: number; title: string } | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setShowToastFlag(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setShowToastFlag(false), 2600);
  }, []);

  // BGM & SFX state
  const [bgmIndex, setBgmIndex] = useState(0);
  const [bgmVolume, setBgmVolume] = useState(0.3);
  const [isMuted, setIsMuted] = useState(false);
  const [bgmPlaying, setBgmPlaying] = useState(false);
  const [showAudioMenu, setShowAudioMenu] = useState(false);
  const bgmAudioRef = useRef<HTMLAudioElement>(null);
  const audioMenuRef = useRef<HTMLDivElement>(null);

  const triggerSfx = useCallback(
    (type: SfxType) => {
      if (isMuted) return;
      playSfx(type, 0.45);
    },
    [isMuted]
  );

  // Pick a random BGM on mount & restore saved volume/mute preferences
  useEffect(() => {
    const randomIdx = Math.floor(Math.random() * BGM_TRACKS.length);
    setBgmIndex(randomIdx);
    try {
      const savedVol = localStorage.getItem('shhcret_bgm_vol');
      if (savedVol !== null) {
        const parsed = parseFloat(savedVol);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 1) setBgmVolume(parsed);
      }
      const savedMute = localStorage.getItem('shhcret_muted');
      if (savedMute === 'true') setIsMuted(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Sync audio element volume & mute state
  useEffect(() => {
    const audio = bgmAudioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : bgmVolume;
    audio.muted = isMuted;
  }, [bgmVolume, isMuted, bgmIndex]);

  // Attempt autoplay on mount and unlock on first user interaction (mobile/desktop)
  useEffect(() => {
    const audio = bgmAudioRef.current;
    if (!audio) return;

    const tryPlay = () => {
      if (isMuted) return;
      audio
        .play()
        .then(() => setBgmPlaying(true))
        .catch(() => {});
    };

    tryPlay();

    const unlock = () => {
      if (!isMuted && audio.paused) {
        tryPlay();
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [isMuted, bgmIndex]);

  // Close audio popover on outside click
  useEffect(() => {
    if (!showAudioMenu) return;
    const handleOutside = (e: PointerEvent) => {
      if (audioMenuRef.current && !audioMenuRef.current.contains(e.target as Node)) {
        setShowAudioMenu(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [showAudioMenu]);

  const handleSelectBgm = (idx: number) => {
    triggerSfx('tap');
    setBgmIndex(idx);
    if (isMuted) setIsMuted(false);
    setTimeout(() => {
      const audio = bgmAudioRef.current;
      if (audio) {
        audio.currentTime = 0;
        audio
          .play()
          .then(() => setBgmPlaying(true))
          .catch(() => {});
      }
    }, 30);
  };

  const handleVolumeChange = (val: number) => {
    const clamped = Math.min(1, Math.max(0, val));
    setBgmVolume(clamped);
    if (clamped > 0 && isMuted) setIsMuted(false);
    try {
      localStorage.setItem('shhcret_bgm_vol', String(clamped));
      if (clamped > 0) localStorage.setItem('shhcret_muted', 'false');
    } catch {
      // ignore
    }
    const audio = bgmAudioRef.current;
    if (audio && audio.paused && clamped > 0) {
      audio
        .play()
        .then(() => setBgmPlaying(true))
        .catch(() => {});
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    try {
      localStorage.setItem('shhcret_muted', String(next));
    } catch {
      // ignore
    }
    if (!next) {
      const audio = bgmAudioRef.current;
      if (audio && audio.paused) {
        audio
          .play()
          .then(() => setBgmPlaying(true))
          .catch(() => {});
      }
    }
  };

  const fetchState = useCallback(async () => {
    const res = await fetch('/api/state', { cache: 'no-store' });
    const data: AppStateResponse = await res.json();
    setAppState(data);
    return data;
  }, []);

  // Initial load & campfire intro
  useEffect(() => {
    fetchState().then(data => {
      if (data.authenticated) {
        setActiveTab(data.role === 'admin' ? 'admin' : 'hub');
      } else {
        setActiveTab('entry');
      }
    });
  }, [fetchState]);

  // Load lastSeenChatId per member from localStorage
  useEffect(() => {
    if (!appState.authenticated || !appState.name) return;
    try {
      const saved = Number(localStorage.getItem(`shhcret_last_chat_id_${appState.name}`) || '0');
      setLastSeenChatId(Number.isFinite(saved) ? saved : 0);
    } catch {}
  }, [appState.authenticated, appState.name]);

  // Mark chat messages as read while viewing chatroom, or reset if cleared
  useEffect(() => {
    if (!appState.authenticated || !appState.name) return;
    const msgs = appState.chatMessages || [];
    const key = `shhcret_last_chat_id_${appState.name}`;
    if (msgs.length === 0) {
      if (lastSeenChatId !== 0) {
        setLastSeenChatId(0);
        try {
          localStorage.setItem(key, '0');
        } catch {}
      }
      return;
    }
    if (activeTab === 'chat') {
      const maxId = msgs[msgs.length - 1].id;
      if (maxId > lastSeenChatId) {
        setLastSeenChatId(maxId);
        try {
          localStorage.setItem(key, String(maxId));
        } catch {}
      }
    }
  }, [activeTab, appState.authenticated, appState.name, appState.chatMessages, lastSeenChatId]);

  // Real-time chat subscription (KakaoTalk-style instant push via Supabase Realtime)
  useEffect(() => {
    if (!appState.authenticated || appState.role !== 'member') return;
    const sb = getBrowserSupabase();
    if (!sb) {
      // Fallback polling only if NEXT_PUBLIC_SUPABASE_* env vars are not yet configured
      const ms = activeTab === 'chat' ? 3000 : 12000;
      const timer = setInterval(() => {
        fetchState();
      }, ms);
      return () => clearInterval(timer);
    }

    const channel = sb
      .channel('shhcret-chat-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages' },
        payload => {
          const c = payload.new as Record<string, unknown>;
          const incoming = {
            id: Number(c.id),
            date: String(c.date_label || ''),
            time: String(c.time_label || ''),
            nick: String(c.nick || ''),
            text: String(c.text || ''),
            replyTo: c.reply_to_json ? JSON.parse(String(c.reply_to_json)) : undefined,
            reactions: JSON.parse(String(c.reactions_json || '{}')),
          };
          setAppState(prev => {
            const list = prev.chatMessages || [];
            if (list.some(m => m.id === incoming.id)) return prev;
            return { ...prev, chatMessages: [...list, incoming] };
          });
          if (incoming.nick && incoming.nick !== appState.name) {
            triggerSfx('pop');
          }
          setTimeout(() => {
            if (chatBoxRef.current) chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
          }, 50);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chat_messages' },
        payload => {
          const c = payload.new as Record<string, unknown>;
          const msgId = Number(c.id);
          const reactions = JSON.parse(String(c.reactions_json || '{}'));
          setAppState(prev => ({
            ...prev,
            chatMessages: (prev.chatMessages || []).map(m => (m.id === msgId ? { ...m, reactions } : m)),
          }));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'chat_messages' },
        () => {
          fetchState();
        }
      )
      .subscribe();

    // Gentle 15s sync on hub/mailbox for incoming letters
    const letterTimer =
      activeTab === 'hub' || activeTab === 'mailbox'
        ? setInterval(() => {
            fetchState();
          }, 15000)
        : null;

    return () => {
      sb.removeChannel(channel);
      if (letterTimer) clearInterval(letterTimer);
    };
  }, [appState.authenticated, appState.role, appState.name, activeTab, fetchState, triggerSfx]);

  const computeBottomOffsetY = () => {
    const track = sceneTrackRef.current;
    const vh = window.innerHeight;
    const h = track?.offsetHeight || vh * 1.4;
    return Math.min(0, vh - h);
  };

  useEffect(() => {
    const canvas = snowCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);
    const flakes = Array.from({ length: 42 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1 + Math.random() * 2.2,
      s: 0.35 + Math.random() * 0.75,
      dx: (Math.random() - 0.5) * 0.35,
      a: 0.35 + Math.random() * 0.45,
    }));
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const f of flakes) {
        f.y += f.s;
        f.x += f.dx;
        if (f.y > canvas.height) { f.y = -4; f.x = Math.random() * canvas.width; }
        if (f.x > canvas.width) f.x = 0;
        if (f.x < 0) f.x = canvas.width;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 253, 247, ${f.a})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  useEffect(() => {
    if (activeTab === 'entry') {
      setIntroTitleVisible(false);
      setIntroLoginVisible(false);
      setIntroDone(false);
      setSceneTransition('none');
      setSceneOffsetY(computeBottomOffsetY());
      const t1 = setTimeout(() => {
        setSceneTransition('transform 6.5s cubic-bezier(0.37, 0, 0.63, 1)');
        setSceneOffsetY(0);
      }, 100);
      const t2 = setTimeout(() => setIntroTitleVisible(true), 4300);
      const t3 = setTimeout(() => {
        setIntroLoginVisible(true);
        setIntroDone(true);
      }, 5400);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    } else if (activeTab === 'hub') {
      setSceneTransition('transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)');
      setSceneOffsetY(computeBottomOffsetY());
    } else if (activeTab !== 'admin') {
      setSceneTransition('transform 0.7s ease');
      setSceneOffsetY(0);
    }
  }, [activeTab]);

  const fastForwardIntro = () => {
    if (activeTab !== 'entry' || introDone) return;
    setIntroDone(true);
    setSceneTransition('transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)');
    setSceneOffsetY(0);
    setIntroTitleVisible(true);
    setIntroLoginVisible(true);
  };

  const handleLogin = async () => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: loginName.trim(), pin: loginPin.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '로그인에 실패했습니다.');
      return;
    }
    const fresh = await fetchState();
    triggerSfx('sparkle');
    setActiveTab(fresh.role === 'admin' ? 'admin' : 'hub');
    showToast(data.message);
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setLoginPin('');
    setAppState({ authenticated: false });
    setActiveTab('entry');
  };

  // Partner slot loop
  const activeCharacters = appState.activeCharacters || CHARACTERS;
  const myAssign = appState.myAssignment;
  const memState = appState.memberState;
  const slotStage = memState?.slotStage || 1;
  const hasDrawn = memState?.hasDrawn || false;
  const isStarted = appState.config?.isStarted ?? true;

  const applyPartnerStripTransform = useCallback(
    (stage: number) => {
      if (stage <= 2) {
        if (!slotStripRef.current || !slotVpRef.current) return;
        const cx = (slotVpRef.current.clientWidth || 340) / 2;
        const tx = cx - SLOT_CARD_W / 2 - slotOffsetRef.current;
        slotStripRef.current.style.transform = `translateX(${tx}px)`;
      } else {
        if (!missionStripRef.current || !missionVpRef.current) return;
        const cy = (missionVpRef.current.clientHeight || 196) / 2;
        const ty = cy - MISSION_CARD_H / 2 - slotOffsetRef.current;
        missionStripRef.current.style.transform = `translateY(${ty}px)`;
      }
    },
    []
  );

  useEffect(() => {
    if (activeTab !== 'partner' || !isStarted || hasDrawn) {
      if (slotRafRef.current) cancelAnimationFrame(slotRafRef.current);
      return;
    }
    setSlotPhase('idle');
    setSlotBtnText('뽑기!');
    const cycleLen = slotStage === 1 ? activeCharacters.length * SLOT_STEP_X : slotStage === 2 ? KEYWORDS.length * SLOT_STEP_X : MISSIONS.length * MISSION_STEP_Y;
    slotOffsetRef.current = Math.random() * cycleLen;
    let lastTs = performance.now();
    const pxPerSec = slotStage <= 2 ? 78 : 48;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      slotOffsetRef.current += pxPerSec * dt;
      if (slotOffsetRef.current >= cycleLen * 2) slotOffsetRef.current -= cycleLen;
      applyPartnerStripTransform(slotStage);
      slotRafRef.current = requestAnimationFrame(tick);
    };
    slotRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (slotRafRef.current) cancelAnimationFrame(slotRafRef.current);
    };
  }, [activeTab, isStarted, hasDrawn, slotStage, activeCharacters.length, applyPartnerStripTransform]);

  const handleSlotDrawClick = async () => {
    if (!myAssign) return;

    if (slotPhase === 'done') {
      triggerSfx('tap');
      if (slotStage === 1) {
        await fetch('/api/partner/draw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slotStage: 2 }),
        });
        await fetchState();
      } else if (slotStage === 2) {
        await fetch('/api/partner/draw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slotStage: 3 }),
        });
        await fetchState();
      } else {
        await fetch('/api/partner/draw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hasDrawn: true, revealed: { me: false, partner: false, mission: false } }),
        });
        await fetchState();
      }
      return;
    }

    if (slotPhase !== 'idle') return;
    triggerSfx('tap');
    setSlotPhase('spinning');
    if (slotRafRef.current) cancelAnimationFrame(slotRafRef.current);
    setSlotBtnText('두구두구...');

    const isCharStage = slotStage <= 2;
    const listLen = slotStage === 1 ? activeCharacters.length : slotStage === 2 ? KEYWORDS.length : MISSIONS.length;
    const stepSize = isCharStage ? SLOT_STEP_X : MISSION_STEP_Y;
    const cycleLen = listLen * stepSize;

    let targetIdx = 0;
    if (slotStage === 1) targetIdx = activeCharacters.findIndex(c => c.name === myAssign.myCharName);
    else if (slotStage === 2) targetIdx = KEYWORDS.findIndex(k => k.word === myAssign.partnerCharName);
    else targetIdx = MISSIONS.indexOf(myAssign.mission);
    if (targetIdx < 0) targetIdx = 0;

    const startOffset = slotOffsetRef.current % cycleLen;
    slotOffsetRef.current = startOffset;
    let exactTargetOffset = 4 * cycleLen + targetIdx * stepSize;
    if (exactTargetOffset - startOffset < cycleLen * 3.5) exactTargetOffset += cycleLen;

    const maxEdge = isCharStage ? 48 : 34;
    const nearMissSide = Math.random() < 0.5 ? -1 : 1;
    const nearMissOffset = exactTargetOffset + nearMissSide * (maxEdge * (0.72 + Math.random() * 0.28));
    const spinDuration = 7200;
    const startTime = performance.now();

    const spinTick = (now: number) => {
      const t = Math.min(1, (now - startTime) / spinDuration);
      const ease = 1 - Math.pow(1 - t, 5);
      slotOffsetRef.current = startOffset + (nearMissOffset - startOffset) * ease;
      applyPartnerStripTransform(slotStage);
      if (t < 1) {
        slotRafRef.current = requestAnimationFrame(spinTick);
      } else {
        setTimeout(() => {
          const settleStart = performance.now();
          const fromOff = slotOffsetRef.current;
          const settleTick = (n2: number) => {
            const t2 = Math.min(1, (n2 - settleStart) / 360);
            const ease2 = 1 - Math.pow(1 - t2, 3);
            slotOffsetRef.current = fromOff + (exactTargetOffset - fromOff) * ease2;
            applyPartnerStripTransform(slotStage);
            if (t2 < 1) {
              slotRafRef.current = requestAnimationFrame(settleTick);
            } else {
              setSlotPhase('done');
              triggerSfx('sparkle');
              confetti({ particleCount: 55, spread: 55, origin: { y: 0.6 } });
              if (slotStage === 1) {
                showToast(`내 동물 프사 '${myAssign.myCharName}' 당첨!`);
                setSlotBtnText('다음 (키워드 뽑기) →');
              } else if (slotStage === 2) {
                showToast(`내 비밀 키워드 '${myAssign.partnerCharName}' 당첨!`);
                setSlotBtnText('다음 (미션 뽑기) →');
              } else {
                showToast('내 미션까지 모두 뽑았어요!');
                setSlotBtnText('확인하기 ✨');
              }
            }
          };
          slotRafRef.current = requestAnimationFrame(settleTick);
        }, 220);
      }
    };
    slotRafRef.current = requestAnimationFrame(spinTick);
  };

  const toggleRevealCard = async (key: 'me' | 'partner' | 'mission') => {
    if (!memState) return;
    triggerSfx('sparkle');
    const updated = { ...memState.revealed, [key]: !memState.revealed[key] };
    await fetch('/api/partner/draw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revealed: updated }),
    });
    await fetchState();
  };

  // Chat actions
  const sendChatMessage = async () => {
    const txt = chatInput.trim();
    if (!txt) return;
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', text: txt, replyTo: replyTarget }),
    });
    if (res.ok) {
      triggerSfx('pop');
      setChatInput('');
      setReplyTarget(null);
      await fetchState();
      setTimeout(() => {
        if (chatBoxRef.current) chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
      }, 60);
    }
  };

  const reactChatMessage = async (msgId: number, emoji: string) => {
    triggerSfx('pop');
    await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'react', msgId, emoji }),
    });
    setActiveMsgMenuId(null);
    await fetchState();
  };

  // Mailbox actions
  const handleSendLetter = async () => {
    const txt = noteContent.trim();
    const otherMembersList = (appState.members || []).filter(m => m !== appState.name);
    const recipient = letterToUser || otherMembersList[0] || '';
    if (!recipient) return showToast('받는 분을 선택해 주세요.');
    if (!txt) return showToast('편지 내용을 적어주세요.');
    const res = await fetch('/api/letters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', toUser: recipient, text: txt, paperId: selectedPaperId, fontId: selectedFontId }),
    });
    const data = await res.json();
    if (!res.ok) return showToast(data.error || '편지를 보내지 못했습니다.');
    triggerSfx('paper');
    setNoteContent('');
    setMailboxMode('menu');
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
    showToast('밀랍 도장을 찍어 비밀 편지를 보냈어요!');
    await fetchState();
  };

  const handleOpenLetter = async (letter: LetterItem) => {
    triggerSfx('paper');
    setOpeningLetter(letter);
    setLetterOpenedStep(false);
    setTimeout(() => setLetterOpenedStep(true), 600);
    if (letter.side === 'partner' && !letter.read) {
      await fetch('/api/letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markRead', letterId: letter.id }),
      });
      await fetchState();
    }
  };

  // Attendance stamp
  const handleStampToday = async () => {
    const res = await fetch('/api/attendance', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) return showToast(data.error || '출석 체크에 실패했습니다.');
    triggerSfx('stamp');
    setJustStampedDay(data.logicalDay);
    confetti({ particleCount: 45, spread: 50, origin: { y: 0.65 } });
    showToast(`🎄 12월 ${data.logicalDay}일 크리스마스 씰을 모았어요!`);
    await fetchState();
  };

  // Secret & Deduction
  const handleSaveDeduction = async (nick: string, updated: DeductionEntry) => {
    const res = await fetch('/api/secret', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'saveDeduction', targetNick: nick, ...updated }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '저장에 실패했습니다.');
    }
    await fetchState();
  };

  const unreadCount = (appState.letters || []).filter(l => l.side === 'partner' && !l.read).length;
  const unreadChatCount =
    activeTab === 'chat'
      ? 0
      : (appState.chatMessages || []).filter(
          m => m.id > lastSeenChatId && m.nick !== appState.name
        ).length;
  const logicalDay = appState.config?.logicalDay || 9;
  const seedStartDay = appState.config?.seedStartDay || logicalDay;
  const attendanceDaysList: number[] = [];
  for (let d = Math.min(25, Math.max(1, seedStartDay)); d <= 25; d++) attendanceDaysList.push(d);

  const curPaper = LETTER_PAPERS.find(p => p.id === selectedPaperId) || LETTER_PAPERS[0];
  const curFont = LETTER_FONTS.find(f => f.id === selectedFontId) || LETTER_FONTS[0];

  const getCharByName = (name?: string) => CHARACTERS.find(c => c.name === name) || CHARACTERS[0];
  const getAvatarSrc = (charId: number) => `/assets/avatars/avatar_${String(charId).padStart(2, '0')}.webp`;
  const getKeywordSrc = (kwId: number) => `/assets/keywords/kw_${kwId}.webp`;

  const otherMembers = (appState.members || []).filter(m => m !== appState.name);
  const myKeywordInfo = KEYWORDS.find(k => k.word === myAssign?.partnerCharName);
  const partnerGuess = appState.deductions?.['__partner__']?.finalGuess || '';
  const missionGuessesCount = otherMembers.filter(m => appState.deductions?.[m]?.finalGuess).length;
  const getMemberAvatarId = (memberName?: string) => (memberName ? appState.memberAvatars?.[memberName] || 1 : 1);

  return (
    <div className="relative min-h-[100svh]">
      {/* Toast */}
      <div
        className={`fixed top-5 left-1/2 -translate-x-1/2 z-[70] px-5 py-2.5 rounded-full bg-[#1E140B]/95 border border-[#FDE8B0]/50 text-[#FFFDF7] text-sm shadow-2xl transition-all duration-300 whitespace-nowrap ${
          showToastFlag ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'
        }`}
      >
        {toastMsg}
      </div>

      {/* Vertical Pannable Background Scene */}
      <div className="fixed inset-0 z-0 overflow-hidden bg-[#091324] pointer-events-none flex justify-center items-start">
        <div
          id="scene-track"
          ref={sceneTrackRef}
          style={{ transform: `translateY(${sceneOffsetY}px)`, transition: sceneTransition }}
        >
          <div id="sky-extension" />
          <img
            id="scene-img"
            ref={sceneImgRef}
            src="/assets/campfire_bg.jpg"
            alt="겨울 밤 캠프파이어 배경"
            onLoad={() => {
              if (activeTab === 'hub') setSceneOffsetY(computeBottomOffsetY());
            }}
            className="select-none"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-[#091324]/30 via-transparent to-[#091324]/20" />
      </div>

      {/* Gentle Falling Snow Canvas */}
      <canvas ref={snowCanvasRef} className="fixed inset-0 z-[5] pointer-events-none" />

      <main
        onClick={e => {
          const btn = (e.target as HTMLElement).closest('button');
          if (!btn || btn.disabled) return;
          if (btn.dataset.sfx === 'custom') return;
          triggerSfx('tap');
        }}
        className="relative z-10 max-w-[430px] w-full mx-auto min-h-[100svh] flex flex-col px-3.5 py-3"
      >


        {/* Background Music Element (Single random track looped infinitely) */}
        <audio
          ref={bgmAudioRef}
          src={(BGM_TRACKS[bgmIndex] || BGM_TRACKS[0]).src}
          loop
          preload="auto"
          onPlay={() => setBgmPlaying(true)}
          onPause={() => setBgmPlaying(false)}
        />

        {/* Top-Right Music Control Button & Popover */}
        <div ref={audioMenuRef} className="absolute top-3 right-3.5 z-50">
          <button
            type="button"
            data-sfx="custom"
            aria-label="배경음악 및 음량 설정"
            onClick={() => {
              triggerSfx('tap');
              setShowAudioMenu(prev => !prev);
            }}
            className={`ac-btn relative w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg transition ${
              isMuted
                ? 'bg-[#0F1E36]/65 border-[#FFFDF7]/25 text-[#FFFDF7]/50'
                : 'bg-[#0F1E36]/80 hover:bg-[#162947]/90 border-[#FDE8B0]/45 text-[#FDE8B0]'
            }`}
          >
            <Music2 className="w-4 h-4" />
            {!isMuted && bgmPlaying && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#E8B94B] ring-2 ring-[#091324]" />
            )}
          </button>

          {showAudioMenu && (
            <div className="absolute right-0 mt-2 w-56 p-3.5 rounded-2xl bg-[#0F1D34]/95 backdrop-blur-xl border border-[#FDE8B0]/35 shadow-2xl text-[#FFFDF7] space-y-3 animate-pop">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FDE8B0] tracking-wide">배경음악 설정</span>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="ac-btn px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] flex items-center gap-1 text-[#FFFDF7]/90"
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-300" /> : <Volume2 className="w-3.5 h-3.5 text-[#FDE8B0]" />}
                  <span>{isMuted ? '음소거' : '켜짐'}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {BGM_TRACKS.map((track, idx) => {
                  const selected = bgmIndex === idx;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      data-sfx="custom"
                      onClick={() => handleSelectBgm(idx)}
                      className={`ac-btn py-1.5 rounded-xl text-[11px] font-bold border transition ${
                        selected
                          ? 'bg-[#E8B94B] text-[#2A1B0E] border-[#FDE8B0] shadow'
                          : 'bg-white/10 hover:bg-white/20 text-[#FFFDF7]/85 border-white/15'
                      }`}
                    >
                      {track.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#FFFDF7]/80">
                  <span>음량</span>
                  <span>{isMuted ? '0%' : `${Math.round(bgmVolume * 100)}%`}</span>
                </div>
                <div className="flex items-center gap-2 py-1">
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => handleVolumeChange(Math.max(0, Math.round(bgmVolume * 100) - 10) / 100)}
                    className="w-7 h-7 shrink-0 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-[#FDE8B0] flex items-center justify-center"
                    aria-label="음량 줄이기"
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={isMuted ? 0 : Math.round(bgmVolume * 100)}
                    onInput={e => handleVolumeChange(Number((e.target as HTMLInputElement).value) / 100)}
                    onChange={e => handleVolumeChange(Number(e.target.value) / 100)}
                    className="w-full h-2.5 rounded-lg cursor-pointer bg-white/20 accent-[#E8B94B] touch-none"
                  />
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => handleVolumeChange(Math.min(100, Math.round(bgmVolume * 100) + 10) / 100)}
                    className="w-7 h-7 shrink-0 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-[#FDE8B0] flex items-center justify-center"
                    aria-label="음량 높이기"
                  >
                    +
                  </button>
                </div>
                <p className="text-[10px] text-[#CBD5E1]/75 leading-snug">
                  * 아이폰은 음소거 버튼 또는 기기 음량으로 조절돼요
                </p>
              </div>
            </div>
          )}
        </div>
        {/* 1. ENTRY VIEW */}
        {activeTab === 'entry' && (
          <section
            onClick={fastForwardIntro}
            className="min-h-[82svh] flex flex-col items-center justify-center text-center px-4"
          >
            <div className="w-full max-w-sm space-y-7 flex flex-col items-center">
              <div className={`intro-reveal flex flex-col items-center ${introTitleVisible ? 'visible' : 'pointer-events-none'}`}>
                <div className="flex items-center gap-2 mb-1.5 text-[#FDE8B0]">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="opacity-80">
                    <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
                  </svg>
                  <span className="text-[11px] tracking-[0.2em] text-[#FDE8B0]/90">SHH-CRET CHRISTMAS</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="opacity-80">
                    <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
                  </svg>
                </div>

                <h2
                  className="font-storybook text-5xl sm:text-6xl font-bold tracking-wide whitespace-nowrap bg-gradient-to-b from-[#FFFDF7] via-[#FFF2CC] to-[#E8B94B] bg-clip-text text-transparent"
                  style={{ filter: 'drop-shadow(0 4px 18px rgba(232, 185, 75, 0.35))' }}
                >
                  쉿크릿 크리스마스
                </h2>

                <div className="mt-2 flex items-center gap-2 text-xs text-[#E2E8F0]/90">
                  <span className="w-6 h-px bg-gradient-to-r from-transparent to-[#FDE8B0]/60" />
                  <span>청년부 성탄절 비밀 모임</span>
                  <span className="w-6 h-px bg-gradient-to-l from-transparent to-[#FDE8B0]/60" />
                </div>
              </div>

              <div
                onClick={e => e.stopPropagation()}
                className={`intro-reveal w-full max-w-[290px] space-y-3 ${introLoginVisible ? 'visible' : 'pointer-events-none'}`}
              >
                <div className="group flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#0F1E36]/65 backdrop-blur-md border border-[#FDE8B0]/35 focus-within:border-[#E8B94B] focus-within:bg-[#132644]/80 shadow-lg transition">
                  <span className="w-7 h-7 rounded-xl bg-[#FDE8B0]/15 text-[#FDE8B0] flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="text"
                    placeholder="이름을 입력하세요"
                    autoComplete="off"
                    value={loginName}
                    onChange={e => setLoginName(e.target.value)}
                    className="w-full bg-transparent text-base text-[#FFFDF7] placeholder-[#CBD5E1]/70 focus:outline-none"
                  />
                </div>

                <div className="group flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#0F1E36]/65 backdrop-blur-md border border-[#FDE8B0]/35 focus-within:border-[#E8B94B] focus-within:bg-[#132644]/80 shadow-lg transition">
                  <span className="w-7 h-7 rounded-xl bg-[#FDE8B0]/15 text-[#FDE8B0] flex items-center justify-center shrink-0">
                    <KeyRound className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="비밀번호 4자리"
                    value={loginPin}
                    onChange={e => setLoginPin(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleLogin()}
                    className="w-full bg-transparent text-base tracking-[0.3em] text-[#FFFDF7] placeholder-[#CBD5E1]/70 placeholder:tracking-normal focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleLogin}
                  className="ac-btn w-full py-3 rounded-2xl bg-gradient-to-r from-[#E8B94B] via-[#F2C963] to-[#E8B94B] hover:brightness-105 border-b-[3px] border-[#B88924] text-[#2A1B0E] text-sm shadow-xl flex items-center justify-center gap-1.5 transition"
                >
                  <span>모임 입장하기</span>
                  <Sparkles className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 2. HOME HUB */}
        {activeTab === 'hub' && (
          <section className="min-h-[86svh] flex flex-col justify-between items-center relative animate-pop">
            <div className="w-full max-w-md mx-auto relative pt-6">
              <div className="grid grid-cols-3 gap-5 sm:gap-7 items-start px-2">
                <button onClick={() => setActiveTab('partner')} className="ornament-hang ac-btn group flex flex-col items-center focus:outline-none">
                  <img
                    src="/assets/orn5_partner.webp"
                    alt="내 프로필"
                    className="w-[84px] h-[84px] sm:w-24 sm:h-24 object-contain transition group-hover:scale-105"
                    style={{ filter: 'drop-shadow(0 0 14px rgba(253, 232, 176, 0.45))' }}
                  />
                  <span className="mt-1.5 text-sm sm:text-base text-[#FFFDF7] tracking-wide" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.75)' }}>
                    내 프로필
                  </span>
                </button>

                <button onClick={() => setActiveTab('chat')} className="ornament-hang-delay ac-btn group mt-4 flex flex-col items-center focus:outline-none">
                  <div className="relative transition group-hover:scale-105">
                    <img
                      src="/assets/orn5_chat.webp"
                      alt="채팅방"
                      className="w-[84px] h-[84px] sm:w-24 sm:h-24 object-contain"
                      style={{ filter: 'drop-shadow(0 0 14px rgba(253, 232, 176, 0.45))' }}
                    />
                    {unreadChatCount > 0 && (
                      <span className="absolute top-1.5 right-1 min-w-6 h-6 px-1 rounded-full bg-[#D95D4E] border-2 border-[#FFFDF7] text-white text-xs flex items-center justify-center shadow-lg">
                        {unreadChatCount > 99 ? '99+' : unreadChatCount}
                      </span>
                    )}
                  </div>
                  <span className="mt-1.5 text-sm sm:text-base text-[#FFFDF7] tracking-wide" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.75)' }}>
                    채팅방
                  </span>
                </button>

                <button
                  onClick={() => {
                    setMailboxMode('menu');
                    setActiveTab('mailbox');
                  }}
                  className="ornament-hang-delay2 ac-btn group flex flex-col items-center focus:outline-none"
                >
                  <div className="relative transition group-hover:scale-105">
                    <img
                      src="/assets/orn5_mailbox.webp"
                      alt="우편함"
                      className="w-[84px] h-[84px] sm:w-24 sm:h-24 object-contain"
                      style={{ filter: 'drop-shadow(0 0 14px rgba(253, 232, 176, 0.45))' }}
                    />
                    {unreadCount > 0 && (
                      <span className="absolute top-1.5 right-1 w-6 h-6 rounded-full bg-[#D95D4E] border-2 border-[#FFFDF7] text-white text-xs flex items-center justify-center shadow-lg">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  <span className="mt-1.5 text-sm sm:text-base text-[#FFFDF7] tracking-wide" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.75)' }}>
                    우편함
                  </span>
                </button>
              </div>

              <div className="mx-auto mt-8 grid max-w-[290px] grid-cols-2 gap-10 items-start">
                <button onClick={() => setActiveTab('secret')} className="ornament-hang-delay ac-btn group flex flex-col items-center focus:outline-none">
                  <img
                    src="/assets/orn5_secret.webp"
                    alt="시크릿"
                    className="w-[84px] h-[84px] sm:w-24 sm:h-24 object-contain transition group-hover:scale-105"
                    style={{ filter: 'drop-shadow(0 0 14px rgba(253, 232, 176, 0.45))' }}
                  />
                  <span className="mt-1.5 text-sm sm:text-base text-[#FFFDF7] tracking-wide" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.75)' }}>
                    시크릿
                  </span>
                </button>

                <button onClick={() => setActiveTab('attendance')} className="ornament-hang ac-btn group mt-2 flex flex-col items-center focus:outline-none">
                  <div className="relative transition group-hover:scale-105">
                    <img
                      src="/assets/orn5_attendance.webp"
                      alt="출석체크"
                      className="w-[84px] h-[84px] sm:w-24 sm:h-24 object-contain"
                      style={{ filter: 'drop-shadow(0 0 14px rgba(253, 232, 176, 0.45))' }}
                    />
                    {!(appState.attendanceDays || []).includes(logicalDay) && (
                      <span className="absolute top-1.5 right-1 px-1.5 py-0.5 rounded-full bg-emerald-500 border border-[#FFFDF7] text-white text-[9px] font-bold shadow">
                        오늘
                      </span>
                    )}
                  </div>
                  <span className="mt-1.5 text-sm sm:text-base text-[#FFFDF7] tracking-wide" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.75)' }}>
                    출석체크
                  </span>
                </button>
              </div>
            </div>

            <div className="pb-2 flex flex-col items-center gap-1.5 text-center">
              <p className="text-xs text-[#FFFDF7]/90 px-3.5 py-1 rounded-full bg-[#0B172A]/45 backdrop-blur-sm">
                ✨ {appState.name} 님, 성탄 밤하늘에 오신 걸 환영해요
              </p>
              <div className="flex items-center gap-3 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setIntroDone(false);
                    setIntroTitleVisible(false);
                    setIntroLoginVisible(false);
                    setActiveTab('entry');
                  }}
                  className="text-[#FDE8B0]/75 hover:text-[#FDE8B0] transition underline"
                >
                  오프닝 다시보기
                </button>
                <span className="text-[#FFFDF7]/30">·</span>
                <button type="button" onClick={handleLogout} className="text-[#FFFDF7]/60 hover:text-[#FFFDF7] transition underline">
                  로그아웃
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 3. PARTNER VIEW */}
        {activeTab === 'partner' && (
          <section className="space-y-4 animate-pop">
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('hub')}
                className="ac-btn px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-[#FDE8B0]/35 text-sm text-[#FFFDF7] flex items-center gap-1.5 shadow"
              >
                <ArrowLeft className="w-4 h-4 text-[#FDE8B0]" />
                <span>홈</span>
              </button>
            </div>

            {!isStarted ? (
              <div className="night-card p-8 text-center space-y-3">
                <div className="text-4xl">⏳</div>
                <h2 className="text-xl text-[#FFFDF7]">아직 관리자가 뽑기를 시작하지 않았어요!</h2>
                <p className="text-xs text-[#CBD5E1]">관리자가 시작 버튼을 눌러 시드를 확정하면 뽑기가 열립니다.</p>
              </div>
            ) : !hasDrawn ? (
              <div className="space-y-5 text-center py-2">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-[#E8B94B]/20 border border-[#E8B94B]/40 text-[#FDE8B0] text-xs mb-2">
                    {slotStage}단계 / 3단계
                  </span>
                  <h2 className="text-3xl text-[#FFFDF7]">
                    {slotStage === 1 ? '1단계: 내 동물 프사' : slotStage === 2 ? '2단계: 비밀 키워드' : '3단계: 개인 미션'}
                  </h2>
                  <p className="text-xs text-[#CBD5E1] mt-1">
                    {slotStage === 1
                      ? '단톡방에서 쓸 나만의 귀여운 동물 프사를 뽑아보세요!'
                      : slotStage === 2
                      ? '나와 같은 키워드를 뽑은 사람이 비밀 짝꿍이에요!'
                      : '크리스마스까지 비밀로 수행할 미션을 뽑아보세요!'}
                  </p>
                </div>

                {slotStage <= 2 ? (
                  <div
                    ref={slotVpRef}
                    className="relative w-full max-w-[360px] mx-auto h-[156px] overflow-hidden rounded-3xl bg-[#0B172A]/60 border border-white/15"
                  >
                    <div className="absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-[#0B172A]/90 to-transparent z-10 pointer-events-none" />
                    <div className="absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-[#0B172A]/90 to-transparent z-10 pointer-events-none" />
                    <div
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[118px] h-[140px] rounded-2xl border-[3px] border-[#E8B94B] z-20 pointer-events-none"
                      style={{ boxShadow: '0 0 24px rgba(232, 185, 75, 0.55), inset 0 0 12px rgba(232, 185, 75, 0.2)' }}
                    >
                      <div className="w-0 h-0 border-l-[7px] border-r-[7px] border-t-[8px] border-l-transparent border-r-transparent border-t-[#E8B94B] mx-auto -mt-0.5" />
                    </div>
                    <div ref={slotStripRef} className="absolute top-[12px] left-0 flex items-center gap-[12px] will-change-transform">
                      {slotStage === 1
                        ? Array.from({ length: 9 }).flatMap((_, r) =>
                            activeCharacters.map(ch => (
                              <div
                                key={`${r}-${ch.id}`}
                                className="w-[112px] h-[132px] shrink-0 rounded-2xl bg-[#132644]/90 border border-white/15 p-2 flex flex-col items-center justify-center"
                              >
                                <img src={getAvatarSrc(ch.id)} alt={ch.name} className="w-20 h-20 rounded-xl object-cover" />
                                <span className="text-xs text-[#FFFDF7] mt-1.5">{ch.name}</span>
                              </div>
                            ))
                          )
                        : Array.from({ length: 9 }).flatMap((_, r) =>
                            KEYWORDS.map(kw => (
                              <div
                                key={`${r}-${kw.word}`}
                                className="w-[112px] h-[132px] shrink-0 rounded-2xl bg-[#132644]/90 border border-[#FDE8B0]/25 p-2 flex flex-col items-center justify-center"
                              >
                                <img src={getKeywordSrc(kw.id)} alt={kw.word} className="w-16 h-16 rounded-xl object-cover shadow" />
                                <span className="text-base font-extrabold text-[#FDE8B0] mt-2">{kw.word}</span>
                              </div>
                            ))
                          )}
                    </div>
                  </div>
                ) : (
                  <div
                    ref={missionVpRef}
                    className="relative w-full max-w-sm mx-auto h-[196px] overflow-hidden rounded-3xl bg-[#0B172A]/60 border border-white/15"
                  >
                    <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#0B172A]/90 to-transparent z-10 pointer-events-none" />
                    <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0B172A]/90 to-transparent z-10 pointer-events-none" />
                    <div
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] h-[88px] rounded-2xl border-[3px] border-[#E8B94B] z-20 pointer-events-none"
                      style={{ boxShadow: '0 0 24px rgba(232, 185, 75, 0.45)' }}
                    />
                    <div ref={missionStripRef} className="absolute left-0 right-0 top-0 flex flex-col items-center gap-[8px] px-4 will-change-transform">
                      {Array.from({ length: 7 }).flatMap((_, r) =>
                        MISSIONS.map((m, mi) => (
                          <div
                            key={`${r}-${mi}`}
                            className="w-full h-[84px] shrink-0 rounded-2xl bg-[#132644]/90 border border-white/15 px-4 flex items-center justify-center text-center"
                          >
                            <span className="text-xs sm:text-sm text-[#FFFDF7] leading-snug">{m}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <div className="max-w-xs mx-auto space-y-2.5 pt-1">
                  <button
                    type="button"
                    disabled={slotPhase === 'spinning'}
                    onClick={handleSlotDrawClick}
                    className="ac-btn w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#E8B94B] via-[#F2C963] to-[#E8B94B] border-b-4 border-[#B88924] text-[#2A1B0E] text-lg shadow-xl disabled:opacity-60"
                  >
                    {slotBtnText}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowListModal(true)}
                    className="ac-btn w-full py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-sm text-[#FFFDF7]"
                  >
                    📋 목록
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5 max-w-md mx-auto">
                <div className="grid grid-cols-2 gap-3">
                  {/* Me (Animal Avatar + Real Name) */}
                  <button
                    type="button"
                    onClick={() => toggleRevealCard('me')}
                    className="ac-btn w-full aspect-[3/4] relative rounded-3xl overflow-hidden shadow-2xl border-2 border-[#D4A353]/70 focus:outline-none"
                  >
                    {!memState?.revealed.me ? (
                      <div className="w-full h-full relative">
                        <img src="/assets/cards/gift_closed_tall.webp" alt="내 프로필 선물상자" className="w-full h-full object-cover" />
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#0B172A]/75 border border-[#FDE8B0]/50 text-[11px] text-[#A7F3D0] shadow">
                          내 프로필
                        </span>
                      </div>
                    ) : (
                      <div className="w-full h-full relative animate-pop">
                        <img src="/assets/cards/gift_open_tall.webp" alt="열린 카드" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pt-3 pb-2">
                          <span className="text-[11px] text-[#8F2222] mb-1">내 프로필</span>
                          <img
                            src={getAvatarSrc(getCharByName(myAssign?.myCharName).id)}
                            alt={appState.name || ''}
                            className="w-[82%] aspect-square rounded-2xl border-2 border-[#D4A353] object-cover shadow-md"
                          />
                          <div className="mt-2 text-lg sm:text-xl text-[#4A2511] tracking-widest font-extrabold">{appState.name}</div>
                        </div>
                      </div>
                    )}
                  </button>

                  {/* Secret Keyword */}
                  <button
                    type="button"
                    onClick={() => toggleRevealCard('partner')}
                    className="ac-btn w-full aspect-[3/4] relative rounded-3xl overflow-hidden shadow-2xl border-2 border-[#D4A353]/70 focus:outline-none"
                  >
                    {!memState?.revealed.partner ? (
                      <div className="w-full h-full relative">
                        <img src="/assets/cards/gift_closed_tall.webp" alt="비밀 키워드 선물상자" className="w-full h-full object-cover" />
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#0B172A]/75 border border-[#FDE8B0]/50 text-[11px] text-[#FDE8B0] shadow">
                          비밀 키워드
                        </span>
                      </div>
                    ) : (
                      <div className="w-full h-full relative animate-pop">
                        <img src="/assets/cards/gift_open_tall.webp" alt="열린 카드" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pt-3 pb-2 text-center">
                          <span className="text-[11px] text-[#8F2222] mb-1">내 비밀 키워드</span>
                          <img
                            src={getKeywordSrc(myKeywordInfo?.id || 1)}
                            alt={myAssign?.partnerCharName}
                            className="w-[82%] aspect-square rounded-2xl border-2 border-[#D4A353] object-cover shadow-md"
                          />
                          <div className="mt-2 text-lg sm:text-xl text-[#4A2511] tracking-widest font-extrabold">{myAssign?.partnerCharName}</div>
                        </div>
                      </div>
                    )}
                  </button>
                </div>

                {/* Mission */}
                <button
                  type="button"
                  onClick={() => toggleRevealCard('mission')}
                  className="ac-btn w-full relative rounded-2xl overflow-hidden shadow-2xl border-2 border-[#D4A353]/70 focus:outline-none block"
                >
                  {!memState?.revealed.mission ? (
                    <div className="w-full aspect-[2.6/1] relative">
                      <img src="/assets/cards/mission_closed.webp" alt="미션 선물상자" className="w-full h-full object-cover" />
                      <span className="absolute top-2.5 left-3 px-2.5 py-0.5 rounded-full bg-[#0B172A]/75 border border-[#FDE8B0]/50 text-[11px] text-[#FDE8B0] shadow">
                        내 미션
                      </span>
                    </div>
                  ) : (
                    <div className="w-full aspect-[2.6/1] relative animate-pop">
                      <img src="/assets/cards/mission_open.webp" alt="열린 미션" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 flex flex-col items-center justify-center px-8 py-3 text-center">
                        <span className="text-[11px] text-[#8F2222] mb-0.5">내 개인 미션</span>
                        <div className="text-sm sm:text-base text-[#4A2511] leading-snug">{myAssign?.mission}</div>
                      </div>
                    </div>
                  )}
                </button>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setShowListModal(true)}
                    className="ac-btn px-7 py-2 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs text-[#FFFDF7]"
                  >
                    📋 목록
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* 4. CHATROOM */}
        {activeTab === 'chat' && (
          <section className="flex flex-col h-[calc(100svh-52px)] space-y-2.5 animate-pop">
            <div className="flex items-center justify-start gap-2 shrink-0 pt-1 pr-12">
              <button
                type="button"
                onClick={() => setActiveTab('hub')}
                className="ac-btn px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-[#FDE8B0]/35 text-sm text-[#FFFDF7] flex items-center gap-1.5 shadow"
              >
                <ArrowLeft className="w-4 h-4 text-[#FDE8B0]" />
                <span>홈</span>
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#FDE8B0] bg-white/10 px-3 py-1.5 rounded-full">
                  내 이름: {appState.name}
                </span>
              </div>
            </div>

            <div className="night-card overflow-hidden flex flex-col flex-1 min-h-0 relative">
              <div className="px-4 py-3 border-b border-white/15 bg-white/5 flex items-center justify-between shrink-0">
                <div>
                  <h2 className="text-base text-[#FFFDF7]">
                    🤫 청년부 단톡방 <span className="text-xs text-[#FDE8B0] ml-1">{(appState.members || []).length}</span>
                  </h2>
                  <p className="text-[11px] text-[#CBD5E1]">
                    프사를 누르면 <strong>미션 추리 수첩</strong> · 말풍선을 누르면 <strong>답장/공감</strong>
                  </p>
                </div>
              </div>
              <div ref={chatBoxRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                {(appState.chatMessages || []).length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#CBD5E1]/75">아직 대화가 없어요. 첫 성탄 인사를 남겨보세요! 🕯️</div>
                ) : (
                  (appState.chatMessages || []).map((m, idx, arr) => {
                    const prev = idx > 0 ? arr[idx - 1] : null;
                    const showDate = !prev || prev.date !== m.date;
                    const isMe = m.nick === appState.name;
                    const isGrouped = prev && prev.date === m.date && prev.nick === m.nick;
                    const avatarId = getMemberAvatarId(m.nick);

                    return (
                      <React.Fragment key={m.id}>
                        {showDate && (
                          <div className="flex justify-center my-2">
                            <span className="px-3 py-1 rounded-full bg-white/10 text-[11px] text-[#CBD5E1]">📅 {m.date}</span>
                          </div>
                        )}
                        <div className={`flex items-start gap-2 ${isMe ? 'flex-row-reverse' : ''} ${isGrouped ? '-mt-1' : ''}`}>
                          {!isMe &&
                            (isGrouped ? (
                              <div className="w-10 shrink-0" />
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeductTargetNick(m.nick);
                                  setDeductOpen(true);
                                }}
                                className="shrink-0 mt-0.5 focus:outline-none hover:scale-105 transition"
                              >
                                <img
                                  src={getAvatarSrc(avatarId)}
                                  alt={m.nick}
                                  className="w-10 h-10 rounded-xl object-cover border-2 border-white/25"
                                />
                              </button>
                            ))}

                          <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[76%]`}>
                            {!isMe && !isGrouped && (
                              <span className="text-[11px] mb-1 text-[#CBD5E1]">
                                {m.nick}
                              </span>
                            )}
                            <div className={`flex items-end gap-1.5 ${isMe ? 'flex-row-reverse' : ''}`}>
                              <button
                                type="button"
                                onClick={() => setActiveMsgMenuId(activeMsgMenuId === m.id ? null : m.id)}
                                className={`text-left px-3.5 py-2 rounded-2xl text-sm transition ${
                                  isMe
                                    ? 'bg-[#E8B94B] text-[#2A1B0E]'
                                    : 'bg-white/15 text-[#FFFDF7] border border-white/15'
                                }`}
                              >
                                {m.replyTo && (
                                  <div
                                    className={`mb-1.5 pb-1.5 border-b text-[11px] truncate max-w-[200px] ${
                                      isMe ? 'border-[#2A1B0E]/20 text-[#4A3525]' : 'border-white/15 text-[#CBD5E1]'
                                    }`}
                                  >
                                    ↳ {m.replyTo.nick}: {m.replyTo.text}
                                  </div>
                                )}
                                <div className="leading-snug">{m.text}</div>
                              </button>
                              <span className="text-[10px] text-[#94A3B8] shrink-0">{m.time}</span>
                            </div>

                            {m.reactions && Object.keys(m.reactions).length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {Object.entries(m.reactions)
                                  .filter(([, cnt]) => cnt > 0)
                                  .map(([emo, cnt]) => (
                                    <span key={emo} className="px-1.5 py-0.5 rounded-full bg-white/15 border border-white/15 text-[10px] text-[#FFFDF7]">
                                      {emo} {cnt}
                                    </span>
                                  ))}
                              </div>
                            )}

                            {activeMsgMenuId === m.id && (
                              <div className="flex items-center gap-1 mt-1 bg-[#0B172A]/95 border border-[#FDE8B0]/40 rounded-full px-2 py-1 shadow-lg animate-pop">
                                {['❤️', '😂', '🙏'].map(emo => (
                                  <button key={emo} type="button" onClick={() => reactChatMessage(m.id, emo)} className="px-1.5 text-xs hover:scale-125 transition">
                                    {emo}
                                  </button>
                                ))}
                                <span className="w-px h-3 bg-white/20 mx-0.5" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyTarget({ nick: m.nick, text: m.text });
                                    setActiveMsgMenuId(null);
                                  }}
                                  className="px-2 text-[11px] text-[#FDE8B0] font-bold"
                                >
                                  답장
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
              </div>

              {replyTarget && (
                <div className="px-4 py-2 bg-[#142544] border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="text-[#FDE8B0] truncate pr-2">
                    ↳ {replyTarget.nick}에게 답장: &quot;{replyTarget.text}&quot;
                  </span>
                  <button type="button" onClick={() => setReplyTarget(null)} className="text-[#CBD5E1] hover:text-white shrink-0">
                    ✕
                  </button>
                </div>
              )}

              <div className="p-3 border-t border-white/15 bg-black/25 flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendChatMessage()}
                  placeholder={hasDrawn ? '키워드 힌트나 미션 대화를 나눠보세요...' : '먼저 키워드와 미션을 뽑아주세요'}
                  disabled={!hasDrawn}
                  className="flex-1 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/20 text-sm text-[#FFFDF7] placeholder-[#94A3B8] focus:outline-none focus:border-[#E8B94B]"
                />
                <button
                  type="button"
                  disabled={!hasDrawn}
                  onClick={sendChatMessage}
                  className="ac-btn px-4 py-2.5 rounded-2xl bg-[#E8B94B] text-[#2A1B0E] text-sm font-bold disabled:opacity-40"
                >
                  전송
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 5. MAILBOX */}
        {activeTab === 'mailbox' && (
          <section className="space-y-3 animate-pop pb-6">
            <div className="flex flex-wrap items-center justify-start gap-2 pt-1 pr-12">
              <button
                type="button"
                onClick={() => (mailboxMode === 'menu' ? setActiveTab('hub') : setMailboxMode('menu'))}
                className="ac-btn px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-[#FDE8B0]/35 text-sm text-[#FFFDF7] flex items-center gap-1.5 shadow"
              >
                <ArrowLeft className="w-4 h-4 text-[#FDE8B0]" />
                <span>{mailboxMode === 'menu' ? '홈' : '우편함'}</span>
              </button>
              <div className="flex items-center gap-2 text-xs text-[#FDE8B0] bg-[#362012]/90 px-3.5 py-1.5 rounded-full border border-[#8C6239]/60">
                <span>🕯️ 매일 새벽 4시 초기화</span>
              </div>
            </div>

            {mailboxMode === 'menu' && (
              <div
                className="rounded-3xl overflow-hidden border-[3px] border-[#2A170C] shadow-2xl p-4 space-y-4 bg-cover bg-center"
                style={{ backgroundImage: "url('/assets/ui2/wood_wall.webp')" }}
              >
                <div className="relative mx-auto max-w-sm">
                  <img src="/assets/ui2/banner.webp" alt="비밀 성탄 우체국" className="w-full h-auto drop-shadow-lg" />
                  <div className="absolute inset-0 flex items-center justify-center pt-3">
                    <span
                      className="text-base sm:text-lg font-bold text-[#FDE8B0] tracking-wider"
                      style={{ textShadow: '0 2px 4px rgba(0,0,0,0.85)' }}
                    >
                      비밀 성탄 우체국
                    </span>
                  </div>
                </div>

                <p className="text-center text-xs text-[#F8E7C9] -mt-1 drop-shadow">
                  마음을 전하고 싶은 친구에게 하루 한 통 익명 편지를 보내보세요
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!hasDrawn) return showToast('먼저 [내 프로필]에서 뽑기를 완료해 주세요!');
                        setMailboxMode('write');
                      }}
                      style={{ containerType: 'inline-size' }}
                      className={`ac-btn relative group w-full rounded-xl overflow-hidden shadow-xl focus:outline-none text-center block ${
                        ''
                      }`}
                    >
                      <img src="/assets/ui2/card_write.webp" alt="편지 작성하기" className="w-full h-auto block" />
                      <div className="absolute inset-x-[10%] top-[54%] bottom-[13%] flex items-center justify-center">
                        <div
                          style={{ fontSize: 'clamp(12px, 9cqw, 16px)' }}
                          className="font-bold text-[#3D2717] tracking-tight leading-none whitespace-nowrap"
                        >
                          편지 작성하기
                        </div>
                      </div>
                    </button>
                    <span className="px-3 py-0.5 rounded-full text-[11px] font-bold shadow bg-[#E8B94B] text-[#3D2717]">
                      {(appState.sentTodayTo || []).length > 0 ? `오늘 ${(appState.sentTodayTo || []).length}명 발송` : '1인 1일 1통'}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMailboxMode('inbox')}
                      style={{ containerType: 'inline-size' }}
                      className="ac-btn relative group w-full rounded-xl overflow-hidden shadow-xl focus:outline-none text-center block"
                    >
                      <img src="/assets/ui2/card_inbox.webp" alt="받은 편지함" className="w-full h-auto block" />
                      <div className="absolute inset-x-[10%] top-[54%] bottom-[13%] flex items-center justify-center">
                        <div
                          style={{ fontSize: 'clamp(12px, 9cqw, 16px)' }}
                          className="font-bold text-[#3D2717] tracking-tight leading-none whitespace-nowrap"
                        >
                          받은 편지함
                        </div>
                      </div>
                    </button>
                    <span
                      className={`px-3 py-0.5 rounded-full text-[11px] font-bold shadow ${
                        unreadCount > 0 ? 'bg-[#D95D4E] text-white' : 'bg-[#1B4332] text-[#FDE8B0]'
                      }`}
                    >
                      {unreadCount > 0 ? `NEW ${unreadCount}` : `${(appState.letters || []).length}통`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#E6D2B5] bg-black/35 rounded-xl px-3 py-2">
                  <span>📅 12월 {logicalDay}일 (새벽 4시 기준)</span>
                  <span className="text-[#FDE8B0]/80">같은 사람에게 하루 1통</span>
                </div>
              </div>
            )}

            {mailboxMode === 'write' && (
              <div
                className="rounded-3xl overflow-hidden border-[3px] border-[#2A170C] shadow-2xl p-3.5 sm:p-4 space-y-3 bg-cover bg-center"
                style={{ backgroundImage: "url('/assets/ui2/wood_wall.webp')" }}
              >
                <div className="flex items-center justify-between bg-[#2A170C]/80 px-3.5 py-2 rounded-xl border border-[#8C6239]/50">
                  <span className="text-sm text-[#FDE8B0]">✍️ 편지 작성하기</span>
                  <span className="text-[11px] text-[#D8C3A5]">
                    To. {letterToUser || otherMembers[0] || '친구'} / From. 비밀 친구
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 bg-[#24140A]/90 p-1 rounded-xl border border-[#6E492D]">
                  <button
                    type="button"
                    onClick={() => setWritePickerTab('paper')}
                    className={`py-2 rounded-lg text-xs font-bold ${
                      writePickerTab === 'paper' ? 'bg-[#FAF3E0] text-[#3D2717] shadow' : 'text-[#D8C3A5]'
                    }`}
                  >
                    🎨 편지지 (8종)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWritePickerTab('font')}
                    className={`py-2 rounded-lg text-xs font-bold ${
                      writePickerTab === 'font' ? 'bg-[#FAF3E0] text-[#3D2717] shadow' : 'text-[#D8C3A5]'
                    }`}
                  >
                    ✒️ 글씨체 (8종)
                  </button>
                </div>

                {writePickerTab === 'paper' ? (
                  <div className="flex gap-2 overflow-x-auto pb-1.5 wood-scroll">
                    {LETTER_PAPERS.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPaperId(p.id)}
                        className={`shrink-0 flex flex-col items-center gap-1 p-1.5 rounded-xl border-2 transition ${
                          selectedPaperId === p.id ? 'border-[#E8B94B] bg-[#3A2212]' : 'border-transparent bg-black/30 opacity-80'
                        }`}
                      >
                        <img src={`/assets/stationery/paper_${p.id}.webp`} alt={p.name} className="w-12 h-16 rounded-lg object-cover shadow" />
                        <span className="text-[10px] text-[#FDE8B0]">{p.name}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto wood-scroll pr-1">
                    {LETTER_FONTS.map(f => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSelectedFontId(f.id)}
                        className={`px-3 py-2 rounded-xl border text-left transition ${
                          selectedFontId === f.id
                            ? 'bg-[#FAF3E0] border-[#E8B94B] text-[#2B1E16]'
                            : 'bg-[#24140A]/70 border-[#6E492D] text-[#E6D2B5]'
                        }`}
                      >
                        <div className="text-[10px] opacity-70">{f.name}</div>
                        <div className="text-sm truncate" style={{ fontFamily: f.css }}>
                          안녕, 메리 크리스마스!
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 bg-[#24140A]/90 px-3 py-2 rounded-xl border border-[#6E492D]">
                  <span className="text-xs font-bold text-[#FDE8B0] shrink-0">💌 받는 사람</span>
                  <select
                    value={letterToUser || otherMembers[0] || ''}
                    onChange={e => setLetterToUser(e.target.value)}
                    className="flex-1 rounded-lg bg-[#3A2212] border border-[#8C6239] px-2.5 py-1.5 text-xs font-bold text-[#FFFDF7] outline-none"
                  >
                    {otherMembers.map(m => {
                      const already = (appState.sentTodayTo || []).includes(m);
                      return (
                        <option key={m} value={m} disabled={already}>
                          {m}{already ? ' (오늘 발송 완료)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div
                  className="relative rounded-2xl overflow-hidden shadow-2xl border-2 border-[#3E2414] w-full flex flex-col bg-cover bg-center"
                  style={{
                    backgroundImage: `url('/assets/stationery/paper_${curPaper.id}.webp')`,
                    aspectRatio: curPaper.ratio,
                    padding: curPaper.pad,
                  }}
                >
                  <div
                    className="relative z-10 font-bold text-[#6D281F] select-none shrink-0"
                    style={{ fontFamily: curFont.css, fontSize: curFont.edgeSize, paddingLeft: curPaper.toLeft }}
                  >
                    To. {letterToUser || otherMembers[0] || '친구'}
                  </div>
                  <textarea
                    value={noteContent}
                    onChange={e => setNoteContent(e.target.value)}
                    placeholder="따뜻한 마음이나 성경 구절을 적어보세요..."
                    className="relative z-10 w-full flex-1 min-h-0 my-2.5 bg-transparent text-[#2B1E16] placeholder-[#8C755B]/75 focus:outline-none resize-none leading-relaxed overflow-y-auto wood-scroll"
                    style={{ fontFamily: curFont.css, fontSize: curFont.bodySize, lineHeight: `${curFont.lineHeight}px` }}
                  />
                  <div
                    className="relative z-10 text-right font-bold text-[#4F3A2B] select-none shrink-0"
                    style={{ fontFamily: curFont.css, fontSize: curFont.edgeSize, paddingRight: curPaper.featRight }}
                  >
                    From. 비밀 친구
                  </div>
                </div>

                <div className="flex flex-col items-center pt-1 pb-1">
                  <button type="button" onClick={handleSendLetter} className="ac-btn group flex flex-col items-center focus:outline-none">
                    <img
                      src="/assets/ui2/wax_seal.webp"
                      alt="편지 보내기"
                      className="w-20 h-20 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] group-hover:scale-105 transition"
                    />
                    <span className="-mt-1 px-3 py-0.5 rounded-full bg-[#24140A]/85 border border-[#E8B94B]/50 text-xs text-[#FDE8B0] font-bold">
                      도장 찍어 편지 보내기
                    </span>
                  </button>
                </div>
              </div>
            )}

            {mailboxMode === 'inbox' && (
              <div
                className="rounded-3xl overflow-hidden border-[3px] border-[#2A170C] shadow-2xl p-4 space-y-3 bg-cover bg-center"
                style={{ backgroundImage: "url('/assets/ui2/wood_wall.webp')" }}
              >
                <div className="flex items-center justify-between bg-[#2A170C]/85 px-3.5 py-2.5 rounded-xl border border-[#8C6239]/50">
                  <h3 className="text-sm text-[#FDE8B0]">📬 내게 온 비밀 봉투 선반</h3>
                  <span className="text-xs text-[#D8C3A5]">안 읽은 편지 {unreadCount}통</span>
                </div>

                <div className="wood-scroll space-y-3.5 max-h-[500px] overflow-y-auto pr-1.5">
                  {(appState.letters || []).length === 0 ? (
                    <div className="rounded-2xl bg-[#24140A]/75 p-6 text-center text-xs text-[#D8C3A5]">아직 주고받은 편지가 없어요.</div>
                  ) : (
                    [...(appState.letters || [])].reverse().map(m => {
                      const isReceived = m.side === 'partner';
                      const isUnread = isReceived && !m.read;
                      return (
                        <div key={m.id} className="relative rounded-2xl overflow-hidden border-2 border-[#3A2010] shadow-xl">
                          <img src="/assets/ui2/shelf_cubby.webp" alt="나무 선반" className="w-full h-36 sm:h-40 object-cover block" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/35 flex flex-col justify-between p-2.5">
                            <div className="flex items-center justify-between">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow ${
                                  isReceived ? 'bg-[#8B1E2B] text-[#FDE8B0]' : 'bg-[#24140A]/85 text-[#D8C3A5]'
                                }`}
                              >
                                {isReceived ? '📩 익명의 비밀 편지' : `📤 ${m.toUser || '친구'}에게 보낸 편지`} · {m.day}
                              </span>
                              {isUnread && (
                                <span className="px-2 py-0.5 rounded-full bg-[#E8B94B] text-[#2B1E16] text-[10px] font-bold shadow animate-pulse">
                                  NEW!
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleOpenLetter(m)}
                              className="ac-btn mx-auto flex flex-col items-center group focus:outline-none"
                            >
                              <img
                                src={`/assets/stationery/env_${m.paperId}.webp`}
                                alt="봉투 열기"
                                className="w-[164px] sm:w-[184px] aspect-[3/2] rounded-lg object-cover shadow-2xl border border-[#FDE8B0]/40 group-hover:scale-105 transition"
                              />
                              <span className="-mt-2 px-3 py-0.5 rounded-full bg-[#24140A]/90 border border-[#E8B94B]/50 text-[10px] text-[#FDE8B0]">
                                {isUnread ? '봉투 열기 ✉️' : '다시 보기'}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 6. SECRET DEDUCTION & SUBMISSION */}
        {activeTab === 'secret' && (
          <section className="space-y-3 animate-pop pb-6">
            <div className="flex items-center justify-between pt-1">
              <button onClick={() => setActiveTab('hub')} className="ac-btn px-3.5 py-1.5 rounded-full bg-[#0B172A]/65 border border-[#FDE8B0]/30 text-xs text-[#FFFDF7]">
                ← 홈으로
              </button>
              <h2 className="text-base font-bold text-[#FDE8B0]">🔍 시크릿</h2>
              <span className="w-14" />
            </div>

            {/* Hero */}
            <div className="grid grid-cols-12 gap-2.5 items-stretch">
              <button
                type="button"
                onClick={() => {
                  if (!myAssign) return;
                  setDeductTargetNick('__partner__');
                  setDeductOpen(true);
                }}
                className="col-span-6 group relative rounded-2xl border border-[#FDE8B0]/45 bg-[#0E1B34]/85 p-3 text-left shadow-lg backdrop-blur-sm transition hover:border-[#E8B94B] flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-[#E8B94B]/20 px-2 py-0.5 text-[10px] font-bold text-[#FDE8B0]">내 짝꿍 맞히기</span>
                  {partnerGuess && (
                    <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                      ✓ {partnerGuess}
                    </span>
                  )}
                </div>
                <div className="my-2 flex items-center gap-2.5">
                  <img
                    src={getKeywordSrc(myKeywordInfo?.id || 1)}
                    alt={myAssign?.partnerCharName || '키워드'}
                    className="w-12 h-12 rounded-xl border border-[#FDE8B0]/30 object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#CBD5E1]">내 키워드: <strong className="text-[#FDE8B0]">{myAssign?.partnerCharName || '미배정'}</strong></div>
                    <p className="text-sm font-extrabold text-[#FFFDF7] truncate mt-0.5">{partnerGuess || '누구일까요?'}</p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold text-[#E8B94B]">눌러서 추리 · 선택 ›</span>
              </button>

              <div className="col-span-6 flex flex-col justify-between rounded-2xl border border-white/15 bg-[#0E1B34]/85 p-3 shadow-lg backdrop-blur-sm">
                <div className="flex items-center justify-between gap-1">
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#CBD5E1]">내 개인 미션</span>
                  <span className={`text-[9px] font-bold ${memState?.ownMissionCompleted ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {memState?.ownMissionCompleted ? '완료됨' : '진행 중'}
                  </span>
                </div>
                <p className="my-1.5 line-clamp-3 text-[11px] leading-snug text-[#FFFDF7]/90">{myAssign?.mission || '-'}</p>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/secret', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'toggleOwnMission', completed: !memState?.ownMissionCompleted }),
                    });
                    await fetchState();
                  }}
                  className={`w-full rounded-lg py-1.5 text-[10px] font-bold transition ${
                    memState?.ownMissionCompleted ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-[#FDE8B0] hover:bg-white/20'
                  }`}
                >
                  {memState?.ownMissionCompleted ? '✓ 완료 표시됨' : '완료 체크하기'}
                </button>
              </div>
            </div>

            {/* Scoring Rubric */}
            {appState.config?.scoringWeights && (
              <div className="rounded-2xl border border-[#FDE8B0]/25 bg-[#0E1B34]/80 px-3.5 py-2.5 backdrop-blur-sm">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-[#FDE8B0]">📊 점수 기준표</span>
                  <span className="text-[10px] text-[#CBD5E1]/75">당일 정답 공개 기준</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  {[
                    ['내 짝꿍 맞히기', appState.config.scoringWeights.partnerMatch],
                    ['타인 미션(최대5)', appState.config.scoringWeights.otherMatch],
                    ['내 미션 들킴', appState.config.scoringWeights.caughtPenalty],
                    ['출석 1일', appState.config.scoringWeights.attendanceDay],
                    ['우편(일 최대2)', appState.config.scoringWeights.letterSent],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="flex items-center justify-between rounded-lg bg-white/5 px-2 py-1 border border-white/10">
                      <span className="truncate text-[#CBD5E1]">{label}</span>
                      <span className={`font-extrabold shrink-0 ml-1 ${Number(val) >= 0 ? 'text-[#FDE8B0]' : 'text-rose-300'}`}>
                        {Number(val) > 0 ? `+${val}점` : `${val}점`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between px-1 pt-1">
              <span className="text-xs font-semibold text-[#CBD5E1]">다른 사람 미션 추리 (최대 5명)</span>
              <span className="text-[11px] font-bold text-[#FDE8B0]">
                {missionGuessesCount} / 5명 선택됨
              </span>
            </div>

            {(() => {
              const drawnSet = new Set(appState.drawnMembers || []);
              const visibleMembers = otherMembers.filter(n => drawnSet.has(n));
              if (visibleMembers.length === 0) {
                return (
                  <div className="rounded-2xl border border-white/15 bg-[#0E1B34]/75 p-5 text-center text-xs text-[#CBD5E1]">
                    아직 뽑기를 완료한 친구가 없어요. 내 프로필에서 뽑기를 완료한 친구부터 이곳에 나타납니다!
                  </div>
                );
              }
              return (
            <div className="grid grid-cols-4 gap-2">
              {visibleMembers.map(memberName => {
                const chosenMission = appState.deductions?.[memberName]?.finalGuess || '';
                const avatarId = getMemberAvatarId(memberName);
                return (
                  <button
                    key={memberName}
                    type="button"
                    onClick={() => {
                      setDeductTargetNick(memberName);
                      setDeductOpen(true);
                    }}
                    className={`group relative overflow-hidden rounded-xl border ${
                      chosenMission ? 'border-emerald-400/75 ring-1 ring-emerald-400/40' : 'border-white/15'
                    } bg-[#0E1B34]/85 p-1 text-center transition hover:border-[#E8B94B]`}
                  >
                    <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-[#070E1E]">
                      <img src={getAvatarSrc(avatarId)} alt={memberName} className="h-full w-full object-cover transition duration-200 group-hover:scale-105" />
                      {chosenMission && (
                        <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-bold text-white shadow">
                          ✓
                        </span>
                      )}
                    </div>
                    <p className={`mt-1 truncate text-[10px] font-bold ${chosenMission ? 'text-emerald-200' : 'text-[#FFFDF7]'}`}>
                      {memberName}
                    </p>
                  </button>
                );
              })}
            </div>
              );
            })()}

            <div className="pt-2">
              {!appState.config?.secretOpen && (
                <p className="mb-1.5 text-center text-[11px] text-[#FDE8B0]/85">🔒 크리스마스 당일 관리자가 제출을 열면 활성화됩니다</p>
              )}
              <button
                type="button"
                disabled={!appState.config?.secretOpen || memState?.secretSubmitted}
                onClick={async () => {
                  if (!partnerGuess) {
                    return showToast('먼저 내 짝꿍을 선택해 주세요!');
                  }
                  const res = await fetch('/api/secret', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'submit' }),
                  });
                  if (res.ok) {
                    confetti({ particleCount: 65, spread: 65, origin: { y: 0.7 } });
                    showToast('🎉 최종 추리가 제출되었습니다!');
                    await fetchState();
                  }
                }}
                className="w-full rounded-2xl bg-gradient-to-r from-[#E8B94B] to-[#F5D27A] py-3.5 text-sm font-extrabold text-[#2A1B0E] shadow-xl transition disabled:opacity-45"
              >
                {memState?.secretSubmitted ? '✅ 최종 추리 제출 완료' : '🔑 최종 추리 제출하기'}
              </button>
            </div>
          </section>
        )}

        {/* 7. ATTENDANCE STAMP BOOK */}
        {activeTab === 'attendance' && (
          <section className="space-y-3 animate-pop pb-8">
            <div className="flex items-center justify-between pt-1">
              <button onClick={() => setActiveTab('hub')} className="ac-btn px-3.5 py-1.5 rounded-full bg-[#0B172A]/65 border border-[#FDE8B0]/30 text-xs text-[#FFFDF7]">
                ← 홈으로
              </button>
              <h2 className="text-base font-bold text-[#FDE8B0]">📅 출석체크</h2>
              <span className="w-14" />
            </div>

            <div
              className="relative rounded-[26px] overflow-hidden border-[3px] border-[#2A170C] shadow-2xl bg-cover bg-center px-9 sm:px-11 pt-12 pb-10 text-[#3E2411]"
              style={{ backgroundImage: "url('/assets/attendance_board.webp')" }}
            >
              <div className="relative z-10 text-center space-y-1 pb-2.5 border-b border-[#9A7442]/35">
                <p className="text-[9px] font-bold tracking-[0.22em] text-[#7D5A31]">SHH-CRET CHRISTMAS</p>
                <h3 className="text-xl font-extrabold tracking-tight text-[#3A200D]" style={{ fontFamily: "'Noto Serif KR', Georgia, serif" }}>
                  성탄 출석 우표첩
                </h3>
                <div className="flex items-center justify-center gap-1.5 pt-0.5 text-[11px] font-semibold text-[#684522]">
                  <span>
                    12.{seedStartDay} — 12.25
                  </span>
                  <span className="text-[#A8824C]">•</span>
                  <span>새벽 4시 기준</span>
                  <span className="text-[#A8824C]">•</span>
                  <span className="font-bold text-[#8E2A23]">
                    모은 씰 {(appState.attendanceDays || []).filter(d => attendanceDaysList.includes(d)).length} / {attendanceDaysList.length}
                  </span>
                </div>
              </div>

              <div className="relative z-10 grid grid-cols-3 gap-2.5 sm:gap-3 pt-3.5 pb-3">
                {attendanceDaysList.map((d, idx) => {
                  const isStamped = (appState.attendanceDays || []).includes(d);
                  const isToday = d === logicalDay;
                  const isPast = d < logicalDay;
                  const isXmas = d === 25;
                  const rots = ['-1.8deg', '1.4deg', '-1.0deg', '1.8deg', '-1.4deg', '1.0deg'];
                  const rot = rots[idx % rots.length];
                  const sealIdx = idx % 16;
                  const sealTitle = SEAL_LABELS[sealIdx];

                  if (isStamped) {
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setZoomSeal({ day: d, idx: sealIdx, title: sealTitle })}
                        className="group relative flex flex-col items-center justify-center p-0.5 focus:outline-none"
                      >
                        <div
                          className={`relative w-full aspect-[4/5] flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${
                            justStampedDay === d ? 'animate-stamp-pop' : ''
                          }`}
                          style={{ ['--seal-rot' as string]: rot, transform: `rotate(${rot})` }}
                        >
                          <img
                            src={`/assets/seals_v2/seal_${String(sealIdx + 1).padStart(2, '0')}.webp`}
                            alt={`12/${d} 크리스마스 씰`}
                            className="w-full h-full object-contain drop-shadow-[0_4px_7px_rgba(52,28,12,0.34)]"
                          />
                          <span className="absolute -bottom-0.5 -right-0.5 px-1.5 py-0.5 rounded-full bg-[#3E2411]/85 text-[#FDF7EA] text-[9px] font-bold tracking-tight shadow">
                            12.{d}
                          </span>
                        </div>
                      </button>
                    );
                  }

                  if (isToday) {
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={handleStampToday}
                        className="group relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#A8322D]/85 bg-[#FFF9EC]/45 p-2 aspect-[4/5] shadow-inner transition hover:scale-[1.03]"
                      >
                        <span className="px-1.5 py-0.5 rounded-full bg-[#A8322D] text-[#FFFDF7] text-[9px] font-bold">TODAY</span>
                        <span className="mt-1.5 text-sm font-extrabold text-[#3E2411]">12/{d}</span>
                        <span className="mt-1 text-[10px] font-bold text-[#A8322D] animate-pulse">눌러서 찍기</span>
                        {isXmas && <span className="mt-0.5 text-[9px] font-bold text-[#9B6B22]">🎄 성탄절</span>}
                      </button>
                    );
                  }

                  if (isPast) {
                    return (
                      <div
                        key={d}
                        className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#8E6533]/40 bg-transparent p-2 aspect-[4/5] text-[#8E6F49]/75"
                      >
                        <span className="text-xs font-bold">12/{d}</span>
                        <span className="mt-1 px-1.5 py-0.5 rounded-full border border-[#8E6F49]/35 text-[9px] font-semibold">미출석</span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={d}
                      className={`flex flex-col items-center justify-center rounded-xl border border-dashed ${
                        isXmas ? 'border-[#A8322D]/50 bg-[#A8322D]/5' : 'border-[#8E6533]/35 bg-transparent'
                      } p-2 aspect-[4/5] text-[#7D5E3A]/80`}
                    >
                      <span className={`text-xs font-bold ${isXmas ? 'text-[#A8322D]' : ''}`}>12/{d}</span>
                      <span className="mt-1 text-[9px] font-semibold opacity-80">{isXmas ? '🎄 성탄절' : '예정'}</span>
                    </div>
                  );
                })}
              </div>

              <div className="relative z-10 pt-1.5">
                <button
                  type="button"
                  disabled={logicalDay < seedStartDay || logicalDay > 25 || (appState.attendanceDays || []).includes(logicalDay)}
                  onClick={handleStampToday}
                  className={`w-full py-2.5 rounded-xl font-bold text-sm shadow-md transition flex items-center justify-center gap-1.5 ${
                    (appState.attendanceDays || []).includes(logicalDay)
                      ? 'bg-[#B48A50]/25 text-[#5D3F1E] border border-[#B48A50]/35 cursor-default'
                      : 'ac-btn bg-[#8E2A23] hover:bg-[#7A221C] text-[#FFFDF7]'
                  }`}
                >
                  {(appState.attendanceDays || []).includes(logicalDay)
                    ? `12/${logicalDay} 오늘의 씰을 이미 모았어요 ✨`
                    : `오늘의 크리스마스 씰 찍기 (12/${logicalDay})`}
                </button>
                <p className="mt-1.5 text-center text-[10px] font-medium text-[#6F4D2A]">
                  * 시드 배정일부터 12/25까지 하루 1장씩 우표 씰이 열립니다.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* 8. ADMIN CONSOLE */}
        {activeTab === 'admin' && appState.role === 'admin' && appState.config && (
          <AdminView
            config={appState.config}
            roster={appState.adminRoster || []}
            onRefresh={async () => {
              await fetchState();
            }}
            onLogout={handleLogout}
            onOpenStage={() => setActiveTab('stage')}
            showToast={showToast}
          />
        )}

        {/* 9. DRAMATIC REVEAL STAGE */}
        {activeTab === 'stage' && appState.role === 'admin' && (
          <StageView activeCharacters={activeCharacters} onBack={() => setActiveTab('admin')} showToast={showToast} />
        )}
      </main>

      {/* Modals */}
      <CorkDeductionModal
        open={deductOpen}
        targetNick={deductTargetNick}
        members={appState.members || []}
        memberAvatars={appState.memberAvatars}
        myKeyword={myAssign?.partnerCharName}
        currentUser={appState.name || ''}
        entry={appState.deductions?.[deductTargetNick] || { memo: '', marks: {}, finalGuess: '' }}
        chatMessages={appState.chatMessages || []}
        secretOpen={appState.config?.secretOpen || false}
        secretSubmitted={memState?.secretSubmitted || false}
        onClose={() => setDeductOpen(false)}
        onSave={handleSaveDeduction}
      />

      {/* List Modal */}
      {showListModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={e => e.target === e.currentTarget && setShowListModal(false)}
        >
          <div className="night-card w-full max-w-md max-h-[80svh] flex flex-col overflow-hidden animate-pop">
            <div className="px-5 py-3.5 border-b border-white/15 flex items-center justify-between bg-white/5">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setListModalTab('chars')}
                  className={`px-3 py-1.5 rounded-xl text-xs ${
                    listModalTab === 'chars' ? 'bg-[#E8B94B] text-[#2A1B0E]' : 'bg-white/10 text-[#FFFDF7]'
                  }`}
                >
                  🔑 키워드 (9)
                </button>
                <button
                  type="button"
                  onClick={() => setListModalTab('missions')}
                  className={`px-3 py-1.5 rounded-xl text-xs ${
                    listModalTab === 'missions' ? 'bg-[#E8B94B] text-[#2A1B0E]' : 'bg-white/10 text-[#FFFDF7]'
                  }`}
                >
                  📋 미션 (18)
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowListModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#FFFDF7] flex items-center justify-center text-sm"
              >
                ✕
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5">
              {listModalTab === 'chars' ? (
                <div className="grid grid-cols-3 gap-2.5">
                  {KEYWORDS.map(kw => (
                    <div
                      key={kw.word}
                      className="rounded-2xl bg-[#0E1B34]/90 border border-[#FDE8B0]/25 p-3 text-center flex flex-col items-center gap-1 shadow"
                    >
                      <img src={getKeywordSrc(kw.id)} alt={kw.word} className="w-full aspect-square rounded-xl object-cover mb-1" />
                      <div className="text-sm font-extrabold text-[#FDE8B0]">{kw.word}</div>
                      <div className="text-[10px] text-[#CBD5E1]">{kw.verseHint}</div>
                    </div>
                  ))}
                </div>
              ) : (
                MISSIONS.map((m, i) => (
                  <div key={i} className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-xs text-[#FFFDF7]">
                    {m}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Partner Mission Picker Modal */}
      {showMissionModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={e => e.target === e.currentTarget && setShowMissionModal(false)}
        >
          <div className="night-card w-full max-w-sm p-5 shadow-2xl flex flex-col max-h-[80vh] animate-pop">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h3 className="text-sm font-bold text-[#FFFDF7]">🎯 내 짝꿍의 미션 고르기</h3>
                <p className="text-[11px] text-[#CBD5E1]">짝꿍이 수행한 미션 1개를 선택하고 결정하세요</p>
              </div>
              <button type="button" onClick={() => setShowMissionModal(false)} className="w-8 h-8 rounded-full bg-white/10 text-white text-sm">
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-1.5 pr-1">
              {MISSIONS.map((ms, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTempMissionGuess(ms)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition ${
                    tempMissionGuess === ms
                      ? 'bg-[#E8B94B]/25 border border-[#E8B94B] text-[#FDE8B0] font-bold'
                      : 'bg-white/5 border border-white/10 text-[#CBD5E1] hover:bg-white/10'
                  }`}
                >
                  {ms}
                </button>
              ))}
            </div>
            <div className="pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={async () => {
                  await fetch('/api/secret', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'setPartnerMission', mission: tempMissionGuess }),
                  });
                  setShowMissionModal(false);
                  showToast('짝꿍 미션을 결정했습니다!');
                  await fetchState();
                }}
                className="w-full rounded-xl bg-[#E8B94B] py-2.5 text-xs font-extrabold text-[#2A1B0E] shadow"
              >
                미션 결정
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Letter Opening Modal */}
      {openingLetter && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={e => e.target === e.currentTarget && setOpeningLetter(null)}
        >
          <div className="w-full max-w-[340px] relative flex flex-col items-center">
            {!letterOpenedStep ? (
              <div className="w-full flex flex-col items-center animate-pop">
                <img
                  src={`/assets/stationery/env_${openingLetter.paperId}.webp`}
                  alt="봉투"
                  className="w-64 aspect-[3/2] rounded-2xl object-cover shadow-2xl border-2 border-[#FDE8B0]/50"
                />
                <span className="mt-3 text-xs text-[#FDE8B0] animate-pulse">봉투를 여는 중...</span>
              </div>
            ) : (
              (() => {
                const p = LETTER_PAPERS.find(x => x.id === openingLetter.paperId) || LETTER_PAPERS[0];
                const f = LETTER_FONTS.find(x => x.id === openingLetter.fontId) || LETTER_FONTS[0];
                const isRecv = openingLetter.side === 'partner';
                return (
                  <div
                    className="letter-sheet-emerge enter relative w-full rounded-2xl overflow-hidden shadow-2xl border-2 border-[#3E2414] flex flex-col bg-cover bg-center"
                    style={{
                      backgroundImage: `url('/assets/stationery/paper_${p.id}.webp')`,
                      aspectRatio: p.ratio,
                      padding: p.pad,
                    }}
                  >
                    <div
                      className="font-bold text-[#6D281F] shrink-0"
                      style={{ fontFamily: f.css, fontSize: f.edgeSize, paddingLeft: p.toLeft }}
                    >
                      {isRecv ? `To. ${appState.name}` : `To. ${openingLetter.toUser || '친구'}`}
                    </div>
                    <div
                      className="my-2.5 flex-1 overflow-y-auto wood-scroll text-[#2B1E16] whitespace-pre-wrap"
                      style={{ fontFamily: f.css, fontSize: f.bodySize, lineHeight: `${f.lineHeight}px` }}
                    >
                      {openingLetter.text}
                    </div>
                    <div
                      className="text-right font-bold text-[#4F3A2B] shrink-0"
                      style={{ fontFamily: f.css, fontSize: f.edgeSize, paddingRight: p.featRight }}
                    >
                      {isRecv ? 'From. 비밀 친구' : `From. ${appState.name}`}
                    </div>
                  </div>
                );
              })()
            )}
            <button
              type="button"
              onClick={() => setOpeningLetter(null)}
              className="mt-4 px-5 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {/* Seal Zoom Modal */}
      {zoomSeal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm"
          onClick={() => setZoomSeal(null)}
        >
          <div className="relative flex flex-col items-center max-w-xs w-full animate-pop" onClick={e => e.stopPropagation()}>
            <img
              src={`/assets/seals_v2/seal_${String(zoomSeal.idx + 1).padStart(2, '0')}.webp`}
              alt="크리스마스 씰 크게 보기"
              className="w-64 sm:w-72 aspect-[4/5] object-contain drop-shadow-[0_18px_36px_rgba(0,0,0,0.75)]"
            />
            <div className="mt-3 flex items-center gap-2 rounded-full bg-[#1B1008]/85 border border-[#FDE8B0]/35 px-4 py-1.5 text-xs text-[#FDE8B0] shadow-lg">
              <span className="font-bold">12월 {zoomSeal.day}일</span>
              <span className="opacity-50">•</span>
              <span className="font-bold tracking-wider">{zoomSeal.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setZoomSeal(null)}
              className="mt-4 px-5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white"
            >
              닫기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
