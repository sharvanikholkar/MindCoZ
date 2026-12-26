import React from 'react';
import {
    Activity,
    Heart,
    MessageCircle,
    Brain,
    Camera,
    Smile,

    Waves,
    ArrowRight,
    UserCircle,
} from 'lucide-react';

import robotImage from '../assets/mindcoz-robot.png1.png';
import bgWaveImage from '../assets/background12.jpeg';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { ROUTES } from '../utils/routing';
import './DashboardPage.css';

export default function DashboardPage({
    currentPath = ROUTES.DASHBOARD,
    onNavigate,
}) {
    const username =
        sessionStorage.getItem('mindcoz_user') || 'Student';

    const dashboardCards = [
        {
            title: 'AI Companion',
            description: 'Connect with your AI emotional wellbeing companion.',
            icon: MessageCircle,
            label: 'Open Chat',
            color: 'purple',
            action: () => onNavigate?.('/chat'),
        },
        {
            title: 'Mood Tracking',
            description: 'Keep track of your daily mood and feelings.',
            icon: Smile,
            label: 'Open Mood Tracking',
            color: 'pink',
            action: () => onNavigate?.(ROUTES.MOOD_TRACKING),
        },
        {
            title: 'Emotional Insights',
            description: 'Explore your emotional patterns and insights.',
            icon: Brain,
            label: 'Explore Insights',
            color: 'blue',
            action: () => onNavigate?.(ROUTES.EMOTIONAL_INSIGHTS),
        },
        {
            title: 'Dual Sensor',
            description: 'Explore your pulse and sensor telemetry.',
            icon: Heart,
            label: 'Open Sensor',
            color: 'orange',
            action: () => onNavigate?.('/sensor'),
        },
        {
            title: 'ESP32-CAM',
            description: 'Access your camera module workspace.',
            icon: Camera,
            label: 'Open Camera',
            color: 'cyan',
            action: () => onNavigate?.('/camera'),
        },
        {
            title: 'Sensor Activity',
            description: 'Explore available sensor activity information.',
            icon: Activity,
            label: 'View Activity',
            color: 'green',
            action: () => onNavigate?.('/sensor'),
        },
    ];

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

                        <button
                            className="dashboard-primary-btn"
                            onClick={() => onNavigate?.('/chat')}
                        >
                            Explore AI Companion
                            <ArrowRight size={18} />
                        </button>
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
                        {dashboardCards.map((card) => {
                            const Icon = card.icon;

                            return (
                                <article
                                    className="dashboard-card"
                                    key={card.title}
                                >
                                    <div className={`dashboard-card-icon ${card.color}`}>
                                        <Icon size={25} />
                                    </div>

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