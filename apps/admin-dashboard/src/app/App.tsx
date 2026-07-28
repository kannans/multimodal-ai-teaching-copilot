import { ChangeEvent, DragEvent, FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import {
  CorpusFileInfo,
  CorpusPreview,
  CorpusStatus,
  deleteCorpusDocument,
  fetchCorpusPreview,
  fetchCorpusStatus,
  reindexCorpus,
  uploadCorpusDocument
} from '../services/api-client/adminApi';
import '../styles/app.css';

const PAGE_SIZE = 8;

type TypeFilter = 'all' | 'md' | 'txt' | 'pdf';
type UploadMode = 'file' | 'paste';

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  return `${(size / 1024).toFixed(1)} KB`;
}

function fileExtension(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function isSupportedFile(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith('.md') || lower.endsWith('.txt') || lower.endsWith('.pdf');
}

export default function App() {
  const [status, setStatus] = useState<CorpusStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pasteName, setPasteName] = useState('standards-custom-topic.md');
  const [pasteContent, setPasteContent] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<CorpusPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState<UploadMode>('file');
  const [dragActive, setDragActive] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchCorpusStatus();
      setStatus(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load corpus status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const filteredFiles = useMemo(() => {
    const files = status?.files ?? [];
    const query = filterQuery.trim().toLowerCase();
    return files.filter((file) => {
      const ext = fileExtension(file.name);
      if (typeFilter !== 'all' && ext !== typeFilter) {
        return false;
      }
      if (query && !file.name.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [status?.files, filterQuery, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredFiles.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageFiles = filteredFiles.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [filterQuery, typeFilter, status?.document_count]);

  async function uploadDocument(
    filename: string,
    content: string,
    encoding: 'utf8' | 'base64' = 'utf8'
  ) {
    setUploading(true);
    setError(null);
    setMessage(null);
    try {
      const result = await uploadCorpusDocument({ filename, content, encoding });
      setStatus(result.status);
      setMessage(`Saved ${result.file.name}. Process the corpus before teacher generation uses it.`);
      setPasteContent('');
      setUploadOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function onPasteSubmit(event: FormEvent) {
    event.preventDefault();
    if (!pasteName.trim() || !pasteContent.trim()) {
      setError('Provide a .md/.txt filename and document content.');
      return;
    }
    await uploadDocument(pasteName.trim(), pasteContent, 'utf8');
  }

  function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = String(reader.result || '');
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        resolve(base64);
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  async function processLocalFile(file: File) {
    if (!isSupportedFile(file.name)) {
      setError('Only .md, .txt, and .pdf files are supported.');
      return;
    }
    if (file.name.toLowerCase().endsWith('.pdf')) {
      const content = await fileToBase64(file);
      await uploadDocument(file.name, content, 'base64');
      return;
    }
    const content = await file.text();
    await uploadDocument(file.name, content, 'utf8');
  }

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await processLocalFile(file);
  }

  async function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    await processLocalFile(file);
  }

  async function onPreview(file: CorpusFileInfo) {
    setPreviewLoading(true);
    setError(null);
    try {
      const payload = await fetchCorpusPreview(file.name);
      setPreview(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setPreviewLoading(false);
    }
  }

  async function onDelete(filename: string) {
    if (!window.confirm(`Remove ${filename} from the curriculum corpus?`)) {
      return;
    }
    setError(null);
    setMessage(null);
    try {
      const result = await deleteCorpusDocument(filename);
      setStatus(result.status);
      setMessage(`Deleted ${filename}. Re-index to refresh the searchable knowledge base.`);
      if (preview?.name === filename) {
        setPreview(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function onReindex() {
    setReindexing(true);
    setError(null);
    setMessage(null);
    try {
      const result = await reindexCorpus();
      setStatus(result.status);
      setMessage(
        `Corpus processed: ${result.document_count} document(s), ${
          result.indexed_chunks ?? '—'
        } indexed chunk(s). Teachers’ new generations will use this knowledge base.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reindex failed');
    } finally {
      setReindexing(false);
    }
  }

  return (
    <div className="shell">
      <aside className="rail" aria-label="Admin navigation">
        <div className="rail-brand">
          <p className="rail-mark">Chalk</p>
          <h1>Corpus Admin</h1>
          <p className="rail-tag">School curriculum knowledge base for grounded lesson generation.</p>
        </div>

        <nav className="rail-nav">
          <button type="button" className="rail-link active" aria-current="page">
            Library
          </button>
          <button
            type="button"
            className="rail-link"
            onClick={() => {
              setUploadOpen(true);
              setUploadMode('file');
            }}
          >
            Add document
          </button>
        </nav>

        <div className="rail-foot">
          <p>
            Teachers work at <code>localhost:5173</code>. This portal only manages corpus files.
          </p>
          <p className="rail-note">After uploads, run Process so the searchable index updates.</p>
        </div>
      </aside>

      <main className="workspace">
        <header className="workspace-header">
          <div>
            <p className="eyebrow">Curriculum library</p>
            <h2>Documents in the knowledge base</h2>
          </div>
          <div className="workspace-actions">
            <button type="button" className="ghost" onClick={() => void loadStatus()} disabled={loading || reindexing}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setUploadOpen(true);
                setUploadMode('file');
              }}
              disabled={uploading || reindexing}
            >
              Add document
            </button>
            <button type="button" className="primary" onClick={() => void onReindex()} disabled={reindexing || uploading}>
              {reindexing ? 'Processing…' : 'Process corpus'}
            </button>
          </div>
        </header>

        {error ? <p className="banner error">{error}</p> : null}
        {message ? <p className="banner success">{message}</p> : null}

        {status ? (
          <section className="stat-strip" aria-label="Corpus status">
            <article>
              <strong>{status.document_count}</strong>
              <span>Documents</span>
            </article>
            <article>
              <strong>{status.indexed_chunks ?? '—'}</strong>
              <span>Indexed chunks</span>
            </article>
            <article>
              <strong>
                {status.index_updated_at
                  ? new Date(status.index_updated_at).toLocaleString()
                  : 'Not built yet'}
              </strong>
              <span>Last index build</span>
            </article>
          </section>
        ) : null}

        <section className="library-panel">
          <div className="library-toolbar">
            <label className="field">
              <span>Search</span>
              <input
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Filter by filename…"
              />
            </label>
            <label className="field narrow">
              <span>Type</span>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}>
                <option value="all">All types</option>
                <option value="md">Markdown</option>
                <option value="txt">Text</option>
                <option value="pdf">PDF</option>
              </select>
            </label>
          </div>

          {loading && !status ? <p className="empty">Loading library…</p> : null}
          {status && filteredFiles.length === 0 ? (
            <div className="empty-state">
              <h3>{status.files.length === 0 ? 'Library is empty' : 'No matches'}</h3>
              <p>
                {status.files.length === 0
                  ? 'Add a standards, pacing, or pedagogy document to start grounding generation.'
                  : 'Try a different search or file type.'}
              </p>
              {status.files.length === 0 ? (
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    setUploadOpen(true);
                    setUploadMode('file');
                  }}
                >
                  Add first document
                </button>
              ) : null}
            </div>
          ) : null}

          {pageFiles.length > 0 ? (
            <>
              <div className="table-wrap">
                <table className="corpus-table">
                  <thead>
                    <tr>
                      <th className="col-file">File</th>
                      <th className="col-size">Size</th>
                      <th className="col-updated">Updated</th>
                      <th className="col-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageFiles.map((file) => (
                      <tr key={file.name}>
                        <td className="col-file">
                          <code className="filename" title={file.name}>
                            {file.name}
                          </code>
                          <span className="type-chip">{fileExtension(file.name) || 'file'}</span>
                        </td>
                        <td className="col-size">{formatBytes(file.size_bytes)}</td>
                        <td className="col-updated">{new Date(file.updated_at).toLocaleString()}</td>
                        <td className="col-actions">
                          <div className="row-actions">
                            <button
                              type="button"
                              className="ghost"
                              disabled={reindexing || previewLoading}
                              onClick={() => void onPreview(file)}
                            >
                              Preview
                            </button>
                            <button
                              type="button"
                              className="ghost danger"
                              disabled={reindexing}
                              onClick={() => void onDelete(file.name)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pagination">
                <span>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredFiles.length)} of {filteredFiles.length}
                </span>
                <div className="pagination-buttons">
                  <button
                    type="button"
                    className="ghost"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    Previous
                  </button>
                  <span>
                    Page {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="ghost"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </section>
      </main>

      {uploadOpen ? (
        <div
          className="drawer-backdrop"
          role="presentation"
          onClick={() => {
            if (!uploading) setUploadOpen(false);
          }}
        >
          <aside
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="drawer-header">
              <div>
                <p className="eyebrow">New corpus entry</p>
                <h2 id="upload-title">Add document</h2>
              </div>
              <button type="button" className="ghost" onClick={() => setUploadOpen(false)} disabled={uploading}>
                Close
              </button>
            </header>

            <div className="mode-tabs" role="tablist" aria-label="Upload method">
              <button
                type="button"
                role="tab"
                aria-selected={uploadMode === 'file'}
                className={uploadMode === 'file' ? 'active' : ''}
                onClick={() => setUploadMode('file')}
              >
                Upload file
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={uploadMode === 'paste'}
                className={uploadMode === 'paste' ? 'active' : ''}
                onClick={() => setUploadMode('paste')}
              >
                Paste text
              </button>
            </div>

            {uploadMode === 'file' ? (
              <div className="drawer-body">
                <label
                  className={`dropzone ${dragActive ? 'active' : ''}`}
                  onDragEnter={(event) => {
                    event.preventDefault();
                    setDragActive(true);
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={(event) => {
                    event.preventDefault();
                    setDragActive(false);
                  }}
                  onDrop={(event) => void onDrop(event)}
                >
                  <input
                    type="file"
                    accept=".md,.txt,.pdf,text/plain,text/markdown,application/pdf"
                    onChange={(e) => void onFileChange(e)}
                    disabled={uploading || reindexing}
                  />
                  <strong>{uploading ? 'Uploading…' : 'Drop a file here'}</strong>
                  <span>or click to browse · .md, .txt, .pdf</span>
                </label>
                <p className="hint">
                  Text PDFs extract on Process. Scanned/image-only PDFs need OCR (not supported yet).
                </p>
              </div>
            ) : (
              <form className="drawer-body paste-form" onSubmit={onPasteSubmit}>
                <label className="field">
                  <span>Filename</span>
                  <input
                    value={pasteName}
                    onChange={(e) => setPasteName(e.target.value)}
                    placeholder="standards-topic.md"
                  />
                </label>
                <label className="field grow">
                  <span>Content</span>
                  <textarea
                    rows={14}
                    value={pasteContent}
                    onChange={(e) => setPasteContent(e.target.value)}
                    placeholder={'# Grade X — Topic standards\n\n## Curriculum expectations\n- ...'}
                  />
                </label>
                <button type="submit" className="primary" disabled={uploading || reindexing}>
                  {uploading ? 'Saving…' : 'Save to corpus'}
                </button>
              </form>
            )}
          </aside>
        </div>
      ) : null}

      {preview || previewLoading ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!previewLoading) setPreview(null);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="preview-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 id="preview-title">Preview</h2>
                {preview ? (
                  <p className="hint">
                    {preview.name} · {preview.kind}
                    {preview.truncated ? ' · truncated' : ''}
                  </p>
                ) : (
                  <p className="hint">Loading preview…</p>
                )}
              </div>
              <button type="button" className="ghost" onClick={() => setPreview(null)} disabled={previewLoading}>
                Close
              </button>
            </div>
            <pre className="preview-body">{previewLoading ? 'Loading…' : preview?.content || ''}</pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}
