# 🗼 송호고 도쿄 국제교류 2026 — 사진·소감 기록 앱

2026학년도 송호고등학교 세계시민 국제교류 프로젝트 · 2026 일본 도쿄 국제교류 체험학습 (12/7~12/10)

React(Vite) + Tailwind CSS v4 + Lucide-React + Supabase · GitHub Pages 무료 배포

## 1. Supabase 준비
1. https://supabase.com 에서 새 프로젝트 생성
2. **SQL Editor → New query** 에 `supabase/schema.sql` 전체를 붙여넣고 **Run**
   (테이블·보안 정책·함수·Storage 버킷 `trip-photos`(Public)까지 한 번에 생성, 여러 번 실행해도 안전)
3. **Project Settings → API** (또는 Connect 버튼)에서 `Project URL` 과 `anon public` 키 복사

## 2. 로컬 실행
```bash
cp .env.example .env    # 그리고 .env 에 URL / anon key 입력
npm install
npm run dev
```

## 3. GitHub Pages 배포
1. GitHub에 새 저장소를 만들고 이 폴더를 `main` 브랜치로 push (`.env`는 자동 제외됨)
2. 저장소 **Settings → Secrets and variables → Actions → New repository secret**
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
3. **Settings → Pages → Build and deployment → Source: GitHub Actions**
4. push 할 때마다 자동 배포 → `https://<아이디>.github.io/<저장소명>/`

## 4. 교사 비밀번호 변경 (기본값 0000 — 꼭 바꾸세요)
SQL Editor에서:
```sql
update public.app_settings set value = extensions.crypt('새비밀번호', extensions.gen_salt('bf')) where key = 'teacher_pw_hash';
```

## 구조
| 파일 | 역할 |
|---|---|
| `src/data/schedule.js` | 프로젝트명·일정 7개·학생 수 |
| `src/lib/compressImage.js` | Canvas 압축 (가로 ≤1080px, ≤200KB, JPEG 품질 이진 탐색) |
| `src/lib/api.js` | Supabase 조회·업로드·RPC |
| `src/components/PostFormModal.jsx` | 글쓰기/수정 (사진 필수, 중복 학번 안내) |
| `src/components/TeacherMode.jsx` | 교사 모아보기·강제 삭제·인쇄 |
| `src/index.css` | `@media print` A4 인쇄 스타일 |
| `supabase/schema.sql` | DB·Storage 설정 SQL |

## 보안 메모
- 학생 비밀번호·교사 비밀번호는 bcrypt 해시로 저장되며, 외부(anon)에서는 읽을 수 없습니다.
- 글 작성·수정·삭제는 비밀번호를 확인하는 DB 함수로만 가능합니다.
- 삭제/사진 교체 시 이전 사진 파일은 Storage에 남습니다(장당 ≤200KB라 용량 영향 미미). 필요하면 대시보드 Storage에서 정리하세요.
