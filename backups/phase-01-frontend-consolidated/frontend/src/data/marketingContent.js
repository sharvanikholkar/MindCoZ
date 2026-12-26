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
      'Interact with the MindCoZ AI companion for supportive conversations, study-related guidance, and everyday motivation.',
  },
  {
    icon: Languages,
    accent: 'cyan',
    tag: 'Bilingual Support',
    title: 'Hindi & English',
    description:
      'Communicate comfortably in Hindi and English and express your thoughts in a familiar language.',
  },
  {
    icon: LineChart,
    accent: 'navy',
    tag: 'Wellbeing',
    title: 'Mood & Emotional Awareness',
    description:
      'Reflect on your daily feelings and understand emotional patterns through regular check-ins.',
  },
  {
    icon: Heart,
    accent: 'cyan',
    tag: 'MAX30102',
    title: 'Health Sensor Monitoring',
    description:
      'View available heart-rate and SpO2 readings from the connected MAX30102 sensor when hardware data is available.',
  },
  {
    icon: Camera,
    accent: 'lavender',
    tag: 'ESP32-CAM',
    title: 'Camera Monitoring',
    description:
      'View the supported camera feed through the ESP32-CAM connection when the camera is connected and available.',
  },
  {
    icon: ShieldCheck,
    accent: 'navy',
    tag: 'Transparency',
    title: 'Honest Connection Status',
    description:
      'Understand the connection status of supported hardware and AI services without presenting unavailable readings as real data.',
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