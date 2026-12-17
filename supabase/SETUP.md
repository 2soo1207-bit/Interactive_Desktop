# MEMO 공개 방명록 연결

기존 MEMO 창을 그대로 사용합니다. 실제 Supabase 프로젝트에 대한 연결 확인은 아래 설정 후 진행합니다.

## 1. 프로젝트 연결 값

Supabase Dashboard에서 생성한 프로젝트를 선택한 뒤 상단 Connect를 엽니다. Project URL과 Publishable Key를 복사합니다. 키 목록은 Settings → API Keys에서도 확인할 수 있습니다.

- Project URL에는 해당 프로젝트의 HTTPS URL을 입력합니다.
- Publishable Key에는 `sb_publishable_`로 시작하는 값을 입력합니다.
- `service_role`, `sb_secret_` 키는 입력하지 마세요.

Publishable Key는 브라우저에 공개되는 용도입니다. Vite의 `VITE_` 환경변수는 빌드된 JavaScript에 포함되므로 데이터 접근은 RLS로 제한합니다.

공식 안내 https://supabase.com/docs/guides/getting-started/api-keys

## 2. 테이블과 권한

Supabase 프로젝트의 SQL Editor → New query에서 같은 폴더의 `guestbook.sql` 내용을 모두 붙여넣고 Run을 누릅니다.

테이블은 `public.guestbook_entries`이며 다음 열을 사용합니다.

| 열 | 형식 | 역할 |
| --- | --- | --- |
| id | uuid | 재시도 시 중복을 막는 등록 ID |
| nickname | text | 공백만 있는 값 금지, 최대 24자 |
| message | text | 공백만 있는 값 금지, 최대 1000자 |
| created_at | timestamptz | DB에서 생성한 등록 시각 |

SQL은 테이블과 인덱스가 이미 있으면 유지하고, 이 프로젝트의 두 정책을 다시 설정합니다. RLS를 활성화하며 anon/authenticated에 조회와 id·nickname·message 입력 권한을 부여합니다. 수정·삭제 및 임의 등록 시각 입력 권한은 부여하지 않습니다. 기존 프로젝트에서 별도로 만든 정책이 있다면 Table Editor의 RLS 정책 목록도 확인하세요.

Realtime publication에 이 테이블을 등록하는 구문도 포함되어 있습니다. Realtime 설정에서 `supabase_realtime` publication의 대상에 `guestbook_entries`가 포함되는지 확인합니다.

공식 안내 https://supabase.com/docs/guides/realtime/postgres-changes

## 3. 로컬 환경변수

프로젝트 최상위에 `.env.local`을 만들고 다음 두 값에 직접 복사한 값을 입력합니다.

```dotenv
VITE_SUPABASE_URL=여기에_실제_Project_URL
VITE_SUPABASE_PUBLISHABLE_KEY=여기에_실제_Publishable_Key
```

`.env.local`은 기존 Git 제외 규칙에 포함되어 있습니다. 개발 서버가 실행 중이면 종료 후 다시 실행해야 값이 반영됩니다. 기존 HTTPS 인증서 설정을 사용해 `npm run dev`로 확인할 수 있습니다. 배포 빌드는 `npm run build`입니다.

두 값이 없거나 키 형식이 틀리면 MEMO에 연결 설정 안내가 표시됩니다. 이 상태에서는 작성 버튼이 비활성화됩니다.

## 4. GitHub Pages

저장소 Settings → Secrets and variables → Actions → Variables → New repository variable에서 아래 두 Repository variable을 등록합니다.

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

이름을 정확히 입력하고 각 값에 실제 프로젝트 값을 붙여넣습니다. 같은 이름의 Repository secrets에 저장한 값도 지원합니다. Variables와 Secrets에 모두 있으면 Variables가 우선합니다. 둘 다 비어 있으면 사용자가 제공한 프로젝트 URL과 공개 Publishable Key를 workflow의 기본 환경변수 값으로 사용합니다. 이 두 값은 공개용이며 workflow에 포함됩니다. 현재 배포 파일은 `.github/workflows/pages.yml`입니다. 기존 배포 workflow에는 다음 환경변수가 이미 연결되어 있습니다.

```yaml
- run: npm run build:pages
  env:
    VITE_SUPABASE_URL: ${{ vars.VITE_SUPABASE_URL || secrets.VITE_SUPABASE_URL }}
    VITE_SUPABASE_PUBLISHABLE_KEY: ${{ vars.VITE_SUPABASE_PUBLISHABLE_KEY || secrets.VITE_SUPABASE_PUBLISHABLE_KEY }}
```

기존 단계의 다른 환경변수도 함께 유지합니다. Settings → Pages → Source는 GitHub Actions로 선택합니다. 코드 변경을 main에 push하거나 Actions에서 Deploy to GitHub Pages → Run workflow를 실행합니다.

