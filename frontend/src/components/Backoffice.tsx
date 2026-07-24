import { useState, useEffect, useRef } from "react";
import { api, type Topic, type AdminDocument } from "../api/client";

type AdminTopic = Topic & { is_active: boolean };

interface UploadJob {
  jobId: string;
  filename: string;
  topicOrder: number;
  status: "processing" | "done" | "error";
  chunks: number;
  message: string;
}

// ── New topic form ─────────────────────────────────────────────────────────────

function NewTopicForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [order, setOrder] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    if (!name.trim() || order === "") return;
    setLoading(true);
    setError("");
    try {
      await api.adminCreateTopic({
        name: name.trim(),
        description: description.trim(),
        topic_order: parseInt(order),
      });
      setName(""); setDescription(""); setOrder("");
      onCreated();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al crear tema");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-ink-850 rounded-xl p-4 border border-white/10">
      <h3 className="text-sm font-semibold text-gray-200 mb-3 flex items-center gap-2">
        <span className="text-brand-300">＋</span> Nuevo tema
      </h3>
      <div className="flex gap-2 mb-2">
        <input
          type="number"
          placeholder="N°"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
          className="field w-16 text-center px-2"
        />
        <input
          type="text"
          placeholder="Nombre del tema"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="field flex-1"
        />
      </div>
      <input
        type="text"
        placeholder="Descripción (opcional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="field mb-3"
      />
      {error && <p className="text-red-400 text-xs mb-2">{error}</p>}
      <button
        onClick={handleCreate}
        disabled={loading || !name.trim() || order === ""}
        className="btn-primary w-full py-2 text-sm"
      >
        {loading ? "Creando…" : "Agregar tema"}
      </button>
    </div>
  );
}

// ── Upload area ───────────────────────────────────────────────────────────────

