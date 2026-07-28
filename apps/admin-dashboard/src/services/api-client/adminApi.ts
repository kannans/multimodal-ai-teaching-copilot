const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export interface CorpusFileInfo {
  name: string;
  size_bytes: number;
  updated_at: string;
}

export interface CorpusStatus {
  curated_dir: string;
  index_path: string;
  files: CorpusFileInfo[];
  document_count: number;
  indexed_chunks: number | null;
  index_updated_at: string | null;
}

export interface CorpusUploadResult {
  ok: boolean;
  file: CorpusFileInfo;
  status: CorpusStatus;
}

export interface CorpusReindexResult {
  ok: boolean;
  document_count: number;
  indexed_chunks: number | null;
  stdout: string;
  stderr: string;
  status: CorpusStatus;
}

export async function fetchCorpusStatus(): Promise<CorpusStatus> {
  const response = await fetch(`${baseUrl}/v1/admin/corpus`);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Corpus status failed: ${text}`);
  }
  return response.json();
}

export async function uploadCorpusDocument(payload: {
  filename: string;
  content: string;
  encoding?: 'utf8' | 'base64';
}): Promise<CorpusUploadResult> {
  const response = await fetch(`${baseUrl}/v1/admin/corpus/documents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Corpus upload failed: ${text}`);
  }
  return response.json();
}

export interface CorpusPreview {
  name: string;
  kind: 'markdown' | 'text' | 'pdf';
  content: string;
  truncated: boolean;
  size_bytes: number;
}

export async function fetchCorpusPreview(filename: string): Promise<CorpusPreview> {
  const response = await fetch(`${baseUrl}/v1/admin/corpus/documents/${encodeURIComponent(filename)}`);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Corpus preview failed: ${text}`);
  }
  return response.json();
}

export function corpusDocumentRawUrl(filename: string): string {
  return `${baseUrl}/v1/admin/corpus/documents/${encodeURIComponent(filename)}/raw`;
}

export async function deleteCorpusDocument(filename: string): Promise<{ ok: boolean; status: CorpusStatus }> {
  const response = await fetch(`${baseUrl}/v1/admin/corpus/documents/${encodeURIComponent(filename)}`, {
    method: 'DELETE'
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Corpus delete failed: ${text}`);
  }
  return response.json();
}

export async function reindexCorpus(): Promise<CorpusReindexResult> {
  const response = await fetch(`${baseUrl}/v1/admin/corpus/reindex`, {
    method: 'POST'
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Corpus reindex failed: ${text}`);
  }
  return response.json();
}
