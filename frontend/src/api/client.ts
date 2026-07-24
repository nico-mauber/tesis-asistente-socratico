const API_BASE = "";

function getToken(): string | null {
  return localStorage.getItem("token");
}

function authHeaders(): HeadersInit {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...(options.headers ?? {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Error desconocido" }));
    throw new Error(err.detail ?? "Error del servidor");
  }
  return res.json();
}

export interface Topic {
  id: number;
  name: string;
  description: string;
  topic_order: number;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface UserInfo {
  id: number;
  email: string;
  name: string;
  role: "student" | "professor";
}

export interface TopicProgress {
  topic_order: number;
  topic_name: string;
  turns: number;
  avg_score: number;
  last_score: number;
}

export interface Progress {
  total_turns: number;
  overall_avg: number;
  per_topic: TopicProgress[];
  timeline: number[];
}

export interface AdminDocument {
  id: number;
  filename: string;
  topic_order: number;
  topic_name: string;
  chunk_count: number;
  created_at: string;
}

export interface SessionSummary {
  id: number;
  topic_order: number;
  topic_name: string;
  preview: string;
  message_count: number;
  last_activity: string | null;
}

export interface SessionMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

// Lee un stream SSE (data: {...}) y dispara los callbacks
function streamSSE(
  url: string,
  body: unknown,
  onToken: (token: string) => void,
  onDone: (sessionId: number) => void,
  onError: (err: string) => void
) {
  const token = getToken();
  fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })
    .then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Error" }));
        onError(err.detail ?? "Error del servidor");
        return;
      }
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.token) onToken(data.token);
              if (data.done) onDone(data.session_id);
            } catch {}
          }
        }
      }
    })
    .catch((e) => onError(e.message));
}

export const api = {
  register: (email: string, password: string, name: string, professorCode = "") =>
    request<TokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name, professor_code: professorCode }),
    }),

  login: (email: string, password: string) => {
    const form = new URLSearchParams();
    form.append("username", email);
    form.append("password", password);
    return fetch("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
    }).then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Error" }));
        throw new Error(err.detail);
      }
      return res.json() as Promise<TokenResponse>;
    });
  },

  me: () => request<UserInfo>("/auth/me"),

  topics: () => request<Topic[]>("/topics"),

  progress: () => request<Progress>("/chat/progress"),

  // ── Backoffice (profesor) — usa el JWT del usuario logueado ──────────────────
  adminTopics: () =>
    request<(Topic & { is_active: boolean })[]>("/admin/topics"),

  adminCreateTopic: (data: { name: string; description: string; topic_order: number }) =>
    request<Topic & { is_active: boolean }>("/admin/topics", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  adminDeleteTopic: (topicId: number) =>
    fetch(`/admin/topics/${topicId}`, {
      method: "DELETE",
      headers: { ...authHeaders() },
    }),

  adminUploadPdf: (topicOrder: number, topicName: string, file: File) => {
    const form = new FormData();
    form.append("topic_order", String(topicOrder));
    form.append("topic_name", topicName);
    form.append("file", file);
    return fetch("/admin/upload", {
      method: "POST",
      headers: { ...authHeaders() },
      body: form,
    }).then(async (res) => {
      if (!res.ok) { const e = await res.json(); throw new Error(e.detail); }
      return res.json() as Promise<{ job_id: string; status: string; message: string }>;
    });
  },

  adminJobStatus: (jobId: string) =>
    request<{ job_id: string; status: string; chunks: number; message: string }>(`/admin/jobs/${jobId}`),

  adminDocuments: (topicOrder: number) =>
    request<AdminDocument[]>(`/admin/documents?topic_order=${topicOrder}`),

  adminDeleteDocument: (documentId: number) =>
    fetch(`/admin/documents/${documentId}`, {
      method: "DELETE",
      headers: { ...authHeaders() },
    }).then(async (res) => {
      if (!res.ok) {
        const e = await res.json().catch(() => ({ detail: "Error" }));
        throw new Error(e.detail ?? "Error del servidor");
      }
    }),

  // ── Historial de chats ──────────────────────────────────────────────────────
  chatSessions: (topicOrder?: number) =>
    request<SessionSummary[]>(
      topicOrder === undefined ? "/chat/sessions" : `/chat/sessions?topic_order=${topicOrder}`
    ),

  sessionMessages: (sessionId: number) =>
    request<SessionMessage[]>(`/chat/sessions/${sessionId}/messages`),

  deleteSession: (sessionId: number) =>
    fetch(`/chat/sessions/${sessionId}`, { method: "DELETE", headers: { ...authHeaders() } }).then(
      async (res) => {
        if (!res.ok) {
          const e = await res.json().catch(() => ({ detail: "Error" }));
          throw new Error(e.detail ?? "Error del servidor");
        }
      }
    ),

  rewindChat: (sessionId: number, messageId: number) =>
    fetch("/chat/rewind", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ session_id: sessionId, message_id: messageId }),
    }).then(async (res) => {
      if (!res.ok) {
        const e = await res.json().catch(() => ({ detail: "Error" }));
        throw new Error(e.detail ?? "Error del servidor");
      }
    }),

  // ── Chat (streaming) ────────────────────────────────────────────────────────
  chatStream: (
    message: string,
    topicOrder: number,
    sessionId: number | null,
    onToken: (token: string) => void,
    onDone: (sessionId: number) => void,
    onError: (err: string) => void
  ) =>
    streamSSE(
      "/chat",
      { message, topic_order: topicOrder, session_id: sessionId },
      onToken,
      onDone,
      onError
    ),

  regenerateStream: (
    sessionId: number,
    onToken: (token: string) => void,
    onDone: (sessionId: number) => void,
    onError: (err: string) => void
  ) => streamSSE("/chat/regenerate", { session_id: sessionId }, onToken, onDone, onError),
};
