import React, { useMemo, useState } from 'react';
import {
    Smile,
    CalendarDays,
    PenLine,
    ArrowRight,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Heart,
    Sparkles,
} from 'lucide-react';

import bgWaveImage from '../assets/background12.jpeg';
import InnerPageNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import { ROUTES } from '../utils/routing';

const MOODS = [
    { label: 'Great', emoji: '😃', score: 5, color: 'bg-yellow-50 border-yellow-300' },
    { label: 'Happy', emoji: '😊', score: 4, color: 'bg-sky-50 border-sky-300' },
    { label: 'Okay', emoji: '😐', score: 3, color: 'bg-orange-50 border-orange-300' },
    { label: 'Sad', emoji: '😔', score: 2, color: 'bg-purple-50 border-purple-300' },
    { label: 'Stressed', emoji: '😟', score: 1, color: 'bg-pink-50 border-pink-300' },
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

            <main className="mx-auto w-full max-w-7xl space-y-6 px-5 py-7 sm:px-8 lg:px-10">

                {/* Page Heading */}
                <section className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-purple-700">
                        <Sparkles size={15} />
                        PERSONAL WELLBEING
                    </div>

                    <h1 className="text-3xl font-extrabold text-[#0f2557] sm:text-4xl">
                        Mood Tracking
                    </h1>

                    <p className="text-sm text-slate-600 sm:text-base">
                        Track your daily emotions and see your trends.
                    </p>
                </section>

                {/* Main Two Column Layout */}
                <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">

                    {/* LEFT COLUMN */}
                    <div className="flex min-w-0 flex-col gap-6">

                        {/* Mood Selection */}
                        <section className="rounded-2xl border border-white/80 bg-white/95 p-5 shadow-lg backdrop-blur-md">
                            <div className="mb-4 flex items-center gap-3">
                                <div className="rounded-xl bg-purple-100 p-2.5 text-purple-600">
                                    <Smile size={22} />
                                </div>

                                <div>
                                    <h2 className="text-lg font-bold text-[#0f2557]">
                                        How are you feeling today?
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Select your current mood.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-5 gap-2">
                                {MOODS.map((mood) => (
                                    <button
                                        key={mood.label}
                                        type="button"
                                        aria-pressed={selectedMood === mood.label}
                                        onClick={() => {
                                            setSelectedMood(mood.label);
                                            setSavedMessage(false);
                                        }}
                                        className={`flex flex-col items-center justify-center rounded-xl border-2 px-1 py-3 transition hover:-translate-y-1 hover:shadow-md ${selectedMood === mood.label
                                            ? `${mood.color} border-purple-500 ring-2 ring-purple-200`
                                            : 'border-slate-100 bg-white'
                                            }`}
                                    >
                                        <span className="text-2xl sm:text-3xl">
                                            {mood.emoji}
                                        </span>
                                        <span className="mt-1 text-[10px] font-bold text-[#0f2557] sm:text-xs">
                                            {mood.label}
                                        </span>
                                    </button>
                                ))}
                            </div>

                            {/* Personal Note */}
                            <div className="mt-4">
                                <label
                                    htmlFor="mood-note"
                                    className="mb-2 flex items-center gap-2 text-sm font-bold text-[#0f2557]"
                                >
                                    <PenLine size={15} className="text-purple-500" />
                                    Personal Note (Optional)
                                </label>

                                <textarea
                                    id="mood-note"
                                    value={note}
                                    onChange={(e) => {
                                        setNote(e.target.value);
                                        setSavedMessage(false);
                                    }}
                                    rows={2}
                                    maxLength={500}
                                    placeholder="Write something about your day..."
                                    className="w-full resize-none rounded-xl border border-purple-100 bg-purple-50/50 p-3 text-sm text-slate-700 outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100"
                                />

                                <p className="mt-1 text-right text-xs text-slate-400">
                                    {note.length}/500
                                </p>
                            </div>

                            <button
                                type="button"
                                disabled={!selectedMood}
                                onClick={handleSaveMood}
                                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-500 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Save Today's Mood
                                <ArrowRight size={17} />
                            </button>

                            {savedMessage && (
                                <div className="mt-3 flex items-center gap-2 rounded-xl bg-green-50 p-3 text-xs font-medium text-green-700">
                                    <CheckCircle2 size={17} />
                                    Mood saved for this page session.
                                </div>
                            )}
                        </section>

                        {/* Emotion Trends */}
                        <section className="min-w-0 rounded-2xl border border-white/80 bg-white/95 p-5 shadow-lg backdrop-blur-md">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-xl font-bold text-[#0f2557]">
                                        Emotion Trends
                                    </h2>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Your mood activity over the last 7 days.
                                    </p>
                                </div>

                                <span className="rounded-full bg-sky-100 px-3 py-1.5 text-xs font-bold text-sky-700">
                                    1 Week
                                </span>
                            </div>

                            <div className="mb-3 flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                                    Mood score
                                </span>
                                <span className="text-slate-400">
                                    1 = Stressed · 5 = Great
                                </span>
                            </div>

                            <div className="w-full overflow-hidden rounded-xl bg-sky-50/60 p-2">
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
                                            stroke="#dbeafe"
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
                                            fill="#64748b"
                                        >
                                            {day.label}
                                        </text>
                                    ))}

                                    {chartPoints.length > 1 && (
                                        <polyline
                                            points={chartLine}
                                            fill="none"
                                            stroke="#3995ed"
                                            strokeWidth="3"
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
                                            fill="#3995ed"
                                            stroke="white"
                                            strokeWidth="2"
                                        />
                                    ))}
                                </svg>
                            </div>

                            {history.length === 0 && (
                                <p className="mt-3 rounded-xl bg-sky-50 p-3 text-center text-xs text-slate-500">
                                    Your mood trends will appear here after you save check-ins.
                                </p>
                            )}

                            <div className="mt-4 flex items-center justify-between rounded-xl bg-sky-50 p-3">
                                <span className="text-sm font-medium text-slate-600">
                                    Total check-ins
                                </span>
                                <span className="text-xl font-extrabold text-[#0f2557]">
                                    {history.length}
                                </span>
                            </div>
                        </section>
                    </div>

                    {/* RIGHT COLUMN - Mood Calendar */}
                    <section className="min-w-0 rounded-2xl border border-white/80 bg-white/95 p-5 shadow-lg backdrop-blur-md">
                        <div className="mb-5 flex items-center gap-3">
                            <div className="rounded-xl bg-purple-100 p-2.5 text-purple-600">
                                <CalendarDays size={22} />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold text-[#0f2557]">
                                    Mood Calendar
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Your monthly mood overview.
                                </p>
                            </div>
                        </div>

                        <div className="mb-5 flex items-center justify-between">
                            <button
                                type="button"
                                onClick={() => changeMonth(-1)}
                                aria-label="Previous month"
                                className="rounded-full p-2 text-slate-500 transition hover:bg-purple-100"
                            >
                                <ChevronLeft size={20} />
                            </button>

                            <h3 className="font-bold text-[#0f2557]">
                                {calendarMonth.toLocaleDateString('en-IN', {
                                    month: 'long',
                                    year: 'numeric',
                                })}
                            </h3>

                            <button
                                type="button"
                                onClick={() => changeMonth(1)}
                                aria-label="Next month"
                                className="rounded-full p-2 text-slate-500 transition hover:bg-purple-100"
                            >
                                <ChevronRight size={20} />
                            </button>
                        </div>

                        <div className="grid grid-cols-7 gap-2 text-center">
                            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                                <span
                                    key={day}
                                    className="py-2 text-xs font-bold text-slate-500"
                                >
                                    {day}
                                </span>
                            ))}

                            {calendarDays.map((day, index) => {
                                const entry = moodForDate(day);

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
                                        className={`flex aspect-square items-center justify-center rounded-full text-xs font-semibold ${isToday
                                            ? 'bg-blue-600 text-white'
                                            : entry
                                                ? 'bg-purple-100 text-purple-700'
                                                : 'text-slate-600'
                                            }`}
                                    >
                                        {day ? (
                                            entry
                                                ? getMood(entry.mood)?.emoji
                                                : day
                                        ) : ''}
                                    </div>
                                );
                            })}
                        </div>

                        <div className="mt-6 rounded-xl bg-purple-50 p-3">
                            <p className="text-center text-xs text-slate-500">
                                Saved moods appear on their check-in dates.
                            </p>
                        </div>

                        <div className="mt-4 flex flex-wrap justify-center gap-4 text-xs text-slate-500">
                            <span className="flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                                Today
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-purple-200" />
                                Mood saved
                            </span>
                        </div>
                    </section>
                </section>

                {/* Recent Mood History */}
                <section className="rounded-2xl border border-white/80 bg-white/95 p-5 shadow-lg backdrop-blur-md sm:p-7">
                    <div className="mb-5 flex items-center gap-3">
                        <div className="rounded-xl bg-pink-100 p-2.5 text-pink-600">
                            <Heart size={22} />
                        </div>

                        <div>
                            <h2 className="text-xl font-bold text-[#0f2557]">
                                Recent Mood History
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                Your previous mood check-ins.
                            </p>
                        </div>
                    </div>

                    {history.length === 0 ? (
                        <div className="rounded-xl bg-slate-50 p-7 text-center">
                            <Smile size={30} className="mx-auto text-slate-300" />
                            <p className="mt-3 text-sm text-slate-500">
                                No mood entries yet. Start by saving today's mood.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {history.map((entry) => {
                                const mood = getMood(entry.mood);

                                return (
                                    <div
                                        key={entry.id}
                                        className="flex flex-col gap-3 rounded-xl border border-slate-100 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="flex items-center gap-4">
                                            <span className="text-3xl">{mood?.emoji}</span>

                                            <div>
                                                <p className="font-bold text-[#0f2557]">
                                                    {mood?.label}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {formatDate(entry.date)} · {formatTime(entry.date)}
                                                </p>
                                            </div>
                                        </div>

                                        {entry.note && (
                                            <p className="rounded-xl bg-purple-50 px-4 py-3 text-sm text-slate-600 sm:max-w-sm">
                                                {entry.note}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                <p className="pb-2 text-center text-xs text-slate-600">
                    MindCoZ is a wellbeing companion and does not provide medical diagnosis.
                </p>
            </main>

            <PublicFooter onNavigate={onNavigate} variant="inner" />
        </div>
    );
}