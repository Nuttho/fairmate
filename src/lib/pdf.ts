import { chunkPage } from "./rag";
export async function parsePdf(bytes: Uint8Array) {
  if (Buffer.from(bytes.slice(0, 5)).toString() !== "%PDF-")
    throw new Error("PDF 파일을 선택해 주세요.");
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: bytes, useSystemFonts: true });
  const pdf = await task.promise;
  try {
    if (pdf.numPages > 80)
      throw new Error("80페이지 이하 PDF를 업로드해 주세요.");
    const chunks: { page: number; text: string }[] = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const content = await (await pdf.getPage(page)).getTextContent();
      const text = content.items
        .map((i) =>
          "str" in i ? i.str + ("hasEOL" in i && i.hasEOL ? "\n" : " ") : "",
        )
        .join("");
      for (const part of chunkPage(text)) chunks.push({ page, text: part });
    }
    if (chunks.reduce((s, c) => s + c.text.length, 0) < 20)
      throw new Error(
        "텍스트를 추출할 수 없습니다. 스캔·빈 PDF는 지원하지 않습니다. 텍스트를 선택할 수 있는 PDF를 사용해 주세요.",
      );
    if (chunks.length > 160)
      throw new Error("문서를 나누어 업로드해 주세요 (최대 160청크).");
    return { pages: pdf.numPages, chunks };
  } finally {
    await task.destroy();
  }
}
