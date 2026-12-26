import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import PulseSensorSection from './components/PulseSensorSection';
import Esp32CamSection from './components/Esp32CamSection';
import ChatMessageList from './components/ChatMessageList';
import SuggestedTopics from './components/SuggestedTopics';
import ChatInput from './components/ChatInput';
import CrisisFooter from './components/CrisisFooter';
import LandingPage from './pages/LandingPage';
import AboutPage from './pages/AboutPage';
import FeaturesPage from './pages/FeaturesPage';
import HowItWorksPage from './pages/HowItWorksPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import MoodTrackingPage from './pages/MoodTrackingPage';
import ProfilePage from './pages/ProfilePage';
import EmotionalInsightsPage from './pages/EmotionalInsightsPage';
import BreathingActivityPage from './pages/BreathingActivityPage';
import { ROUTES, normalizePath } from './utils/routing';
import {
  getChatHistory,
  getLLMStatus,
  logout,
  sendChatMessage,
  resetConversationSession,
} from './services/api';
import { Bot, ChevronDown, ChevronUp } from 'lucide-react';
import './App.css';

export default function App() {
  const [currentPath, setCurrentPath] = useState(() => normalizePath(window.location.pathname));
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'pulse' | 'cam' | 'chat'
  const [messages, setMessages] = useState([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isChatExpanded, setIsChatExpanded] = useState(true);
  const [statusInfo, setStatusInfo] = useState({
    configured: false,
    provider: 'google-gemini',
    model: 'gemini-2.5-flash',
    status: 'Checking...',
    message: 'Connecting to backend...',
  });
  const [errorBanner, setErrorBanner] = useState(null);

  const chatBottomRef = useRef(null);

  const updateStatus = useCallback((status) => {
    setStatusInfo(status);

    if (!status.configured && status.status === 'Not Connected') {
      setErrorBanner({
        title: 'Real LLM Integration: API Key Required',
        message: status.message || 'The backend requires a valid GEMINI_API_KEY to generate AI responses.',
        action: 'Add GEMINI_API_KEY to the backend .env file and restart Django.',
      });
    } else if (status.status === 'Offline') {
      setErrorBanner({
        title: 'Backend Unreachable',
        message: 'Could not connect to the Django backend server on port 8000.',
        action: 'Start Django with `python manage.py runserver`.',
      });
    } else {
      setErrorBanner(null);
    }
  }, []);

  const checkStatus = useCallback(async () => {
    const status = await getLLMStatus();
    updateStatus(status);
  }, [updateStatus]);

  // Sync browser Back / Forward navigation with React route state
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((targetPath) => {
    const nextPath = normalizePath(targetPath);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setCurrentPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Check status on startup
  useEffect(() => {
    let ignore = false;
    getLLMStatus().then((status) => {
      if (!ignore) {
        updateStatus(status);
      }
    });
    return () => {
      ignore = true;
    };
  }, [updateStatus]);

  useEffect(() => {
    if (currentPath !== ROUTES.WORKSPACE) return undefined;

    let ignore = false;
    getChatHistory().then((result) => {
      if (ignore) return;
      if (result.success) {
        setIsAuthenticated(true);
        setMessages(result.messages.map((message) => ({
          ...message,
          timestamp: new Date(message.created_at).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        })));
      } else if (result.statusCode === 401) {
        setIsAuthenticated(false);
        setErrorBanner({
          title: 'Sign in required',
          message: 'Chat and saved history are private to your student account.',
          action: 'Sign in with credentials provided by your administrator.',
        });
      }
    });

    return () => {
      ignore = true;
    };
  }, [currentPath]);

  const handleSendMessage = async (text) => {
    if (!text.trim() || isLoading) return;

    // Ensure chat panel is open
    setIsChatExpanded(true);

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userTurn = { role: 'user', content: text.trim(), timestamp };

    const newMessages = [...messages, userTurn];
    setMessages(newMessages);
    setIsLoading(true);
    setErrorBanner(null);

    // Send history to backend
    const result = await sendChatMessage(text.trim(), messages);
    setIsLoading(false);

    if (result.success) {
      const assistantTurn = {
        role: 'assistant',
        content: result.response,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        model: result.llm_enabled ? result.model || statusInfo.model : undefined,
        provider: result.provider || 'google-gemini',
        llm_enabled: result.llm_enabled,
      };
      setMessages([...newMessages, assistantTurn]);
      setStatusInfo(prev => ({
        ...prev,
        configured: Boolean(result.llm_enabled),
        status: result.llm_enabled ? 'Connected' : 'Not Connected',
        model: result.model || prev.model,
      }));
    } else {
      let actionHint = '';
      if (result.statusCode === 503 || result.error === 'LLM_NOT_CONFIGURED') {
        actionHint = 'Check GEMINI_API_KEY in the backend .env file and restart Django.';
        setStatusInfo(prev => ({ ...prev, configured: false, status: 'Not Connected' }));
      } else if (result.statusCode === 429) {
        actionHint = 'Please pause for 30 seconds before sending your next question.';
      } else if (result.statusCode === 401) {
        setErrorBanner({
          title: 'Sign in required',
          message: 'Chat and saved history are private to your student account.',
          action: 'Sign in with credentials provided by your administrator.',
        });
        return;
      } else if (result.error === 'NETWORK_ERROR') {
        actionHint = 'Check that the Django API backend is running on port 8000.';
        setStatusInfo(prev => ({ ...prev, status: 'Offline' }));
      }

      setErrorBanner({
        title: result.status === 'Not Connected' ? 'LLM Not Connected' : (result.error || 'Request Error'),
        message: result.message || 'Unable to generate response from the LLM service.',
        action: actionHint,
      });
    }

    // Scroll chat into view if needed
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleResetChat = async () => {
    setIsResetting(true);
    try {
      await resetConversationSession();
    } catch {
      // ignore
    }
    setMessages([]);
    setErrorBanner(null);
    setIsResetting(false);
    checkStatus();
  };

  const handleLogout = async () => {
    const result = await logout();
    if (!result.success) {
      setErrorBanner({
        title: 'Unable to sign out',
        message: 'The Django session could not be ended. Please try again.',
      });
      return;
    }
    setMessages([]);
    setIsAuthenticated(false);
    navigate(ROUTES.LOGIN);
  };

  const handleConsultAI = (promptText) => {
    setActiveTab('all');
    setIsChatExpanded(true);
    handleSendMessage(promptText);
    setTimeout(() => {
      const chatElem = document.getElementById('ai-companion-section');
      if (chatElem) {
        chatElem.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  if (currentPath === ROUTES.HOME) {
    return (
      <LandingPage
        currentPath={currentPath}
        onNavigate={navigate}
        onGetStarted={() => navigate(ROUTES.SIGNUP)}
      />
    );
  }

  if (currentPath === ROUTES.ABOUT) {
    return <AboutPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.FEATURES) {
    return <FeaturesPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.HOW_IT_WORKS) {
    return <HowItWorksPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.LOGIN) {
    return <LoginPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.SIGNUP) {
    return <SignupPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.DASHBOARD) {
    return (
      <DashboardPage
        currentPath={currentPath}
        onNavigate={navigate}
      />
    );
  }

  if (currentPath === ROUTES.MOOD_TRACKING) {
    return (
      <MoodTrackingPage
        currentPath={currentPath}
        onNavigate={navigate}
      />
    );
  }

  if (currentPath === ROUTES.PROFILE) {
    return (
      <ProfilePage
        currentPath={currentPath}
        onNavigate={navigate}
      />
    );
  }

  if (currentPath === ROUTES.EMOTIONAL_INSIGHTS) {
    return (
      <EmotionalInsightsPage
        currentPath={currentPath}
        onNavigate={navigate}
      />
    );
  }

  if (currentPath === ROUTES.BREATHING_ACTIVITY) {
    return (
      <BreathingActivityPage
        currentPath={currentPath}
        onNavigate={navigate}
      />
    );
  }

  return (
    <div className="mentabot-app mindcoz-app">
      <Header
        statusInfo={statusInfo}
        onResetChat={handleResetChat}
        onSignIn={() => navigate(ROUTES.LOGIN)}
        onLogout={handleLogout}
        isAuthenticated={isAuthenticated}
        isResetting={isResetting}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      <main className="main-content-flow">
        {/* SECTION 1: PULSE SENSOR & HEART RATE TELEMETRY */}
        {(activeTab === 'all' || activeTab === 'pulse') && (
          <div className="telemetry-section-container">
            <PulseSensorSection onConsultAI={handleConsultAI} />
          </div>
        )}

        {/* SECTION 2: ESP32-CAM VIDEO STREAM & OPTICAL MODULE */}
        {(activeTab === 'all' || activeTab === 'cam') && (
          <div className="telemetry-section-container">
            <Esp32CamSection />
          </div>
        )}

        {/* SECTION 3: MENTABOT AI COMPANION (COLLAPSIBLE / INTEGRATED ON SAME PAGE) */}
        {(activeTab === 'all' || activeTab === 'chat') && (
          <section className="sensor-card chat-integration-section" id="ai-companion-section">
            <div className="section-card-header chat-section-toggle" onClick={() => setIsChatExpanded(!isChatExpanded)}>
              <div className="section-title-wrap">
                <div className="section-icon-badge bg-violet-500/15 text-violet-400">
                  <Bot size={22} />
                </div>
                <div>
                  <h2 className="section-heading">MentaBot AI Student Companion & Telemetry Advisor</h2>
                  <p className="section-subheading">
                    Empathetic AI guidance analyzing study fatigue, exam stress & pulse vitals
                  </p>
                </div>
              </div>

              <div className="section-header-actions">
                <button
                  type="button"
                  className="btn-toggle-chat"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsChatExpanded(!isChatExpanded);
                  }}
                  title={isChatExpanded ? 'Collapse AI panel' : 'Expand AI panel'}
                >
                  {isChatExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  <span>{isChatExpanded ? 'Minimize Chat' : 'Expand Chat'}</span>
                </button>
              </div>
            </div>

            {isChatExpanded && (
              <div className="chat-body-content">
                <ChatMessageList
                  messages={messages}
                  isLoading={isLoading}
                  errorBanner={errorBanner}
                />

                <div className="chat-bottom-controls" ref={chatBottomRef}>
                  <SuggestedTopics
                    onSelectPrompt={handleSendMessage}
                    disabled={isLoading}
                  />
                  <ChatInput
                    onSendMessage={handleSendMessage}
                    isLoading={isLoading}
                    disabled={statusInfo.status === 'Offline'}
                  />
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <CrisisFooter />
    </div>
  );
}
