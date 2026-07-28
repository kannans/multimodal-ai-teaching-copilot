import { execFileSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ALLOWED_EXTENSIONS = new Set(['.md', '.txt', '.pdf']);
const MAX_TEXT_BYTES = 512 * 1024; // 512 KB for .md/.txt
const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB for school PDF standards packs

export class CorpusValidationError extends Error {}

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

function moduleDir(): string {
  return path.dirname(fileURLToPath(import.meta.url));
}

export function resolveRepoRoot(override?: string): string {
  if (override) {
    return path.resolve(override);
  }
  if (process.env.REPO_ROOT) {
    return path.resolve(process.env.REPO_ROOT);
  }
  return path.resolve(moduleDir(), '../../..');
}

export function resolveCuratedDir(repoRoot?: string, override?: string): string {
  if (override) {
    return path.resolve(override);
  }
  if (process.env.CURATED_CORPUS_DIR) {
    return path.resolve(process.env.CURATED_CORPUS_DIR);
  }
  return path.join(resolveRepoRoot(repoRoot), 'data', 'curated');
}

export function resolveIndexPath(repoRoot?: string, override?: string): string {
  if (override) {
    return path.resolve(override);
  }
  if (process.env.RAG_INDEX_PATH) {
    const configured = process.env.RAG_INDEX_PATH;
    return path.isAbsolute(configured)
      ? configured
      : path.join(resolveRepoRoot(repoRoot), configured);
  }
  return path.join(resolveRepoRoot(repoRoot), 'data', 'processed', 'rag_index.json');
}

export function sanitizeCorpusFilename(rawName: string): string {
  const base = path.basename(rawName || '').trim();
  if (!base) {
    throw new CorpusValidationError('filename is required');
  }
  const ext = path.extname(base).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new CorpusValidationError('Only .md, .txt, and .pdf files are supported');
  }
  const stem = path.basename(base, ext).replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!stem || stem === '.' || stem === '..') {
    throw new CorpusValidationError('filename is invalid');
  }
  return `${stem}${ext}`;
}

function countIndexedChunks(indexPath: string): { chunks: number | null; updated_at: string | null } {
  if (!fs.existsSync(indexPath)) {
    return { chunks: null, updated_at: null };
  }
  try {
    const stat = fs.statSync(indexPath);
    const payload = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as unknown;
    const chunks = Array.isArray(payload) ? payload.length : null;
    return { chunks, updated_at: stat.mtime.toISOString() };
  } catch {
    return { chunks: null, updated_at: null };
  }
}

