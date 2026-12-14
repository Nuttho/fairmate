"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  MessageSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  CheckSquare,
} from "lucide-react";
import type { Answer, Source } from "@/lib/types";
import { Evidence, Sources } from "@/components/Evidence";
type Doc = { id: string; name: string; pages: number; chunkCount: number };
type Analysis = {
  items: { field: string; text: string; sources: Source[] }[];
  checklist: { text: string; sources: Source[] }[];
};
const prompts = [
  "이번 수행평가에서 무엇을 준비해야 해?",
  "채점 기준을 쉽게 설명해 줘",
  "내 생각을 정리하려면 어디서 시작할까?",
];
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "요청에 실패했습니다.");
  return d;
}
export default function Home() {
  const [tab, setTab] = useState("대시보드"),
    [docs, setDocs] = useState<Doc[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [configured, setConfigured] = useState<boolean | null>(null),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [level, setLevel] = useState(2),
    [question, setQuestion] = useState(""),
    [messages, setMessages] = useState<{ question: string; answer: Answer }[]>(
      [],
    ),
    [analysis, setAnalysis] = useState<Analysis | null>(null),
    [analysisDoc, setAnalysisDoc] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
    async function refresh() {
    const d = await api<{
      documents: Doc[];
      configured: boolean;
    }>("/api/documents");

    setDocs(d.documents);
    setConfigured(d.configured);

    setSelected((s) => {
      const valid = s.filter((id) =>
        d.documents.some((doc) => doc.id === id)
      );

      return valid.length
        ? valid
        : d.documents.map((doc) => doc.id);
    });

    setError("");
  }

  useEffect(() => {
    refresh().catch((e) => {
      console.error("문서 목록 불러오기 실패:", e);
      setError((e as Error).message);
    });
  }, []);
  useEffect(() => {
  bottom.current?.scrollIntoView({ behavior: "smooth" });
}, [messages, busy]);
  async function upload(file?: File) {
    if (!file) return;
    setError("");
    setBusy("PDF에서 텍스트를 추출하고 검색 인덱스를 만들고 있어요…");
    try {
      const form = new FormData();
      form.append("file", file);
      await api("/api/documents", { method: "POST", body: form });
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  async function send(q = question) {
    if (!q.trim() || busy) return;
    setTab("AI 학습 코치");
    setError("");
    setBusy("문서 검색 → 답변 생성 → 근거와 학습 정책 검증 중…");
    try {
      const a = await api<Answer>("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, documentIds: selected, level }),
      });
      setMessages((m) => [...m, { question: q, answer: a }]);
      setQuestion("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function analyze() {
    setError("");
    setBusy("8가지 평가 항목의 근거를 검색하고 분석하고 있어요…");
    try {
      setAnalysis(
        await api<Analysis>("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ documentId: analysisDoc || docs[0]?.id }),
        }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function remove(id: string) {
    setBusy("문서를 삭제하고 있어요…");
    setError("");
    try {
      await api("/api/documents?id=" + id, { method: "DELETE" });
      setAnalysis(null);
      setMessages([]);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  const uploadBox = (
    <button
      disabled={!!busy}
      className="upload"
      onClick={() => fileRef.current?.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy) upload(e.dataTransfer.files[0]);
      }}
    >
      <span className="upload-icon">
        <Upload size={25} />
      </span>
      <strong>학습의 시작, 문서를 올려 주세요</strong>
      <span>교과서, 평가계획서, 채점 기준표를 여기에 놓거나</span>
      <b>
        파일 선택하기 <Plus size={14} />
      </b>
      <small>텍스트 PDF · 파일당 최대 4MB / 80페이지</small>
    </button>
  );
  return (
    <div className="shell">
      <aside className="sidebar">
        <a className="brand" href="/">
          <span className="brandmark">
            <BookOpen size={22} />
          </span>
          FairMate<span className="beta">BETA</span>
        </a>
        <div className="workspace">
          <span className="avatar">F</span>
          <div>
            <strong>나의 학습 공간</strong>
            <small>한 걸음씩, 내 힘으로</small>
          </div>
        </div>
        <p className="nav-label">WORKSPACE</p>
        <nav>
          {[
            ["대시보드", LayoutDashboard],
            ["AI 학습 코치", MessageSquare],
            ["평가계획서 분석", FileText],
          ].map(([title, Icon]) => {
            const I = Icon as typeof BookOpen;
            return (
              <button
                key={String(title)}
                className={tab === title ? "active" : ""}
                onClick={() => setTab(String(title))}
              >
                <I size={19} />
                {String(title)}
                {title === "AI 학습 코치" && <span className="dot" />}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-note">
          <ShieldCheck size={24} />
          <strong>공정한 배움의 파트너</strong>
          <p>
            답을 대신 쓰기보다,
            <br />
            스스로 답을 찾는 힘을 길러요.
          </p>
          <span>근거는 투명하게 · 배움은 주도적으로</span>
        </div>
        <div className="sidebar-bottom">
          <span className="status-dot" />
          2026 울산 AI 해커톤
        </div>
      </aside>
      <main>
        <header className="topbar">
          <span>
            나의 학습 공간 <span className="slash">/</span>{" "}
            <strong>{tab}</strong>
          </span>
          <span className="private">
            <ShieldCheck size={14} /> 나만의 문서 공간
          </span>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">LEARN WITH TRUST</p>
              <h1>
                {tab === "대시보드" ? "스스로 찾는 답, 함께 만드는 신뢰." : tab}
              </h1>
              <p>
                {tab === "대시보드"
                  ? "평가 기준은 명확하게, 학습 과정은 나답게. FairMate와 시작해 보세요."
                  : "업로드한 문서를 근거로, 나의 생각을 한 단계 더 발전시켜 보세요."}
              </p>
            </div>
            <span className="term">나의 학습 워크스페이스</span>
          </div>
          {configured === false && (
            <div className="notice">
              Gemini 연결이 필요해요. 서버의 <code>.env.local</code>에
              GEMINI_API_KEY를 설정하고 재시작해 주세요. 실제 AI 응답은 키 설정
              후 사용할 수 있어요.
            </div>
          )}
          {error && (
            <div className="error" role="alert">
              {error}
              <button onClick={() => setError("")} aria-label="오류 닫기">
                ×
              </button>
            </div>
          )}
          <input
            type="file"
            accept="application/pdf,.pdf"
            ref={fileRef}
            hidden
            onChange={(e) => upload(e.target.files?.[0])}
          />
          {tab === "대시보드" && (
            <>
              <section className="hero">
                <div>
                  <span className="pill">
                    <Sparkles size={14} /> 내 곁의 AI 학습 코치
                  </span>
                  <h2>
                    답을 대신 쓰는 AI가 아닌,
                    <br />
                    <em>스스로 답을 찾게 하는 AI.</em>
                  </h2>
                  <p>
                    내 문서에서 찾은 근거와 나에게 맞는 힌트.
                    <br />
                    수행평가를 준비하는 더 공정하고 투명한 방법이에요.
                  </p>
                  <button
                    className="primary"
                    onClick={() => setTab("AI 학습 코치")}
                  >
                    학습 코치 만나기 <ArrowUpRight size={17} />
                  </button>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <div className="orbit" />
                  <div className="floating-tag">
                    <Check size={14} /> 근거가 있는 배움
                  </div>
                  <div className="paper">
                    <span className="paper-icon">
                      <FileText />
                    </span>
                    <b>
                      나의 가능성을
                      <br />
                      발견하는 시간
                    </b>
                    <i />
                    <i />
                    <i className="short" />
                    <span className="paper-check">
                      <Check size={24} />
                    </span>
                  </div>
                  <span className="star">✦</span>
                </div>
              </section>
              <div className="stats">
                <div>
                  <span className="stat-icon mint">
                    <FileText />
                  </span>
                  <span>
                    등록한 학습 자료
                    <strong>
                      {docs.length}
                      <small>개 문서</small>
                    </strong>
                  </span>
                </div>
                <div>
                  <span className="stat-icon blue">
                    <BookOpen />
                  </span>
                  <span>
                    검색 가능한 근거
                    <strong>
                      {docs.reduce((n, d) => n + d.chunkCount, 0)}
                      <small>개 청크</small>
                    </strong>
                  </span>
                </div>
                <div>
                  <span className="stat-icon amber">
                    <MessageSquare />
                  </span>
                  <span>
                    이번 학습 대화
                    <strong>
                      {messages.length}
                      <small>개 질문</small>
                    </strong>
                  </span>
                </div>
              </div>
              <div className="dashboard-grid">
                <section>
                  <div className="section-title">
                    <h2>
                      나의 학습 자료 <span>{docs.length}</span>
                    </h2>
                    <span>PDF 기반 학습</span>
                  </div>
                  {uploadBox}
                  <div className="doc-list">
                    {docs.length === 0 ? (
                      <div className="empty">
                        <FileText size={23} />
                        <p>
                          아직 등록된 문서가 없어요.
                          <br />
                          <small>
                            첫 문서를 올리고 근거 있는 학습을 시작해 보세요.
                          </small>
                        </p>
                      </div>
                    ) : (
                      docs.map((d) => (
                        <div className="doc" key={d.id}>
                          <span className="pdf-icon">PDF</span>
                          <div>
                            <strong>{d.name}</strong>
                            <small>
                              {d.pages}페이지 · {d.chunkCount}개 청크 · 검색
                              준비 완료
                            </small>
                          </div>
                          <button
                            disabled={!!busy}
                            aria-label={d.name + " 삭제"}
                            onClick={() => remove(d.id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </section>
                <section className="how">
                  <span className="eyebrow">HOW IT WORKS</span>
                  <h2>좋은 질문이, 좋은 배움으로</h2>
                  {[
                    [
                      "01",
                      "자료를 올려 주세요",
                      "평가계획서와 채점 기준을 함께 준비해요.",
                    ],
                    [
                      "02",
                      "궁금한 점을 질문해요",
                      "답변과 함께 실제 문서의 근거를 확인해요.",
                    ],
                    [
                      "03",
                      "내 생각으로 완성해요",
                      "힌트를 바탕으로 나만의 답을 만들어 가요.",
                    ],
                  ].map(([n, t, p]) => (
                    <div className="step" key={n}>
                      <span>{n}</span>
                      <div>
                        <strong>{t}</strong>
                        <p>{p}</p>
                      </div>
                    </div>
                  ))}
                  <div className="trust">
                    <ShieldCheck size={18} />
                    <p>
                      왜 이런 답변을 했을까요?
                      <br />
                      <strong>판단 근거 패널에서 확인할 수 있어요.</strong>
                    </p>
                  </div>
                </section>
              </div>
            </>
          )}
          {tab === "AI 학습 코치" && (
            <div className="coach-grid">
              <section className="chat">
                <div className="chat-title">
                  <span className="brandmark">
                    <Sparkles size={20} />
                  </span>
                  <div>
                    <strong>FairMate 학습 코치</strong>
                    <small>문서의 근거에서, 나만의 생각으로</small>
                  </div>
                  <span className="pill">학습 모드</span>
                </div>
                <div className="messages">
                  {messages.length === 0 && (
                    <div className="welcome">
                      <span className="welcome-icon">
                        <Sparkles size={30} />
                      </span>
                      <h2>오늘은 어떤 배움을 시작할까요?</h2>
                      <p>
                        평가 기준, 개념, 작성한 초안까지.
                        <br />
                        궁금한 점을 편하게 물어보세요.
                      </p>
                      {prompts.map((p) => (
                        <button
                          key={p}
                          disabled={!!busy || !selected.length}
                          onClick={() => send(p)}
                        >
                          {p}
                          <ArrowUpRight size={15} />
                        </button>
                      ))}
                    </div>
                  )}
                  {messages.map((m, i) => (
                    <div key={i}>
                      <div className="user-message">{m.question}</div>
                      <div className="ai-message">
                        <span className="eyebrow">FAIRMATE</span>
                        <p>{m.answer.text}</p>
                        <Evidence answer={m.answer} />
                      </div>
                    </div>
                  ))}
                  <div ref={bottom} />
                </div>
                <form
                  className="composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send();
                  }}
                >
                  <textarea
                    aria-label="학습 질문"
                    placeholder="문서를 선택하고 궁금한 점을 물어보세요…"
                    value={question}
                    maxLength={4000}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing
                      ) {
                        e.preventDefault();
                        send();
                      }
                    }}
                  />
                  <button
                    className="primary"
                    aria-label="질문 보내기"
                    disabled={!!busy || !question.trim() || !selected.length}
                  >
                    <ArrowUp size={19} />
                  </button>
                </form>
                <small className="chat-disclaimer">
                  AI 답변은 오류가 있을 수 있어요. 중요한 평가 조건은 원문과
                  선생님께 확인하세요.
                </small>
              </section>
              <aside className="coach-settings">
                <h3>참고할 문서</h3>
                {docs.length ? (
                  docs.map((d) => (
                    <label className="doc-select" key={d.id}>
                      <input
                        type="checkbox"
                        checked={selected.includes(d.id)}
                        onChange={(e) =>
                          setSelected((s) =>
                            e.target.checked
                              ? [...s, d.id]
                              : s.filter((id) => id !== d.id),
                          )
                        }
                      />
                      <span>
                        {d.name}
                        <small>{d.pages}페이지</small>
                      </span>
                    </label>
                  ))
                ) : (
                  <p>대시보드에서 PDF를 먼저 업로드해 주세요.</p>
                )}
                <h3>학습 도움 수준</h3>
                {["사고 유도 질문", "개념 및 힌트", "학생 작성물 피드백"].map(
                  (s, i) => (
                    <button
                      key={s}
                      onClick={() => setLevel(i + 1)}
                      className={"level " + (level === i + 1 ? "selected" : "")}
                    >
                      <span>{i + 1}</span>
                      {s}
                      {level === i + 1 && <Check size={15} />}
                    </button>
                  ),
                )}
                <div className="trust">
                  <ShieldCheck size={20} />
                  <p>
                    어떤 단계에서도 제출용 완성 답안을 대신 작성하지 않아요. AI
                    제한은 완벽하지 않을 수 있어요.
                  </p>
                </div>
              </aside>
            </div>
          )}
          {tab === "평가계획서 분석" && (
            <section className="analysis">
              <div className="analysis-controls">
                <select
                  aria-label="분석할 문서"
                  value={analysisDoc || docs[0]?.id || ""}
                  onChange={(e) => {
                    setAnalysisDoc(e.target.value);
                    setAnalysis(null);
                  }}
                >
                  {docs.length ? (
                    docs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))
                  ) : (
                    <option value="">등록된 문서 없음</option>
                  )}
                </select>
                <button
                  className="primary"
                  disabled={!!busy || !docs.length}
                  onClick={analyze}
                >
                  <Sparkles size={17} /> 평가계획서 분석
                </button>
              </div>
              {analysis ? (
                <>
                  <div className="analysis-grid">
                    {analysis.items.map((item) => (
                      <article className="analysis-card" key={item.field}>
                        <h3>{item.field}</h3>
                        <p>{item.text}</p>
                        {item.sources.length > 0 && (
                          <details>
                            <summary>원문 근거 보기</summary>
                            <Sources sources={item.sources} />
                          </details>
                        )}
                      </article>
                    ))}
                  </div>
                  <section className="checklist">
                    <h2>
                      <CheckSquare size={22} /> 수행평가 준비 체크리스트
                    </h2>
                    {analysis.checklist.map((c, i) => (
                      <label key={i}>
                        <input type="checkbox" />
                        <span>{c.text}</span>
                      </label>
                    ))}
                  </section>
                </>
              ) : (
                <div className="analysis-empty">
                  <FileText size={44} />
                  <h2>복잡한 평가계획서를 한눈에</h2>
                  <p>
                    목적부터 채점 기준과 제출 기한까지 8가지 항목을 분석해요.
                    <br />
                    문서에서 찾을 수 없는 내용은 확인되지 않았다고 표시해요.
                  </p>
                </div>
              )}
            </section>
          )}
          {busy && (
            <div className="progress" role="status">
              <LoaderCircle size={18} className="spin" />
              {busy}
            </div>
          )}
          <footer>
            <span>FairMate · 공정한 평가, 신뢰하는 학교</span>
            <span>답은 나의 힘으로, 근거는 함께.</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
