# Supabase 마이그레이션 완료

localStorage에서 Supabase로의 마이그레이션 구현이 완료되었습니다!

## 다음 단계

### 1. Supabase 프로젝트 생성

`SUPABASE.md` 파일을 참고하여 Supabase 프로젝트를 생성하세요.

1. [Supabase](https://supabase.com) 회원가입
2. 새 프로젝트 생성 (Seoul 리전 선택 권장)
3. 데이터베이스 비밀번호 설정 및 저장

### 2. 데이터베이스 테이블 생성

Supabase 대시보드에서:

1. 좌측 메뉴 **SQL Editor** 클릭
2. `SUPABASE.md` 파일의 SQL 코드를 순서대로 실행:
   - `users` 테이블 생성
   - `todos` 테이블 생성
   - 인덱스 생성

### 3. config.js 파일 생성

1. `config.example.js` 파일을 복사하여 `config.js` 생성:
   ```bash
   cp config.example.js config.js
   ```

2. `config.js` 파일을 열고 실제 값으로 수정:
   ```javascript
   const SUPABASE_CONFIG = {
     url: 'https://YOUR_PROJECT_ID.supabase.co',  // Supabase 프로젝트 URL
     anonKey: 'YOUR_ANON_KEY'  // anon public key
   };
   ```

3. Supabase 대시보드에서 API 키 확인:
   - 좌측 메뉴 **Settings** > **API**
   - **Project URL** 복사 → `url`에 붙여넣기
   - **anon public key** 복사 → `anonKey`에 붙여넣기

### 4. 앱 실행

`index.html` 파일을 브라우저에서 열기

## 구현된 기능

✅ **사용자 관리**
- 사용자 이름을 Supabase `users` 테이블에 저장
- localStorage의 기존 사용자 이름 자동 마이그레이션

✅ **할일 CRUD**
- 할일 추가, 수정, 삭제가 모두 Supabase와 동기화
- 우선순위별 정렬 및 카운트 표시

✅ **드래그 앤 드롭**
- 우선순위 간 이동
- 같은 우선순위 내 순서 변경
- Supabase에 즉시 저장

✅ **localStorage 마이그레이션**
- 앱 첫 실행 시 기존 localStorage 데이터를 Supabase로 자동 이전
- 마이그레이션 완료 후 localStorage 데이터 자동 삭제

✅ **로딩 & 에러 처리**
- 로딩 오버레이 표시
- 네트워크 오류 시 토스트 알림
- 낙관적 UI 업데이트 (즉시 반영, 백그라운드 동기화)

## 주요 변경사항

### 파일 변경
- `index.html` - Supabase JS CDN 추가, 로딩/토스트 UI 추가
- `app.js` - 모든 메서드를 async로 변경, Supabase API 호출 통합
- `style.css` - 로딩 오버레이 및 토스트 알림 스타일 추가

### 새로 생성된 파일
- `config.example.js` - 설정 파일 템플릿
- `.gitignore` - config.js 제외 (보안)
- `README_MIGRATION.md` - 이 파일

### 데이터 구조 변경
- Todo ID: `Date.now()` → Supabase `BIGSERIAL` (자동 증가)
- User 저장: localStorage 문자열 → Supabase UUID

## 테스트 체크리스트

- [ ] 이름 입력 및 저장
- [ ] 할일 추가 (높음/중간/낮음 우선순위)
- [ ] 할일 완료 체크
- [ ] 할일 삭제
- [ ] 같은 우선순위 내 드래그 앤 드롭
- [ ] 다른 우선순위로 드래그 앤 드롭
- [ ] 페이지 새로고침 후 데이터 유지 확인
- [ ] 여러 브라우저 탭에서 동일 데이터 로드 확인

## 문제 해결

### "SUPABASE_CONFIG is not defined" 오류
→ `config.js` 파일이 생성되지 않았거나 올바른 형식이 아닙니다.

### "relation 'users' does not exist" 오류
→ Supabase SQL Editor에서 테이블 생성 SQL을 실행하지 않았습니다.

### 네트워크 오류
→ `config.js`의 URL과 anon key가 올바른지 확인하세요.

### 데이터가 보이지 않음
→ Supabase 대시보드 → Table Editor에서 데이터가 실제로 저장되었는지 확인하세요.

## 향후 개선 가능 사항

- [ ] Supabase Realtime 구독 (여러 탭 간 실시간 동기화)
- [ ] Supabase Auth 통합 (이메일 로그인)
- [ ] 오프라인 모드 지원
- [ ] 파일 첨부 기능 (Supabase Storage)
- [ ] 할일 공유 기능 (RLS 정책 활용)
