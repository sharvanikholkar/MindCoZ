import React, { useEffect, useState } from 'react';
import {
    ArrowLeft,
    Wind,
    Play,
    RotateCcw,
    CheckCircle2,
    Heart,
} from 'lucide-react';

import bgWaveImage from '../assets/background13.jpeg';
import InnerPageNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import robotImage from '../assets/robotin2.png.png';

export default function BreathingActivityPage({ onNavigate }) {
    const [isStarted, setIsStarted] = useState(false);
    const [secondsLeft, setSecondsLeft] = useState(60);
    const isCompleted = secondsLeft === 0;

    useEffect(() => {
        if (!isStarted || secondsLeft <= 0) return;

        const timer = setInterval(() => {
            setSecondsLeft((prev) => Math.max(prev - 1, 0));
        }, 1000);

        return () => clearInterval(timer);
    }, [isStarted, secondsLeft]);



    const elapsed = 60 - secondsLeft;
    const cycle = elapsed % 10;

    const phase =
        cycle < 4
            ? 'Breathe In'
            : cycle < 6
                ? 'Hold'
                : 'Breathe Out';

    const instruction =
        phase === 'Breathe In'
            ? 'Slowly breathe in through your nose.'
            : phase === 'Hold'
                ? 'Gently hold your breath.'
                : 'Slowly breathe out and relax.';

    const resetActivity = () => {
        setIsStarted(false);
        setSecondsLeft(60);

    };

    return (
        <div
            className="min-h-screen text-white"
            style={{
                backgroundImage: `linear-gradient(rgba(3,10,35,0.93), rgba(5,17,48,0.96)), url(${bgWaveImage})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundAttachment: 'fixed',
            }}
        >
            <InnerPageNavbar onNavigate={onNavigate} />

            <main className="mx-auto max-w-[1150px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
                <button
                    type="button"
                    onClick={() => onNavigate('/emotional-insights')}
                    className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-blue-950/80 px-5 py-2.5 font-semibold text-cyan-100 transition hover:bg-blue-800 focus-visible:outline-cyan-300"
                >
                    <ArrowLeft size={18} aria-hidden="true" /> Back to Emotional Insights
                </button>

                {/* Heading */}
                <div className="mb-10 text-center">

                    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-[#0b2452]/80 px-5 py-2 text-sm font-semibold text-cyan-300 shadow-lg shadow-blue-950/30">
                        <Wind size={17} />
                        MindCoZ Relaxation Zone
                    </div>

                    <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                        Breathing{' '}
                        <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
                            Activity
                        </span>
                    </h1>

                    <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-blue-100/75 sm:text-base">
                        Take a peaceful moment for yourself. Follow the breathing
                        guide and relax at your own pace.
                    </p>
                </div>

                {/* Main Activity Card */}
                <div className="overflow-hidden rounded-[30px] border border-blue-300/20 bg-[#071a42]/90 p-5 shadow-2xl shadow-blue-950/40 backdrop-blur-xl sm:p-8">

                    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-10">

                        {/* Robot Section */}
                        <div className="flex flex-col items-center justify-center text-center">

                            <div className="relative flex w-full items-center justify-center">

                                <div className="absolute h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />

                                <img
                                    src={robotImage}
                                    alt="MindCoZ Relaxation Robot"
                                    className="relative z-10 w-full max-w-[310px] object-contain drop-shadow-[0_15px_35px_rgba(34,211,238,0.18)] sm:max-w-[350px]"
                                />
                            </div>

                            <h2 className="mt-3 text-2xl font-bold text-white">
                                Let's Relax Together!
                            </h2>

                            <p className="mt-2 max-w-sm text-sm leading-6 text-blue-100/70">
                                Follow the gentle breathing rhythm and take a
                                peaceful moment for yourself.
                            </p>

                        </div>

                        {/* Breathing Guide */}
                        <div className="flex flex-col items-center">

                            <div className="mb-6 text-center">
                                <h2 className="text-2xl font-bold text-white">
                                    Breathing Guide
                                </h2>

                                <p className="mt-2 text-sm text-blue-200/70">
                                    Follow the circle and breathe comfortably.
                                </p>
                            </div>

                            {/* Breathing Circle */}
                            <div className="relative flex h-64 w-64 items-center justify-center rounded-full border border-cyan-300/20 bg-gradient-to-br from-blue-500/20 to-purple-500/20 shadow-inner shadow-blue-950/40 sm:h-72 sm:w-72">

                                <div
                                    className={`flex h-48 w-48 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 via-cyan-500 to-purple-600 shadow-2xl shadow-cyan-950/40 transition-transform duration-[4000ms] ease-in-out sm:h-56 sm:w-56 ${
                                        phase === 'Breathe In'
                                            ? 'scale-110'
                                            : phase === 'Breathe Out'
                                                ? 'scale-90'
                                                : 'scale-100'
                                    }`}
                                >
                                    <div className="text-center">
                                        <Wind
                                            size={35}
                                            className="mx-auto mb-3 text-white"
                                        />

                                        <h3 className="text-xl font-bold text-white">
                                            {isCompleted ? 'Completed!' : phase}
                                        </h3>

                                        <p className="mt-2 px-3 text-xs text-white/90">
                                            {isCompleted
                                                ? 'Well done!'
                                                : instruction}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Timer */}
                            <div className="mt-8 w-full max-w-sm rounded-2xl border border-cyan-300/15 bg-[#030f2b]/80 p-5 text-center shadow-lg shadow-blue-950/30">

                                <p className="text-sm font-medium text-blue-200/70">
                                    Time Remaining
                                </p>

                                <h2 className="mt-2 text-4xl font-extrabold tabular-nums text-cyan-300">
                                    {String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:
                                    {String(secondsLeft % 60).padStart(2, '0')}
                                </h2>

                            </div>

                            {/* Controls */}
                            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">

                                {!isStarted && !isCompleted && (
                                    <button
                                        onClick={() => setIsStarted(true)}
                                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3 font-semibold text-white shadow-lg shadow-cyan-950/30 transition hover:scale-105 hover:from-blue-500 hover:to-cyan-400"
                                    >
                                        <Play size={18} />
                                        {secondsLeft === 60 ? 'Start Activity' : 'Resume'}
                                    </button>
                                )}

                                {isStarted && !isCompleted && (
                                    <button
                                        onClick={() => setIsStarted(false)}
                                        className="rounded-xl border border-cyan-300/30 bg-[#102b59] px-6 py-3 font-semibold text-white transition hover:bg-[#19396f]"
                                    >
                                        Pause
                                    </button>
                                )}

                                <button
                                    onClick={resetActivity}
                                    className="inline-flex items-center gap-2 rounded-xl border border-blue-300/25 bg-[#102b59] px-6 py-3 font-semibold text-blue-100 transition hover:border-cyan-300/50 hover:bg-[#19396f]"
                                >
                                    <RotateCcw size={17} />
                                    Restart
                                </button>

                            </div>
                            {/* Completion Message */}
                            {isCompleted && (
                                <div className="mt-6 flex w-full max-w-sm items-center gap-3 rounded-2xl border border-emerald-300/25 bg-emerald-950/40 p-4 text-emerald-200">

                                    <CheckCircle2
                                        size={28}
                                        className="shrink-0 text-emerald-300"
                                    />

                                    <div>
                                        <h3 className="font-bold">
                                            Activity Completed!
                                        </h3>

                                        <p className="mt-1 text-xs leading-5 text-emerald-100/75">
                                            Great job! You have completed your
                                            breathing session.
                                        </p>
                                    </div>

                                </div>
                            )}

                        </div>
                    </div>
                </div>

                {/* Bottom Wellbeing Message */}
                <div className="mt-8 rounded-[26px] border border-blue-300/20 bg-[#071a42]/85 px-6 py-7 text-center shadow-xl shadow-blue-950/30 backdrop-blur-xl">

                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-cyan-300/20 bg-cyan-400/10">
                        <Heart
                            size={25}
                            className="text-cyan-300"
                        />
                    </div>

                    <h2 className="text-xl font-bold text-white sm:text-2xl">
                        Your Wellbeing Matters
                    </h2>

                    <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-blue-100/70">
                        Every small moment of relaxation counts. Take your time,
                        breathe gently, and remember to give yourself a break
                        whenever you need one.
                    </p>

                </div>

            </main>

            <PublicFooter />
        </div>
    );
}