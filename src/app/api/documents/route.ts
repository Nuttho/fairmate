import { randomUUID } from "node:crypto";
import { parsePdf } from "@/lib/pdf";
import { embed, embeddingModel } from "@/lib/ai";
import { readSession, writeSession, locked } from "@/lib/store";
import { sessionId, failure, sameOrigin } from "@/lib/http";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function GET() {
  try {
    const s = await readSession(await sessionId());
    return Response.json({
      documents: s.documents.map(({ chunks, ...d }) => ({
        ...d,
        chunkCount: chunks.length,
      })),
      configured: !!process.env.GROQ_API_KEY,
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const id = await sessionId();
    return await locked(id, async () => {
      const s = await readSession(id);
      if (s.documents.length >= 8)
        throw new Error("문서는 최대 8개까지 등록할 수 있습니다.");
      const data = await req.formData();
      const file = data.get("file");
      if (!(file instanceof File) || file.size > 4 * 1024 * 1024)
        throw new Error("4MB 이하 PDF 파일을 선택해 주세요.");
      const parsed = await parsePdf(new Uint8Array(await file.arrayBuffer()));
      const vectors = await embed(parsed.chunks.map((c) => c.text));
      const docId = randomUUID();
      s.documents.push({
        id: docId,
        name: file.name.slice(0, 150),
        pages: parsed.pages,
        createdAt: new Date().toISOString(),
        embeddingModel: embeddingModel(),
        chunks: parsed.chunks.map((c, i) => ({
          ...c,
          id: docId + ":" + i,
          documentId: docId,
          name: file.name.slice(0, 150),
          vector: vectors[i],
        })),
      });
      await writeSession(id, s);
      return Response.json({
        id: docId,
        pages: parsed.pages,
        chunks: parsed.chunks.length,
      });
    });
  } catch (e) {
    return failure(e);
  }
}
export async function DELETE(req: Request) {
  try {
    sameOrigin(req);
    const id = await sessionId();
    return await locked(id, async () => {
      const docId = new URL(req.url).searchParams.get("id");
      const s = await readSession(id);
      s.documents = s.documents.filter((d) => d.id !== docId);
      s.history = [];
      await writeSession(id, s);
      return Response.json({ ok: true });
    });
  } catch (e) {
    return failure(e);
  }
}
