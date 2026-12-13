export interface CharacterInfo {
  id: number;
  name: string;
  meaning: string;
  animal: string;
}

export interface KeywordInfo {
  id: number;
  word: string;
  emoji: string;
  verseHint: string;
}

export interface ScoringWeights {
  partnerMatch: number;
  partnerMission: number;
  ownMissionSuccess: number;
  otherMatch: number;
  letterSent: number;
  attendanceDay: number;
  caughtPenalty: number;
}

export const DEFAULT_MEMBERS: string[] = [
  '은정', '박원', '세희', '재환',
  '의현', '시현', '재원', '엘리',
  '은혁', '수아', '지영', '은채',
  '혜은', '현주', '숭주',
];

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  partnerMatch: 20,
  partnerMission: 0,
  ownMissionSuccess: 0,
  otherMatch: 10,
  letterSent: 0,
  attendanceDay: 0,
  caughtPenalty: -5,
};

export const KEYWORDS: KeywordInfo[] = [
  { id: 1, word: '별', emoji: '⭐', verseHint: '마태복음 2:2' },
  { id: 2, word: '빛', emoji: '✨', verseHint: '요한복음 8:12' },
  { id: 3, word: '소금', emoji: '🧂', verseHint: '마태복음 5:13' },
  { id: 4, word: '나무', emoji: '🌳', verseHint: '시편 1:3' },
  { id: 5, word: '물', emoji: '💧', verseHint: '요한복음 4:14' },
  { id: 6, word: '길', emoji: '🛤️', verseHint: '요한복음 14:6' },
  { id: 7, word: '문', emoji: '🚪', verseHint: '요한복음 10:9' },
  { id: 8, word: '열매', emoji: '🍎', verseHint: '갈라디아서 5:22' },
  { id: 9, word: '돌', emoji: '🪨', verseHint: '시편 118:22' },
];

export const CHARACTERS: CharacterInfo[] = [
  { id: 1, name: '루나', meaning: '달빛', animal: '토끼' },
  { id: 2, name: '피스', meaning: '평화', animal: '아기 양' },
  { id: 3, name: '럭키', meaning: '행운', animal: '펭귄' },
  { id: 4, name: '써니', meaning: '햇살', animal: '병아리' },
  { id: 5, name: '해피', meaning: '행복', animal: '흰 비숑' },
  { id: 6, name: '조이', meaning: '기쁨', animal: '다람쥐' },
  { id: 7, name: '호프', meaning: '소망', animal: '레서판다' },
  { id: 8, name: '노엘', meaning: '성탄', animal: '사슴' },
  { id: 9, name: '샤인', meaning: '빛남', animal: '북극곰' },
  { id: 10, name: '스텔라', meaning: '별빛', animal: '고양이' },
  { id: 11, name: '블리스', meaning: '축복', animal: '여우' },
  { id: 12, name: '메리', meaning: '즐거움', animal: '아기 판다' },
  { id: 13, name: '글로리', meaning: '영광', animal: '알파카' },
  { id: 14, name: '위시', meaning: '소원', animal: '고슴도치' },
  { id: 15, name: '트루', meaning: '진실', animal: '수달' },
  { id: 16, name: '버디', meaning: '단짝', animal: '너구리' },
  { id: 17, name: '스마일', meaning: '미소', animal: '햄스터' },
  { id: 18, name: '엔젤', meaning: '천사', animal: '코알라' },
];

