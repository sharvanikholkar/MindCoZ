import {
  Activity,
  Bot,
  Camera,
  Heart,
  Languages,
  LineChart,
  MessageCircleHeart,
  ShieldCheck,
} from 'lucide-react';

export const ABOUT_PILLARS = [
  {
    icon: MessageCircleHeart,
    accent: 'lavender',
    title: 'A Companion for Student Life',
    description:
      'MindCoZ provides a supportive space for students to express their feelings, reflect on their day, and manage everyday academic challenges.',
  },
  {
    icon: Activity,
    accent: 'cyan',
    title: 'Mind & Body Awareness',
    description:
      'Combines AI-based conversations with sensor information from supported ESP32 hardware to provide additional wellbeing context.',
  },
  {
    icon: ShieldCheck,
    accent: 'navy',
    title: 'Responsible AI Support',
    description:
      'MindCoZ is an AI-based wellbeing companion, not a medical device. It aims to provide supportive guidance while respecting user privacy.',
  },
];

export const FEATURES = [
  {
    icon: Bot,
    accent: 'lavender',
    tag: 'AI Companion',
    title: 'Smart AI Conversations',
    description:
      'Talk through your day, ask for study tips, or get help planning your next step.',
  },
  {
    icon: Languages,
    accent: 'cyan',
    tag: 'Bilingual Support',
    title: 'Hindi & English',
    description:
      'Speak or type in Hindi or English, whichever feels more natural to you.',
  },
  {
    icon: LineChart,
    accent: 'navy',
    tag: 'Wellbeing',
    title: 'Mood & Emotional Awareness',
    description:
      'Record daily moods and personal notes, then explore your weekly trends.',
  },
  {
    icon: Heart,
    accent: 'cyan',
    tag: 'MAX30102',
    title: 'Health Sensor Monitoring',
    description:
      'Connect a MAX30102 sensor to view heart rate and blood oxygen (SpO2) readings.',
  },
  {
    icon: Camera,
    accent: 'lavender',
    tag: 'ESP32-CAM',
    title: 'Camera Monitoring',
    description:
      'Preview your webcam or connect an ESP32-CAM to view its live feed.',
  },
  {
    icon: ShieldCheck,
    accent: 'navy',
    tag: 'Transparency',
    title: 'Honest Connection Status',
    description:
      'Check which devices and AI services are connected and when readings are unavailable.',
  },
];

export const STEPS = [
  {
    number: '01',
    accent: 'cyan',
    title: 'Connect & Check In',
    description:
      'Start by sharing how you feel. Connect supported sensors to view available wellbeing-related readings.',
  },
  {
    number: '02',
    accent: 'lavender',
    title: 'Interact with MindCoZ',
    description:
      'Talk with the AI companion and receive supportive responses, study-related suggestions, and practical guidance.',
  },
  {
    number: '03',
    accent: 'navy',
    title: 'Reflect & Grow',
    description:
      'Use your daily reflections and available information to understand your patterns and build positive everyday habits.',
  },
];