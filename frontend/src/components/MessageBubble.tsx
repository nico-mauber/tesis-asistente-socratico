import type { ChatMessage } from "../hooks/useChat";

interface Props {
  message: ChatMessage;
  onRewind?: (messageId: number) => void;
}

export function MessageBubble({ message, onRewind }: Props) {
  const isUser = message.role === "user";
  const isEmpty = !message.content;
  const canRewind = isUser && message.id != null && onRewind;

  function handleRewind() {
    if (message.id == null || !onRewind) return;
    if (confirm("¿Retomar el chat desde este mensaje? Se borrará todo lo que viene después y el tutor responderá de nuevo.")) {
      onRewind(message.id);
    }
  }

  return (
    <div className={`group flex items-end gap-2.5 mb-4 animate-fade-up ${isUser ? "flex-row-reverse" : ""}`}>
      {/* Avatar */}
      <div
        className={`h-8 w-8 rounded-xl grid place-items-center text-sm shrink-0 ${
          isUser ? "bg-ink-700 border border-white/10" : "bg-brand-gradient shadow-glow-sm"
        }`}
      >
        {isUser ? "👤" : "🎓"}
      </div>

      {/* Bubble + acción */}
      <div className={`max-w-[80%] sm:max-w-[72%] flex flex-col ${isUser ? "items-end" : "items-start"}`}>
        <div
          className={`px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-card ${
            isUser
              ? "bg-brand-gradient text-white rounded-2xl rounded-br-md"
              : "bg-ink-850 text-gray-100 border border-white/10 rounded-2xl rounded-bl-md"
          }`}
        >
          {isEmpty ? <TypingDots /> : message.content}
        </div>

        {canRewind && (
          <button
            onClick={handleRewind}
            className="mt-1 text-[11px] text-gray-500 hover:text-brand-300 opacity-0 group-hover:opacity-100 transition-opacity"
            title="Borra lo posterior y el tutor responde de nuevo desde aquí"
          >
            ↩ Retomar desde aquí
          </button>
        )}
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-brand-300 animate-bounce-dot"
          style={{ animationDelay: `${i * 0.16}s` }}
        />
      ))}
    </span>
  );
}