export const MISSIONS: string[] = [
  '청년부원 3명에게 올해 가장 감사했던 일 물어보기',
  '청년부원 3명에게 좋아하는 찬양 물어보기',
  '청년부원 3명에게 내년 기도제목 물어보기',
  '서로 다른 3명에게 구체적인 칭찬하기',
  '청년부원 3명에게 버킷리스트나 이루고 싶은 꿈 물어보기',
  '청년부원 3명에게 좋아하는 성경 구절 물어보기',
  '청년부원 3명에게 크리스마스 추억 물어보기',
  '평소 연락하지 않던 청년 3명에게 안부 묻기',
  '청년부원 3명에게 응원 메시지 보내기',
  '청년부원 3명에게 요즘 가장 행복한 순간 물어보기',
  '청년부원 3명에게 찬양 추천해 주기',
  '청년부원 3명에게 감사 메시지 보내기',
  '청년부원 3명에게 좋아하는 성경 인물 물어보기',
  '청년부원 3명에게 내년에 이루고 싶은 목표 물어보기',
  '청년부원 3명에게 올해 받은 은혜 물어보기',
  '청년부원 3명에게 어울리는 성경 말씀 보내기',
  '청년부원 3명에게 스트레스 해소법 물어보기',
  '청년부원 3명에게 서로의 첫인상 물어보기',
];

export const LETTER_PAPERS = [
  { id: 2,  name: '빈티지 양피지', ratio: '400 / 569', pad: '36px 32px 34px 32px', toLeft: '0px',  featRight: '0px' },
  { id: 3,  name: '설경 수채화',   ratio: '402 / 562', pad: '26px 26px 142px 26px', toLeft: '0px',  featRight: '0px' },
  { id: 7,  name: '홀리 린넨',     ratio: '400 / 568', pad: '28px 26px 28px 28px', toLeft: '44px', featRight: '0px' },
  { id: 10, name: '하트 버터크림', ratio: '400 / 569', pad: '34px 32px 34px 32px', toLeft: '0px',  featRight: '0px' },
  { id: 12, name: '레드 리본',     ratio: '388 / 558', pad: '42px 36px 38px 36px', toLeft: '0px',  featRight: '0px' },
  { id: 15, name: '북유럽 사슴',   ratio: '381 / 558', pad: '28px 26px 96px 26px', toLeft: '0px',  featRight: '0px' },
  { id: 16, name: '솔방울 압화',   ratio: '387 / 558', pad: '44px 30px 44px 30px', toLeft: '0px',  featRight: '0px' },
  { id: 19, name: '포근 니트',     ratio: '392 / 558', pad: '26px 52px 26px 52px', toLeft: '0px',  featRight: '0px' },
];

export const LETTER_FONTS = [
  { id: 1, name: '나눔 펜글씨', css: "'Nanum Pen Script', cursive", bodySize: '23px', edgeSize: '28px', lineHeight: 34 },
  { id: 2, name: '나눔 붓글씨', css: "'Nanum Brush Script', cursive", bodySize: '24px', edgeSize: '29px', lineHeight: 35 },
  { id: 3, name: '개구 손글씨', css: "'Gaegu', cursive", bodySize: '19px', edgeSize: '24px', lineHeight: 31 },
  { id: 4, name: '하이멜로디', css: "'Hi Melody', cursive", bodySize: '21px', edgeSize: '26px', lineHeight: 33 },
  { id: 5, name: '싱글데이', css: "'Single Day', cursive", bodySize: '19px', edgeSize: '24px', lineHeight: 31 },
  { id: 6, name: '동글체', css: "'Dongle', sans-serif", bodySize: '24px', edgeSize: '29px', lineHeight: 34 },
  { id: 10, name: '고운바탕', css: "'Gowun Batang', serif", bodySize: '17px', edgeSize: '21px', lineHeight: 30 },
  { id: 11, name: '노토 세리프', css: "'Noto Serif KR', serif", bodySize: '16px', edgeSize: '20px', lineHeight: 29 },
];

export const SEAL_LABELS = [
  'NOEL', 'HOPE', 'JOY', 'PEACE', 'GRACE', 'LOVE', 'GLORIA', 'LIGHT',
  'HOLY NIGHT', 'CAROL', 'BLESSING', 'SILENT NIGHT', 'FAITH', 'MERRY', 'PRAISE', 'IMMANUEL',
];