export function listCorpusStatus(options?: {
  repoRoot?: string;
  curatedDir?: string;
  indexPath?: string;
}): CorpusStatus {
  const curatedDir = resolveCuratedDir(options?.repoRoot, options?.curatedDir);
  const indexPath = resolveIndexPath(options?.repoRoot, options?.indexPath);
  fs.mkdirSync(curatedDir, { recursive: true });

  const files = fs
    .readdirSync(curatedDir)
    .filter((name) => {
      const ext = path.extname(name).toLowerCase();
      return ALLOWED_EXTENSIONS.has(ext) && name.toLowerCase() !== 'readme.md';
    })
    .map((name) => {
      const full = path.join(curatedDir, name);
      const stat = fs.statSync(full);
      return {
        name,
        size_bytes: stat.size,
        updated_at: stat.mtime.toISOString()
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const indexed = countIndexedChunks(indexPath);

  return {
    curated_dir: curatedDir,
    index_path: indexPath,
    files,
    document_count: files.length,
    indexed_chunks: indexed.chunks,
    index_updated_at: indexed.updated_at
  };
}

export function saveCorpusDocument(
  filename: string,
  content: string,
  options?: { repoRoot?: string; curatedDir?: string; encoding?: 'utf8' | 'base64' }
): CorpusFileInfo {
  if (typeof content !== 'string') {
    throw new CorpusValidationError('content must be a string');
  }

  const safeName = sanitizeCorpusFilename(filename);
  const ext = path.extname(safeName).toLowerCase();
  const encoding = options?.encoding || (ext === '.pdf' ? 'base64' : 'utf8');

  let payload: Buffer | string;
  if (encoding === 'base64') {
    const normalized = content.replace(/^data:[^;]+;base64,/, '').trim();
    if (!normalized) {
      throw new CorpusValidationError('content must not be empty');
    }
    payload = Buffer.from(normalized, 'base64');
    if (payload.length === 0) {
      throw new CorpusValidationError('content must not be empty');
    }
    if (payload.length > MAX_PDF_BYTES) {
      throw new CorpusValidationError(`PDF exceeds ${MAX_PDF_BYTES} byte limit`);
    }
  } else {
    const bytes = Buffer.byteLength(content, 'utf8');
    if (bytes === 0) {
      throw new CorpusValidationError('content must not be empty');
    }
    if (bytes > MAX_TEXT_BYTES) {
      throw new CorpusValidationError(`content exceeds ${MAX_TEXT_BYTES} byte limit`);
    }
    payload = content;
  }

  const curatedDir = resolveCuratedDir(options?.repoRoot, options?.curatedDir);
  fs.mkdirSync(curatedDir, { recursive: true });
  const target = path.join(curatedDir, safeName);
  if (encoding === 'base64') {
    fs.writeFileSync(target, payload as Buffer);
  } else {
    fs.writeFileSync(target, payload as string, 'utf8');
  }
  const stat = fs.statSync(target);
  return {
    name: safeName,
    size_bytes: stat.size,
    updated_at: stat.mtime.toISOString()
  };
}

export function deleteCorpusDocument(
  filename: string,
  options?: { repoRoot?: string; curatedDir?: string }
): void {
  const safeName = sanitizeCorpusFilename(filename);
  if (safeName.toLowerCase() === 'readme.md') {
    throw new CorpusValidationError('README.md cannot be deleted');
  }
  const curatedDir = resolveCuratedDir(options?.repoRoot, options?.curatedDir);
  const target = path.join(curatedDir, safeName);
  if (!fs.existsSync(target)) {
    throw new CorpusValidationError(`file not found: ${safeName}`);
  }
  fs.unlinkSync(target);
}

const PREVIEW_CHAR_LIMIT = 20_000;

function extractPdfTextPreview(filePath: string, pythonBin: string): string {
  const script = [
    'from pypdf import PdfReader',
    'import sys',
    'reader = PdfReader(sys.argv[1])',
    'parts = []',
    'for page in reader.pages:',
    '    text = page.extract_text() or ""',
    '    if text.strip():',
    '        parts.append(text.strip())',
    'print("\\n\\n".join(parts))'
  ].join('\n');

  try {
    return execFileSync(pythonBin, ['-c', script, filePath], {
      encoding: 'utf8',
      maxBuffer: 2 * 1024 * 1024,
      timeout: 30_000
    }).trim();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'PDF text extraction failed';
    throw new CorpusValidationError(
      `Could not preview PDF text (${message}). Text PDFs work best; scanned PDFs need OCR.`
    );
  }
}

export interface CorpusPreview {
  name: string;
  kind: 'markdown' | 'text' | 'pdf';
  content: string;
  truncated: boolean;
  size_bytes: number;
}

export interface CorpusDocumentFile {
  name: string;
  absolutePath: string;
  contentType: string;
  size_bytes: number;
}

function contentTypeForExtension(ext: string): string {
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.md') return 'text/markdown; charset=utf-8';
  return 'text/plain; charset=utf-8';
}

export function resolveCorpusDocumentFile(
  filename: string,
  options?: { repoRoot?: string; curatedDir?: string }
): CorpusDocumentFile {
  const safeName = sanitizeCorpusFilename(filename);
  const curatedDir = resolveCuratedDir(options?.repoRoot, options?.curatedDir);
  const absolutePath = path.join(curatedDir, safeName);
  if (!fs.existsSync(absolutePath)) {
    throw new CorpusValidationError(`file not found: ${safeName}`);
  }
  const ext = path.extname(safeName).toLowerCase();
  const size_bytes = fs.statSync(absolutePath).size;
  return {
    name: safeName,
    absolutePath,
    contentType: contentTypeForExtension(ext),
    size_bytes
  };
}

export function readCorpusDocument(
  filename: string,
  options?: { repoRoot?: string; curatedDir?: string; pythonBin?: string }
): CorpusPreview {
  const file = resolveCorpusDocumentFile(filename, options);
  const ext = path.extname(file.name).toLowerCase();
  let raw = '';
  let kind: CorpusPreview['kind'] = 'text';

  if (ext === '.pdf') {
    kind = 'pdf';
    const pythonBin = options?.pythonBin || process.env.PYTHON_BIN || 'python3';
    try {
      raw = extractPdfTextPreview(file.absolutePath, pythonBin);
      if (!raw) {
        raw = '(No extractable text found in this PDF. It may be scanned/image-only.)';
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'PDF text extraction failed';
      raw = `(Visual PDF preview is still available. Text extract failed: ${message})`;
    }
  } else {
    kind = ext === '.md' ? 'markdown' : 'text';
    raw = fs.readFileSync(file.absolutePath, 'utf8');
  }

  const truncated = raw.length > PREVIEW_CHAR_LIMIT;
  return {
    name: file.name,
    kind,
    content: truncated ? `${raw.slice(0, PREVIEW_CHAR_LIMIT)}\n\n…(preview truncated)` : raw,
    truncated,
    size_bytes: file.size_bytes
  };
}

export interface ReindexResult {
  ok: boolean;
  document_count: number;
  indexed_chunks: number | null;
  stdout: string;
  stderr: string;
  command: string;
}

export function reindexCorpus(options?: {
  repoRoot?: string;
  curatedDir?: string;
  indexPath?: string;
  pythonBin?: string;
  timeoutMs?: number;
}): Promise<ReindexResult> {
  const repoRoot = resolveRepoRoot(options?.repoRoot);
  const curatedDir = resolveCuratedDir(repoRoot, options?.curatedDir);
  const indexPath = resolveIndexPath(repoRoot, options?.indexPath);
  const indexerDir = path.join(repoRoot, 'services', 'rag-indexer');
  const pythonBin = options?.pythonBin || process.env.PYTHON_BIN || 'python3';
  const timeoutMs = options?.timeoutMs ?? 180_000;

  fs.mkdirSync(path.dirname(indexPath), { recursive: true });

  const args = [
    '-m',
    'src.cli.run_ingest',
    '--curriculum-path',
    curatedDir,
    '--rubric-path',
    curatedDir,
    '--template-path',
    curatedDir,
    '--output',
    indexPath,
    '--chroma-path',
    path.join(repoRoot, 'data', 'processed', 'chroma')
  ];

  const command = `${pythonBin} ${args.join(' ')}`;

  return new Promise((resolve, reject) => {
    const child = spawn(pythonBin, args, {
      cwd: indexerDir,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Corpus reindex timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(
          new Error(
            `Corpus reindex failed (exit ${code}). ${stderr.trim() || stdout.trim() || 'No output'}`
          )
        );
        return;
      }
      const status = listCorpusStatus({ repoRoot, curatedDir, indexPath });
      resolve({
        ok: true,
        document_count: status.document_count,
        indexed_chunks: status.indexed_chunks,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        command
      });
    });
  });
}
