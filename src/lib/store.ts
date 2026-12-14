
import { createClient } from "@supabase/supabase-js";
import { mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Doc, Message } from "./types";

// ========================================
// 1. 세션 데이터 구조
// ========================================

export type Session = {
  documents: Doc[];
  history: Message[];
};

const emptySession = (): Session => ({
  documents: [],
  history: [],
});

export function validSession(id: string): boolean {
  return /^[a-f0-9-]{36}$/.test(id);
}

// ========================================
// 2. Supabase 연결
// ========================================

function hasSupabaseConfig(): boolean {
  return Boolean(
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

function supabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase 환경 변수가 설정되지 않았습니다."
    );
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// ========================================
// 3. 로컬 저장 경로 (개발용)
// ========================================

const root = () =>
  process.env.FAIRMATE_DATA_DIR ||
  path.join(process.cwd(), ".data");

// ========================================
// 4. 세션 불러오기
// ========================================

export async function readSession(
  id: string
): Promise<Session> {
  if (!validSession(id)) {
    throw new Error("잘못된 세션입니다.");
  }

  // Supabase 연결 시 데이터베이스에서 조회
  if (hasSupabaseConfig()) {
    const { data, error } = await supabase()
      .from("fairmate_sessions")
      .select("data")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw new Error(
        `Supabase 조회 실패: ${error.message}`
      );
    }

    return data
      ? (data.data as Session)
      : emptySession();
  }

  // 배포 환경에서는 임시 파일 저장을 사용하지 않음
  if (process.env.VERCEL) {
    throw new Error(
      "Vercel 환경에 Supabase 설정이 필요합니다."
    );
  }

  // 로컬 개발용 파일 저장
  try {
    const content = await readFile(
      path.join(root(), `${id}.json`),
      "utf8"
    );

    return JSON.parse(content) as Session;
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return emptySession();
    }

    throw error;
  }
}

// ========================================
// 5. 세션 저장하기
// ========================================

export async function writeSession(
  id: string,
  data: Session
): Promise<void> {
  if (!validSession(id)) {
    throw new Error("잘못된 세션입니다.");
  }

  // Supabase 연결 시 데이터베이스에 저장
  if (hasSupabaseConfig()) {
    const { error } = await supabase()
      .from("fairmate_sessions")
      .upsert(
        {
          id,
          data,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "id",
        }
      );

    if (error) {
      throw new Error(
        `Supabase 저장 실패: ${error.message}`
      );
    }

    return;
  }

  if (process.env.VERCEL) {
    throw new Error(
      "Vercel 환경에 Supabase 설정이 필요합니다."
    );
  }

  // 로컬 개발용 파일 저장
  await mkdir(root(), {
    recursive: true,
  });

  const target = path.join(root(), `${id}.json`);
  const temp = `${target}.${randomUUID()}.tmp`;

  try {
    await writeFile(
      temp,
      JSON.stringify(data),
      { mode: 0o600 }
    );

    await rename(temp, target);
  } finally {
    await rm(temp, {
      force: true,
    });
  }
}

// ========================================
// 6. 중복 요청 방지
// ========================================

// 같은 서버 인스턴스 내부에서만 작동함.
// 여러 Vercel 인스턴스 간 동시 요청은 별도 처리 필요.
const locks = new Set<string>();

export async function locked<T>(
  id: string,
  fn: () => Promise<T>
): Promise<T> {
  if (locks.has(id)) {
    throw new Error(
      "이전 요청을 처리 중입니다. 잠시 후 다시 시도해 주세요."
    );
  }

  locks.add(id);

  try {
    return await fn();
  } finally {
    locks.delete(id);
  }
}
