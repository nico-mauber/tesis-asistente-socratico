import { useEffect, useState } from "react";
import { api, type SessionSummary } from "../api/client";

interface Props {
  onClose: () => void;
  onOpen: (session: SessionSummary) => void;
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleString("es-UY", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function ChatHistory({ onClose, onOpen }: Props) {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    api
      .chatSessions()
      .then(setSessions)
      .catch((e) => setError(e instanceof Error ? e.message : "Error"))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  async function handleDelete(e: React.MouseEvent, id: number) {
    e.stopPropagation();
    if (!confirm("¿Borrar esta conversación? No se puede deshacer.")) return;
    try {
      await api.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "No se pudo borrar");
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative glass rounded-2xl shadow-card w-full max-w-lg max-h-[85vh] overflow-y-auto animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 sticky top-0 glass">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-xl bg-brand-gradient grid place-items-center text-base shadow-glow-sm">
              🕘
            </span>
            <h2 className="font-bold text-white">Historial de chats</h2>
          </div>
          <button onClick={onClose} className="btn-ghost h-8 w-8 grid place-items-center rounded-lg hover:bg-white/5">
            ✕
          </button>
        </div>

        <div className="p-4">
          {loading && <p className="text-gray-500 text-sm text-center py-8">Cargando…</p>}
          {error && <p className="text-red-400 text-sm text-center py-8">{error}</p>}

          {!loading && !error && sessions.length === 0 && (
            <div className="text-center py-10">
              <div className="text-3xl mb-3">💬</div>
              <p className="text-gray-400 font-medium">Todavía no hay conversaciones</p>
              <p className="text-sm text-gray-600 mt-1">Empezá a chatear y van a aparecer acá.</p>
            </div>
          )}

          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                onClick={() => onOpen(s)}
                className="group flex items-center gap-3 bg-ink-850 hover:bg-ink-800 border border-white/10 hover:border-brand-500/40 rounded-xl p-3 cursor-pointer transition-all"
              >
                <span className="grid place-items-center h-8 w-8 rounded-lg bg-ink-800 text-brand-300 text-xs font-bold shrink-0">
                  {s.topic_order}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-100 font-medium truncate">{s.preview}</p>
                  <p className="text-[11px] text-gray-500 truncate">
                    {s.topic_name} · {s.message_count} mensajes · {formatDate(s.last_activity)}
                  </p>
                </div>
                <button
                  onClick={(e) => handleDelete(e, s.id)}
                  className="h-7 w-7 grid place-items-center rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all shrink-0"
                  aria-label="Borrar conversación"
                  title="Borrar conversación"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
