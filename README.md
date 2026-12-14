# FairMate
> 답을 대신 쓰는 AI가 아닌, 스스로 답을 찾게 하는 AI.

2026 울산 AI 해커톤 · 교육공동체 신뢰 회복 / 공정성과 투명성으로 믿음을 주는 학교.

## 현재 상태
Next.js 실행·프로덕션 빌드·PDF 처리·출처 검증·정책 흐름 테스트 완료.
**Gemini API 키 미제공으로 실제 임베딩/생성 호출 및 AI 품질의 종단간 검증은 미완료입니다.** 모의 AI를 서비스에 연결하지 않았습니다.

## 실행 (Node.js 22.13 이상 권장, 검증 환경 24.22.1)
프로젝트 폴더에서:
```powershell
npm ci
Copy-Item .env.example .env.local
# .env.local의 GEMINI_API_KEY에 본인의 키 입력
npm run dev
```
http://127.0.0.1:3000 을 엽니다. 키 변경 후 서버를 재시작합니다.
키는 서버 전용이며 NEXT_PUBLIC_ 접두사를 사용하지 않습니다. .env.local은 버전 관리/배포 압축에 포함하지 않습니다.
```powershell
npm test
npm run typecheck
npm run build
npm start
```
Windows 제한 환경에서 Turbopack의 junction 생성이 차단되어 dev/build에 --webpack을 사용합니다.

## 구현 기능
- 파일 선택·드래그 앤 드롭 PDF 업로드. 4MB, 80페이지, 160청크/문서, 8문서 제한.
- PDF.js 실제 텍스트 추출 및 1부터 시작하는 **물리적 PDF 페이지** 보존. 원문에 인쇄된 페이지와 다를 수 있습니다.
- 약 1,000자 청크, 160자 겹침, 문장/줄 경계 우선.
- Gemini Embedding 768차원 문서 벡터 저장, 질문 벡터와 코사인 유사도 검색. 최소 0.32, 상위 6개.
- Gemini 요청 유형 분류 → 정책 적용 → 코칭 → 대필·근거 검증 → 필요 시 재생성 및 재검증.
- 최근 서버 대화 16메시지를 분류·응답·검증에 전달. 저장은 최근 20메시지.
- 출처 id를 실제 검색 청크와 매칭. 인용문이 원문 부분 문자열인지 검사. 문서명·페이지는 서버 메타데이터로 교체.
- 근거 검증 실패 시 조건 단정을 제거하고 확인 요청으로 전환.
- XAI 패널: 실제 원문/페이지/해석, 요청 유형, 정책, 제한 이유, 대안, 불확실성. 내부 사고과정 추출을 주장하지 않음.
- 도움 수준 3단계, 평가계획서 8항목 검색·해설 및 출처가 있는 항목의 준비 체크리스트.
- 문서 삭제, 익명 HttpOnly 쿠키별 로컬 저장 공간, 오류·로딩·빈 상태, 한국어 반응형 화면.

## 구조와 팀 역할
- src/app/page.tsx: 대시보드·채팅·분석 UI 상태와 인터랙션 (프론트엔드 담당)
- src/components/Evidence.tsx: 공유 근거 패널
- src/app/globals.css: 디자인·반응형
- src/app/api/: documents / chat / analyze JSON API
- src/lib/pdf.ts, rag.ts: 문서 파싱·청크·검색·인용 검증 (RAG 담당)
- src/lib/ai.ts: Gemini 어댑터·분류·생성·검증·평가계획서 해설 (AI 정책 담당)
- src/lib/store.ts, http.ts: 세션 저장·동시 요청 잠금·오류 처리
- tests/: 실제 PDF 테스트, 순수 함수 및 모의 모델 기반 정책 분기 테스트
- scripts/test-http.ts: 키 미설정 로컬 서버 오류 경로 통합 검사

## API
| 메서드/경로 | 요청 | 응답 |
|---|---|---|
| GET /api/documents | 세션 쿠키 | documents, configured |
| POST /api/documents | multipart file | id, pages, chunks |
| DELETE /api/documents?id=... | 문서 id | ok |
| POST /api/chat | question, documentIds[], level(1~3) | text, sources[], classification, restricted, reason, uncertainty, policy, alternatives |
| POST /api/analyze | documentId | items[], checklist[] |