function UploadArea({ topic, onJob }: { topic: AdminTopic; onJob: (job: UploadJob) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    for (const file of Array.from(files)) {
      if (!/\.(pdf|docx|txt|md)$/i.test(file.name)) continue;
      try {
        const res = await api.adminUploadPdf(topic.topic_order, topic.name, file);
        onJob({ jobId: res.job_id, filename: file.name, topicOrder: topic.topic_order, status: "processing", chunks: 0, message: res.message });
      } catch (e: unknown) {
        onJob({
          jobId: crypto.randomUUID(),
          filename: file.name,
          topicOrder: topic.topic_order,
          status: "error",
          chunks: 0,
          message: e instanceof Error ? e.message : "Error desconocido",
        });
      }
    }
    setUploading(false);
  }

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
      className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
        dragging
          ? "border-brand-500 bg-brand-500/10 scale-[1.01]"
          : "border-white/15 hover:border-brand-500/50 hover:bg-white/[0.02]"
      } ${uploading ? "opacity-50 pointer-events-none" : ""}`}
    >
      <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-ink-800 border border-white/10 grid place-items-center text-2xl">
        📄
      </div>
      <p className="text-sm text-gray-300 font-medium">
        {uploading ? "Subiendo…" : "Arrastrá archivos o hacé click para subir"}
      </p>
      <p className="text-xs text-gray-600 mt-1">PDF, Word (.docx) o texto (.txt, .md) · se indexan automáticamente</p>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}

// ── Live job row (progreso de subida en curso) ──────────────────────────────────

function JobRow({ job, onUpdate }: { job: UploadJob; onUpdate: (j: UploadJob) => void }) {
  useEffect(() => {
    if (job.status !== "processing") return;
    const interval = setInterval(async () => {
      const status = await api.adminJobStatus(job.jobId);
      onUpdate({ ...job, status: status.status as UploadJob["status"], chunks: status.chunks, message: status.message });
      if (status.status !== "processing") clearInterval(interval);
    }, 1500);
    return () => clearInterval(interval);
  }, [job.jobId, job.status]);

  const isError = job.status === "error";
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-white/5 last:border-0">
      <span className={`h-7 w-7 rounded-lg grid place-items-center text-xs font-bold shrink-0 ${isError ? "bg-red-500/15 text-red-400" : "bg-brand-500/15 text-brand-300"}`}>
        {isError ? "✕" : <span className="h-3 w-3 rounded-full border-2 border-brand-300/40 border-t-brand-300 animate-spin" />}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-gray-200 truncate font-medium">{job.filename}</p>
        <p className="text-[11px] text-gray-500 truncate">{job.message}</p>
      </div>
    </div>
  );
}

// ── Document row (registro persistente) ─────────────────────────────────────────

function DocumentRow({
  doc,
  owned,
  onDelete,
}: {
  doc: AdminDocument;
  owned: boolean;
  onDelete: (d: AdminDocument) => void;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-white/5 last:border-0">
      <span className="h-7 w-7 rounded-lg grid place-items-center text-xs shrink-0 bg-emerald-500/15 text-emerald-400">
        ✓
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-gray-200 truncate font-medium">{doc.filename}</p>
        <p className="text-[11px] text-gray-500 truncate">
          {doc.chunk_count} chunks · Tema {doc.topic_order} — {doc.topic_name}
        </p>
      </div>
      {owned ? (
        <button
          onClick={() => onDelete(doc)}
          className="h-7 w-7 grid place-items-center rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-all shrink-0"
          aria-label="Eliminar documento"
          title="Eliminar este PDF"
        >
          ✕
        </button>
      ) : (
        <span
          className="h-7 w-7 grid place-items-center text-gray-600 shrink-0 cursor-help"
          title={`Heredado del tema ${doc.topic_order}. Navegá a ese tema para borrarlo.`}
        >
          🔒
        </span>
      )}
    </div>
  );
}

// ── Main backoffice ───────────────────────────────────────────────────────────

export function Backoffice({ onExit }: { onExit: () => void }) {
  const [topics, setTopics] = useState<AdminTopic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<AdminTopic | null>(null);
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const [documents, setDocuments] = useState<AdminDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false); // drawer móvil

  async function loadTopics() {
    const list = await api.adminTopics();
    setTopics(list);
  }

  async function loadDocuments(topicOrder: number) {
    setDocsLoading(true);
    try {
      setDocuments(await api.adminDocuments(topicOrder));
    } catch {
      setDocuments([]);
    } finally {
      setDocsLoading(false);
    }
  }

  useEffect(() => { loadTopics(); }, []);

  async function handleDeleteTopic(topic: AdminTopic) {
    if (!confirm(`¿Eliminar "${topic.name}"? Se borrarán el tema y todos sus documentos indexados.`)) return;
    try {
      await api.adminDeleteTopic(topic.id);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Error al borrar el tema");
      return;
    }
    if (selectedTopic?.id === topic.id) setSelectedTopic(null);
    loadTopics();
  }

  function selectTopic(topic: AdminTopic) {
    setSelectedTopic(topic);
    setSidebarOpen(false);       // cerrar drawer al elegir en móvil
    loadDocuments(topic.topic_order);
  }

  async function handleDeleteDocument(doc: AdminDocument) {
    if (!confirm(`¿Eliminar "${doc.filename}"? Se borrarán sus fragmentos indexados.`)) return;
    try {
      await api.adminDeleteDocument(doc.id);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Error al borrar el documento");
      return;
    }
    if (selectedTopic) loadDocuments(selectedTopic.topic_order);
  }

  function addJob(job: UploadJob) {
    setJobs((prev) => [job, ...prev]);
  }

  function updateJob(updated: UploadJob) {
    setJobs((prev) => prev.map((j) => (j.jobId === updated.jobId ? updated : j)));
    // Al terminar una ingestión, el documento ya quedó registrado: refrescar la lista.
    if (updated.status === "done") {
      if (selectedTopic) loadDocuments(selectedTopic.topic_order);
      // Quitar el job en curso (ya se refleja en la lista persistida)
      setTimeout(() => setJobs((prev) => prev.filter((j) => j.jobId !== updated.jobId)), 400);
    }
  }

  // Jobs en curso/errores del tema seleccionado (progreso en vivo)
  const liveJobs = selectedTopic
    ? jobs.filter((j) => j.topicOrder === selectedTopic.topic_order && j.status !== "done")
    : [];

  const sidebar = (
    <aside className="w-72 max-w-[80vw] border-r border-white/10 glass flex flex-col h-full">
      <div className="p-4 border-b border-white/10">
        <h2 className="text-[11px] font-bold text-gray-400 uppercase tracking-[0.15em] mb-3">Temas</h2>
        <NewTopicForm onCreated={loadTopics} />
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {topics.length === 0 && (
          <p className="text-xs text-gray-600 text-center mt-8 px-4">
            No hay temas todavía. Creá el primero arriba.
          </p>
        )}
        {topics.map((topic) => {
          const active = selectedTopic?.id === topic.id;
          return (
            <div
              key={topic.id}
              onClick={() => selectTopic(topic)}
              className={`flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl cursor-pointer mb-1 transition-all group ${
                active ? "bg-brand-gradient text-white shadow-glow-sm" : "hover:bg-white/5 text-gray-300"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`grid place-items-center h-6 w-6 rounded-lg text-[11px] font-bold shrink-0 ${
                    active ? "bg-white/20 text-white" : "bg-ink-800 text-brand-300"
                  }`}
                >
                  {topic.topic_order}
                </span>
                <span className="text-sm font-medium truncate">{topic.name}</span>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); handleDeleteTopic(topic); }}
                className={`text-sm ml-1 flex-shrink-0 h-6 w-6 grid place-items-center rounded-lg opacity-0 group-hover:opacity-100 transition-all ${
                  active ? "text-blue-100 hover:bg-white/20" : "text-gray-500 hover:text-red-400 hover:bg-red-500/10"
                }`}
                aria-label="Eliminar tema"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 h-14 border-b border-white/10 glass shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="md:hidden btn-ghost h-9 w-9 grid place-items-center rounded-lg hover:bg-white/5 text-lg"
            aria-label="Menú de temas"
          >
            ☰
          </button>
          <div className="h-8 w-8 rounded-xl bg-brand-gradient grid place-items-center text-base shadow-glow-sm shrink-0">
            🏫
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-white text-sm leading-tight">Panel del Profesor</h1>
            <p className="text-[11px] text-gray-500 leading-tight hidden sm:block">
              Bases de Datos 2 — Gestión de contenidos
            </p>
          </div>
        </div>
        <button
          onClick={onExit}
          className="btn-ghost text-xs font-medium px-2.5 py-1.5 rounded-lg hover:bg-white/5"
        >
          <span className="hidden sm:inline">← Volver al chat</span>
          <span className="sm:hidden text-base">💬</span>
        </button>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Sidebar estático (md+) */}
        <div className="hidden md:flex">{sidebar}</div>

        {/* Drawer móvil */}
        {sidebarOpen && (
          <div className="md:hidden fixed inset-0 z-30 flex">
            <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={() => setSidebarOpen(false)} />
            <div className="relative z-10 h-full animate-scale-in origin-left">{sidebar}</div>
          </div>
        )}

        {/* Panel principal */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!selectedTopic ? (
            <div className="flex items-center justify-center h-full text-gray-500 px-6">
              <div className="text-center animate-fade-up">
                <div className="mx-auto mb-4 h-14 w-14 rounded-2xl bg-ink-800 border border-white/10 grid place-items-center text-2xl">
                  📚
                </div>
                <p className="text-gray-400 font-medium">Seleccioná un tema</p>
                <p className="text-sm text-gray-600 mt-1">
                  <span className="md:hidden">Tocá ☰ para ver la lista.</span>
                  <span className="hidden md:inline">Elegí uno de la izquierda para subir documentos.</span>
                </p>
              </div>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto animate-fade-up">
              <div className="mb-6">
                <div className="flex items-center gap-3">
                  <span className="grid place-items-center h-10 w-10 rounded-xl bg-brand-gradient text-white font-bold shadow-glow-sm">
                    {selectedTopic.topic_order}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white">{selectedTopic.name}</h2>
                </div>
                {selectedTopic.description && (
                  <p className="text-gray-500 text-sm mt-2">{selectedTopic.description}</p>
                )}
              </div>

              <div className="mb-6">
                <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-[0.15em] mb-3">
                  Subir documentos
                </h3>
                <UploadArea topic={selectedTopic} onJob={addJob} />
              </div>

              {/* Progreso de subidas en curso */}
              {liveJobs.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-[0.15em] mb-3">
                    Procesando
                  </h3>
                  <div className="glass rounded-2xl px-4 py-1 shadow-card">
                    {liveJobs.map((job) => (
                      <JobRow key={job.jobId} job={job} onUpdate={updateJob} />
                    ))}
                  </div>
                </div>
              )}

              {/* Documentos cargados (acumulativo: este tema + anteriores) */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-[0.15em]">
                    Documentos cargados
                  </h3>
                  <span className="text-[11px] font-semibold text-brand-300 bg-brand-500/10 px-2 py-0.5 rounded-md">
                    {documents.length} {documents.length === 1 ? "PDF" : "PDFs"}
                  </span>
                </div>

                {docsLoading ? (
                  <p className="text-xs text-gray-600 text-center py-6">Cargando…</p>
                ) : documents.length === 0 ? (
                  <div className="text-center py-8 bg-ink-850/50 border border-white/10 rounded-2xl">
                    <div className="text-2xl mb-2">🗂️</div>
                    <p className="text-sm text-gray-500">Todavía no hay documentos para este tema.</p>
                  </div>
                ) : (
                  <>
                    <div className="glass rounded-2xl px-4 py-1 shadow-card">
                      {documents.map((doc) => (
                        <DocumentRow
                          key={doc.id}
                          doc={doc}
                          owned={doc.topic_order === selectedTopic.topic_order}
                          onDelete={handleDeleteDocument}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-gray-600 mt-2">
                      Vista acumulativa: incluye los temas anteriores (🔒 = heredado, se borra desde su tema).
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
