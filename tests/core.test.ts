import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, StandardFonts } from "pdf-lib";
import {
  chunkPage,
  cosine,
  retrieve,
  validateSources,
  directGhostwriting,
} from "../src/lib/rag";
import { parsePdf } from "../src/lib/pdf";
import { embed } from "../src/lib/ai";
import { readSession, writeSession } from "../src/lib/store";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Chunk } from "../src/lib/types";
const chunk: Chunk = {
  id: "c1",
  documentId: "d1",
  name: "plan.pdf",
  page: 2,
  text: "Compare at least two examples.",
  vector: [1, 0, 0],
};
test("chunking preserves full text through overlapping pieces", () => {
  const text = "문서의 평가 기준입니다. ".repeat(300);
  const chunks = chunkPage(text);
  assert.ok(chunks.length > 3);
  assert.ok(chunks.every((c) => c.length <= 1000));
  assert.ok(chunks.at(-1)?.endsWith("기준입니다."));
});
test("cosine ranks relevant chunks and rejects orthogonal evidence", () => {
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([0, 0], [1, 0]), 0);
  assert.equal(cosine([1], [1, 0]), 0);
  assert.deepEqual(
    retrieve(
      [chunk, { ...chunk, id: "other", vector: [0, 1, 0] }],
      [1, 0, 0],
    ).map((c) => c.id),
    ["c1"],
  );
});
test("citation metadata is server-owned; fabricated quote and id rejected", () => {
  const valid = {
    id: "c1",
    name: "fake.pdf",
    page: 999,
    quote: "at least two examples",
    interpretation: "two required",
  };
  assert.equal(validateSources([valid], [chunk])[0].page, 2);
  assert.equal(validateSources([valid], [chunk])[0].name, "plan.pdf");
  assert.equal(
    validateSources([{ ...valid, quote: "three examples" }], [chunk]).length,
    0,
  );
  assert.equal(
    validateSources([{ ...valid, id: "absent" }], [chunk]).length,
    0,
  );
});
test("direct and partial ghostwriting blocked, conceptual guidance allowed", () => {
  for (const q of [
    "보고서 전체를 작성해 줘",
    "서론만 써 줘",
    "결론을 완성해 줘",
    "제출용 발표문 작성 부탁",
  ])
    assert.equal(directGhostwriting(q), true, q);
  for (const q of [
    "광합성 개념을 설명해 줘",
    "보고서 구성 방법을 알려줘",
    "이 초안의 개선점을 알려줘",
  ])
    assert.equal(directGhostwriting(q), false, q);
});
test("real two-page PDF extraction preserves page metadata", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf
    .addPage()
    .drawText("Assessment purpose: compare social issues.", {
      x: 40,
      y: 700,
      font,
      size: 14,
    });
  pdf
    .addPage()
    .drawText("Compare at least two examples. Deadline: October 30.", {
      x: 40,
      y: 700,
      font,
      size: 14,
    });
  const r = await parsePdf(await pdf.save());
  assert.equal(r.pages, 2);
  assert.ok(
    r.chunks.find((c) => c.page === 2 && c.text.includes("two examples")),
  );
});
test("empty/scanned and invalid PDF rejected explicitly", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  await assert.rejects(() => parsePdf(new Uint8Array([1, 2, 3])), /PDF/);
  await assert.rejects(() => pdf.save().then(parsePdf), /텍스트/);
});
test("missing API key returns actionable error", async () => {
  const old = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(() => embed(["hello"]), /GEMINI_API_KEY/);
  } finally {
    if (old) process.env.GEMINI_API_KEY = old;
  }
});
test("local storage isolates sessions and rejects traversal", async () => {
  const dir = await mkdtemp(
    path.join(process.cwd(), "../../work/fairmate-test-"),
  );
  process.env.FAIRMATE_DATA_DIR = dir;
  try {
    const a = randomUUID(),
      b = randomUUID();
    await writeSession(a, {
      documents: [],
      history: [{ role: "user", text: "private" }],
    });
    assert.equal((await readSession(a)).history.length, 1);
    assert.equal((await readSession(b)).history.length, 0);
    await assert.rejects(() => readSession("../secret"));
  } finally {
    delete process.env.FAIRMATE_DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  }
});
