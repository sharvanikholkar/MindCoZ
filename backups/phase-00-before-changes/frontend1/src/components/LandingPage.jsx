import { motion } from "framer-motion";
import background from "../assets/mindcoz-background.png";
import robot from "../assets/mindcoz-robot.png";

const features = [
  {
    icon: "☺",
    title: "Talk About",
    description: "Your Feelings",
    color: "from-emerald-300 to-teal-500",
    card: "from-[#d5fff5] via-white to-[#e5fffc]",
    shadow: "shadow-[0_8px_30px_rgba(0,220,200,0.22)]",
    arrow: "text-teal-500",
  },
  {
    icon: "❀",
    title: "Get Emotional",
    description: "Support",
    color: "from-violet-400 to-purple-600",
    card: "from-[#f0e2ff] via-white to-[#f8efff]",
    shadow: "shadow-[0_8px_30px_rgba(160,80,255,0.22)]",
    arrow: "text-violet-500",
  },
  {
    icon: "▥",
    title: "Track Your Mood",
    description: "& Progress",
    color: "from-sky-400 to-blue-600",
    card: "from-[#dff4ff] via-white to-[#eaf6ff]",
    shadow: "shadow-[0_8px_30px_rgba(0,150,255,0.22)]",
    arrow: "text-blue-500",
  },
  {
    icon: "♢",
    title: "Stay Safe &",
    description: "Confidential",
    color: "from-pink-400 to-rose-600",
    card: "from-[#ffe2f0] via-white to-[#fff0f7]",
    shadow: "shadow-[0_8px_30px_rgba(255,70,160,0.22)]",
    arrow: "text-pink-500",
  },
];

