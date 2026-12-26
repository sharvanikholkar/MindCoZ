import React, { useMemo, useState } from 'react';
import {
    Smile,
    CalendarDays,
    PenLine,
    ArrowRight,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Sparkles,
    Heart,
    TrendingUp,
} from 'lucide-react';

import bgWaveImage from '../assets/background13.jpeg';
import InnerPageNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import { ROUTES } from '../utils/routing';

const MOODS = [
    { label: 'Great', emoji: '😃', score: 5, color: 'from-yellow-400 to-orange-400', glow: 'shadow-yellow-400/20' },
    { label: 'Happy', emoji: '😊', score: 4, color: 'from-cyan-400 to-blue-500', glow: 'shadow-cyan-400/20' },
    { label: 'Okay', emoji: '😐', score: 3, color: 'from-orange-400 to-amber-500', glow: 'shadow-orange-400/20' },
    { label: 'Sad', emoji: '😔', score: 2, color: 'from-violet-400 to-purple-500', glow: 'shadow-violet-400/20' },
    { label: 'Stressed', emoji: '😟', score: 1, color: 'from-pink-400 to-rose-500', glow: 'shadow-pink-400/20' },
];

const getDateKey = (date) => {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getMood = (label) => MOODS.find((m) => m.label === label);

export default function MoodTrackingPage({
    currentPath = ROUTES.MOOD_TRACKING,
    onNavigate,
}) {
    const [selectedMood, setSelectedMood] = useState('');
    const [note, setNote] = useState('');
    const [history, setHistory] = useState([]);
    const [savedMessage, setSavedMessage] = useState(false);
    const [calendarMonth, setCalendarMonth] = useState(new Date());

    const todayKey = getDateKey(new Date());

    const weeklyData = useMemo(() => {
        const days = [];

        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setHours(0, 0, 0, 0);
            date.setDate(date.getDate() - i);

            const key = getDateKey(date);
            const entries = history.filter(
                (entry) => getDateKey(entry.date) === key
            );

            const average = entries.length
                ? entries.reduce((sum, entry) => {
                    return sum + (getMood(entry.mood)?.score || 0);
                }, 0) / entries.length
                : null;

            days.push({
                date,
                key,
                average,
                label: date.toLocaleDateString('en-IN', {
                    weekday: 'short',
                }),
            });
        }

        return days;
    }, [history]);

    const chartPoints = weeklyData
        .map((day, index) => ({
            x: 35 + index * 55,
            y: day.average !== null ? 145 - (day.average - 1) * 27 : null,
        }))
        .filter((point) => point.y !== null);

    const chartLine = chartPoints
        .map((point) => `${point.x},${point.y}`)
        .join(' ');

    const calendarDays = useMemo(() => {
        const year = calendarMonth.getFullYear();
        const month = calendarMonth.getMonth();

        const firstDay = new Date(year, month, 1);
        const totalDays = new Date(year, month + 1, 0).getDate();
        const mondayStart = (firstDay.getDay() + 6) % 7;

        return [
            ...Array(mondayStart).fill(null),
            ...Array.from({ length: totalDays }, (_, index) => index + 1),
        ];
    }, [calendarMonth]);

    const moodForDate = (day) => {
        if (!day) return null;

        const date = new Date(
            calendarMonth.getFullYear(),
            calendarMonth.getMonth(),
            day
        );

        return history.find(
            (entry) => getDateKey(entry.date) === getDateKey(date)
        );
    };

    const handleSaveMood = () => {
        if (!selectedMood) return;

        const newEntry = {
            id: Date.now(),
            mood: selectedMood,
            note: note.trim(),
            date: new Date().toISOString(),
        };

        setHistory((previous) => [newEntry, ...previous]);
        setSelectedMood('');
        setNote('');
        setSavedMessage(true);
    };

    const changeMonth = (amount) => {
        setCalendarMonth((previous) =>
            new Date(
                previous.getFullYear(),
                previous.getMonth() + amount,
                1
            )
        );
    };

    const formatDate = (date) =>
        new Date(date).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        });

    const formatTime = (date) =>
        new Date(date).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
        });

    return (
        <div
            className="min-h-screen w-full overflow-x-hidden bg-cover bg-center bg-fixed"
            style={{ backgroundImage: `url(${bgWaveImage})` }}
        >
            <InnerPageNavbar
                currentPath={currentPath}
                onNavigate={onNavigate}
            />

            <main className="mx-auto w-full max-w-7xl space-y-7 px-5 pb-10 pt-28 sm:px-8 sm:pt-32 lg:px-10">

                {/* Page Heading */}
                <section className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-[#06163b]/75 p-6 shadow-2xl shadow-blue-950/40 backdrop-blur-xl sm:p-8">
                    <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-blue-500/20 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-cyan-400/10 blur-3xl" />

                    <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                        <div>
                            <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-[0.22em] text-cyan-300">
                                <Sparkles size={16} />
                                PERSONAL WELLBEING
                            </div>

                            <h1 className="text-3xl font-extrabold text-white sm:text-4xl lg:text-5xl">
                                Mood <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">Tracking</span>
                            </h1>

                            <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100/80 sm:text-base">
                                Track your daily emotions, understand your feelings,
                                and take a positive step towards your wellbeing.
                            </p>
                        </div>

                        <div className="flex items-center gap-3 self-start rounded-2xl border border-cyan-300/20 bg-blue-900/40 px-4 py-3 sm:self-center">
                            <div className="rounded-full bg-pink-500/15 p-3 text-pink-300">
                                <Heart size={25} />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-white">
                                    Your feelings matter!
                                </p>
                                <p className="mt-1 text-xs text-blue-200">
                                    Take care of yourself.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Main Two Column Layout */}
                <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">

                    {/* LEFT COLUMN */}
                    <div className="flex min-w-0 flex-col gap-6">

                        {/* Mood Selection */}
                        <section className="rounded-3xl border border-blue-400/25 bg-[#071a42]/85 p-5 shadow-xl shadow-blue-950/30 backdrop-blur-xl sm:p-6">
                            <div className="mb-5 flex items-center gap-3">
                                <div className="rounded-xl border border-cyan-300/30 bg-cyan-400/10 p-3 text-cyan-300">
                                    <Smile size={23} />
                                </div>

                                <div>
                                    <h2 className="text-lg font-bold text-white sm:text-xl">
                                        How are you feeling today?
                                    </h2>
                                    <p className="mt-1 text-xs text-blue-200/70">
                                        Select the mood that best describes how you feel.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-5 gap-2 sm:gap-3">
                                {MOODS.map((mood) => (
                                    <button
                                        key={mood.label}
                                        type="button"
                                        aria-pressed={selectedMood === mood.label}
                                        onClick={() => {
                                            setSelectedMood(mood.label);
                                            setSavedMessage(false);
                                        }}
                                        className={`group flex min-w-0 flex-col items-center justify-center rounded-2xl border px-1 py-4 transition duration-300 hover:-translate-y-1 hover:shadow-lg ${
                                            selectedMood === mood.label
                                                ? `border-cyan-300 bg-gradient-to-br ${mood.color} shadow-lg ${mood.glow} ring-2 ring-cyan-300/40`
                                                : 'border-blue-300/15 bg-[#102957]/80 hover:border-cyan-300/50 hover:bg-blue-800/60'
                                        }`}
                                    >
                                        <span className="text-2xl transition group-hover:scale-110 sm:text-3xl">
                                            {mood.emoji}
                                        </span>
                                        <span className={`mt-2 text-[10px] font-bold sm:text-xs ${
                                            selectedMood === mood.label
                                                ? 'text-white'
                                                : 'text-blue-100'
                                        }`}>
                                            {mood.label}
                                        </span>
                                    </button>
                                ))}
                            </div>

                            {/* Personal Note */}
                            <div className="mt-6">
                                <label
                                    htmlFor="mood-note"
                                    className="mb-2 flex items-center gap-2 text-sm font-bold text-blue-100"
                                >
                                    <PenLine size={16} className="text-cyan-300" />
                                    Personal Note
                                    <span className="text-xs font-normal text-blue-300/60">
                                        (Optional)
                                    </span>
                                </label>

                                <textarea
                                    id="mood-note"
                                    value={note}
                                    onChange={(e) => {
                                        setNote(e.target.value);
                                        setSavedMessage(false);
                                    }}
                                    rows={3}
                                    maxLength={500}
                                    placeholder="Write something about your day..."
                                    className="w-full resize-none rounded-2xl border border-blue-300/20 bg-[#030f2b]/70 p-4 text-sm text-white outline-none transition placeholder:text-blue-200/40 focus:border-cyan-300/70 focus:ring-2 focus:ring-cyan-400/15"
                                />

                                <p className="mt-2 text-right text-xs text-blue-300/60">
                                    {note.length}/500
                                </p>
                            </div>

                            <button
                                type="button"
                                disabled={!selectedMood}
                                onClick={handleSaveMood}
                                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-900/40 transition hover:-translate-y-0.5 hover:shadow-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Save Today's Mood
                                <ArrowRight size={17} />
                            </button>

                            {savedMessage && (
                                <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-xs font-medium text-emerald-200">
                                    <CheckCircle2 size={17} />
                                    Mood saved for this page session.
                                </div>
                            )}
                        </section>

                        {/* Emotion Trends */}
                        <section className="min-w-0 rounded-3xl border border-blue-400/25 bg-[#071a42]/85 p-5 shadow-xl shadow-blue-950/30 backdrop-blur-xl sm:p-6">
                            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-xl font-bold text-white">
                                        Emotion Trends
                                    </h2>
                                    <p className="mt-1 text-xs text-blue-200/70">
                                        Your mood activity over the last 7 days.
                                    </p>
                                </div>

                                <span className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-4 py-2 text-xs font-bold text-cyan-200">
                                    <TrendingUp className="mr-1 inline" size={14} />
                                    1 Week
                                </span>
                            </div>

                            <div className="mb-4 flex flex-wrap gap-4 text-xs font-semibold text-blue-100/80">
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-lg shadow-cyan-400/50" />
                                    Mood score
                                </span>
                                <span className="text-blue-300/60">
                                    1 = Stressed · 5 = Great
                                </span>
                            </div>

                            <div className="w-full overflow-hidden rounded-2xl border border-blue-300/10 bg-[#030f2b]/70 p-3">
                                <svg
                                    viewBox="0 0 400 185"
                                    className="h-auto w-full"
                                    role="img"
                                    aria-label="Mood trend chart for the last seven days"
                                >
                                    {[35, 62, 89, 116, 143].map((y) => (
                                        <line
                                            key={y}
                                            x1="20"
                                            y1={y}
                                            x2="390"
                                            y2={y}
                                            stroke="#294b7d"
                                            strokeDasharray="4 5"
                                        />
                                    ))}

                                    {weeklyData.map((day, index) => (
                                        <text
                                            key={day.key}
                                            x={35 + index * 55}
                                            y="170"
                                            textAnchor="middle"
                                            fontSize="11"
                                            fill="#9bb9e8"
                                        >
                                            {day.label}
                                        </text>
                                    ))}

                                    {chartPoints.length > 1 && (
                                        <polyline
                                            points={chartLine}
                                            fill="none"
                                            stroke="#22d3ee"
                                            strokeWidth="3.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    )}

                                    {chartPoints.map((point, index) => (
                                        <circle
                                            key={index}
                                            cx={point.x}
                                            cy={point.y}
                                            r="5"
                                            fill="#22d3ee"
                                            stroke="#e0faff"
                                            strokeWidth="2"
                                        />
                                    ))}
                                </svg>
                            </div>

                            {history.length === 0 && (
                                <p className="mt-4 rounded-xl border border-blue-300/10 bg-blue-900/30 p-3 text-center text-xs text-blue-200/70">
                                    Your mood trends will appear here after you save check-ins.
                                </p>
                            )}

                            <div className="mt-4 flex items-center justify-between rounded-xl border border-cyan-300/15 bg-blue-900/40 p-4">
                                <span className="text-sm font-medium text-blue-100/80">
                                    Total check-ins
                                </span>
                                <span className="text-2xl font-extrabold text-cyan-300">
                                    {history.length}
                                </span>
                            </div>
                        </section>
                    </div>
                    {/* RIGHT COLUMN - Mood Calendar */}
                    <section className="min-w-0 rounded-3xl border border-blue-400/25 bg-[#071a42]/85 p-5 shadow-xl shadow-blue-950/30 backdrop-blur-xl sm:p-6">
                        <div className="mb-6 flex items-center gap-3">
                            <div className="rounded-xl border border-cyan-300/30 bg-cyan-400/10 p-3 text-cyan-300">
                                <CalendarDays size={23} />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold text-white">
                                    Mood Calendar
                                </h2>
                                <p className="mt-1 text-xs text-blue-200/70">
                                    Your monthly mood overview.
                                </p>
                            </div>
                        </div>

                        {/* Month Navigation */}
                        <div className="mb-6 flex items-center justify-between rounded-xl border border-blue-300/15 bg-[#030f2b]/60 p-2">
                            <button
                                type="button"
                                onClick={() => changeMonth(-1)}
                                aria-label="Previous month"
                                className="rounded-lg p-2 text-blue-200 transition hover:bg-blue-500/20 hover:text-cyan-300"
                            >
                                <ChevronLeft size={21} />
                            </button>

                            <h3 className="text-sm font-bold text-white sm:text-base">
                                {calendarMonth.toLocaleDateString('en-IN', {
                                    month: 'long',
                                    year: 'numeric',
                                })}
                            </h3>

                            <button
                                type="button"
                                onClick={() => changeMonth(1)}
                                aria-label="Next month"
                                className="rounded-lg p-2 text-blue-200 transition hover:bg-blue-500/20 hover:text-cyan-300"
                            >
                                <ChevronRight size={21} />
                            </button>
                        </div>

                        {/* Calendar Grid */}
                        <div className="grid grid-cols-7 gap-2 text-center">
                            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                                <span
                                    key={day}
                                    className="py-2 text-[10px] font-bold text-cyan-200 sm:text-xs"
                                >
                                    {day}
                                </span>
                            ))}

                            {calendarDays.map((day, index) => {
                                const entry = moodForDate(day);
                                const entryMood = entry ? getMood(entry.mood) : null;

                                const isToday =
                                    day &&
                                    getDateKey(
                                        new Date(
                                            calendarMonth.getFullYear(),
                                            calendarMonth.getMonth(),
                                            day
                                        )
                                    ) === todayKey;

                                return (
                                    <div
                                        key={index}
                                        title={entry ? `${entry.mood} mood` : ''}
                                        className={`flex aspect-square items-center justify-center rounded-xl border text-xs font-semibold transition sm:text-sm ${
                                            !day
                                                ? 'border-transparent bg-transparent'
                                                : entryMood
                                                    ? `border-transparent bg-gradient-to-br ${entryMood.color} text-white shadow-md`
                                                    : isToday
                                                        ? 'border-cyan-300 bg-cyan-400/15 text-cyan-200 ring-1 ring-cyan-300/40'
                                                        : 'border-blue-300/10 bg-[#102957]/70 text-blue-100 hover:border-cyan-300/50 hover:bg-blue-800/70'
                                        }`}
                                    >
                                        {day && (
                                            <div className="flex flex-col items-center justify-center">
                                                <span>{day}</span>
                                                {entryMood && (
                                                    <span className="mt-0.5 text-[10px]">
                                                        {entryMood.emoji}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Calendar Legend */}
                        <div className="mt-6 rounded-2xl border border-blue-300/15 bg-[#030f2b]/60 p-4">
                            <h3 className="mb-3 text-sm font-bold text-white">
                                Mood Legend
                            </h3>

                            <div className="grid grid-cols-2 gap-3">
                                {MOODS.map((mood) => (
                                    <div
                                        key={mood.label}
                                        className="flex items-center gap-2"
                                    >
                                        <span className="text-lg">
                                            {mood.emoji}
                                        </span>
                                        <span className="text-xs text-blue-100/80">
                                            {mood.label}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Today's Date */}
                        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-cyan-300/15 bg-gradient-to-r from-blue-900/50 to-cyan-900/20 p-4">
                            <div className="rounded-xl bg-cyan-400/10 p-2.5 text-cyan-300">
                                <CalendarDays size={20} />
                            </div>

                            <div>
                                <p className="text-xs text-blue-200/70">
                                    Today's Date
                                </p>
                                <p className="mt-1 text-sm font-bold text-white">
                                    {formatDate(new Date())}
                                </p>
                            </div>
                        </div>
                    </section>
                </section>

                {/* Recent Mood History */}
                <section className="rounded-3xl border border-blue-400/25 bg-[#071a42]/85 p-5 shadow-xl shadow-blue-950/30 backdrop-blur-xl sm:p-6">
                    <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-bold text-white">
                                Recent Mood History
                            </h2>
                            <p className="mt-1 text-xs text-blue-200/70">
                                Your latest mood check-ins.
                            </p>
                        </div>

                        <div className="rounded-xl border border-cyan-300/20 bg-cyan-400/10 p-3 text-cyan-300">
                            <Heart size={21} />
                        </div>
                    </div>

                    {history.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-blue-300/25 bg-[#030f2b]/50 px-4 py-9 text-center">
                            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-500/15 text-3xl">
                                💙
                            </div>

                            <h3 className="text-sm font-bold text-white">
                                No mood entries yet
                            </h3>

                            <p className="mt-2 text-xs text-blue-200/65">
                                Your saved mood check-ins will appear here.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {history.slice(0, 5).map((entry) => {
                                const mood = getMood(entry.mood);

                                return (
                                    <div
                                        key={entry.id}
                                        className="flex flex-col gap-3 rounded-2xl border border-blue-300/15 bg-[#102957]/65 p-4 transition hover:border-cyan-300/40 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${mood?.color || 'from-blue-500 to-cyan-500'} text-2xl shadow-lg`}>
                                                {mood?.emoji || '😊'}
                                            </div>

                                            <div>
                                                <h3 className="text-sm font-bold text-white">
                                                    {entry.mood}
                                                </h3>
                                                <p className="mt-1 text-xs text-blue-200/65">
                                                    {formatDate(entry.date)} · {formatTime(entry.date)}
                                                </p>
                                            </div>
                                        </div>

                                        {entry.note && (
                                            <p className="max-w-md text-xs leading-5 text-blue-100/75 sm:text-right">
                                                {entry.note}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Bottom Message */}
                <section className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-cyan-300/20 bg-gradient-to-r from-[#08265a]/90 via-[#102c68]/90 to-[#08265a]/90 px-5 py-7 text-center shadow-xl shadow-blue-950/30">
                    <div className="rounded-full border border-cyan-300/20 bg-cyan-400/10 p-3 text-cyan-300">
                        <Heart size={25} />
                    </div>

                    <h2 className="text-lg font-extrabold text-white">
                        Your Wellbeing Matters
                    </h2>

                    <p className="max-w-lg text-xs leading-5 text-blue-100/75 sm:text-sm">
                        Every feeling is valid. Take a moment for yourself and
                        remember that small steps make a difference.
                    </p>
                </section>
            </main>

            <PublicFooter />
        </div>
    );
}