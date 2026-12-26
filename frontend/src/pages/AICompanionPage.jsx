import React, { useEffect, useRef, useState } from 'react';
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
} from 'lucide-react';
import ModuleHeader from '../components/ModuleHeader';
import { getChatHistory, sendChatMessage, logout } from '../services/api';
import { ROUTES } from '../utils/routing';
import './ModulePages.css';
import './AICompanionPage.css';

const MAX_CHARS = 2000;

function displayTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function cleanMessages(messages = []) {
  return messages.map((message, index) => ({
    ...message,
    clientId: message.id ?? `${message.role}-${message.created_at ?? index}`,
  }));
}

export default function AICompanionPage({ onNavigate }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [listening, setListening] = useState(false);
  const [speechSupported] = useState(() => (
    typeof window !== 'undefined'
    && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  ));
  const [voiceLanguage, setVoiceLanguage] = useState('en-IN');
  const [speakingId, setSpeakingId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const chatRef = useRef(null);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const activeUtteranceRef = useRef(null);

  useEffect(() => {
    let ignore = false;
    getChatHistory().then((result) => {
      if (ignore) return;
      if (result.success) {
        setAuthenticated(true);
        setMessages(cleanMessages(result.messages));
      } else if (result.statusCode === 401) {
        setFeedback('Sign in to load and save private chat history.');
      } else {
        setFeedback(
          result.error === 'NETWORK_ERROR'
            ? 'Django is offline. Start the chat service and try again.'
            : 'Chat history is unavailable right now.',
        );
      }
    });

    return () => {
      ignore = true;
      if (recognitionRef.current) {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.stop();
      }
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const startNewChat = () => {
    if (loading) return;
    recognitionRef.current?.stop();
    setListening(false);
    window.speechSynthesis?.cancel();
    setSpeakingId(null);
    setMessages([]);
    setText('');
    setFeedback('');
    setSidebarOpen(false);
    textareaRef.current?.focus();
  };

  const handleSend = async (event) => {
    event?.preventDefault();
    const clean = text.trim();
    if (!clean || loading) return;
    if (clean.length > MAX_CHARS) {
      setFeedback('Message must be at most 2,000 characters.');
      return;
    }

    const startedAt = new Date().toISOString();
    recognitionRef.current?.stop();
    setListening(false);
    setText('');
    setFeedback('');
    setLoading(true);
    setMessages((previous) => [
      ...previous,
      {
        role: 'user',
        content: clean,
        created_at: startedAt,
        clientId: `user-${Date.now()}`,
      },
    ]);

    const result = await sendChatMessage(clean);
    setLoading(false);

    if (result.success) {
      setAuthenticated(true);
      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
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

      const history = await getChatHistory();
      if (history.success) setMessages(cleanMessages(history.messages));
    } else if (result.statusCode === 401) {
      setAuthenticated(false);
      setFeedback('Sign in with an account to send and receive messages.');
    } else {
      setFeedback(result.message || 'Unable to reach the chat service.');
    }
  };

  const toggleListening = () => {
    if (!speechSupported) {
      setFeedback('Voice input is not supported in this browser. You can still type your message.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new Recognition();
    recognition.lang = voiceLanguage;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(' ')
        .trim();
      if (!transcript) return;
      setText((previous) => {
        const separator = previous.trim() ? ' ' : '';
        return `${previous.trim()}${separator}${transcript}`.slice(0, MAX_CHARS);
      });
      setFeedback('');
    };
    recognition.onerror = (event) => {
      const message = event.error === 'not-allowed'
        ? 'Allow microphone access in your browser to use voice input.'
        : 'Voice input stopped. You can try again or type your message.';
      setFeedback(message);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;

    try {
      recognition.start();
      setListening(true);
      setFeedback('');
    } catch {
      setListening(false);
      setFeedback('Voice input could not start. Check your microphone permission and try again.');
    }
  };

  const toggleSpeech = (message) => {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setFeedback('Spoken replies are not supported in this browser.');
      return;
    }
    if (speakingId === message.clientId) {
      window.speechSynthesis.cancel();
      activeUtteranceRef.current = null;
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(message.content);
    utterance.lang = /[\u0900-\u097f]/.test(message.content) ? 'hi-IN' : 'en-IN';
    utterance.onend = () => {
      activeUtteranceRef.current = null;
      setSpeakingId(null);
    };
    utterance.onerror = () => {
      activeUtteranceRef.current = null;
      setSpeakingId(null);
      setFeedback('This reply could not be played aloud.');
    };
    activeUtteranceRef.current = utterance;
    setSpeakingId(message.clientId);
    window.speechSynthesis.speak(utterance);
  };

  const handleLogout = async () => {
    await logout();
    sessionStorage.removeItem('mindcoz_user');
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

      <div className={`companion-layout ${sidebarOpen ? 'sidebar-collapsed' : ''}`}>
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

        <aside className={`companion-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
          <div className="companion-sidebar-top">
            <div className="companion-sidebar-brand">
              <span className="companion-brand-mark"><Bot size={19} /></span>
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
            <span>Clear chat view</span>
            <span className="companion-new-shortcut">+</span>
          </button>

          <div className="companion-history">
            <p className="companion-history-label">Saved chat history</p>
            <p className="companion-history-empty">
              Your recent messages are loaded in this chat. Separate conversations are not available yet.
            </p>
          </div>

          <div className="companion-sidebar-footer">
            <span className="companion-privacy-dot" />
            <span>Private student support</span>
          </div>
        </aside>

        <main className="companion-main">
          <div className="companion-chat-header">
            <button
              type="button"
              className="companion-icon-button companion-desktop-menu"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label={sidebarOpen ? 'Close conversation history' : 'Open conversation history'}
            >
              <Menu size={19} />
            </button>
            <div className="companion-chat-title">
              <h1>MindCoZ chat</h1>
              <p><span className="companion-online-dot" /> MindCoZ student support</p>
            </div>
            <span className="companion-private-label">Private</span>
          </div>

          <div className="companion-conversation" ref={chatRef} aria-live="polite">
            {messages.length === 0 ? (
              <div className="companion-welcome">
                <div className="companion-welcome-icon"><Bot size={28} /></div>
                <span className="companion-eyebrow">YOUR STUDENT SUPPORT SPACE</span>
                <h2>What’s on your mind?</h2>
                <p>
                  Talk through study stress, plan your time, or share whatever has been
                  weighing on you. We can take it one step at a time.
                </p>
                <div className="companion-prompt-chips">
                  {[
                    'Help me make a study plan',
                    'I feel stressed about exams',
                    'I need help focusing',
                  ].map((prompt) => (
                    <button type="button" key={prompt} onClick={() => setText(prompt)}>
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="companion-message-list">
                {messages.map((message) => {
                  const isUser = message.role === 'user';
                  return (
                    <article
                      className={`companion-message-row ${isUser ? 'is-user' : 'is-assistant'} ${
                        message.crisis ? 'is-crisis' : ''
                      }`}
                      key={message.clientId}
                    >
                      {!isUser && (
                        <span className="companion-message-avatar"><Bot size={16} /></span>
                      )}
                      <div className="companion-message-content">
                        <div className="companion-message-meta">
                          <strong>{isUser ? 'You' : 'MindCoZ'}</strong>
                          {message.created_at && <time>{displayTime(message.created_at)}</time>}
                        </div>
                        <p>{message.content}</p>
                        {!isUser && (message.emotion || message.stressLevel) && (
                          <p className="companion-signal">
                            {[message.emotion ? `Emotion: ${message.emotion}` : null,
                              message.stressLevel ? `Stress: ${message.stressLevel}` : null]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                        {!isUser && (
                          <button
                            type="button"
                            className={`companion-speak-button ${
                              speakingId === message.clientId ? 'is-speaking' : ''
                            }`}
                            onClick={() => toggleSpeech(message)}
                            aria-label={speakingId === message.clientId ? 'Stop spoken reply' : 'Play reply aloud'}
                            title={speakingId === message.clientId ? 'Stop speaking' : 'Read aloud'}
                          >
                            {speakingId === message.clientId
                              ? <VolumeX size={15} />
                              : <Volume2 size={15} />}
                            <span>{speakingId === message.clientId ? 'Stop' : 'Listen'}</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
                {loading && (
                  <div className="companion-message-row is-assistant">
                    <span className="companion-message-avatar"><Bot size={16} /></span>
                    <div className="companion-message-content">
                      <div className="companion-message-meta"><strong>MindCoZ</strong></div>
                      <div className="companion-typing" aria-label="MindCoZ is responding">
                        <span /><span /><span />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="companion-composer-area">
            {feedback && <div className="companion-feedback" role="alert">{feedback}</div>}
            <form className="companion-composer" onSubmit={handleSend}>
              <textarea
                ref={textareaRef}
                value={text}
                maxLength={MAX_CHARS}
                rows={1}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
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
                    className={`companion-icon-button companion-mic-button ${listening ? 'is-listening' : ''}`}
                    onClick={toggleListening}
                    disabled={loading}
                    aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                    title={speechSupported ? 'Speak your message' : 'Voice input not supported in this browser'}
                  >
                    {listening ? <MicOff size={17} /> : <Mic size={17} />}
                  </button>
                  <label className="companion-language-control">
                    <span className="sr-only">Voice input language</span>
                    <select
                      value={voiceLanguage}
                      onChange={(event) => setVoiceLanguage(event.target.value)}
                      aria-label="Voice input language"
                    >
                      <option value="en-IN">English</option>
                      <option value="hi-IN">हिन्दी</option>
                    </select>
                  </label>
                  <span className="companion-char-count">{text.length}/{MAX_CHARS}</span>
                </div>
                <button
                  type="submit"
                  className="companion-send-button"
                  disabled={!text.trim() || loading}
                  aria-label="Send message"
                  title="Send message"
                >
                  <Send size={17} />
                </button>
              </div>
            </form>
            <p className="companion-disclaimer">
              MindCoZ offers student support, not medical care. If you’re in immediate danger in India,
              call <strong>Tele-MANAS 14416</strong>.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