function LandingPage() {
  return (
    <div className="w-full overflow-hidden bg-[#f5f8ff]">

      {/* HERO */}
      <section className="relative min-h-screen overflow-hidden">

        <img
          src={background}
          alt="MindCoZ background"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Dark navy-blue overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#041746]/95 via-[#073b91]/65 to-[#111b58]/10" />

        {/* Blue blur on the left */}
        <div
          className="absolute inset-y-0 left-0 w-[58%] backdrop-blur-[5px]"
          style={{
            background:
              "linear-gradient(90deg, rgba(3,20,65,0.72), rgba(15,70,170,0.45), transparent)",
          }}
        />

        {/* Subtle purple glow on the right */}
        <div
          className="absolute right-0 top-0 h-full w-[35%]"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(100,45,210,0.12))",
          }}
        />

        {/* NAVBAR */}
        <nav className="absolute left-0 right-0 top-0 z-40 border-b border-white/20 bg-gradient-to-r from-[#071b4d]/90 via-[#153b83]/90 to-[#7026b8]/90 px-5 py-4 shadow-xl backdrop-blur-xl md:px-8">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">

            <a href="#" className="flex shrink-0 items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-purple-500 text-2xl shadow-lg">
                🧠
              </div>

              <div>
                <h2 className="text-3xl font-extrabold tracking-tight text-white">
                  Mind
                  <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-purple-400 bg-clip-text text-transparent">
                    CoZ
                  </span>
                </h2>
                <p className="text-xs font-medium text-cyan-100">
                  Your Feelings. Our Priority.
                </p>
              </div>
            </a>

            <div className="hidden items-center gap-7 lg:flex">
              <a href="#" className="border-b-2 border-cyan-300 pb-2 font-semibold text-white">
                Home
              </a>
              <a href="#about" className="font-medium text-white/90 transition hover:text-cyan-300">
                About
              </a>
              <a href="#features" className="font-medium text-white/90 transition hover:text-cyan-300">
                Features
              </a>
              <a href="#how-it-works" className="font-medium text-white/90 transition hover:text-cyan-300">
                How It Works
              </a>
              <a href="/login" className="font-medium text-white/90 transition hover:text-cyan-300">
                Login
              </a>
              <a
                href="/register"
                className="rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 px-7 py-3 font-bold text-white shadow-lg transition hover:scale-105"
              >
                Get Started →
              </a>
            </div>

            <a
              href="/register"
              className="rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 px-4 py-2 text-sm font-bold text-white lg:hidden"
            >
              Get Started
            </a>
          </div>
        </nav>

        {/* HERO CONTENT */}
        <div className="relative z-20 flex min-h-screen items-center px-6 pb-16 pt-28 md:px-8">
          <div className="mx-auto w-full max-w-7xl">
            <div className="max-w-2xl text-white">

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="mb-6 inline-flex max-w-full flex-wrap items-center rounded-full border border-cyan-400/60 bg-[#071d4d]/60 px-5 py-2 text-sm font-semibold backdrop-blur-md"
              >
                <span>AI Powered</span>
                <span className="mx-3 text-cyan-300">•</span>
                <span className="text-cyan-300">
                  Student Emotional Wellbeing Companion
                </span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
                className="text-6xl font-extrabold leading-tight md:text-7xl"
              >
                <span className="text-white">Mind</span>
                <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-purple-400 bg-clip-text text-transparent">
                  CoZ
                </span>
              </motion.h1>

              <motion.h2
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.1 }}
                className="mt-4 text-3xl font-bold text-white md:text-4xl"
              >
                More Than Just an App
              </motion.h2>

              <motion.h2
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="mt-2 text-3xl font-bold text-white md:text-4xl"
              >
                It's Your{" "}
                <span className="bg-gradient-to-r from-cyan-300 to-purple-400 bg-clip-text text-transparent">
                  Emotional Companion
                </span>
              </motion.h2>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.3 }}
                className="mt-6 max-w-xl text-lg leading-relaxed text-blue-50"
              >
                Talk. Share. Feel better. MindCoZ is here to listen,
                understand and support you — anytime, anywhere.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.4 }}
                className="mt-8 flex flex-wrap gap-4"
              >
                <a
                  href="/chat"
                  className="rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 px-8 py-4 text-center font-bold text-white shadow-[0_0_30px_rgba(66,180,255,0.4)] transition hover:scale-105"
                >
                  → &nbsp; Start Your Journey
                </a>

                <a
                  href="#how-it-works"
                  className="rounded-full border border-cyan-300/70 bg-white/5 px-8 py-4 text-center font-semibold text-white backdrop-blur-md transition hover:bg-white/10"
                >
                  ▶ &nbsp; Watch Demo
                </a>
              </motion.div>

              {/* Highlights */}
              <div className="mt-12 flex flex-wrap gap-x-8 gap-y-5">
                <div className="flex items-center gap-3">
                  <span className="text-3xl text-cyan-300">♡</span>
                  <span className="text-sm text-white">
                    Safe &<br />Confidential
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-2xl text-cyan-300">◷</span>
                  <span className="text-sm text-white">
                    24/7<br />Support
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-3xl text-purple-300">♡</span>
                  <span className="text-sm text-white">
                    Personalized<br />Care
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-3xl text-purple-300">✦</span>
                  <span className="text-sm text-white">
                    AI Powered<br />Insights
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ANIMATED ROBOT */}
        <motion.img
          src={robot}
          alt="MindCoZ Robot"
          className="pointer-events-none absolute right-[18%] top-[30%] z-20 hidden w-[430px] drop-shadow-[0_0_35px_rgba(0,200,255,0.45)] md:block lg:w-[500px]"
          animate={{
            y: [0, -15, 0],
            rotate: [0, 1, 0, -1, 0],
          }}
          transition={{
            duration: 4,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />

        {/* SPEECH BUBBLE */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.8 }}
          className="absolute right-[5%] top-[18%] z-30 hidden w-56 rounded-3xl bg-white/95 p-5 text-sm text-blue-900 shadow-2xl lg:block"
        >
          <p className="font-semibold">Hi! I'm MindCoZ 💙</p>
          <p className="mt-2">
            I'm here for you.
            <br />
            How are you feeling today?
          </p>
          <div className="absolute -bottom-5 left-8 h-0 w-0 border-l-[20px] border-r-[20px] border-t-[25px] border-l-transparent border-r-transparent border-t-white/95" />
        </motion.div>

        {/* RIGHT FEATURE CARDS */}
        <div className="absolute right-[2%] top-[43%] z-30 hidden w-[265px] space-y-3 lg:block">
          {features.map((feature) => (
            <motion.div
              key={feature.title}
              whileHover={{ x: -6, scale: 1.02 }}
              className={`group flex items-center gap-3 rounded-[22px] border border-white/80 bg-gradient-to-r ${feature.card} px-4 py-4 ${feature.shadow} backdrop-blur-xl`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${feature.color} text-2xl text-white shadow-md`}
              >
                {feature.icon}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-[#123b75]">
                  {feature.title}
                </h3>
                <p className="text-sm text-[#28518b]">
                  {feature.description}
                </p>
              </div>
              <span className={`text-2xl transition group-hover:translate-x-1 ${feature.arrow}`}>
                ›
              </span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="bg-gradient-to-b from-[#edf5ff] to-white px-6 py-20 md:px-8">
        <div className="mx-auto max-w-6xl text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-indigo-500">
            About MindCoZ
          </p>
          <h2 className="text-4xl font-bold text-[#09265c] md:text-5xl">
            Your Feelings. Our Priority.
          </h2>
          <p className="mx-auto mt-5 max-w-3xl leading-relaxed text-slate-600">
            MindCoZ is an AI-based student emotional wellbeing companion
            designed to listen, understand conversations and offer
            supportive guidance. Its planned sensor integration can
            provide additional wellbeing indicators, not medical diagnoses.
          </p>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="bg-white px-6 py-20 text-gray-900 md:px-8">
        <div className="mx-auto w-full max-w-6xl">
          <div className="mb-16 text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-indigo-500">
              MindCoZ Features
            </p>
            <h2 className="text-4xl font-bold md:text-5xl">
              Everything you need for{" "}
              <span className="text-indigo-600">better days</span>
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-gray-600">
              MindCoZ combines AI, emotional insights and personalized
              support to create a caring digital companion for students.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <motion.div whileHover={{ y: -8 }} className="rounded-3xl border border-indigo-100 bg-indigo-50 p-8 shadow-sm transition hover:shadow-xl">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-2xl">🤖</div>
              <h3 className="mb-3 text-xl font-bold">AI Companion</h3>
              <p className="leading-relaxed text-gray-600">
                Interact with an intelligent companion that understands
                conversations and provides personalized support.
              </p>
            </motion.div>

            <motion.div whileHover={{ y: -8 }} className="rounded-3xl border border-purple-100 bg-purple-50 p-8 shadow-sm transition hover:shadow-xl">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-600 text-2xl">💙</div>
              <h3 className="mb-3 text-xl font-bold">Emotional Insights</h3>
              <p className="leading-relaxed text-gray-600">
                Understand emotional patterns and receive meaningful
                insights based on interactions.
              </p>
            </motion.div>

            <motion.div whileHover={{ y: -8 }} className="rounded-3xl border border-cyan-100 bg-cyan-50 p-8 shadow-sm transition hover:shadow-xl">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-600 text-2xl">🔒</div>
              <h3 className="mb-3 text-xl font-bold">Privacy & Security</h3>
              <p className="leading-relaxed text-gray-600">
                Protect personal conversations and emotional information
                with secure communication and responsible data handling.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="bg-gradient-to-br from-[#041746] via-[#10265f] to-[#17144f] px-6 py-20 text-white md:px-8">
        <div className="mx-auto max-w-6xl text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">
            How It Works
          </p>
          <h2 className="text-4xl font-bold md:text-5xl">
            Your journey with MindCoZ
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-white/60">
            From your first interaction to personalized support,
            MindCoZ works with you through every step.
          </p>

          <div className="mt-16 grid gap-6 sm:grid-cols-2 md:grid-cols-4">
            {[
              ["🎤", "Interact", "Talk or chat with your MindCoZ companion."],
              ["🧠", "AI Processing", "AI processes your input and understands context."],
              ["💙", "Understand", "Emotional patterns and relevant context are identified."],
              ["🤖", "Respond", "MindCoZ provides a personalized and supportive response."],
            ].map(([icon, title, description]) => (
              <motion.div
                key={title}
                whileHover={{ y: -6 }}
                className="rounded-3xl border border-white/10 bg-white/5 p-7"
              >
                <div className="mb-5 text-4xl">{icon}</div>
                <h3 className="text-xl font-bold">{title}</h3>
                <p className="mt-3 text-white/60">{description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative overflow-hidden border-t border-white/10 bg-gradient-to-r from-[#06143b] via-[#10265f] to-[#32145f] px-6 py-12 text-white md:px-8">
        <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-3">

          <div>
            <h2 className="text-3xl font-extrabold">
              Mind
              <span className="bg-gradient-to-r from-cyan-300 to-purple-400 bg-clip-text text-transparent">
                CoZ
              </span>
            </h2>
            <p className="mt-2 text-sm text-blue-100">
              Your Feelings. Our Priority.
            </p>
            <p className="mt-4 max-w-sm leading-relaxed text-white/65">
              An AI-based student emotional wellbeing companion,
              designed to listen, understand and support you.
            </p>
          </div>

          <div>
            <h3 className="mb-4 text-lg font-bold text-cyan-200">Quick Links</h3>
            <div className="flex flex-col items-start gap-3 text-white/75">
              <a href="#" className="transition hover:text-cyan-300">Home</a>
              <a href="#about" className="transition hover:text-cyan-300">About</a>
              <a href="#features" className="transition hover:text-cyan-300">Features</a>
              <a href="#how-it-works" className="transition hover:text-cyan-300">How It Works</a>
            </div>
          </div>

          <div>
            <h3 className="mb-4 text-lg font-bold text-purple-200">Our Project</h3>
            <p className="leading-relaxed text-white/70">
              MindCoZ combines AI-powered interaction and a friendly
              robot companion to support student emotional wellbeing.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-white/5 px-4 py-2 text-sm text-cyan-100">
              <span className="h-2 w-2 rounded-full bg-cyan-300" />
              AI-Powered Student Companion
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-7xl border-t border-white/15 pt-6 text-center">
          <p className="text-sm text-white/60">
            © {new Date().getFullYear()} MindCoZ. All rights reserved.
          </p>
          <p className="mt-2 text-xs text-white/40">
            Built with care for student emotional wellbeing 💙
          </p>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;