# GitHub Pages 배포 가이드

이 문서는 TODO 앱을 GitHub Pages로 배포하는 전체 과정을 안내합니다.

## ⚠️ 중요 보안 경고

**config.js 파일에는 Supabase anon key가 포함되어 있습니다.**

- Supabase의 **anon key**는 브라우저에서 사용하도록 설계된 **public key**입니다
- Row Level Security (RLS)를 통해 데이터 접근을 제어합니다
- GitHub Pages는 정적 사이트이므로 config.js를 public으로 배포해야 합니다
- **민감한 데이터는 절대 anon key로 접근 가능하게 하지 마세요**
- Supabase 대시보드에서 RLS 정책을 반드시 설정하세요

## 배포 단계

### 1. GitHub에서 새 저장소 생성

1. https://github.com 접속 및 로그인
2. 우측 상단 **+** 버튼 → **New repository** 클릭
3. 저장소 설정:
   - **Owner**: cdh5318
   - **Repository name**: `todo-app`
   - **Public** 선택 (GitHub Pages는 Public repo 필요, 또는 Pro 플랜)
   - **Initialize this repository with** 항목은 모두 체크 해제
4. **Create repository** 클릭

### 2. 로컬 저장소 초기화 및 파일 준비

현재 위치: `/home/dong/work/kosa-vibecoding-2026-3rd/src/exercise/cdh5318/day02/todo`

#### 2.1 Git 초기화

```bash
cd /home/dong/work/kosa-vibecoding-2026-3rd/src/exercise/cdh5318/day02/todo
git init
```

#### 2.2 config.js를 커밋에 포함시키기

**중요**: GitHub Pages는 정적 사이트 호스팅이므로 config.js가 필요합니다.

**옵션 1: .gitignore 수정 (권장)**

```bash
# .gitignore에서 config.js 제거
echo "# config.js is included for GitHub Pages deployment" >> .gitignore
sed -i '/^config\.js$/d' .gitignore
```

**옵션 2: 수동으로 .gitignore 수정**

`.gitignore` 파일을 열고 `config.js` 라인을 삭제하거나 주석 처리:

```
# config.js  <- 이렇게 주석 처리하거나 삭제
```

#### 2.3 README 파일 생성 (선택사항)

```bash
cat > README.md << 'EOF'
# Todo App

Material Design 기반의 할일 관리 앱입니다.

## Features

- ✅ 우선순위별 할일 관리 (높음/중간/낮음)
- ✅ 드래그 앤 드롭으로 순서 변경
- ✅ Supabase 클라우드 데이터베이스 연동
- ✅ 반응형 디자인 (모바일/태블릿/데스크톱)

## Demo

[https://cdh5318.github.io/todo-app/](https://cdh5318.github.io/todo-app/)

## Tech Stack

- HTML5, CSS3, JavaScript (Vanilla)
- Supabase (Database & Backend)
- Material Design Icons

## Setup

자세한 설정 방법은 `SUPABASE.md` 참고
EOF
```

### 3. Git 커밋 및 푸시

#### 3.1 파일 추가 및 커밋

```bash
cd /home/dong/work/kosa-vibecoding-2026-3rd/src/exercise/cdh5318/day02/todo

# 모든 파일 추가
git add .

# 커밋
git commit -m "Initial commit: Todo app with Supabase integration"
```

#### 3.2 원격 저장소 연결 및 푸시

```bash
# 원격 저장소 추가
git remote add origin https://github.com/cdh5318/todo-app.git

# 기본 브랜치 이름 확인 및 설정
git branch -M main

# GitHub에 푸시
git push -u origin main
```

**인증 방법**:
- **Personal Access Token** 사용 (권장):
  1. GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
  2. "Generate new token" → repo 권한 선택
  3. 생성된 토큰 복사
  4. push 시 비밀번호 입력란에 토큰 붙여넣기

- 또는 **SSH 키** 사용 (이미 설정되어 있는 경우)

### 4. GitHub Pages 활성화

#### 4.1 저장소 설정 페이지 접속

1. https://github.com/cdh5318/todo-app 접속
2. 상단 **Settings** 탭 클릭
3. 좌측 메뉴에서 **Pages** 클릭

