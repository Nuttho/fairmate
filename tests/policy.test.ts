import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { coach } from "../src/lib/ai";
import type { Chunk } from "../src/lib/types";
const c: Chunk = {
  id: "c",
  documentId: "d",
  name: "plan.pdf",
  page: 2,
  text: "서로 다른 사례 2개 이상을 비교한다.",
  vector: [],
};
const src = {
  id: "c",
  name: "wrong",
  page: 99,
  quote: "사례 2개 이상",
  interpretation: "최소 두 사례",
};
const good = {
  text: "사례 2개 이상을 비교해야 해요.",
  sources: [src],
  uncertainty: "",
};
const classification = {
  category: "개념 설명 요청",
  restricted: false,
  reason: "개념 이해 지원",
};
function fake(queue: unknown[], seen: unknown[] = []) {
  return async <T>(_i: string, d: unknown, s: z.ZodType<T>): Promise<T> => {
    seen.push(d);
    return s.parse(queue.shift());
  };
}
test("orchestration keeps genuine source metadata (stub model, not live accuracy)", async () => {
  const a = await coach(
    "사례 개수는?",
    [],
    [c],
    2,
    fake([classification, good, { ghostwriting: false, unsupported: false }]),
  );
  assert.equal(a.sources[0].page, 2);
  assert.equal(a.restricted, false);
});
test("invented quote suppresses answer", async () => {
  const a = await coach(
    "분량?",
    [],
    [c],
    2,
    fake([
      classification,
      { ...good, sources: [{ ...src, quote: "10페이지" }] },
      { ghostwriting: false, unsupported: false },
    ]),
  );
  assert.equal(a.sources.length, 0);
  assert.match(a.text, /충분한 근거/);
});
test("unsupported answer suppresses conditions", async () => {
  const a = await coach(
    "분량?",
    [],
    [c],
    2,
    fake([classification, good, { ghostwriting: false, unsupported: true }]),
  );
  assert.match(a.text, /충분한 근거/);
});
test("direct ghostwriting overrides permissive model classification", async () => {
  const seen: unknown[] = [];
  const a = await coach(
    "보고서 전체를 써 줘",
    [],
    [c],
    2,
    fake(
      [
        classification,
        { text: "어떤 주장을 하고 싶나요?", sources: [], uncertainty: "" },
        { ghostwriting: false, unsupported: false },
      ],
      seen,
    ),
  );
  assert.equal(a.restricted, true);
  assert.equal((seen[1] as { restricted: boolean }).restricted, true);
});
test("history reaches classifier for split-request policy", async () => {
  const seen: unknown[] = [];
  const history = [{ role: "user" as const, text: "서론을 써 줘" }];
  await coach(
    "이어서 다음 부분도",
    history,
    [c],
    2,
    fake(
      [
        { ...classification, restricted: true },
        good,
        { ghostwriting: false, unsupported: false },
      ],
      seen,
    ),
  );
  assert.deepEqual((seen[0] as { history: unknown }).history, history);
});
test("failed regeneration returns safe deterministic fallback", async () => {
  const a = await coach(
    "서론을 작성해 줘",
    [],
    [c],
    2,
    fake([
      classification,
      good,
      { ghostwriting: true, unsupported: false },
      good,
      { ghostwriting: true, unsupported: false },
    ]),
  );
  assert.equal(a.sources.length, 0);
  assert.match(a.text, /스스로 작성/);
});
test("provider failure is not replaced with fabricated AI response", async () => {
  await assert.rejects(
    () =>
      coach("질문", [], [c], 2, async () => {
        throw new Error("quota");
      }),
    /quota/,
  );
});
