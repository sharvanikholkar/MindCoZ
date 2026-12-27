import { readAloud } from "../services/readAloud";
import VoiceCall from "../components/VoiceCall";
import { parseNames } from "../services/voiceNames";
import { createMicSession } from "../services/dictation";
import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Menu,
  Mic,
  MicOff,
  Plus,
  Send,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import ModuleHeader from "../components/ModuleHeader";
import {
  studentRequest,
  getChatHistory,
  sendChatMessage,
  logout,
} from "../services/api";
import { ROUTES } from "../utils/routing";
import "./ModulePages.css";
import "./AICompanionPage.css";

const MAX_CHARS = 2000;

function displayTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function cleanMessages(messages = []) {
  return messages.map((message, index) => ({
    ...message,
    clientId: message.id ?? `${message.role}-${message.created_at ?? index}`,
  }));
}

export default function AICompanionPage({ onNavigate }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const listening = Boolean(voiceStatus);
  const [speechSupported] = useState(
    () =>
      typeof window !== "undefined" &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition),
  );
  const account = sessionStorage.getItem("mindcoz_user");
  const namesKey = "mindcoz.voiceNames." + account;
  const [spellings, setSpellings] = useState(() => (account && sessionStorage.getItem(namesKey)) ?? "Sarvesh=service");
  const names = parseNames(spellings || "");
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");
  const [speakingId, setSpeakingId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [threads, setThreads] = useState([]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(null);
  const chatRef = useRef(null);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const activeUtteranceRef = useRef(null);

  useEffect(() => {
    let ignore = false;
    studentRequest("/conversations").then((result) => {
      if (ignore) return;
      if (result.conversations) {
        setAuthenticated(true);
        setThreads(result.conversations);
      } else if (result.statusCode === 401) {
        setFeedback("Sign in to load and save private chat history.");
      } else {
        setFeedback(
          result.error === "NETWORK_ERROR"
            ? "Django is offline. Start the chat service and try again."
            : "Chat history is unavailable right now.",
        );
      }
    });

    return () => {
      ignore = true;
      recognitionRef.current?.cancel();
      recognitionRef.current = null;
      activeUtteranceRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const startNewChat = () => {
    if (loading) return;
    setActive(crypto.randomUUID());
    recognitionRef.current?.cancel();
    recognitionRef.current = null;
    setVoiceStatus("");
    activeUtteranceRef.current?.();
    setSpeakingId(null);
    setMessages([]);
    setText("");
    setFeedback("");
    setSidebarOpen(false);
    textareaRef.current?.focus();
  };

  const handleSend = async (event, spoken, thread = active, callLang) => {
    event?.preventDefault();
    const clean = (spoken ?? text).trim();
    if (!clean || loading || listening) return;
    if (clean.length > MAX_CHARS) {
      setFeedback("Message must be at most 2,000 characters.");
      return;
    }

    const startedAt = new Date().toISOString();
    if (!spoken) setText("");
    setFeedback("");
    setLoading(true);
    setMessages((previous) => [
      ...previous,
      {
        role: "user",
        content: clean,
        created_at: startedAt,
        clientId: `user-${Date.now()}`,
      },
    ]);

    const result = await sendChatMessage(
      clean,
      typeof thread === "number" ? thread : null,
      callLang,
    );
    setLoading(false);
    if (!result.success) {
      setMessages((previous) => previous.slice(0, -1));
      if (!spoken) setText(clean);
    }

    if (result.success) {
      setAuthenticated(true);
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: result.response,
          created_at: new Date().toISOString(),
          clientId: `assistant-${Date.now()}`,
          crisis: /14416|Tele-MANAS|emergency/i.test(result.response),
          llmEnabled: result.llm_enabled,
          emotion: result.emotion,
          stressLevel: result.stress_level,
          riskLevel: result.risk_level,
          requiresEscalation: result.requires_escalation,
          suggestions: result.suggestions,
        },
      ]);

      if (result.llm_enabled === false)
        setFeedback(
          "Using local support replies. Gemini is not active for this response.",
        );
      setActive(result.conversation_id);
      setThreads(previous => [
        previous.find(item => item.id === result.conversation_id) || {id:result.conversation_id,title:clean.slice(0,100)},
        ...previous.filter(item => item.id !== result.conversation_id),
      ]);
    } else if (result.statusCode === 401) {
      setAuthenticated(false);
      setFeedback("Sign in with an account to send and receive messages.");
    } else {
      setFeedback(result.message || "Unable to reach the chat service.");
    }
    return result;
  };

  async function manage(item, action) {
    if (loading || listening) return;
    const title =
      action === "PATCH"
        ? window.prompt("Conversation title", item.title)?.trim()
        : "";
    if (action === "PATCH" && !title) return;
    if (
      action === "DELETE" &&
      !window.confirm("Permanently delete this conversation?")
    )
      return;
    setLoading(true);
    const data = action
      ? await studentRequest("/conversations/" + item.id, action, { title })
      : await getChatHistory(item.id);
    setLoading(false);
    if (data.error) return setFeedback(data.error);
    setFeedback("");
    if (!action) {
      startNewChat();
      setActive(item.id);
      setMessages(cleanMessages(data.messages));
    } else if (action === "DELETE") {
      setThreads((rows) => rows.filter((row) => row.id !== item.id));
      if (active === item.id) startNewChat();
    } else
      setThreads((rows) =>
        rows.map((row) => (row.id === item.id ? { ...row, title } : row)),
      );
  }

  function toggleListening() {
    if (recognitionRef.current) return recognitionRef.current.stop();
    if (!window.isSecureContext) return setFeedback("Open MindCoZ on localhost or HTTPS for microphone access.");
    if (!speechSupported) return setFeedback("Speech recognition is unavailable. Try Chrome or type your message.");
    activeUtteranceRef.current?.();
    setSpeakingId(null);
    setFeedback("");
    const session = createMicSession({
      language: voiceLanguage,
      initial: text,
      names,
      onText: setText,
      onStatus: setVoiceStatus,
      onFinish(error) {
        recognitionRef.current = null;
        setVoiceStatus("");
        if (error) setFeedback(error);
        textareaRef.current?.focus();
      },
    });
    recognitionRef.current = session;
    session.start();
  }

  const toggleSpeech = (message) => {
    if (listening) return setFeedback("Stop voice input before playing a reply.");
    activeUtteranceRef.current?.()
    setSpeakingId(null)
    if(speakingId===message.clientId)return
    setSpeakingId(message.clientId)
    activeUtteranceRef.current=readAloud({
      text:message.content,lang:/[\u0900-\u097f]/.test(message.content)?"hi-IN":"en-IN",artist:"Zira",
      onEnd:()=>setSpeakingId(null),
      onError:error=>{setSpeakingId(null);setFeedback(error)}
    })
  };

  const handleLogout = async () => {
    await logout();
    sessionStorage.removeItem("mindcoz_user");
    setAuthenticated(false);
    setMessages([]);
    onNavigate?.(ROUTES.LOGIN);
  };

  return (
    <div className="module-page companion-page">
      <ModuleHeader
        title="AI Companion"
        onNavigate={onNavigate}
        isAuthenticated={authenticated}
        onLogout={handleLogout}
      />

      <div
        className={`companion-layout ${sidebarOpen ? "sidebar-collapsed" : ""}`}
      >
        <button
          type="button"
          className="companion-mobile-menu"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open conversation history"
        >
          <Menu size={19} />
          <span>History</span>
        </button>

        {sidebarOpen && (
          <button
            type="button"
            className="companion-sidebar-backdrop"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close conversation history"
          />
        )}

        <aside className={`companion-sidebar ${sidebarOpen ? "is-open" : ""}`}>
          <div className="companion-sidebar-top">
            <div className="companion-sidebar-brand">
              <span className="companion-brand-mark">
                <Bot size={19} />
              </span>
              <span>MindCoZ</span>
            </div>
            <button
              type="button"
              className="companion-icon-button companion-sidebar-close"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close history"
            >
              <X size={18} />
            </button>
          </div>

          <button
            type="button"
            className="companion-new-chat"
            onClick={startNewChat}
            disabled={loading}
          >
            <Plus size={18} />
            <span>New Chat</span>
            <span className="companion-new-shortcut">+</span>
          </button>

          <div className="companion-history">
            <p className="companion-history-label">Saved chat history</p>
            <input
              className="thread-search"
              placeholder="Search conversations"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {threads
              .filter((t) =>
                t.title.toLowerCase().includes(query.toLowerCase()),
              )
              .map((t) => (
                <div
                  className="thread"
                  key={t.id}
                  aria-current={active === t.id}
                >
                  <button onClick={() => manage(t)}>{t.title}</button>
                  <button onClick={() => manage(t, "PATCH")}>Rename</button>
                  <button onClick={() => manage(t, "DELETE")}>Delete</button>
                </div>
              ))}
          </div>

          <div className="companion-sidebar-footer">
            <span className="companion-privacy-dot" />
            <button onClick={() => onNavigate(ROUTES.PROFILE)}>
              My account
            </button>
            <button disabled={loading} onClick={() => setMessages([])}>
              Clear Chat View
            </button>
          </div>
        </aside>

        <main className="companion-main">
          <div className="companion-chat-header">
            <button
              type="button"
              className="companion-icon-button companion-desktop-menu"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label={
                sidebarOpen
                  ? "Close conversation history"
                  : "Open conversation history"
              }
            >
              <Menu size={19} />
            </button>
            <div className="companion-chat-title">
              <h1>MindCoZ chat</h1>
              <p>
                <span className="companion-online-dot" /> MindCoZ student
                support
              </p>
            </div>
            <VoiceCall disabled={loading || listening} signedIn={authenticated}
              language={voiceLanguage} names={names} active={active}
              send={(spoken,thread,lang)=>handleSend(null,spoken,thread,lang)}
              stopReading={()=>{activeUtteranceRef.current?.();setSpeakingId(null)}} />
          </div>

          <div
            className="companion-conversation"
            ref={chatRef}
            aria-live="polite"
          >
            {messages.length === 0 ? null : (
              <div className="companion-message-list">
                {messages.map((message) => {
                  const isUser = message.role === "user";
                  return (
                    <article
                      className={`companion-message-row ${isUser ? "is-user" : "is-assistant"} ${
                        message.crisis ? "is-crisis" : ""
                      }`}
                      key={message.clientId}
                    >
                      {!isUser && (
                        <span className="companion-message-avatar">
                          <Bot size={16} />
                        </span>
                      )}
                      <div className="companion-message-content">
                        <div className="companion-message-meta">
                          <strong>{isUser ? "You" : "MindCoZ"}</strong>
                          {message.created_at && (
                            <time>{displayTime(message.created_at)}</time>
                          )}
                        </div>
                        <p>{message.content}</p>
                        {!isUser &&
                          (message.emotion || message.stressLevel) && (
                            <p className="companion-signal">
                              {[
                                message.emotion
                                  ? `Emotion: ${message.emotion}`
                                  : null,
                                message.stressLevel
                                  ? `Stress: ${message.stressLevel}`
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        {!isUser && (
                          <button
                            type="button"
                            className={`companion-speak-button ${
                              speakingId === message.clientId
                                ? "is-speaking"
                                : ""
                            }`}
                            onClick={() => toggleSpeech(message)}
                            aria-label={
                              speakingId === message.clientId
                                ? "Stop spoken reply"
                                : "Play reply aloud"
                            }
                            title={
                              speakingId === message.clientId
                                ? "Stop speaking"
                                : "Read aloud"
                            }
                          >
                            {speakingId === message.clientId ? (
                              <VolumeX size={15} />
                            ) : (
                              <Volume2 size={15} />
                            )}
                            <span>
                              {speakingId === message.clientId
                                ? "Stop"
                                : "Listen"}
                            </span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
                {loading && (
                  <div className="companion-message-row is-assistant">
                    <span className="companion-message-avatar">
                      <Bot size={16} />
                    </span>
                    <div className="companion-message-content">
                      <div className="companion-message-meta">
                        <strong>MindCoZ</strong>
                      </div>
                      <div
                        className="companion-typing"
                        aria-label="MindCoZ is responding"
                      >
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="companion-composer-area">
            <details className="voice-names">
              <summary>Voice names</summary>
              <label>Preferred spellings, separated by commas
                <input disabled={listening} maxLength={500} value={spellings || ""}
                  placeholder="Sarvesh=service, Priya, Arjun"
                  onChange={event => {
                    setSpellings(event.target.value);
                    if (account) sessionStorage.setItem(namesKey,event.target.value);
                  }} />
              </label>
              <p>Add names or use Name=misheard word, e.g. Sarvesh=service. Saved in this tab. Your browser may send speech and name hints to its recognition service.</p>
            </details>
            {!listening && names.map(({name,heard},index) => {
              if (!heard) return null;
              const words = text.split(/(\p{L}+)/u);
              const position = words.findIndex(word => word.toLowerCase() === heard.toLowerCase());
              if (position < 0) return null;
              return <button key={index} type="button" className="voice-fix" onClick={()=>{
                words[position]=name;
                setText(words.join(""));
                textareaRef.current?.focus();
              }}>Change first "{heard}" to {name}</button>
            })}
            {listening && (
              <div className="voice-status" role="status">
                {voiceStatus}
                <button type="button" onClick={toggleListening}>Stop</button>
              </div>
            )}
            {feedback && (
              <div className="companion-feedback" role="alert">
                {feedback}
              </div>
            )}
            <form className="companion-composer" onSubmit={handleSend}>
              <textarea
                readOnly={listening}
                ref={textareaRef}
                value={text}
                maxLength={MAX_CHARS}
                rows={1}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    handleSend(event);
                  }
                }}
                placeholder="Message MindCoZ…"
                aria-label="Message MindCoZ"
                disabled={loading}
              />
              <div className="companion-composer-toolbar">
                <div className="companion-composer-tools">
                  <button
                    type="button"
                    className={`companion-icon-button companion-mic-button ${listening ? "is-listening" : ""}`}
                    onClick={toggleListening}
                    aria-pressed={listening}
                    disabled={loading}
                    aria-label={
                      listening ? "Stop voice input" : "Start voice input"
                    }
                    title={
                      speechSupported
                        ? "Speak your message"
                        : "Voice input not supported in this browser"
                    }
                  >
                    {listening ? <MicOff size={17} /> : <Mic size={17} />}
                  </button>
                  <label className="companion-language-control">
                    <span className="sr-only">Voice input language</span>
                    <select
                      disabled={listening} value={voiceLanguage}
                      onChange={(event) => setVoiceLanguage(event.target.value)}
                      aria-label="Voice input language"
                    >
                      <option value="en-IN">English</option>
                      <option value="hi-IN">हिन्दी</option>
                    </select>
                  </label>
                  <span className="companion-char-count">
                    {text.length}/{MAX_CHARS}
                  </span>
                </div>
                <button
                  type="submit"
                  className="companion-send-button"
                  disabled={!text.trim() || loading || listening}
                  aria-label="Send message"
                  title="Send message"
                >
                  <Send size={17} />
                </button>
              </div>
            </form>
            <p className="companion-disclaimer">
              MindCoZ offers student support, not medical care. If you’re in
              immediate danger in India, call <strong>Tele-MANAS 14416</strong>.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
