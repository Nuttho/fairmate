export type Chunk = {
  id: string;
  documentId: string;
  name: string;
  page: number;
  text: string;
  vector: number[];
};
export type Doc = {
  id: string;
  name: string;
  pages: number;
  chunks: Chunk[];
  createdAt: string;
  embeddingModel: string;
};
export type Source = {
  id: string;
  name: string;
  page: number;
  quote: string;
  interpretation: string;
};
export type Answer = {
  text: string;
  sources: Source[];
  classification: string;
  restricted: boolean;
  reason: string;
  uncertainty: string;
  policy: string;
  alternatives: string[];
};
export type Message = { role: "user" | "assistant"; text: string };
