import { CharacterInfo, ScoringWeights } from '@/lib/constants';

export interface ChatMessage {
  id: number;
  date: string;
  time: string;
  nick: string;
  text: string;
  replyTo?: { nick: string; text: string };
  reactions: Record<string, number>;
}

export interface LetterItem {
  id: number;
  day: string;
  side: 'me' | 'partner';
  toUser?: string;
  read: boolean;
  paperId: number;
  fontId: number;
  text: string;
}

export interface DeductionEntry {
  memo: string;
  marks: Record<string, number>;
  finalGuess: string;
}

export interface AdminRosterItem {
  name: string;
  hasPin: boolean;
  secretSubmitted: boolean;
  babyPhotoUrl: string;
}

export interface AppStateResponse {
  authenticated: boolean;
  role?: 'admin' | 'member';
  name?: string;
  config?: {
    isStarted: boolean;
    seed?: number;
    seedStartDay: number;
    secretOpen: boolean;
    logicalDay: number;
    scoringWeights: ScoringWeights;
  };
  members?: string[];
  drawnMembers?: string[];
  memberAvatars?: Record<string, number>;
  activeCharacters?: CharacterInfo[];
  myAssignment?: {
    myCharId?: number;
    myCharName: string;
    partnerCharName: string;
    mission: string;
  } | null;
  memberState?: {
    hasDrawn: boolean;
    slotStage: number;
    revealed: { me: boolean; partner: boolean; mission: boolean };
    ownMissionCompleted: boolean;
    secretSubmitted: boolean;
    partnerMissionGuess: string;
  };
  chatMessages?: ChatMessage[];
  letters?: LetterItem[];
  sentToday?: boolean;
  sentTodayTo?: string[];
  attendanceDays?: number[];
  deductions?: Record<string, DeductionEntry>;
  adminRoster?: AdminRosterItem[];
}

export interface StageProfile {
  charId: number;
  charName: string;
  realName: string;
  partnerCharName: string;
  partnerRealName: string;
  mission: string;
  babyPhotoUrl: string;
  votes: Array<{ name: string; count: number }>;
  sentLetters: number;
  recvLetters: number;
  chatCount: number;
}

export interface RankedScore {
  name: string;
  charName: string;
  score: number;
  sentCount: number;
  attendCount: number;
  caughtCount: number;
}
