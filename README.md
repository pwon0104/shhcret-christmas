# 쉿크릿 크리스마스 (Shh-cret Christmas)

교회 청년부 크리스마스 시크릿 짝꿍(마니또) 웹사이트입니다.  
**Vercel + Supabase** 무료 플랜으로 컴퓨터를 꺼둬도 24시간 접속 가능한 공유 링크(`https://...vercel.app`)를 만들 수 있습니다.

---

## 무료 인터넷 링크 만들기 (3단계)

### 1단계: 무료 DB 만들기 (Supabase)
1. [Supabase](https://supabase.com/)에 접속해 무료 계정으로 로그인한 뒤 **New project**를 만듭니다.
2. 왼쪽 메뉴에서 **SQL Editor** → **New query**를 누릅니다.
3. 이 폴더 안의 `supabase_schema.sql` 파일 내용을 전부 복사해 붙여넣고 **Run**을 누릅니다.
4. 왼쪽 하단 **Project Settings (톱니바퀴)** → **API**에서 아래 두 값을 복사해 둡니다.
   - `Project URL` (예: `https://xxxxx.supabase.co`)
   - `service_role` 키 (`secret` 표시된 키)

### 2단계: 무료 웹사이트 올리기 (Vercel)
1. 이 폴더를 본인 GitHub 저장소에 올립니다.
2. [Vercel](https://vercel.com/)에 로그인 → **Add New Project** → 방금 올린 저장소를 선택합니다.
3. **Environment Variables**에 아래 값을 입력하고 **Deploy**를 누릅니다.
   - `SUPABASE_URL`: 1단계에서 복사한 Project URL
   - `SUPABASE_SERVICE_ROLE_KEY`: 1단계에서 복사한 `service_role` 키
   - `SESSION_SECRET`: 아무 긴 영문/숫자 문자열 (예: `shhcret-christmas-2026-key`)
   - *(선택)* `ADMIN_NAME` (기본값: `관리자`), `ADMIN_PIN` (기본값: `7777`)

### 3단계: 카톡방에 링크 공유
배포가 끝나면 생성되는 주소(`https://...vercel.app`)를 복사해서 청년부 단톡방에 공유하시면 됩니다!

---

## 기본 관리자 로그인
- 이름: `관리자`
- 비밀번호: `7777`
- 초기 16명 명단은 첫 접속 시 자동 등록되며, 관리자 모드에서 추가/삭제 및 PIN 초기화가 가능합니다.
