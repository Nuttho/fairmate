import { embed, fields, analyzeField, embeddingModel } from "@/lib/ai";
import { retrieve } from "@/lib/rag";
import { readSession, locked } from "@/lib/store";
import { sessionId, failure, sameOrigin } from "@/lib/http";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const { documentId } = await req.json();
    const id = await sessionId();
    return await locked(id, async () => {
      const s = await readSession(id);
      const doc = s.documents.find((d) => d.id === documentId);
      if (!doc) throw new Error("분석할 문서를 선택해 주세요.");
      if (doc.embeddingModel !== embeddingModel())
        throw new Error("임베딩 모델 변경으로 문서를 다시 업로드해 주세요.");
      const vectors = await embed(fields, true);
      const items = [];
      for (let i = 0; i < fields.length; i++)
        items.push(
          await analyzeField(fields[i], retrieve(doc.chunks, vectors[i], 5)),
        );
      return Response.json({
        items,
        checklist: items
          .filter((i) => i.sources.length)
          .map((i) => ({
            text: i.field + " 확인: " + i.text,
            sources: i.sources,
          })),
      });
    });
  } catch (e) {
    return failure(e);
  }
}
