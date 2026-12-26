import React, { useEffect, useMemo, useState } from 'react';
import {
    Activity,
    Heart,
    MessageCircle,
    Brain,
    Camera,
    Smile,

    Waves,
    ArrowRight,
} from 'lucide-react';

import robotImage from '../assets/mindcoz-robot.png1.png';
import bgWaveImage from '../assets/background13.jpeg';
import PublicNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import { ROUTES } from '../utils/routing';
import { getChatHistory, logout } from '../services/api';
import './DashboardPage.css';

export default function DashboardPage({
    currentPath = ROUTES.DASHBOARD,
    onNavigate,
}) {
    const username =
        sessionStorage.getItem('mindcoz_user') || 'Student';

    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [historyError, setHistoryError] = useState('');
    const [selectedDate, setSelectedDate] = useState('');
    const [accessState, setAccessState] = useState('checking');
    const [authCheckAttempt, setAuthCheckAttempt] = useState(0);
    const [loggingOut, setLoggingOut] = useState(false);
    const [logoutError, setLogoutError] = useState('');

    useEffect(() => {
        let ignore = false;
        getChatHistory().then((result) => {
            if (ignore) return;
            if (result.success) {
                setAccessState('authenticated');
                setHistory(result.messages);
                setHistoryError('');
            } else {
                setAccessState(result.statusCode === 401 ? 'unauthenticated' : 'error');
                setHistory([]);
                setHistoryError(result.statusCode === 401
                    ? 'Sign in to open your private dashboard.'
                    : 'Chat history could not be loaded.');
            }
            setHistoryLoading(false);
        });
        return () => { ignore = true; };
    }, [authCheckAttempt]);

    useEffect(() => {
        if (accessState === 'unauthenticated') {
            onNavigate?.(ROUTES.LOGIN);
        }
    }, [accessState, onNavigate]);

    const filteredHistory = useMemo(() => {
        if (!selectedDate) return history;
        return history.filter((message) => {
            const date = new Date(message.created_at);
            const key = Number.isNaN(date.getTime())
                ? ''
                : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
            return key === selectedDate;
        });
    }, [history, selectedDate]);

    const groupedHistory = useMemo(() => {
        return filteredHistory.reduce((groups, message) => {
            const date = new Date(message.created_at);
            const label = Number.isNaN(date.getTime())
                ? 'Unknown date'
                : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
            if (!groups[label]) groups[label] = [];
            groups[label].push(message);
            return groups;
        }, {});
    }, [filteredHistory]);

    const handleLogout = async () => {
        setLoggingOut(true);
        setLogoutError('');
        const result = await logout();
        setLoggingOut(false);
        if (!result.success && result.statusCode !== 401) {
            setLogoutError('Sign out failed. Check your connection and try again.');
            return;
        }
        sessionStorage.removeItem('mindcoz_user');
        onNavigate?.(ROUTES.LOGIN);
    };

    const retryAccessCheck = () => {
        setAccessState('checking');
        setHistoryLoading(true);
        setAuthCheckAttempt((attempt) => attempt + 1);
    };

    const dashboardCards = [
        {
            title: 'AI Companion',
            description: 'Connect with your AI emotional wellbeing companion.',
            kicker: 'CONVERSATION / SUPPORT',
            icon: MessageCircle,
            label: 'Open Chat',
            color: 'purple',
            action: () => onNavigate?.(ROUTES.AI_COMPANION),
        },
        {
            title: 'Mood Tracking',
            description: 'Keep track of your daily mood and feelings.',
            kicker: 'DAILY / CHECK-IN',
            icon: Smile,
            label: 'Open Mood Tracking',
            color: 'pink',
            action: () => onNavigate?.(ROUTES.MOOD_TRACKING),
        },
        {
            title: 'Emotional Insights',
            description: 'Explore your emotional patterns and insights.',
            kicker: 'PATTERNS / SIGNALS',
            icon: Brain,
            label: 'Explore Insights',
            color: 'blue',
            action: () => onNavigate?.(ROUTES.EMOTIONAL_INSIGHTS),
        },
        {
            title: 'Dual Sensor',
            description: 'Explore your pulse and sensor telemetry.',
            kicker: 'VITALS / TELEMETRY',
            icon: Heart,
            label: 'Open Sensor',
            color: 'orange',
            action: () => onNavigate?.(ROUTES.DUAL_SENSOR),
        },
        {
            title: 'ESP32-CAM',
            description: 'Access your camera module workspace.',
            kicker: 'CAMERA / DEVICE',
            icon: Camera,
            label: 'Open Camera',
            color: 'cyan',
            action: () => onNavigate?.(ROUTES.ESP32_CAM),
        },
        {
            title: 'Sensor Activity',
            description: 'Explore available sensor activity information.',
            kicker: 'HARDWARE / OVERVIEW',
            icon: Activity,
            label: 'View Activity',
            color: 'green',
            action: () => onNavigate?.(ROUTES.SENSOR_ACTIVITY),
        },
    ];

    if (accessState !== 'authenticated') {
        return (
            <div
                className="mindcoz-dashboard"
                style={{ '--dashboard-bg': `url(${bgWaveImage})` }}
            >
                <PublicNavbar currentPath={currentPath} onNavigate={onNavigate} />
                <main className="dashboard-main">
                    <section className="dashboard-access-panel" role={accessState === 'error' ? 'alert' : 'status'}>
                        <span className="dashboard-tag">
                            {accessState === 'checking' ? 'VERIFYING SESSION' : 'PRIVATE WORKSPACE'}
                        </span>
                        <h1>
                            {accessState === 'checking'
                                ? 'Checking your sign-in…'
                                : accessState === 'unauthenticated'
                                    ? 'Sign in required'
                                    : 'Workspace unavailable'}
                        </h1>
                        <p>
                            {accessState === 'checking'
                                ? 'Verifying your session with MindCoZ.'
                                : accessState === 'unauthenticated'
                                    ? 'Your dashboard and saved history are available after you sign in.'
                                    : 'We could not verify your session. Your private dashboard is hidden.'}
                        </p>
                        {accessState === 'error' && (
                            <button type="button" className="dashboard-primary-btn" onClick={retryAccessCheck}>
                                Try again
                                <ArrowRight size={18} />
                            </button>
                        )}
                        {accessState !== 'checking' && (
                            <button
                                type="button"
                                className="dashboard-access-login"
                                onClick={() => onNavigate?.(ROUTES.LOGIN)}
                            >
                                Go to sign in
                            </button>
                        )}
                    </section>
                </main>
            </div>
        );
    }

    return (
        <div
            className="mindcoz-dashboard"
            style={{ '--dashboard-bg': `url(${bgWaveImage})` }}
        >
            <PublicNavbar
                currentPath={currentPath}
                onNavigate={onNavigate}
            />

            <main className="dashboard-main">

                {/* WELCOME SECTION */}
                <section className="dashboard-welcome">
                    <div className="dashboard-welcome-content">
                        <span className="dashboard-tag">
                            YOUR PERSONAL WELLBEING SPACE
                        </span>

                        <h1>
                            Welcome back,
                            <br />
                            <span>{username}!</span>
                        </h1>

                        <p>
                            Your wellbeing matters. Take a moment for yourself
                            and explore your MindCoZ companion.
                        </p>

                        <div className="dashboard-welcome-actions">
                            <button
                                className="dashboard-primary-btn"
                                onClick={() => onNavigate?.(ROUTES.AI_COMPANION)}
                            >
                                Explore AI Companion
                                <ArrowRight size={18} />
                            </button>
                            <button
                                type="button"
                                className="dashboard-primary-btn dashboard-logout-btn"
                                onClick={handleLogout}
                                disabled={loggingOut}
                            >
                                {loggingOut ? 'Signing out…' : 'Logout'}
                            </button>
                        </div>
                        {logoutError && <p className="dashboard-logout-error" role="alert">{logoutError}</p>}
                    </div>

                    <div className="dashboard-robot-area">
                        <img
                            src={robotImage}
                            alt="MindCoZ Robot"
                            className="dashboard-robot-image"
                        />
                        <span className="dashboard-floating-icon">
                            <Heart size={22} />
                        </span>
                    </div>
                </section>

                {/* OVERVIEW */}
                <section className="dashboard-overview">
                    <div className="dashboard-section-heading">
                        <div>
                            <span>YOUR WORKSPACE</span>
                            <h2>Explore MindCoZ</h2>
                        </div>

                        <p>Everything you need in one place.</p>
                    </div>

                    <div className="dashboard-grid">
                        {dashboardCards.map((card, index) => {
                            const Icon = card.icon;

                            return (
                                <article
                                    className={`dashboard-card dashboard-card-${card.color}`}
                                    key={card.title}
                                >
                                    <div className={`dashboard-card-icon ${card.color}`}>
                                        <Icon size={25} />
                                    </div>

                                    <span className="dashboard-card-index">
                                        MODULE / {String(index + 1).padStart(2, '0')}
                                    </span>

                                    <span className="dashboard-card-kicker">{card.kicker}</span>

                                    <h3>{card.title}</h3>

                                    <p>{card.description}</p>

                                    {card.action ? (
                                        <button
                                            className="dashboard-card-link"
                                            onClick={card.action}
                                        >
                                            {card.label}
                                            <ArrowRight size={15} />
                                        </button>
                                    ) : (
                                        <span className="dashboard-coming-soon">
                                            {card.label}
                                        </span>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                </section>

                {/* PRIVATE CHAT HISTORY */}
                <section className="dashboard-history">
                    <div className="dashboard-section-heading dashboard-history-heading">
                        <div>
                            <span>PRIVATE CHAT LOGS</span>
                            <h2>History by Date</h2>
                        </div>
                        <label className="dashboard-date-filter">
                            <span>Filter date</span>
                            <input
                                type="date"
                                value={selectedDate}
                                onChange={(event) => setSelectedDate(event.target.value)}
                            />
                            {selectedDate && (
                                <button type="button" onClick={() => setSelectedDate('')}>Show all</button>
                            )}
                        </label>
                    </div>

                    {historyLoading ? (
                        <p className="dashboard-history-status">Loading saved chat history...</p>
                    ) : historyError ? (
                        <p className="dashboard-history-status">{historyError}</p>
                    ) : filteredHistory.length === 0 ? (
                        <p className="dashboard-history-status">No chat history matches this date.</p>
                    ) : (
                        <div className="dashboard-history-list">
                            {Object.entries(groupedHistory).map(([date, messages]) => (
                                <section className="dashboard-history-day" key={date}>
                                    <h3>{date}</h3>
                                    {messages.map((message) => (
                                        <article
                                            className={`dashboard-history-entry ${message.role === 'user' ? 'student' : 'assistant'}`}
                                            key={message.id}
                                        >
                                            <div className="dashboard-history-meta">
                                                <strong>{message.role === 'user' ? 'Student' : 'MentaBot'}</strong>
                                                <time dateTime={message.created_at}>
                                                    {new Date(message.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                                </time>
                                            </div>
                                            <p>{message.content}</p>
                                        </article>
                                    ))}
                                </section>
                            ))}
                        </div>
                    )}
                </section>

                {/* BOTTOM MESSAGE */}
                <section className="dashboard-bottom">
                    <div className="dashboard-quote-icon">
                        <Waves size={25} />
                    </div>

                    <div>
                        <h3>Take a moment for yourself.</h3>
                        <p>
                            Every small step towards understanding your feelings
                            matters. Your MindCoZ journey starts here.
                        </p>
                    </div>
                </section>

            </main>

            <PublicFooter onNavigate={onNavigate} />
        </div>
    );
}