#### 4.2 Pages 설정

**Source** 섹션에서:
- **Branch**: `main` 선택
- **Folder**: `/ (root)` 선택
- **Save** 클릭

#### 4.3 배포 대기

- 배포에는 1-5분 정도 소요됩니다
- 페이지 상단에 배포 URL이 표시됩니다:
  ```
  Your site is live at https://cdh5318.github.io/todo-app/
  ```

### 5. 배포 확인

#### 5.1 웹사이트 접속

브라우저에서 https://cdh5318.github.io/todo-app/ 접속

#### 5.2 기능 테스트

- [ ] 페이지 로딩 확인
- [ ] 이름 입력 및 저장
- [ ] 할일 추가
- [ ] 할일 완료 체크
- [ ] 드래그 앤 드롭
- [ ] 페이지 새로고침 후 데이터 유지

#### 5.3 브라우저 개발자 도구로 확인

F12 → **Console** 탭:
- 에러 메시지가 없어야 함
- Supabase 연결 확인

F12 → **Network** 탭:
- `supabase.co` 도메인으로 요청이 성공해야 함 (200 OK)

## 배포 후 관리

### 코드 업데이트 시

```bash
cd /home/dong/work/kosa-vibecoding-2026-3rd/src/exercise/cdh5318/day02/todo

# 변경사항 커밋
git add .
git commit -m "Update: 변경 내용 설명"
git push origin main

# 1-5분 후 자동 배포됨
```

### 배포 상태 확인

1. GitHub 저장소 페이지 → **Actions** 탭
2. 최근 워크플로우 실행 내역 확인
3. 초록색 체크 표시 = 배포 성공

### Supabase RLS 정책 설정 (보안)

config.js가 public이므로 반드시 RLS로 데이터 접근을 제한하세요:

```sql
-- Supabase SQL Editor에서 실행

-- 모든 사용자가 자신의 데이터만 볼 수 있도록 설정
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE todos ENABLE ROW LEVEL SECURITY;

-- 정책 예시: 임시로 모든 접근 허용 (나중에 인증 추가 시 수정)
CREATE POLICY "Allow all access temporarily" ON users FOR ALL USING (true);
CREATE POLICY "Allow all access temporarily" ON todos FOR ALL USING (true);
```

**나중에 인증 기능 추가 시** 더 엄격한 정책으로 변경하세요.

## 문제 해결

### 404 오류

- **원인**: GitHub Pages가 아직 배포 중이거나 설정이 잘못됨
- **해결**: Settings → Pages에서 브랜치가 `main`으로 설정되어 있는지 확인

### SUPABASE_CONFIG is not defined 오류

- **원인**: config.js가 푸시되지 않음
- **해결**: 
  1. `.gitignore`에서 `config.js` 제거
  2. `git add config.js`
  3. `git commit -m "Add config.js for deployment"`
  4. `git push origin main`

### 데이터가 로드되지 않음

- **원인**: Supabase 테이블이 생성되지 않았거나 RLS 정책 문제
- **해결**:
  1. Supabase 대시보드 → Table Editor에서 테이블 확인
  2. `SUPABASE.md`의 SQL 실행
  3. RLS 정책 확인

### CORS 오류

- **원인**: Supabase 설정 문제 (매우 드뭄)
- **해결**: Supabase는 기본적으로 CORS를 허용하므로 발생하지 않음. 발생 시 Supabase 지원팀 문의

## 사용자 정의 도메인 (선택사항)

GitHub Pages는 사용자 정의 도메인을 지원합니다:

1. 도메인 구매 (예: `todo.yourdomain.com`)
2. DNS 설정:
   ```
   CNAME todo cdh5318.github.io
   ```
3. GitHub 저장소 Settings → Pages → Custom domain 입력
4. **Enforce HTTPS** 체크

## 참고 자료

- [GitHub Pages 공식 문서](https://docs.github.com/en/pages)
- [Supabase RLS 가이드](https://supabase.com/docs/guides/auth/row-level-security)
- 앱 문서: `CLAUDE.md`, `SUPABASE.md`, `README_MIGRATION.md`
