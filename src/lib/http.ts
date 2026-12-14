import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { validSession } from "./store";
export async function sessionId() {
  const jar = await cookies();
  let id = jar.get("fairmate-session")?.value;
  if (!id || !validSession(id)) {
    id = randomUUID();
    jar.set("fairmate-session", id, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 604800,
    });
  }
  return id;
}
export function failure(error: unknown) {
  console.error("FAIRMATE ERROR:", error);
  const message = error instanceof Error ? error.message : "";
  const safe = /키|PDF|문서|세션|요청|임베딩|페이지|처리|텍스트/.test(message);
  return Response.json(
    {
      error: safe
        ? message.slice(0, 220)
        : "AI 또는 서버 요청에 실패했습니다. API 키·할당량·모델 설정을 확인하고 다시 시도해 주세요.",
    },
    { status: 400 },
  );
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");

  if (!origin) return;

  const requestOrigin = new URL(req.url).origin;

  if (origin === requestOrigin) return;

  // 로컬 개발 환경에서 localhost와 127.0.0.1 허용
  if (process.env.NODE_ENV !== "production") {
    const source = new URL(origin);
    const target = new URL(requestOrigin);

    const localHosts = ["localhost", "127.0.0.1"];

    if (
      localHosts.includes(source.hostname) &&
      localHosts.includes(target.hostname) &&
      source.port === target.port &&
      source.protocol === target.protocol
    ) {
      return;
    }
  }

  throw new Error("허용되지 않은 요청입니다.");
}
