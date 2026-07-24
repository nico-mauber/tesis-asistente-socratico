import { useEffect, useState } from "react";
import { api, type Progress } from "../api/client";

const SCORE_LABEL = ["Sin demostrar", "Parcial", "Buena", "Completa"];
const SCORE_COLOR = ["bg-red-500", "bg-amber-500", "bg-sky-500", "bg-emerald-500"];

export function ProgressView({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .progress()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Error"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative glass rounded-2xl shadow-card w-full max-w-lg max-h-[85vh] overflow-y-auto animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 sticky top-0 glass">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-xl bg-brand-gradient grid place-items-center text-base shadow-glow-sm">
              📈
            </span>
            <h2 className="font-bold text-white">Mi progreso</h2>
          </div>
          <button onClick={onClose} className="btn-ghost h-8 w-8 grid place-items-center rounded-lg hover:bg-white/5">
            ✕
          </button>
        </div>

        <div className="p-5">
          {loading && <p className="text-gray-500 text-sm text-center py-8">Cargando…</p>}
          {error && <p className="text-red-400 text-sm text-center py-8">{error}</p>}

          {data && data.total_turns === 0 && (
            <div className="text-center py-10">
              <div className="text-3xl mb-3">🌱</div>
              <p className="text-gray-400 font-medium">Todavía no hay datos</p>
              <p className="text-sm text-gray-600 mt-1">Chateá con el tutor para empezar a medir tu comprensión.</p>
            </div>
          )}

          {data && data.total_turns > 0 && (
            <div className="space-y-6">
              {/* Resumen */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-ink-850 border border-white/10 rounded-xl p-4 text-center">
                  <div className="text-3xl font-extrabold text-white">{data.overall_avg}</div>
                  <div className="text-[11px] text-gray-500 uppercase tracking-wider mt-1">
                    Comprensión media (0–3)
                  </div>
                </div>
                <div className="bg-ink-850 border border-white/10 rounded-xl p-4 text-center">
                  <div className="text-3xl font-extrabold text-white">{data.total_turns}</div>
                  <div className="text-[11px] text-gray-500 uppercase tracking-wider mt-1">
                    Intervenciones
                  </div>
                </div>
              </div>

              {/* Línea de tiempo */}
              <div>
                <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-[0.15em] mb-2">
                  Evolución (más reciente a la derecha)
                </h3>
                <div className="flex items-end gap-1 h-24 bg-ink-850 border border-white/10 rounded-xl p-3">
                  {data.timeline.slice(-40).map((score, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-sm ${SCORE_COLOR[score]} min-w-[3px] transition-all`}
                      style={{ height: `${((score + 0.3) / 3.3) * 100}%` }}
                      title={`${SCORE_LABEL[score]} (${score})`}
                    />
                  ))}
                </div>
              </div>

              {/* Por tema */}
              <div>
                <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-[0.15em] mb-2">
                  Por tema
                </h3>
                <div className="space-y-2">
                  {data.per_topic.map((t) => (
                    <div key={t.topic_order} className="bg-ink-850 border border-white/10 rounded-xl p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-white truncate">
                          <span className="text-brand-300 mr-1.5">{t.topic_order}.</span>
                          {t.topic_name}
                        </span>
                        <span className="text-xs text-gray-500 shrink-0 ml-2">{t.turns} turnos</span>
                      </div>
                      <div className="h-2 rounded-full bg-ink-700 overflow-hidden">
                        <div
                          className={`h-full ${SCORE_COLOR[Math.round(t.avg_score)]} transition-all`}
                          style={{ width: `${(t.avg_score / 3) * 100}%` }}
                        />
                      </div>
                      <div className="flex justify-between mt-1">
                        <span className="text-[11px] text-gray-600">media {t.avg_score}</span>
                        <span className="text-[11px] text-gray-600">
                          último: {SCORE_LABEL[t.last_score]}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
