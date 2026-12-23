export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

export const COUNTRIES: CountryOption[] = [
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽' },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷' },
  { code: 'ID', name: 'Indonesia', flag: '🇮🇩' },
  { code: 'PH', name: 'Philippines', flag: '🇵🇭' },
  { code: 'TH', name: 'Thailand', flag: '🇹🇭' },
  { code: 'VN', name: 'Vietnam', flag: '🇻🇳' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬' },
  { code: 'AE', name: 'UAE', flag: '🇦🇪' },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { code: 'EG', name: 'Egypt', flag: '🇪🇬' },
  { code: 'OTHER', name: 'Other', flag: '🌍' }
];

export const COUNTRY_MAP = new Map(COUNTRIES.map((c) => [c.code, c]));

export function getCountryFlag(code: string): string {
  return COUNTRY_MAP.get(code)?.flag ?? '🌍';
}

export function getCountryName(code: string): string {
  return COUNTRY_MAP.get(code)?.name ?? code;
}

export const LANGUAGES = [
  'English',
  'Hindi',
  'Japanese',
  'Korean',
  'French',
  'Spanish',
  'Italian',
  'Portuguese',
  'German',
  'Mandarin',
  'Arabic',
  'Turkish',
  'Thai',
  'Vietnamese',
  'Indonesian',
  'Russian',
  'Dutch',
  'Swedish',
  'Punjabi',
  'Tamil',
  'Bengali'
];

export const GENDERS = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'non-binary', label: 'Non-binary' },
  { value: 'prefer-not-to-say', label: 'Prefer not to say' }
] as const;

export const LOOKING_FOR_OPTIONS = [
  { value: 'language', label: 'Language Exchange' },
  { value: 'friends', label: 'Global Friends' },
  { value: 'culture', label: 'Culture & Travel' }
] as const;

export const PHOTO_FILTERS = [
  { id: 'original', label: 'Original', css: 'none' },
  { id: 'warm', label: 'Warm Ivory', css: 'sepia(0.18) saturate(1.12) brightness(1.03) contrast(1.02)' },
  { id: 'crimson', label: 'Crimson Film', css: 'sepia(0.14) hue-rotate(-14deg) saturate(1.18) contrast(1.08) brightness(0.95)' },
  { id: 'vintage', label: 'Vintage 2012', css: 'sepia(0.28) contrast(0.94) brightness(1.06) saturate(0.9)' },
  { id: 'mono', label: 'Noir', css: 'grayscale(1) contrast(1.16) brightness(0.96)' }
] as const;

export const FILTER_CSS_MAP = new Map<string, string>(PHOTO_FILTERS.map((f) => [f.id, f.css]));

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or scam' },
  { value: 'harassment', label: 'Harassment or hate speech' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'impersonation', label: 'Fake profile / impersonation' },
  { value: 'safety', label: 'Safety concern' },
  { value: 'other', label: 'Other' }
] as const;

export const QUICK_EMOJIS = [
  '😊', '❤️', '✨', '🔥', '😂', '🥰', '🌹', '🍷',
  '👋', '🙏', '😍', '🥺', '😎', '🫶', '💫', '🎉',
  '☕', '📸', '🌍', '✈️', '🎶', '💬', '💕', '🤍',
  '😍', '🤝', '🌸', '🍂', '🌙', '⭐', '💌', '🫶🏻',
  '👍', '🙌', '🤗', '😌', '🤭', '😘', '💖', '🥂'
].filter((v, i, a) => a.indexOf(v) === i);

export const INTEREST_SUGGESTIONS = [
  'Photography', 'Languages', 'Coffee', 'Travel', 'Cinema', 'Music',
  'Art', 'Cooking', 'Books', 'Gaming', 'Anime', 'Fashion',
  'Fitness', 'Design', 'Nature', 'Night Walks', 'History', 'Tech'
];
