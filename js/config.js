export const APP_NAME = 'StudySprint';
export const APP_TAGLINE = 'Study smarter. Grow consistently.';
export const APP_DESCRIPTION = 'Track study sessions, understand your weak spots, revise neglected subjects, and reach your weekly goal.';
export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'studysprint.data.v1';
export const DEFAULT_WEEKLY_TARGET_MINUTES = 600;
export const INACTIVITY_DAYS = 3;
export const LAST_SEVEN_DAYS = 7;
export const CONFIDENCE_MIN = 1;
export const CONFIDENCE_MAX = 5;
export const DEFAULT_THEME = 'dark';

export const ROUTES = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'add', label: 'Add session', icon: 'add' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'analytics', label: 'Analytics', icon: 'analytics' },
  { id: 'goals', label: 'Goals', icon: 'goals' },
  { id: 'insights', label: 'Insights', icon: 'insights' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
  { id: 'about', label: 'About', icon: 'about' },
];

export const MOBILE_ROUTES = ['dashboard', 'add', 'history', 'analytics', 'goals', 'insights'];

export const COMMON_SUBJECTS = [
  'Science',
  'Mathematics',
  'Maths',
  'English',
  'History',
  'Geography',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'Economics',
  'Business Studies',
  'Art',
  'Music',
  'Social Studies',
];

export const CONFIDENCE_LABELS = {
  1: '1 · Very shaky',
  2: '2 · Shaky',
  3: '3 · Getting there',
  4: '4 · Confident',
  5: '5 · Very confident',
};
