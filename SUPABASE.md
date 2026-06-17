# Supabase 마이그레이션 가이드

이 문서는 TODO 앱의 데이터 저장소를 localStorage에서 Supabase로 마이그레이션하는 방법을 안내합니다.

## 1. Supabase 프로젝트 설정

### 1.1 회원가입 및 프로젝트 생성

1. [Supabase](https://supabase.com) 접속
2. "Start your project" 클릭하여 회원가입 (GitHub 계정으로 간편 가입 가능)
3. 새 Organization 생성 (무료 플랜 선택)
4. "New Project" 클릭:
   - **Name**: `todo-app` (또는 원하는 이름)
   - **Database Password**: 안전한 비밀번호 생성 (반드시 저장해둘 것)
   - **Region**: `Northeast Asia (Seoul)` 선택 (한국에서 가장 빠름)
   - **Pricing Plan**: Free (무료 플랜으로 충분)

5. 프로젝트 생성 완료까지 1-2분 대기

### 1.2 API 키 확인

프로젝트 생성 후:
1. 좌측 메뉴에서 **Settings** > **API** 이동
2. 다음 값들을 복사하여 보관:
   - **Project URL**: `https://xxxxxxxxxxxxx.supabase.co`
   - **anon public key**: `eyJhbGc...` (긴 JWT 토큰)

## 2. 데이터베이스 테이블 설계

### 2.1 테이블 구조

#### `users` 테이블
사용자 정보 저장

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | UUID | 사용자 고유 ID (자동 생성) |
| name | TEXT | 사용자 이름 |
| created_at | TIMESTAMP | 생성 시각 |

#### `todos` 테이블
할일 항목 저장

```sql
CREATE TABLE todos (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
  completed BOOLEAN DEFAULT FALSE,
  "order" INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 인덱스 생성 (성능 최적화)
CREATE INDEX idx_todos_user_priority ON todos(user_id, priority, "order");
CREATE INDEX idx_todos_user_created ON todos(user_id, created_at DESC);
```

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGSERIAL | 할일 고유 ID (자동 증가) |
| user_id | UUID | 소유자 사용자 ID (외래키) |
| text | TEXT | 할일 내용 |
| priority | TEXT | 우선순위 (high/medium/low) |
| completed | BOOLEAN | 완료 여부 |
| order | INTEGER | 우선순위 내 정렬 순서 |
| created_at | TIMESTAMP | 생성 시각 |
| updated_at | TIMESTAMP | 수정 시각 |

### 2.2 테이블 생성 방법

Supabase 대시보드에서:
1. 좌측 메뉴 **SQL Editor** 클릭
2. "New query" 클릭
3. 위의 SQL 코드를 순서대로 복사하여 실행:
   - 먼저 `users` 테이블 생성
   - 그 다음 `todos` 테이블과 인덱스 생성
4. 각 쿼리 실행 후 "Run" 버튼 클릭

### 2.3 Row Level Security (RLS) 설정

보안을 위해 RLS 활성화 (선택사항, 인증 추가 시 필요):

```sql
-- RLS 활성화
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE todos ENABLE ROW LEVEL SECURITY;

-- 정책 예시 (현재는 모든 사용자가 모든 데이터 접근 가능)
CREATE POLICY "Enable all access for now" ON users FOR ALL USING (true);
CREATE POLICY "Enable all access for now" ON todos FOR ALL USING (true);
```

**참고**: 현재 앱은 단일 사용자용이므로 RLS는 나중에 다중 사용자 인증을 추가할 때 강화할 수 있습니다.

## 3. 클라이언트 설정

### 3.1 Supabase JS 라이브러리 추가

`index.html`의 `<head>` 섹션에 추가:

```html
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
```

### 3.2 환경 변수 설정

보안을 위해 API 키를 별도 파일로 관리:

**`config.js` 파일 생성** (`.gitignore`에 추가 필요):

```javascript
const SUPABASE_CONFIG = {
  url: 'https://YOUR_PROJECT_ID.supabase.co',
  anonKey: 'YOUR_ANON_KEY'
};
```

**`.gitignore`에 추가**:
```
config.js
```

**`config.example.js` 생성** (템플릿용):
```javascript
const SUPABASE_CONFIG = {
  url: 'YOUR_SUPABASE_URL',
  anonKey: 'YOUR_SUPABASE_ANON_KEY'
};
```

## 4. 데이터 모델 변경사항

### 4.1 localStorage vs Supabase 비교

| 항목 | localStorage | Supabase |
|------|-------------|----------|
| todo.id | `Date.now()` (timestamp) | `BIGSERIAL` (자동 증가 정수) |
| 사용자 저장 | 단순 문자열 | `users` 테이블에 레코드 |
| 동기화 | 즉시 | 비동기 (async/await) |
| 관계 | 없음 | `user_id` 외래키 |

### 4.2 마이그레이션 시 주의사항

1. **모든 데이터베이스 작업은 비동기**:
   ```javascript
   // Before
   this.saveTodos();
   
   // After
   await this.saveTodos();
   ```

2. **사용자 ID 관리**:
   - 앱 시작 시 사용자 레코드 확인 또는 생성
   - 모든 todo에 `user_id` 연결

3. **에러 처리**:
   - 네트워크 실패 대비
   - 오프라인 모드 고려 (선택사항)

## 5. 구현 순서 (권장)

1. **Phase 1**: Supabase 클라이언트 초기화
   - `config.js` 생성
   - Supabase 클라이언트 인스턴스 생성

2. **Phase 2**: 사용자 관리 마이그레이션
   - `loadUserName()` → Supabase에서 user 조회
   - `saveUserName()` → Supabase에 user 생성/수정

3. **Phase 3**: Todo CRUD 마이그레이션
   - `loadTodos()` → `SELECT * FROM todos`
   - `saveTodos()` → `INSERT/UPDATE/DELETE`
   - 각 메서드를 async/await로 변경

4. **Phase 4**: 드래그 앤 드롭 통합
   - order 필드 업데이트를 Supabase에 반영

5. **Phase 5**: 테스트 및 최적화
   - localStorage 백업/복원 기능
   - 낙관적 UI 업데이트 (로딩 없이 즉시 반영)

## 6. 비용 및 제한사항

### Free Tier 제한
- **Database**: 500MB
- **API Requests**: 무제한
- **Bandwidth**: 5GB/월
- **Rows**: 무제한

개인 TODO 앱으로는 충분한 스펙입니다.

## 7. 로컬 개발 팁

### 7.1 개발 중 데이터 확인
Supabase 대시보드 > Table Editor에서 실시간으로 데이터 확인 가능

### 7.2 SQL 디버깅
SQL Editor에서 직접 쿼리 실행하여 테스트 가능:
```sql
SELECT * FROM todos WHERE user_id = '...';
```

### 7.3 브라우저 개발자 도구
Network 탭에서 Supabase API 호출 확인 가능

## 8. 다음 단계 (선택사항)

마이그레이션 완료 후 추가 기능:

1. **실시간 동기화**: Supabase Realtime으로 여러 탭 간 자동 동기화
2. **인증 추가**: Supabase Auth로 이메일 로그인 구현
3. **파일 첨부**: Supabase Storage로 이미지 첨부 기능
4. **공유 기능**: RLS 정책으로 특정 사용자와 todo 공유

## 참고 자료

- [Supabase 공식 문서](https://supabase.com/docs)
- [Supabase JS 클라이언트](https://supabase.com/docs/reference/javascript/introduction)
- [PostgreSQL 데이터 타입](https://www.postgresql.org/docs/current/datatype.html)
