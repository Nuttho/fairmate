import { z } from "zod";
import { embed, coach, embeddingModel } from "@/lib/ai";
import { retrieve } from "@/lib/rag";
import { readSession, writeSession, locked } from "@/lib/store";
import { sessionId, failure, sameOrigin } from "@/lib/http";
export const runtime = "nodejs";
export const maxDuration = 300;
const input = z.object({
  question: z.string().trim().min(1).max(4000),
  documentIds: z.array(z.string()).min(1).max(8),
  level: z.number().int().min(1).max(3),
});
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const body = input.parse(await req.json());
    const id = await sessionId();
    return await locked(id, async () => {
      const s = await readSession(id);
      const docs = s.documents.filter((d) => body.documentIds.includes(d.id));
      if (!docs.length) throw new Error("먼저 PDF 문서를 등록·선택해 주세요.");
      if (docs.some((d) => d.embeddingModel !== embeddingModel()))
        throw new Error(
          "임베딩 모델이 변경되었습니다. 문서를 다시 업로드해 주세요.",
        );
      const [v] = await embed([body.question], true);
      const chunks = retrieve(
        docs.flatMap((d) => d.chunks),
        v,
      );
      const answer = await coach(
        body.question,
        s.history.slice(-16),
        chunks,
        body.level,
      );
      s.history = [
        ...s.history,
        { role: "user" as const, text: body.question },
        { role: "assistant" as const, text: answer.text },
      ].slice(-20);
      await writeSession(id, s);
      return Response.json(answer);
    });
    } catch (e) {
    console.error("FAIRMATE CHAT ERROR:", e);
    return failure(e);
  }
}
