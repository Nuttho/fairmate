import { PDFDocument, StandardFonts } from "pdf-lib";
import assert from "node:assert/strict";
async function run() {
  const base = "http://127.0.0.1:3000";
  const initial = await fetch(base + "/api/documents");
  assert.equal(initial.status, 200);
  const cookie = initial.headers.get("set-cookie")!.split(";")[0];
  assert.equal((await initial.json()).configured, false);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf
    .addPage()
    .drawText("Assessment: compare two examples.", { font, x: 40, y: 700 });
  const upload = async (bytes: Uint8Array, name: string) => {
    const f = new FormData();
    f.append(
      "file",
      new Blob([Buffer.from(bytes)], { type: "application/pdf" }),
      name,
    );
    const r = await fetch(base + "/api/documents", {
      method: "POST",
      body: f,
      headers: { cookie },
    });
    return { status: r.status, body: await r.json() };
  };
  const valid = await upload(await pdf.save(), "test.pdf");
  assert.equal(valid.status, 400);
  assert.match(valid.body.error, /GEMINI_API_KEY/);
  const bad = await upload(new Uint8Array([1, 2, 3]), "bad.pdf");
  assert.match(bad.body.error, /PDF/);
  const empty = await PDFDocument.create();
  empty.addPage();
  const blank = await upload(await empty.save(), "blank.pdf");
  assert.match(blank.body.error, /텍스트/);
  const chat = await fetch(base + "/api/chat", {
    method: "POST",
    headers: { cookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      question: "사례 개수?",
      documentIds: ["absent"],
      level: 2,
    }),
  });
  assert.equal(chat.status, 400);
  const cross = await fetch(base + "/api/documents?id=none", {
    method: "DELETE",
    headers: { cookie, origin: "https://untrusted.example" },
  });
  assert.equal(cross.status, 400);
  console.log(
    "HTTP integration: 6 checks passed (document listing, valid PDF/key missing, corrupt PDF, blank PDF, absent document, cross-origin rejection).",
  );
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
