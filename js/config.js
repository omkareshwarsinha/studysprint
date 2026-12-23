export const APP_NAME = 'StudySprint';
export const APP_TAGLINE = 'Study smarter. Grow consistently.';
export const APP_DESCRIPTION = 'Track study sessions, understand your weak spots, revise neglected subjects, and reach your weekly goal.';
export const SCHEMA_VERSION = 2;
export const STORAGE_KEY = 'studysprint.data.v1';
export const DEFAULT_WEEKLY_TARGET_MINUTES = 600;
export const INACTIVITY_DAYS = 3;
export const LAST_SEVEN_DAYS = 7;
export const CONFIDENCE_MIN = 1;
export const CONFIDENCE_MAX = 5;
export const DEFAULT_THEME = 'dark';

export const ROUTES = [
  { id: 'dashboard', label: 'Today', shortLabel: 'Today', icon: 'dashboard' },
  { id: 'add', label: 'Log study', shortLabel: 'Log', icon: 'add' },
  { id: 'review', label: 'Review', shortLabel: 'Review', icon: 'review' },
  { id: 'analytics', label: 'Progress', shortLabel: 'Progress', icon: 'analytics' },
  { id: 'more', label: 'More', shortLabel: 'More', icon: 'more' },
  { id: 'topics', label: 'Topics', shortLabel: 'Topics', icon: 'topics' },
  { id: 'plan', label: 'Exam plan', shortLabel: 'Plan', icon: 'plan' },
  { id: 'history', label: 'History', shortLabel: 'History', icon: 'history' },
  { id: 'goals', label: 'Goals', shortLabel: 'Goals', icon: 'goals' },
  { id: 'insights', label: 'Insights', shortLabel: 'Insights', icon: 'insights' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: 'settings' },
  { id: 'about', label: 'About', shortLabel: 'About', icon: 'about' },
];

export const MOBILE_ROUTES = ['dashboard', 'add', 'review', 'analytics', 'more'];

export const REVIEW_RATINGS = ['again', 'hard', 'good', 'easy'];
export const RATING_SCORE = { again: 1, hard: 2, good: 4, easy: 5 };
export const RATING_LABELS = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };
export const DEFAULT_TOPIC_EASE = 2.3;
export const MAX_TOPIC_TITLE_LENGTH = 160;
export const MAX_TOPIC_NOTE_LENGTH = 1000;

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
