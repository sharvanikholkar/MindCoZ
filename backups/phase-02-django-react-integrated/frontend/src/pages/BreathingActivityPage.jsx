import React, { useEffect, useState } from 'react';
import {
    Wind,
    Play,
    RotateCcw,
    CheckCircle2,
    Heart,
} from 'lucide-react';

import bgWaveImage from '../assets/background12.jpeg';
import InnerPageNavbar from '../components/InnerPageNavbar';
import PublicFooter from '../components/PublicFooter';
import robotImage from '../assets/robotin2.png.png';

export default function BreathingActivityPage({ onNavigate }) {
    const [isStarted, setIsStarted] = useState(false);
    const [secondsLeft, setSecondsLeft] = useState(60);
    const [isCompleted, setIsCompleted] = useState(false);

    useEffect(() => {
        if (!isStarted || secondsLeft <= 0) return;

        const timer = setInterval(() => {
            setSecondsLeft((prev) => Math.max(prev - 1, 0));
        }, 1000);

        return () => clearInterval(timer);
    }, [isStarted, secondsLeft]);

    useEffect(() => {
        if (secondsLeft === 0) {
            setIsStarted(false);
            setIsCompleted(true);
        }
    }, [secondsLeft]);

    const elapsed = 60 - secondsLeft;
    const cycle = elapsed % 10;

    const phase =
        cycle < 4 ? 'Breathe In' :
            cycle < 6 ? 'Hold' :
                'Breathe Out';

    const instruction =
        phase === 'Breathe In'
            ? 'Slowly breathe in through your nose.'
            : phase === 'Hold'
                ? 'Gently hold your breath.'
                : 'Slowly breathe out and relax.';

    const resetActivity = () => {
        setIsStarted(false);
        setSecondsLeft(60);
        setIsCompleted(false);
    };

    return (
        <div
            className="min-h-screen bg-cover bg-center bg-fixed text-[#101d50]"
            style={{
                backgroundImage: `linear-gradient(rgba(244,248,255,0.84), rgba(244,248,255,0.90)), url(${bgWaveImage})`,
            }}
        >
            <InnerPageNavbar onNavigate={onNavigate} />

            <main className="mx-auto max-w-[1150px] px-5 pb-8 pt-28 sm:px-8 sm:pt-32">

                {/* Page Heading */}
                <section className="mb-6 text-center">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-5 py-2 text-sm font-bold text-purple-700 shadow-sm">
                        <Wind size={18} />
                        MindCoZ Relaxation Zone
                    </span>

                    <h1 className="mt-4 text-3xl font-extrabold text-[#101d50] sm:text-5xl">
                        Breathing Activity
                    </h1>

                    <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#52658f] sm:text-lg">
                        Take a peaceful moment for yourself. Follow the
                        breathing guide and relax at your own pace.
                    </p>
                </section>

                {/* Main Activity Card */}
                <section className="overflow-hidden rounded-[28px] border border-white/80 bg-white/90 p-5 shadow-[0_12px_35px_rgba(54,103,180,0.14)] sm:p-7">

                    <div className="grid items-center gap-5 lg:grid-cols-2">

                        {/* Robot */}
                        <div className="flex justify-center">
                            <img
                                src={robotImage}
                                alt="MindCoZ Robot"
                                className="h-[210px] w-full max-w-[300px] object-contain sm:h-[270px]"
                            />
                        </div>

                        {/* Breathing Guide */}
                        <div className="flex flex-col items-center text-center">

                            <div className="mb-4">
                                <h2 className="text-xl font-bold text-[#101d50] sm:text-2xl">
                                    Your Peaceful Moment
                                </h2>

                                <p className="mt-2 text-sm text-slate-500">
                                    A simple 1-minute breathing session
                                </p>
                            </div>

                            {/* Animated Circle */}
                            <div className="flex h-[190px] w-[190px] items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-purple-100">
                                <div
                                    className={`flex h-[140px] w-[140px] items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-purple-500 text-white shadow-xl transition-transform duration-[4000ms] ease-in-out ${isStarted
                                            ? phase === 'Breathe In'
                                                ? 'scale-110'
                                                : phase === 'Breathe Out'
                                                    ? 'scale-90'
                                                    : 'scale-100'
                                            : 'scale-100'
                                        }`}
                                >
                                    <div>
                                        <Wind size={28} className="mx-auto mb-2" />
                                        <p className="text-lg font-extrabold">
                                            {isStarted ? phase : 'Relax'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <h3 className="mt-4 text-lg font-bold text-[#101d50]">
                                {isStarted
                                    ? phase
                                    : isCompleted
                                        ? 'Activity Completed!'
                                        : 'Ready to Begin?'}
                            </h3>

                            <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
                                {isStarted
                                    ? instruction
                                    : isCompleted
                                        ? 'You completed your breathing activity. Take a moment to appreciate yourself!'
                                        : 'Press Start and follow the breathing instructions on your screen.'}
                            </p>

                            {/* Timer */}
                            <div className="mt-5 rounded-2xl bg-[#f0f4ff] px-7 py-3">
                                <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
                                    Time Remaining
                                </p>

                                <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#263d85]">
                                    {`00:${String(secondsLeft).padStart(2, '0')}`}
                                </p>
                            </div>

                            {/* Buttons */}
                            <div className="mt-5 flex flex-wrap justify-center gap-3">
                                {!isStarted && !isCompleted && (
                                    <button
                                        type="button"
                                        onClick={() => setIsStarted(true)}
                                        className="flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 px-7 py-3 font-bold text-white shadow-lg transition hover:scale-105"
                                    >
                                        <Play size={19} />
                                        Start Activity
                                    </button>
                                )}

                                {isStarted && (
                                    <button
                                        type="button"
                                        onClick={() => setIsStarted(false)}
                                        className="rounded-full bg-amber-100 px-7 py-3 font-bold text-amber-800 transition hover:bg-amber-200"
                                    >
                                        Pause
                                    </button>
                                )}

                                {(isCompleted || (!isStarted && secondsLeft < 60)) && (
                                    <button
                                        type="button"
                                        onClick={resetActivity}
                                        className="flex items-center gap-2 rounded-full border-2 border-purple-500 px-6 py-3 font-bold text-purple-700 transition hover:bg-purple-50"
                                    >
                                        <RotateCcw size={18} />
                                        Restart
                                    </button>
                                )}
                            </div>

                            {/* Completion Message */}
                            {isCompleted && (
                                <div className="mt-5 w-full rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                                    <CheckCircle2
                                        size={32}
                                        className="mx-auto text-emerald-600"
                                    />

                                    <h3 className="mt-2 text-lg font-extrabold text-emerald-800">
                                        You did great!
                                    </h3>

                                    <p className="mt-2 text-sm leading-relaxed text-emerald-700">
                                        Thank yourself for taking this peaceful
                                        moment. Keep taking care of your wellbeing.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* Bottom Message */}
                <section className="mt-5 rounded-[25px] border border-white/80 bg-white/80 p-5 text-center shadow-sm">
                    <Heart
                        size={26}
                        className="mx-auto text-purple-500"
                    />

                    <h3 className="mt-3 text-lg font-bold text-[#101d50]">
                        Your Wellbeing Matters
                    </h3>

                    <p className="mt-2 text-sm text-slate-600">
                        Remember, taking a break is also a part of taking care
                        of yourself.
                    </p>
                </section>

            </main>

            <PublicFooter />
        </div>
    );
}