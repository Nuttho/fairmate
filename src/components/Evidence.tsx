import type { Answer, Source } from "@/lib/types";
export function Sources({ sources }: { sources: Source[] }) {
  return (
    <div className="sources">
      {sources.map((s, i) => (
        <article key={s.id + ":" + i}>
          <span className="eyebrow">
            {s.name} · {s.page}페이지
          </span>
          <blockquote>“{s.quote}”</blockquote>
          <p>
            <strong>AI 해석</strong> {s.interpretation}
          </p>
        </article>
      ))}
    </div>
  );
}
export function Evidence({ answer }: { answer: Answer }) {
  return (
    <details className="evidence">
      <summary>
        판단 근거 확인{" "}
        <span>
          {answer.sources.length}개 출처 ·{" "}
          {answer.restricted ? "힌트로 전환" : "학습 지원"}
        </span>
      </summary>
      <Sources sources={answer.sources} />
      <dl>
        <dt>요청 분류</dt>
        <dd>{answer.classification}</dd>
        <dt>적용 원칙</dt>
        <dd>{answer.policy}</dd>
        <dt>판단 설명</dt>
        <dd>{answer.reason}</dd>
      </dl>
      {answer.uncertainty && <p className="notice">{answer.uncertainty}</p>}
      {answer.alternatives.length > 0 && (
        <p>가능한 도움: {answer.alternatives.join(" · ")}</p>
      )}
      <small>
        검증 가능한 출처와 정책 설명입니다. AI의 내부 사고과정을 표시하지
        않습니다.
      </small>
    </details>
  );
}