실패 응답은 {error:string}. 문서와 벡터 전체는 클라이언트에 전송하지 않습니다.
PDF 전체를 생성 모델에 한 번에 전달하지 않습니다. 업로드 시 각 청크를 임베딩 API로 전송하고, 질문 시 검색한 청크만 생성 API에 제공합니다.

## 환경변수
- GEMINI_API_KEY: 필수, Google AI Studio에서 발급.
- GEMINI_MODEL: 기본 gemini-2.5-flash. 계정에서 사용 가능한 모델로 변경 가능.
- GEMINI_EMBEDDING_MODEL: 기본 gemini-embedding-001. 변경 시 기존 문서를 삭제하고 재업로드.
- FAIRMATE_DATA_DIR: 선택, 로컬 영구 저장 폴더. 기본 .data.

PDF 텍스트와 질문/최근 대화가 Google Gemini에 전송됩니다. 학생 개인정보가 포함되지 않은 문서로 먼저 시연하세요.
원본 PDF 파일은 보존하지 않고 추출 텍스트·벡터를 저장합니다. 문서 삭제 시 대화 기록도 초기화합니다. 체크리스트 체크 상태와 UI 대화 목록은 새로고침 시 초기화됩니다.

## Vercel 호환 및 배포
Next.js Node.js Route Handlers이며 일반 Next.js 프로젝트로 import할 수 있습니다. 환경변수 설정, Build Command npm run build.
**현재 파일 저장 어댑터로는 Vercel에서 신뢰 가능한 다중 사용자 운영을 보장하지 않습니다.** Vercel에서는 /tmp/fairmate를 사용하므로 cold start·다중 인스턴스·재배포 시 문서가 사라지거나 인스턴스 간 불일치할 수 있습니다.
해커톤은 로컬 단일 서버로 시연하는 것을 권장합니다. 공개 배포 전 store.ts를 영구 DB/객체 저장소로 교체하고 인증·요청 제한·용량 관리·보존 기간을 추가하세요.
maxDuration=300은 플랫폼 요금제 상한에 따릅니다. 긴 PDF/8항목 분석은 시간초과 가능성이 있습니다.
이 작업에서는 외부 배포를 실행하지 않았습니다.

## 알려진 한계
- OCR, 게시판, Firebase, 교사 계정/문서 승인(P2)은 미구현.
- 복잡한 표·다단 편집은 PDF 텍스트 읽기 순서가 달라질 수 있음.
- 의미 검색 임계값은 휴리스틱. 실제 한국어 평가계획서 데이터로 정밀도/재현율 조정 필요.
- 인용 문자열 검증은 원문 존재를 검증하지만 답변 해석의 정확성을 수학적으로 보장하지 않음. 추가 Gemini 검증 역시 오류 가능.
- 대필 탐지 및 분할 요청 탐지는 완벽하지 않음. 새 세션·장기 대화 우회 가능.
- 평가계획서 분석은 항목별 상위 5청크 검색이므로 매우 긴 문서의 조건을 놓칠 수 있음.
- 로그인 계정/암호화 저장/다중 인스턴스 잠금/남용 방지 미구현. 익명 쿠키는 계정 인증이 아님.
- 키가 없으면 실제 임베딩·문서 등록 완료·생성은 불가능하며 안내 오류를 반환.
- 최신 npm 안정 버전 조회 후 설치하고 package-lock.json에 고정.

## 검증 문서와 발표
TEST-RESULTS.md와 DEMO.md를 참고하세요.

## 공식 참고자료
- [Gemini Embeddings](https://ai.google.dev/gemini-api/docs/embeddings)
- [Gemini 구조화 출력](https://ai.google.dev/gemini-api/docs/structured-output?hl=en)
- [Gemini 2.5 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-2.5-flash?hl=en)
- [Next.js 지원 정책](https://nextjs.org/support-policy)

개발 출력은 .next, 프로덕션 출력은 .next-production으로 분리합니다.
