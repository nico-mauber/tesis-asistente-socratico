import { useState, useEffect } from "react";
import { api, type Topic, type UserInfo, type SessionSummary } from "./api/client";
import { TopicSelector } from "./components/TopicSelector";
import { ChatWindow } from "./components/ChatWindow";
import { Backoffice } from "./components/Backoffice";
import { ProgressView } from "./components/ProgressView";
import { ChatHistory } from "./components/ChatHistory";

type View = "login" | "register" | "app" | "backoffice";

export default function App() {
  const [view, setView] = useState<View>("login");
  const [user, setUser] = useState<UserInfo | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [showTopicSelector, setShowTopicSelector] = useState(true);
  const [showProgress, setShowProgress] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [resumeSessionId, setResumeSessionId] = useState<number | null>(null);

  // Formularios de auth
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [professorCode, setProfessorCode] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) loadApp();
  }, []);

  async function loadApp() {
    try {
      const [topicList, me] = await Promise.all([api.topics(), api.me()]);
      setTopics(topicList);
      setUser(me);
      setView("app");
    } catch {
      localStorage.removeItem("token");
      setView("login");
    }
  }

  async function handleLogin() {
    setAuthError("");
    setAuthLoading(true);
    try {
      const res = await api.login(email, password);
      localStorage.setItem("token", res.access_token);
      await loadApp();
    } catch (e: unknown) {
      setAuthError(e instanceof Error ? e.message : "Error al iniciar sesión");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleRegister() {
    setAuthError("");
    setAuthLoading(true);
    try {
      const res = await api.register(email, password, name, professorCode);
      localStorage.setItem("token", res.access_token);
      await loadApp();
    } catch (e: unknown) {
      setAuthError(e instanceof Error ? e.message : "Error al registrarse");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("token");
    setView("login");
    setUser(null);
    setSelectedTopic(null);
    setTopics([]);
  }

  const isProfessor = user?.role === "professor";

  // Abrir una conversación del historial: cambia al tema de la sesión y la carga.
  function openSession(session: SessionSummary) {
    const topic = topics.find((t) => t.topic_order === session.topic_order);
    setShowHistory(false);
    if (!topic) {
      alert("El tema de esta conversación ya no está disponible.");
      return;
    }
    setSelectedTopic(topic);
    setResumeSessionId(session.id);
    setShowTopicSelector(false);
  }

  // Entrar a un tema normalmente (desde el selector): retoma el último chat, no una sesión puntual.
  function selectTopic(t: Topic) {
    setSelectedTopic(t);
    setResumeSessionId(null);
    setShowTopicSelector(false);
  }

  // ── Auth view ──────────────────────────────────────────────────────────────

  if (view === "login" || view === "register") {
    const isLogin = view === "login";
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm animate-fade-up">
          {/* Brand */}
          <div className="text-center mb-8">
            <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-brand-gradient grid place-items-center text-3xl shadow-glow">
              🎓
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Asistente Socrático
            </h1>
            <p className="text-brand-300/80 text-sm mt-1 font-medium">Bases de Datos 2</p>
          </div>

          <div className="glass rounded-2xl p-6 shadow-card">
            {/* Tabs */}
            <div className="flex mb-6 bg-ink-850 rounded-xl p-1">
              <button
                onClick={() => setView("login")}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                  isLogin ? "bg-brand-gradient text-white shadow-glow-sm" : "text-gray-400 hover:text-gray-200"
                }`}
              >
                Iniciar sesión
              </button>
              <button
                onClick={() => setView("register")}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                  !isLogin ? "bg-brand-gradient text-white shadow-glow-sm" : "text-gray-400 hover:text-gray-200"
                }`}
              >
                Registrarse
              </button>
            </div>

            <div className="space-y-3">
              {!isLogin && (
                <input
                  type="text"
                  placeholder="Nombre"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="field"
                />
              )}
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field"
              />
              <input
                type="password"
                placeholder="Contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (isLogin ? handleLogin() : handleRegister())}
                className="field"
              />
              {!isLogin && (
                <input
                  type="password"
                  placeholder="Código de profesor (opcional)"
                  value={professorCode}
                  onChange={(e) => setProfessorCode(e.target.value)}
                  className="field"
                />
              )}
            </div>

            {authError && (
              <p className="text-red-400 text-xs mt-3 text-center bg-red-500/10 border border-red-500/20 rounded-lg py-2 px-3 animate-fade-in">
                {authError}
              </p>
            )}

            <button
              onClick={isLogin ? handleLogin : handleRegister}
              disabled={authLoading}
              className="btn-primary w-full py-2.5 text-sm mt-5"
            >
              {authLoading ? "Un momento…" : isLogin ? "Entrar" : "Crear cuenta"}
            </button>
          </div>

          <p className="text-center text-gray-600 text-xs mt-6">
            Aprendé razonando, no memorizando.
          </p>
        </div>
      </div>
    );
  }

  // ── Backoffice view (solo profesores) ────────────────────────────────────────

  if (view === "backoffice") {
    return <Backoffice onExit={() => setView("app")} />;
  }

  // ── App view ───────────────────────────────────────────────────────────────

  return (
    <div className="h-screen flex flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 sm:px-5 h-14 border-b border-white/10 glass shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-brand-gradient grid place-items-center text-base shadow-glow-sm shrink-0">
            🎓
          </div>
          <div className="min-w-0">
            <span className="font-bold text-sm text-white block leading-tight truncate">
              Asistente Socrático
            </span>
            <span className="text-gray-500 text-[11px] leading-tight hidden sm:block">
              {user ? `Hola, ${user.name}` : "Bases de Datos 2"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={() => setShowProgress(true)}
            className="btn-ghost text-xs font-medium px-2.5 py-1.5 rounded-lg hover:bg-white/5"
          >
            <span className="hidden sm:inline">📈 Mi progreso</span>
            <span className="sm:hidden text-base">📈</span>
          </button>
          {isProfessor && (
            <button
              onClick={() => setView("backoffice")}
              className="btn-ghost text-xs font-medium px-2.5 py-1.5 rounded-lg hover:bg-white/5"
            >
              <span className="hidden sm:inline">🏫 Panel Profesor</span>
              <span className="sm:hidden text-base">🏫</span>
            </button>
          )}
          <button
            onClick={handleLogout}
            className="btn-ghost text-xs font-medium px-2.5 py-1.5 rounded-lg hover:bg-white/5"
          >
            Salir
          </button>
        </div>
      </header>

      {/* Topic selector or chat */}
      {showTopicSelector || !selectedTopic ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <TopicSelector topics={topics} selected={selectedTopic} onSelect={selectTopic} />
          {!selectedTopic && (
            <div className="flex-1 flex items-center justify-center text-gray-500 px-6">
              <div className="text-center animate-fade-up">
                <div className="mx-auto mb-4 h-14 w-14 rounded-2xl bg-ink-800 border border-white/10 grid place-items-center text-2xl">
                  ☝️
                </div>
                <p className="text-gray-400 font-medium">Elegí un tema para empezar</p>
                <p className="text-sm text-gray-600 mt-1">
                  El tutor te guiará con preguntas, paso a paso.
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-hidden">
          <ChatWindow
            topic={selectedTopic}
            resumeSessionId={resumeSessionId}
            onChangeTopic={() => setShowTopicSelector(true)}
            onOpenHistory={() => setShowHistory(true)}
          />
        </div>
      )}

      {showProgress && <ProgressView onClose={() => setShowProgress(false)} />}
      {showHistory && <ChatHistory onClose={() => setShowHistory(false)} onOpen={openSession} />}
    </div>
  );
}