환경변수 변경 후에는 새 빌드와 배포가 필요합니다. Pages에는 별도 서버 설정이 필요 없습니다. 공개 조회·작성 방식이라 Supabase Auth의 Redirect URL 등록도 필요하지 않습니다.

## 5. 실제 연결 검증

1. 배포 완료 후 MEMO를 열어 메시지 목록 조회와 공개 방명록 표시를 확인합니다.
2. 닉네임과 구분 가능한 테스트 문구를 한 번 등록합니다. 저장 상태와 성공 안내, 목록 최상단 표시를 확인합니다.
3. Supabase Table Editor에서 같은 id·nickname·message 행이 한 개 생성되었는지 확인합니다.
4. 다른 브라우저 또는 다른 기기에서 MEMO를 열어 같은 글이 보이는지 확인합니다.
5. 두 기기의 MEMO를 동시에 열고 한쪽에서 새 글을 등록합니다. 다른 쪽에 새로고침 없이 나타나는지 확인합니다.
6. 페이지 재접속과 MEMO 닫기·재실행 후 목록이 유지되는지 확인합니다.
7. 개발자 도구에서 WebSocket 연결만 차단하고 HTTP를 유지한 상태로 조회·등록을 확인합니다. 실시간 연결 재시도 안내와 30초 주기 조회가 작동합니다.
8. 네트워크를 끊은 뒤 작성하면 오류가 표시되고 입력 내용이 유지되는지 확인합니다. 복구 후 같은 글을 재시도해 중복 없이 저장되는지 확인합니다.

등록 UUID는 재시도 동안 유지됩니다. 중복 ID 응답이나 응답 유실 시 DB에서 같은 ID를 조회해 내용을 확인합니다. 다른 글의 등록까지 막는 전역 중복 제한은 적용하지 않습니다.

오류가 나면 URL과 키가 같은 프로젝트에 속하는지, SQL을 실행했는지, GitHub 변수를 등록한 뒤 다시 배포했는지 확인합니다. Realtime만 실패하면 publication과 WebSocket 접근을 확인합니다.

## 6. 기존 브라우저 데이터 옮기기

현재 소스의 기존 로컬 저장소는 IndexedDB의 `3ce-guestbook` 데이터베이스 안 `entries`입니다. 데이터는 자동 삭제하거나 공개 업로드하지 않습니다. 예전 localStorage 데이터가 별도로 남아 있다면 개발자 도구 Application → Local Storage에서도 확인하세요.

기록이 있는 기존 사이트 주소에서 MEMO를 연 뒤 개발자 도구 Console의 실행 컨텍스트를 MEMO iframe으로 선택하고 아래 코드를 실행하면 CSV 백업이 다운로드됩니다. 사이트 주소·프로토콜·포트가 다르면 브라우저 저장소도 달라집니다.

```javascript
const request = indexedDB.open('3ce-guestbook');
request.onupgradeneeded = () => request.transaction.abort();
request.onerror = () => console.log('이 주소에는 기존 방명록 DB가 없습니다.');
request.onsuccess = () => {
  const db = request.result;
  if (!db.objectStoreNames.contains('entries')) { db.close(); return; }
  const tx = db.transaction('entries', 'readonly');
  const read = tx.objectStore('entries').getAll();
  read.onsuccess = () => {
    const quote = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    const rows = read.result.map(row =>
      [row.id, row.nickname, row.message, row.createdAt].map(quote).join(','));
    const csv = ['id,nickname,message,created_at', ...rows].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url; link.download = 'guestbook-backup.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  tx.oncomplete = () => db.close();
};
```

CSV 내용을 먼저 확인하여 공개할 메시지와 테스트 데이터를 구분합니다. 본인이 공개 이전을 허용한 행만 남긴 후 Supabase Table Editor → guestbook_entries → Insert → Import data from CSV로 가져옵니다. id와 created_at도 함께 매핑합니다. 이미 동일 ID가 있는 행은 제외하여 다시 가져옵니다. 브라우저에 저장된 원본은 그대로 남습니다.

## 7. 공개 등록의 스팸 대책

RLS와 길이 제한은 허용된 작업과 입력 형식을 제한합니다. 공개 키로 누구나 INSERT할 수 있는 구조라 대량 등록 자체를 차단하지는 못합니다. 현재 이중 클릭 차단, 입력값 검증, 서버 제약조건, 재시도 UUID 중복 방지, textContent 기반 안전한 출력이 적용되어 있습니다.

행사 공개 전에는 Supabase 사용량·등록 건수를 모니터링하고 관리자가 테스트·스팸 데이터를 검토할 운영 기준을 준비하세요. 지속적인 스팸이 발생하면 Supabase Edge Function에서 CAPTCHA 검증과 서버 측 등록 빈도 제한을 수행하도록 확장할 수 있습니다. 이 경우 직접 INSERT 권한을 회수하고 검증된 경로로만 작성하도록 정책도 함께 변경해야 합니다. 브라우저 타이머만으로 방문자별 대량 등록을 막을 수는 없습니다.
