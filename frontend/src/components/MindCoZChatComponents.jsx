import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, AlertTriangle, ShieldCheck } from 'lucide-react';

const MAX_CHARS = 2000;

// 1. Chat input
export function ChatInput({ onSendMessage, isLoading, disabled }) {
  const [text, setText] = useState('');
  const textareaRef = useRef(null);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!text.trim() || isLoading || disabled) return;

    onSendMessage(text.trim());
    setText('');

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleChange = (e) => {
    const val = e.target.value;

    if (val.length <= MAX_CHARS) {
      setText(val);
      e.target.style.height = 'auto';
      e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
    }
  };

  return (
    <form className="chat-input-form" onSubmit={handleSubmit}>
      <div className="input-box-wrapper">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Ask MindCoZ about study tips, time management, or coping with academic stress... (Shift+Enter for new line)"
          rows={1}
          disabled={disabled || isLoading}
          className="chat-textarea"
        />

        <div className="input-toolbar">
          <span className={`char-counter ${text.length > 1800 ? 'char-counter-warn' : ''}`}>
            {text.length}/{MAX_CHARS}
          </span>
          <button
            type="submit"
            disabled={!text.trim() || isLoading || disabled}
            className="btn-send"
            title="Send message (Enter)"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </form>
  );
}

// 2. Conversation activity chart
function localDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function ConversationActivityChart({ messages = [] }) {
  const byDay = new Map();

  messages.forEach((message) => {
    const key = localDateKey(message.created_at);
    if (!key || !['user', 'assistant'].includes(message.role)) return;

    const day = byDay.get(key) || { user: 0, assistant: 0 };
    day[message.role] += 1;
    byDay.set(key, day);
  });

  const days = [...byDay.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .slice(-7);

  const maxCount = Math.max(1, ...days.map(([, day]) => day.user + day.assistant));
  const total = days.reduce((sum, [, day]) => sum + day.user + day.assistant, 0);

  return (
    <section className="module-card module-conversation-chart">
      <div className="module-activity-heading">
        <div>
          <span className="module-trend-kicker">SAVED CHAT HISTORY</span>
          <h2>Conversation rhythm</h2>
        </div>
        <span className="module-trend-count">{total} messages</span>
      </div>

      {days.length === 0 ? (
        <div className="module-activity-empty">
          Saved conversations will appear here by day.
        </div>
      ) : (
        <>
          <div
            className="module-activity-bars"
            role="img"
            aria-label={`${total} saved messages across ${days.length} days`}
          >
            {days.map(([date, counts]) => {
              const dateValue = new Date(`${date}T12:00:00`);
              const dayLabel = dateValue.toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
              });
              const count = counts.user + counts.assistant;

              return (
                <div
                  className="module-activity-day"
                  key={date}
                  title={`${dayLabel}: ${counts.user} user, ${counts.assistant} companion`}
                >
                  <span className="module-activity-count">{count}</span>
                  <div className="module-activity-track">
                    <div
                      className="module-activity-stack"
                      style={{ height: `${(count / maxCount) * 100}%` }}
                    >
                      <span
                        className="assistant"
                        style={{ height: `${(counts.assistant / count) * 100}%` }}
                      />
                      <span
                        className="user"
                        style={{ height: `${(counts.user / count) * 100}%` }}
                      />
                    </div>
                  </div>
                  <span className="module-activity-date">{dayLabel}</span>
                </div>
              );
            })}
          </div>

          <div className="module-activity-legend">
            <span><i className="user" /> You</span>
            <span><i className="assistant" /> Companion</span>
          </div>
        </>
      )}
    </section>
  );
}

// 3. Message formatting helpers
function FormattedContent({ text = '' }) {
  const paragraphs = text.split('\n\n');

  return (
    <div className="message-text">
      {paragraphs.map((paragraph, index) => {
        const lines = paragraph.split('\n');
        const isList = lines.every(
          (line) =>
            line.trim().startsWith('* ') ||
            line.trim().startsWith('- ') ||
            /^\d+\./.test(line.trim())
        );

        if (isList) {
          return (
            <ul key={index} className="message-list">
              {lines.map((line, lineIndex) => {
                const clean = line
                  .replace(/^[-*]\s+/, '')
                  .replace(/^\d+\.\s+/, '');

                return <li key={lineIndex}>{formatInline(clean)}</li>;
              })}
            </ul>
          );
        }

        return (
          <p key={index} className="message-p">
            {lines.map((line, lineIndex) => (
              <React.Fragment key={lineIndex}>
                {formatInline(line)}
                {lineIndex < lines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function formatInline(str) {
  const parts = str.split(/(\*\*.*?\*\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }

    return part;
  });
}

// 4. Chat message list
export function ChatMessageList({ messages = [], isLoading, errorBanner }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, errorBanner]);

  return (
    <div className="messages-container" ref={scrollRef}>
      {messages.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Bot size={40} />
          </div>
          <h2>Welcome to MindCoZ!</h2>
          <p>
            I am here to help you navigate academic pressure, organize your study habits,
            manage time effectively, and find constructive balance in student life.
          </p>
          <div className="empty-state-notice">
            <ShieldCheck size={16} className="text-emerald-500" />
            <span>
              MindCoZ is an AI assistant, not a clinical doctor. Your privacy and wellness come first.
            </span>
          </div>
        </div>
      )}

      {messages.map((msg, index) => {
        const isUser = msg.role === 'user';

        return (
          <div
            key={msg.id ?? `${msg.role}-${msg.created_at ?? msg.timestamp ?? index}`}
            className={`message-row ${isUser ? 'message-row-user' : 'message-row-assistant'}`}
          >
            <div className={`message-avatar ${isUser ? 'avatar-user' : 'avatar-bot'}`}>
              {isUser ? <User size={18} /> : <Bot size={18} />}
            </div>

            <div className="message-bubble-wrapper">
              <div className="message-meta">
                <span className="message-sender">{isUser ? 'You' : 'MindCoZ'}</span>
                <span className="message-time">{msg.timestamp || 'Just now'}</span>
                {!isUser && msg.model && (
                  <span className="model-pill">{msg.model}</span>
                )}
              </div>

              <div className={`message-bubble ${isUser ? 'bubble-user' : 'bubble-assistant'}`}>
                <FormattedContent text={msg.content} />
              </div>

              {!isUser && (
                <div className="message-disclaimer">
                  For educational and student support purposes only
                </div>
              )}
            </div>
          </div>
        );
      })}

      {isLoading && (
        <div className="message-row message-row-assistant">
          <div className="message-avatar avatar-bot">
            <Bot size={18} />
          </div>
          <div className="message-bubble-wrapper">
            <div className="message-meta">
              <span className="message-sender">MindCoZ</span>
              <span className="message-time">Generating response...</span>
            </div>
            <div className="message-bubble bubble-assistant bubble-loading">
              <span className="dot dot-1" />
              <span className="dot dot-2" />
              <span className="dot dot-3" />
            </div>
          </div>
        </div>
      )}

      {errorBanner && (
        <div className="chat-error-banner">
          <AlertTriangle size={20} className="error-icon" />
          <div className="error-body">
            <strong>{errorBanner.title || 'Error'}</strong>
            <p>{errorBanner.message}</p>
            {errorBanner.action && (
              <div className="error-action-hint">{errorBanner.action}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Default export retained for convenient imports.
export default ChatMessageList;
