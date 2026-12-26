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

import bgWaveImage from '../assets/background12.jpeg';
import InnerPageNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import robotImage from '../assets/robotin2.png.png';

export default function EmotionalInsightsPage({ onNavigate }) {
    const [showBreakTip, setShowBreakTip] = useState(false);
    const [showRefreshTip, setShowRefreshTip] = useState(false);

    const emotionData = [
        { label: 'Happy', value: '65%', color: '#1677f9' },
        { label: 'Calm', value: '15%', color: '#38bdf8' },
        { label: 'Stressed', value: '10%', color: '#ff8b65' },
        { label: 'Sad', value: '10%', color: '#a855f7' },
    ];

    return (
        <div
            className="min-h-screen bg-cover bg-center bg-fixed text-[#101d50]"
            style={{
                backgroundImage: `linear-gradient(rgba(244,248,255,0.82), rgba(244,248,255,0.88)), url(${bgWaveImage})`,
            }}
        >
            <InnerPageNavbar onNavigate={onNavigate} />

            <main className="mx-auto max-w-[1500px] px-5 pb-12 pt-10 sm:px-8 lg:px-10">

                {/* Heading and Robot */}
                <section className="relative mb-8 flex min-h-[175px] items-center">
                    <div className="relative z-10 max-w-[700px]">
                        <h1 className="text-4xl font-extrabold tracking-tight text-[#101d50] sm:text-5xl">
                            Emotional Insights
                        </h1>

                        <p className="mt-3 text-lg font-medium text-[#354b7c] sm:text-2xl">
                            Discover patterns and get personalized suggestions.
                        </p>

                        <span className="mt-4 inline-block rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-slate-500 shadow-sm">
                            Illustrative preview · Sample UI data
                        </span>
                    </div>

                    <div className="pointer-events-none absolute -right-2 -top-12 hidden h-[250px] w-[370px] md:block lg:right-4 lg:h-[280px] lg:w-[420px]">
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
                    <div className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-[0_8px_25px_rgba(54,103,180,0.12)] sm:p-7">
                        <div className="mb-6 flex items-center gap-4">
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                                <Smile size={32} />
                            </div>
                            <h2 className="text-2xl font-bold text-[#101d50]">
                                Emotion Patterns
                            </h2>
                        </div>

                        <div className="flex flex-col items-center justify-around gap-7 sm:flex-row">
                            <div
                                className="relative flex h-52 w-52 shrink-0 items-center justify-center rounded-full"
                                style={{
                                    background:
                                        'conic-gradient(#a855f7 0% 25%, #1677f9 25% 90%, #38bdf8 90% 100%)',
                                }}
                            >
                                <div className="flex h-[145px] w-[145px] flex-col items-center justify-center rounded-full bg-white">
                                    <span className="text-4xl font-extrabold text-[#101d50]">
                                        65%
                                    </span>
                                    <span className="text-lg text-[#354b7c]">Positive</span>
                                </div>
                            </div>

                            <div className="w-full max-w-[220px] space-y-4">
                                {emotionData.map((emotion) => (
                                    <div
                                        key={emotion.label}
                                        className="flex items-center justify-between gap-4 text-lg"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span
                                                className="h-4 w-4 rounded-full"
                                                style={{ backgroundColor: emotion.color }}
                                            />
                                            <span className="font-medium">{emotion.label}</span>
                                        </div>
                                        <span className="font-semibold">{emotion.value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Key Observations */}
                    <div className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-[0_8px_25px_rgba(54,103,180,0.12)] sm:p-7">
                        <div className="mb-6 flex items-center gap-4">
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                                <Lightbulb size={36} />
                            </div>
                            <h2 className="text-2xl font-bold text-[#101d50]">
                                Key Observations
                            </h2>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center gap-4 rounded-3xl bg-[#edf3ff] px-5 py-4">
                                <Heart className="shrink-0 fill-red-400 text-red-400" size={27} />
                                <p className="text-base font-medium text-[#182957] sm:text-lg">
                                    You may feel more stressed during exam weeks.
                                </p>
                            </div>

                            <div className="flex items-center gap-4 rounded-3xl bg-[#edf3ff] px-5 py-4">
                                <Music className="shrink-0 text-blue-600" size={27} />
                                <p className="text-base font-medium text-[#182957] sm:text-lg">
                                    Music can be a helpful relaxing activity.
                                </p>
                            </div>

                            <div className="flex items-center gap-4 rounded-3xl bg-[#edf3ff] px-5 py-4">
                                <Star className="shrink-0 fill-purple-500 text-purple-500" size={27} />
                                <p className="text-base font-medium text-[#182957] sm:text-lg">
                                    Taking short breaks may help you refresh.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Second Row */}
                <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[1.8fr_1fr]">

                    {/* Wellbeing Trend */}
                    <div className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-[0_8px_25px_rgba(54,103,180,0.12)] sm:p-7">
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                                    <BarChart3 size={34} />
                                </div>
                                <h2 className="text-2xl font-bold text-[#101d50]">
                                    Wellbeing Trend
                                </h2>
                            </div>

                            <span className="flex items-center gap-2 rounded-full bg-emerald-100 px-5 py-3 font-bold text-emerald-700">
                                <span className="h-3 w-3 rounded-full bg-emerald-500" />
                                Improving
                                <TrendingUp size={22} />
                            </span>
                        </div>

                        <div className="w-full overflow-hidden">
                            <svg
                                viewBox="0 0 700 150"
                                className="h-auto w-full"
                                preserveAspectRatio="none"
                            >
                                <defs>
                                    <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#2784ff" stopOpacity="0.2" />
                                        <stop offset="100%" stopColor="#2784ff" stopOpacity="0" />
                                    </linearGradient>
                                </defs>

                                {[20, 65, 110].map((y) => (
                                    <line
                                        key={y}
                                        x1="45"
                                        y1={y}
                                        x2="690"
                                        y2={y}
                                        stroke="#dce8ff"
                                        strokeWidth="1"
                                    />
                                ))}

                                <path
                                    d="M45 105 C95 95 100 48 140 60 S190 90 230 55 S290 85 335 78 S390 25 430 30 S485 85 520 70 S580 22 610 35 S665 65 690 55 L690 125 L45 125 Z"
                                    fill="url(#trendFill)"
                                />

                                <path
                                    d="M45 105 C95 95 100 48 140 60 S190 90 230 55 S290 85 335 78 S390 25 430 30 S485 85 520 70 S580 22 610 35 S665 65 690 55"
                                    fill="none"
                                    stroke="#1677f9"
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
                                        fill="#1677f9"
                                        stroke="white"
                                        strokeWidth="2"
                                    />
                                ))}
                            </svg>
                        </div>

                        <div className="mt-2 flex justify-between px-2 text-xs font-medium text-slate-500">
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
                    <div className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-[0_8px_25px_rgba(54,103,180,0.12)] sm:p-7">
                        <div className="mb-5 flex items-center gap-4">
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-purple-50 text-purple-600">
                                <Star size={35} className="fill-purple-500" />
                            </div>
                            <h2 className="text-2xl font-bold text-[#101d50]">
                                Suggestions
                            </h2>
                        </div>

                        <div className="flex items-start gap-4">
                            <Star
                                size={48}
                                className="shrink-0 fill-purple-500 text-purple-500"
                            />
                            <p className="text-lg font-medium leading-relaxed text-[#182957]">
                                Try a short meditation or your favourite activity.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowBreakTip(true)}
                            className="mt-5 flex items-center justify-center gap-3 rounded-full border-2 border-purple-500 px-7 py-3 font-bold text-[#25216e] transition hover:bg-purple-50"
                        >
                            Take a Break
                            <ArrowRight size={21} />
                        </button>
                    </div>
                </section>
            </main>
            {/* Take a Break Popup */}
            {showBreakTip && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-[#080d2b]/60 px-4 py-6 backdrop-blur-sm"
                    onClick={() => setShowBreakTip(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="break-popup-title"
                        className="relative w-full max-w-[550px] rounded-[30px] border border-white/70 bg-white p-6 shadow-2xl sm:p-8"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowBreakTip(false)}
                            aria-label="Close popup"
                            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-purple-50 text-purple-700 transition hover:bg-purple-100"
                        >
                            <X size={22} />
                        </button>

                        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-100 text-purple-600">
                            <Sparkles size={34} />
                        </div>

                        <h2
                            id="break-popup-title"
                            className="text-3xl font-extrabold text-[#101d50]"
                        >
                            Time to Relax!
                        </h2>

                        <p className="mt-2 text-base leading-relaxed text-slate-600">
                            Take a little break and give yourself some peaceful
                            moments. You deserve it!
                        </p>

                        <div className="mt-6 space-y-4">

                            {/* Breathing Exercise */}
                            <div className="flex gap-4 rounded-2xl bg-blue-50 p-4">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                                    <Wind size={26} />
                                </div>

                                <div>
                                    <h3 className="font-bold text-[#101d50]">
                                        Breathing Exercise
                                    </h3>
                                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                        Sit comfortably, breathe in gently, and
                                        slowly breathe out. Repeat at your own pace.
                                    </p>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowBreakTip(false);
                                            onNavigate?.('/breathing-activity');
                                        }}
                                        className="mt-3 rounded-full bg-purple-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-purple-700"
                                    >
                                        Start Breathing
                                    </button>
                                </div>
                            </div>

                            {/* Listen to Music */}
                            <div className="flex gap-4 rounded-2xl bg-purple-50 p-4">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-600">
                                    <Music size={26} />
                                </div>

                                <div>
                                    <h3 className="font-bold text-[#101d50]">
                                        Listen to Music
                                    </h3>
                                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                        Listen to your favourite calm or cheerful
                                        music and enjoy the moment.
                                    </p>
                                </div>
                            </div>

                            {/* Refresh Yourself */}
                            <div className="flex gap-4 rounded-2xl bg-cyan-50 p-4">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-600">
                                    <Coffee size={26} />
                                </div>

                                <div>
                                    <h3 className="font-bold text-[#101d50]">
                                        Refresh Yourself
                                    </h3>
                                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                        Drink some water, stretch gently, or take
                                        a short rest.
                                    </p>

                                    <button
                                        type="button"
                                        onClick={() => setShowRefreshTip(true)}
                                        className="mt-3 rounded-full bg-cyan-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-cyan-700"
                                    >
                                        Refresh Yourself
                                    </button>
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowBreakTip(false)}
                            className="mt-7 w-full rounded-full bg-gradient-to-r from-[#4778ed] to-[#8b5cf6] px-6 py-4 font-bold text-white shadow-lg transition hover:opacity-90"
                        >
                            Done
                        </button>
                    </div>
                </div>
            )}

            {/* Refresh Yourself Popup */}
            {showRefreshTip && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center bg-[#080d2b]/65 px-4 py-6 backdrop-blur-sm"
                    onClick={() => setShowRefreshTip(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="refresh-popup-title"
                        className="relative max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-[30px] border border-white/70 bg-white p-6 shadow-2xl sm:p-8"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowRefreshTip(false)}
                            aria-label="Close popup"
                            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-cyan-50 text-cyan-700 transition hover:bg-cyan-100"
                        >
                            <X size={22} />
                        </button>

                        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-600">
                            <Sparkles size={34} />
                        </div>

                        <h2
                            id="refresh-popup-title"
                            className="text-2xl font-extrabold text-[#101d50] sm:text-3xl"
                        >
                            Refresh Yourself
                        </h2>

                        <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                            Take a little refresh break! Choose something simple
                            to make your moment peaceful and refreshing.
                        </p>

                        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">

                            {/* Drink Water */}
                            <div className="rounded-2xl bg-blue-50 p-4">
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                                    <Droplets size={27} />
                                </div>
                                <h3 className="font-bold text-[#101d50]">
                                    Drink Water
                                </h3>
                                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                    Take a moment to drink some water and stay refreshed.
                                </p>
                            </div>

                            {/* Take a Break */}
                            <div className="rounded-2xl bg-purple-50 p-4">
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 text-purple-600">
                                    <Coffee size={27} />
                                </div>
                                <h3 className="font-bold text-[#101d50]">
                                    Take a Break
                                </h3>
                                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                    Step away from your screen and enjoy a short pause.
                                </p>
                            </div>

                            {/* Nature Moment */}
                            <div className="rounded-2xl bg-emerald-50 p-4">
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                                    <Leaf size={27} />
                                </div>
                                <h3 className="font-bold text-[#101d50]">
                                    Nature Moment
                                </h3>
                                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                    Look outside, enjoy some greenery, or notice the sky.
                                </p>
                            </div>

                            {/* Positive Thought */}
                            <div className="rounded-2xl bg-pink-50 p-4">
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-pink-100 text-pink-600">
                                    <Heart size={27} />
                                </div>
                                <h3 className="font-bold text-[#101d50]">
                                    Positive Thought
                                </h3>
                                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                    You are allowed to pause, rest, and begin again.
                                </p>
                            </div>
                        </div>

                        <div className="mt-5 rounded-2xl bg-[#f0f4ff] p-4 text-center">
                            <p className="font-semibold text-[#263d85]">
                                Small breaks can make a difference!
                            </p>
                            <p className="mt-1 text-sm text-slate-600">
                                Take your time. There is no rush.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowRefreshTip(false)}
                            className="mt-6 w-full rounded-full bg-gradient-to-r from-[#4778ed] to-[#06b6d4] px-6 py-4 font-bold text-white shadow-lg transition hover:opacity-90"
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