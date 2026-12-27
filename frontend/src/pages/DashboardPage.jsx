import React, { useEffect, useState } from 'react';
import {
    Activity,
    Heart,
    MessageCircle,
    Brain,
    Camera,
    Smile,


    ArrowRight,
} from 'lucide-react';

import robotImage from '../assets/mindcoz-robot.png1.png';
import bgWaveImage from '../assets/background13.jpeg';
import PublicNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import { ROUTES } from '../utils/routing';
import { getProfile, logout } from '../services/api';
import './DashboardPage.css';

export default function DashboardPage({
    currentPath = ROUTES.DASHBOARD,
    onNavigate,
}) {
    const [username, setUsername] = useState('');

    const [accessState, setAccessState] = useState('checking');
    const [authCheckAttempt, setAuthCheckAttempt] = useState(0);
    const [loggingOut, setLoggingOut] = useState(false);
    const [logoutError, setLogoutError] = useState('');

    useEffect(() => {
        let ignore = false;
        getProfile().then((result) => {
            if (ignore) return;
            if (result.success) {
                setUsername(result.profile.full_name || result.profile.username);
                setAccessState('authenticated');
            } else {
                setAccessState(result.statusCode === 401 ? 'unauthenticated' : 'error');
            }
        });
        return () => { ignore = true; };
    }, [authCheckAttempt]);

    useEffect(() => {
        if (accessState === 'unauthenticated') {
            onNavigate?.(ROUTES.LOGIN);
        }
    }, [accessState, onNavigate]);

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
                                    ? 'Your dashboard are available after you sign in.'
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
            </main>

            <PublicFooter onNavigate={onNavigate} />
        </div>
    );
}