import { useState, useCallback } from "react";
import { api, type SessionMessage } from "../api/client";

export interface ChatMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
}

function toChatMessages(msgs: SessionMessage[]): ChatMessage[] {
  return msgs.map((m) => ({ id: m.id, role: m.role, content: m.content }));
}

export function useChat(topicOrder: number) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Recarga los mensajes persistidos de una sesión (hidrata ids) y los muestra.
  const hydrate = useCallback(async (sid: number) => {
    try {
      const msgs = await api.sessionMessages(sid);
      setMessages(toChatMessages(msgs));
    } catch {
      /* deja el estado local si falla la recarga */
    }
  }, []);

  // Carga una sesión existente (al abrirla desde el historial o al retomar el último chat)
  const loadSession = useCallback(async (sid: number) => {
    setError(null);
    setLoading(true);
    try {
      const msgs = await api.sessionMessages(sid);
      setMessages(toChatMessages(msgs));
      setSessionId(sid);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar el chat");
    } finally {
      setLoading(false);
    }
  }, []);

  // Retoma automáticamente el último chat del tema; si no hay, queda vacío.
  const resumeLatest = useCallback(async () => {
    setError(null);
    setSessionId(null);
    setMessages([]);
    try {
      const sessions = await api.chatSessions(topicOrder);
      if (sessions.length > 0) {
        await loadSession(sessions[0].id); // vienen ordenadas por actividad desc
      }
    } catch {
      /* sin historial: chat vacío */
    }
  }, [topicOrder, loadSession]);

  const startNew = useCallback(() => {
    setMessages([]);
    setSessionId(null);
    setError(null);
    setLoading(false);
  }, []);

  const appendToken = useCallback((token: string) => {
    setMessages((prev) => {
      const updated = [...prev];
      const last = updated[updated.length - 1];
      updated[updated.length - 1] = { ...last, content: last.content + token };
      return updated;
    });
  }, []);

  const sendMessage = useCallback(
    (text: string) => {
      if (loading || !text.trim()) return;
      setLoading(true);
      setError(null);

      setMessages((prev) => [...prev, { role: "user", content: text }]);
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      api.chatStream(
        text,
        topicOrder,
        sessionId,
        appendToken,
        (newSessionId) => {
          setSessionId(newSessionId);
          setLoading(false);
          hydrate(newSessionId); // recupera los ids de los mensajes recién creados
        },
        (err) => {
          setError(err);
          setLoading(false);
        }
      );
    },
    [topicOrder, sessionId, loading, appendToken, hydrate]
  );

  // "Retomar desde aquí": borra lo posterior a X y regenera la respuesta del tutor.
  const rewindFrom = useCallback(
    async (messageId: number) => {
      if (!sessionId || loading) return;
      setLoading(true);
      setError(null);
      try {
        await api.rewindChat(sessionId, messageId);
        const msgs = await api.sessionMessages(sessionId); // queda hasta X (mensaje del alumno)
        setMessages([...toChatMessages(msgs), { role: "assistant", content: "" }]);

        api.regenerateStream(
          sessionId,
          appendToken,
          (sid) => {
            setLoading(false);
            hydrate(sid);
          },
          (err) => {
            setError(err);
            setLoading(false);
          }
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo retomar el chat");
        setLoading(false);
      }
    },
    [sessionId, loading, appendToken, hydrate]
  );

  return {
    messages,
    sessionId,
    loading,
    error,
    sendMessage,
    loadSession,
    resumeLatest,
    startNew,
    rewindFrom,
  };
}
