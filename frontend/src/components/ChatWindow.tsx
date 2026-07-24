import { useEffect, useRef, useState } from "react";
import { MessageBubble } from "./MessageBubble";
import { useChat } from "../hooks/useChat";
import type { Topic } from "../api/client";

interface Props {
  topic: Topic;
  onChangeTopic: () => void;
  onOpenHistory: () => void;
  resumeSessionId?: number | null;
}

export function ChatWindow({ topic, onChangeTopic, onOpenHistory, resumeSessionId }: Props) {
  const { messages, loading, error, sendMessage, loadSession, resumeLatest, startNew, rewindFrom } =
    useChat(topic.topic_order);
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Al entrar a un tema (o abrir una sesión del historial): cargar el chat correspondiente.
  useEffect(() => {
    if (resumeSessionId != null) loadSession(resumeSessionId);
    else resumeLatest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic.id, resumeSessionId]);

  // Auto-resize del textarea
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  }, [input]);

  function handleSend() {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    sendMessage(text);
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/10 glass shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-brand-gradient grid place-items-center text-sm font-bold text-white shadow-glow-sm shrink-0">
            {topic.topic_order}
          </div>
          <div className="min-w-0">
            <span className="text-[11px] text-brand-300/80 uppercase tracking-wider font-semibold">
              Estudiando
            </span>
            <h2 className="font-bold text-white leading-tight truncate">{topic.name}</h2>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onOpenHistory}
            className="text-xs font-medium text-gray-400 hover:text-white border border-white/10 hover:border-brand-500/50 rounded-lg px-2.5 py-1.5 transition-all"
            title="Historial de chats"
          >
            🕘 <span className="hidden sm:inline">Historial</span>
          </button>
          <button
            onClick={startNew}
            className="text-xs font-medium text-gray-400 hover:text-white border border-white/10 hover:border-brand-500/50 rounded-lg px-2.5 py-1.5 transition-all"
            title="Empezar un chat nuevo"
          >
            ＋ <span className="hidden sm:inline">Nuevo</span>
          </button>
          <button
            onClick={onChangeTopic}
            className="text-xs font-medium text-brand-300 hover:text-white border border-white/10 hover:border-brand-500/50 rounded-lg px-2.5 py-1.5 transition-all"
          >
            <span className="hidden sm:inline">Cambiar tema</span>
            <span className="sm:hidden">Tema</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-3xl mx-auto">
          {messages.length === 0 && !loading && (
            <div className="text-center mt-12 sm:mt-20 animate-fade-up">
              <div className="mx-auto mb-5 h-16 w-16 rounded-2xl bg-brand-gradient grid place-items-center text-3xl shadow-glow">
                🎓
              </div>
              <p className="text-xl font-bold text-white">¿Qué querés aprender hoy?</p>
              <p className="text-sm text-gray-500 mt-2 max-w-sm mx-auto">
                Hacé una pregunta sobre{" "}
                <strong className="text-brand-300">{topic.name}</strong> y construyamos la
                respuesta juntos.
              </p>
            </div>
          )}
          {messages.map((msg, i) => (
            <MessageBubble key={msg.id ?? `tmp-${i}`} message={msg} onRewind={rewindFrom} />
          ))}
          {error && (
            <div className="text-red-300 text-sm text-center py-2.5 px-4 bg-red-500/10 border border-red-500/20 rounded-xl animate-fade-in">
              {error}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input */}
      <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-white/10 glass shrink-0">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-end gap-2 bg-ink-850 border border-white/10 rounded-2xl p-2 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30 transition-all">
            <textarea
              ref={taRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Escribí tu pregunta…"
              disabled={loading}
              rows={1}
              className="flex-1 resize-none bg-transparent text-gray-100 placeholder-gray-500 px-2.5 py-1.5 text-sm focus:outline-none disabled:opacity-50 max-h-40"
            />
            <button
              onClick={handleSend}
              disabled={loading || !input.trim()}
              className="btn-primary h-9 w-9 grid place-items-center text-base shrink-0"
              aria-label="Enviar"
            >
              {loading ? (
                <span className="h-3.5 w-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              ) : (
                "↑"
              )}
            </button>
          </div>
          <p className="text-[11px] text-gray-600 mt-2 text-center">
            El tutor te guía con preguntas, no con respuestas directas. ·{" "}
            <span className="hidden sm:inline">Enter para enviar, Shift+Enter para salto de línea.</span>
          </p>
        </div>
      </div>
    </div>
  );
}
