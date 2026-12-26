import React, { useState } from 'react';
import {
    Smile,
    Lightbulb,
    Heart,
    Music,
    Star,
    TrendingUp,
    BarChart3,
    ArrowRight,
    Wind,
    Coffee,
    X,
    Sparkles,
    Droplets,
    Leaf,
} from 'lucide-react';

import bgWaveImage from '../assets/background13.jpeg';
import InnerPageNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import robotImage from '../assets/robotin2.png.png';

export default function EmotionalInsightsPage({ onNavigate }) {
    const [showBreakTip, setShowBreakTip] = useState(false);
    const [showRefreshTip, setShowRefreshTip] = useState(false);

    const emotionData = [
        { label: 'Happy', value: '65%', color: '#22d3ee' },
        { label: 'Calm', value: '15%', color: '#3b82f6' },
        { label: 'Stressed', value: '10%', color: '#fb923c' },
        { label: 'Sad', value: '10%', color: '#a78bfa' },
    ];

    const panelClass =
        'rounded-[28px] border border-blue-300/20 bg-[#071a42]/85 p-6 shadow-xl shadow-blue-950/30 backdrop-blur-xl sm:p-7';

    return (
        <div
            className="min-h-screen bg-cover bg-center bg-fixed text-white"
            style={{
                backgroundImage: `linear-gradient(rgba(3,10,35,0.91), rgba(5,17,48,0.94)), url(${bgWaveImage})`,
            }}
        >
            <InnerPageNavbar onNavigate={onNavigate} />

            <main className="mx-auto max-w-[1500px] px-5 pb-12 pt-28 sm:px-8 sm:pt-32 lg:px-10">

                {/* Heading and Robot */}
                <section className="relative mb-8 flex min-h-[190px] items-center overflow-hidden rounded-3xl border border-cyan-300/15 bg-[#071a42]/70 px-6 py-7 shadow-xl shadow-blue-950/30 backdrop-blur-xl sm:px-8">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />
                    <div className="pointer-events-none absolute bottom-0 left-1/3 h-40 w-40 rounded-full bg-purple-500/10 blur-3xl" />

                    <div className="relative z-10 max-w-[700px]">
                        <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-[0.22em] text-cyan-300">
                            <Sparkles size={16} />
                            PERSONAL WELLBEING
                        </div>

                        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
                            Emotional{' '}
                            <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
                                Insights
                            </span>
                        </h1>

                        <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100/80 sm:text-lg">
                            Discover patterns and get personalized suggestions.
                        </p>

                        <span className="mt-4 inline-block rounded-full border border-cyan-300/20 bg-blue-900/50 px-4 py-2 text-xs font-medium text-cyan-100/80">
                            Illustrative preview · Sample UI data
                        </span>
                    </div>

                    <div className="pointer-events-none absolute -right-2 -top-5 hidden h-[230px] w-[330px] md:block lg:right-4 lg:h-[280px] lg:w-[420px]">
                        <img
                            src={robotImage}
                            alt="MindCoZ friendly robot"
                            className="h-full w-full object-contain object-bottom"
                        />
                    </div>
                </section>

                {/* First Row */}
                <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">

                    {/* Emotion Patterns */}
                    <div className={panelClass}>
                        <div className="mb-6 flex items-center gap-4">
                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-400/10 text-cyan-300">
                                <Smile size={30} />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold text-white sm:text-2xl">
                                    Emotion Patterns
                                </h2>
                                <p className="mt-1 text-xs text-blue-200/65">
                                    Sample emotional distribution
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col items-center justify-around gap-7 sm:flex-row">
                            <div
                                className="relative flex h-52 w-52 shrink-0 items-center justify-center rounded-full shadow-lg shadow-blue-900/40"
                                style={{
                                    background:
                                        'conic-gradient(#22d3ee 0% 65%, #3b82f6 65% 80%, #fb923c 80% 90%, #a78bfa 90% 100%)',
                                }}
                            >
                                <div className="flex h-[145px] w-[145px] flex-col items-center justify-center rounded-full border border-blue-300/20 bg-[#071a42]">
                                    <span className="text-4xl font-extrabold text-white">
                                        65%
                                    </span>
                                    <span className="text-sm font-medium text-cyan-200">
                                        Positive
                                    </span>
                                </div>
                            </div>

                            <div className="w-full max-w-[220px] space-y-4">
                                {emotionData.map((emotion) => (
                                    <div
                                        key={emotion.label}
                                        className="flex items-center justify-between gap-4 text-sm sm:text-base"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span
                                                className="h-3.5 w-3.5 rounded-full shadow-md"
                                                style={{
                                                    backgroundColor: emotion.color,
                                                    boxShadow: `0 0 12px ${emotion.color}70`,
                                                }}
                                            />
                                            <span className="font-medium text-blue-100">
                                                {emotion.label}
                                            </span>
                                        </div>

                                        <span className="font-bold text-white">
                                            {emotion.value}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Key Observations */}
                    <div className={panelClass}>
                        <div className="mb-6 flex items-center gap-4">
                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/20 bg-amber-400/10 text-amber-300">
                                <Lightbulb size={30} />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold text-white sm:text-2xl">
                                    Key Observations
                                </h2>
                                <p className="mt-1 text-xs text-blue-200/65">
                                    Gentle reminders for your day
                                </p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center gap-4 rounded-2xl border border-pink-300/15 bg-gradient-to-r from-pink-500/10 to-blue-900/30 px-5 py-5 transition hover:border-pink-300/40">
                                <Heart
                                    className="shrink-0 fill-pink-400 text-pink-400"
                                    size={27}
                                />
                                <p className="text-sm font-medium leading-relaxed text-blue-50 sm:text-base">
                                    You may feel more stressed during exam weeks.
                                </p>
                            </div>

                            <div className="flex items-center gap-4 rounded-2xl border border-cyan-300/15 bg-gradient-to-r from-cyan-500/10 to-blue-900/30 px-5 py-5 transition hover:border-cyan-300/40">
                                <Music
                                    className="shrink-0 text-cyan-300"
                                    size={27}
                                />
                                <p className="text-sm font-medium leading-relaxed text-blue-50 sm:text-base">
                                    Music can be a helpful relaxing activity.
                                </p>
                            </div>

                            <div className="flex items-center gap-4 rounded-2xl border border-purple-300/15 bg-gradient-to-r from-purple-500/10 to-blue-900/30 px-5 py-5 transition hover:border-purple-300/40">
                                <Star
                                    className="shrink-0 fill-purple-400 text-purple-400"
                                    size={27}
                                />
                                <p className="text-sm font-medium leading-relaxed text-blue-50 sm:text-base">
                                    Taking short breaks may help you refresh.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Second Row */}
                <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[1.8fr_1fr]">

                    {/* Wellbeing Trend */}
                    <div className={panelClass}>
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-300/20 bg-blue-400/10 text-blue-300">
                                    <BarChart3 size={30} />
                                </div>

                                <div>
                                    <h2 className="text-xl font-bold text-white sm:text-2xl">
                                        Wellbeing Trend
                                    </h2>
                                    <p className="mt-1 text-xs text-blue-200/65">
                                        Illustrative weekly trend
                                    </p>
                                </div>
                            </div>

                            <span className="flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-4 py-2 text-xs font-bold text-emerald-300 sm:text-sm">
                                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                                Improving
                                <TrendingUp size={18} />
                            </span>
                        </div>

                        <div className="w-full overflow-hidden rounded-2xl border border-blue-300/10 bg-[#030f2b]/65 p-3">
                            <svg
                                viewBox="0 0 700 150"
                                className="h-auto w-full"
                                preserveAspectRatio="none"
                            >
                                <defs>
                                    <linearGradient
                                        id="trendFill"
                                        x1="0"
                                        y1="0"
                                        x2="0"
                                        y2="1"
                                    >
                                        <stop
                                            offset="0%"
                                            stopColor="#22d3ee"
                                            stopOpacity="0.3"
                                        />
                                        <stop
                                            offset="100%"
                                            stopColor="#22d3ee"
                                            stopOpacity="0"
                                        />
                                    </linearGradient>
                                </defs>

                                {[20, 65, 110].map((y) => (
                                    <line
                                        key={y}
                                        x1="45"
                                        y1={y}
                                        x2="690"
                                        y2={y}
                                        stroke="#294b7d"
                                        strokeWidth="1"
                                        strokeDasharray="5 5"
                                    />
                                ))}

                                <path
                                    d="M45 105 C95 95 100 48 140 60 S190 90 230 55 S290 85 335 78 S390 25 430 30 S485 85 520 70 S580 22 610 35 S665 65 690 55 L690 125 L45 125 Z"
                                    fill="url(#trendFill)"
                                />

                                <path
                                    d="M45 105 C95 95 100 48 140 60 S190 90 230 55 S290 85 335 78 S390 25 430 30 S485 85 520 70 S580 22 610 35 S665 65 690 55"
                                    fill="none"
                                    stroke="#22d3ee"
                                    strokeWidth="4"
                                    strokeLinecap="round"
                                />

                                {[
                                    [45, 105],
                                    [140, 60],
                                    [205, 75],
                                    [275, 55],
                                    [335, 78],
                                    [430, 30],
                                    [520, 70],
                                    [610, 35],
                                    [690, 55],
                                ].map(([x, y], index) => (
                                    <circle
                                        key={index}
                                        cx={x}
                                        cy={y}
                                        r="5"
                                        fill="#22d3ee"
                                        stroke="#e0faff"
                                        strokeWidth="2"
                                    />
                                ))}
                            </svg>
                        </div>

                        <div className="mt-3 flex justify-between px-2 text-[10px] font-medium text-blue-200/70 sm:text-xs">
                            <span>Day 1</span>
                            <span>Day 2</span>
                            <span>Day 3</span>
                            <span>Day 4</span>
                            <span>Day 5</span>
                            <span>Day 6</span>
                            <span>Day 7</span>
                        </div>
                    </div>

                    {/* Suggestions */}
                    <div className={panelClass}>
                        <div className="mb-5 flex items-center gap-4">
                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-purple-300/20 bg-purple-400/10 text-purple-300">
                                <Star size={30} className="fill-purple-400" />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold text-white sm:text-2xl">
                                    Suggestions
                                </h2>
                                <p className="mt-1 text-xs text-blue-200/65">
                                    A little time for yourself
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-4 rounded-2xl border border-purple-300/15 bg-purple-500/10 p-4">
                            <Star
                                size={38}
                                className="shrink-0 fill-purple-400 text-purple-400"
                            />
                            <p className="text-base font-medium leading-relaxed text-blue-50">
                                Try a short meditation or your favourite activity.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowBreakTip(true)}
                            className="mt-6 flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:-translate-y-0.5 hover:shadow-cyan-500/20"
                        >
                            Take a Break
                            <ArrowRight size={20} />
                        </button>
                    </div>
                </section>
            </main>
            {/* Take a Break Popup */}
            {showBreakTip && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-[#020817]/80 px-4 py-6 backdrop-blur-md"
                    onClick={() => setShowBreakTip(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="break-popup-title"
                        className="relative max-h-[90vh] w-full max-w-[550px] overflow-y-auto rounded-[30px] border border-cyan-300/20 bg-[#081b43] p-6 shadow-2xl shadow-blue-950/60 sm:p-8"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowBreakTip(false)}
                            aria-label="Close popup"
                            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-blue-300/20 bg-blue-900/70 text-blue-200 transition hover:bg-blue-700"
                        >
                            <X size={22} />
                        </button>

                        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-purple-300/20 bg-purple-400/10 text-purple-300">
                            <Sparkles size={34} />
                        </div>

                        <h2
                            id="break-popup-title"
                            className="text-2xl font-extrabold text-white sm:text-3xl"
                        >
                            Time to Relax!
                        </h2>

                        <p className="mt-2 text-sm leading-relaxed text-blue-100/70 sm:text-base">
                            Take a little break and give yourself some peaceful
                            moments. You deserve it!
                        </p>

                        <div className="mt-6 space-y-4">

                            {/* Breathing Exercise */}
                            <div className="flex gap-4 rounded-2xl border border-cyan-300/15 bg-cyan-400/10 p-4 transition hover:border-cyan-300/40">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-400/10 text-cyan-300">
                                    <Wind size={26} />
                                </div>

                                <div>
                                    <h3 className="font-bold text-white">
                                        Breathing Exercise
                                    </h3>

                                    <p className="mt-1 text-sm leading-relaxed text-blue-100/70">
                                        Sit comfortably, breathe in gently, and
                                        slowly breathe out. Repeat at your own pace.
                                    </p>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowBreakTip(false);
                                            onNavigate?.('/breathing-activity');
                                        }}
                                        className="mt-3 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2 text-sm font-bold text-white shadow-md transition hover:opacity-90"
                                    >
                                        Start Breathing
                                    </button>
                                </div>
                            </div>

                            {/* Listen to Music */}
                            <div className="flex gap-4 rounded-2xl border border-purple-300/15 bg-purple-400/10 p-4 transition hover:border-purple-300/40">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-purple-300/20 bg-purple-400/10 text-purple-300">
                                    <Music size={26} />
                                </div>

                                <div>
                                    <h3 className="font-bold text-white">
                                        Listen to Music
                                    </h3>

                                    <p className="mt-1 text-sm leading-relaxed text-blue-100/70">
                                        Listen to your favourite calm or cheerful
                                        music and enjoy the moment.
                                    </p>
                                </div>
                            </div>

                            {/* Refresh Yourself */}
                            <div className="flex gap-4 rounded-2xl border border-cyan-300/15 bg-blue-900/60 p-4 transition hover:border-cyan-300/40">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-400/10 text-cyan-300">
                                    <Coffee size={26} />
                                </div>

                                <div>
                                    <h3 className="font-bold text-white">
                                        Refresh Yourself
                                    </h3>

                                    <p className="mt-1 text-sm leading-relaxed text-blue-100/70">
                                        Drink some water, stretch gently, or take
                                        a short rest.
                                    </p>

                                    <button
                                        type="button"
                                        onClick={() => setShowRefreshTip(true)}
                                        className="mt-3 rounded-full bg-gradient-to-r from-cyan-600 to-blue-600 px-5 py-2 text-sm font-bold text-white transition hover:opacity-90"
                                    >
                                        Refresh Yourself
                                    </button>
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowBreakTip(false)}
                            className="mt-7 w-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3.5 font-bold text-white shadow-lg shadow-blue-950/40 transition hover:opacity-90"
                        >
                            Done
                        </button>
                    </div>
                </div>
            )}

            {/* Refresh Yourself Popup */}
            {showRefreshTip && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center bg-[#020817]/85 px-4 py-6 backdrop-blur-md"
                    onClick={() => setShowRefreshTip(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="refresh-popup-title"
                        className="relative max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-[30px] border border-cyan-300/20 bg-[#081b43] p-6 shadow-2xl shadow-blue-950/60 sm:p-8"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowRefreshTip(false)}
                            aria-label="Close popup"
                            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-blue-300/20 bg-blue-900/70 text-blue-200 transition hover:bg-blue-700"
                        >
                            <X size={22} />
                        </button>

                        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-400/10 text-cyan-300">
                            <Sparkles size={34} />
                        </div>

                        <h2
                            id="refresh-popup-title"
                            className="text-2xl font-extrabold text-white sm:text-3xl"
                        >
                            Refresh Yourself
                        </h2>

                        <p className="mt-2 text-sm leading-relaxed text-blue-100/70 sm:text-base">
                            Take a little refresh break! Choose something simple
                            to make your moment peaceful and refreshing.
                        </p>

                        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">

                            {/* Drink Water */}
                            <div className="rounded-2xl border border-blue-300/15 bg-blue-500/10 p-4 transition hover:border-cyan-300/40">
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-blue-300/20 bg-blue-400/10 text-blue-300">
                                    <Droplets size={27} />
                                </div>

                                <h3 className="font-bold text-white">
                                    Drink Water
                                </h3>

                                <p className="mt-1 text-sm leading-relaxed text-blue-100/70">
                                    Take a moment to drink some water and stay refreshed.
                                </p>
                            </div>

                            {/* Take a Break */}
                            <div className="rounded-2xl border border-purple-300/15 bg-purple-500/10 p-4 transition hover:border-purple-300/40">
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-purple-300/20 bg-purple-400/10 text-purple-300">
                                    <Coffee size={27} />
                                </div>

                                <h3 className="font-bold text-white">
                                    Take a Break
                                </h3>

                                <p className="mt-1 text-sm leading-relaxed text-blue-100/70">
                                    Step away from your screen and enjoy a short pause.
                                </p>
                            </div>

                            {/* Nature Moment */}
                            <div className="rounded-2xl border border-emerald-300/15 bg-emerald-500/10 p-4 transition hover:border-emerald-300/40">
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-300">
                                    <Leaf size={27} />
                                </div>

                                <h3 className="font-bold text-white">
                                    Nature Moment
                                </h3>

                                <p className="mt-1 text-sm leading-relaxed text-blue-100/70">
                                    Look outside, enjoy some greenery, or notice the sky.
                                </p>
                            </div>

                            {/* Positive Thought */}
                            <div className="rounded-2xl border border-pink-300/15 bg-pink-500/10 p-4 transition hover:border-pink-300/40">
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-pink-300/20 bg-pink-400/10 text-pink-300">
                                    <Heart size={27} />
                                </div>

                                <h3 className="font-bold text-white">
                                    Positive Thought
                                </h3>

                                <p className="mt-1 text-sm leading-relaxed text-blue-100/70">
                                    You are allowed to pause, rest, and begin again.
                                </p>
                            </div>
                        </div>

                        <div className="mt-5 rounded-2xl border border-cyan-300/15 bg-cyan-400/10 p-4 text-center">
                            <p className="font-semibold text-cyan-100">
                                Small breaks can make a difference!
                            </p>

                            <p className="mt-1 text-sm text-blue-100/65">
                                Take your time. There is no rush.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowRefreshTip(false)}
                            className="mt-6 w-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3.5 font-bold text-white shadow-lg shadow-blue-950/40 transition hover:opacity-90"
                        >
                            Done
                        </button>
                    </div>
                </div>
            )}

            <PublicFooter />
        </div>
    );
}