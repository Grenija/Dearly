const User = require('../models/User');
const { getSettingsMap } = require('../models/SystemSetting');
const { AppError, asyncHandler } = require('../utils/errors');

const DEARLY_THEMES = [
  // Light Themes
  {
    id: 'blush',
    mode: 'light',
    name: 'Blush Pink',
    description: 'Soft blush background, warm ivory cards, dusty rose accents & cocoa text',
    colors: ['#FDF2F6', '#F7D9E4', '#E2A8BC', '#B9728C', '#5D484E'],
  },
  {
    id: 'lavender',
    mode: 'light',
    name: 'Lavender Dream',
    description: 'Pale lavender background, soft lilac cards, muted violet & plum text',
    colors: ['#F5EFFD', '#E5DAF8', '#C0A9EB', '#8568BA', '#473B59'],
  },
  {
    id: 'ivory',
    mode: 'light',
    name: 'Vanilla Cream',
    description: 'Warm cream background, ivory cards, champagne accents & caramel details',
    colors: ['#FBF4EA', '#F3E2D0', '#D9B69A', '#A6785B', '#54433B'],
  },
  {
    id: 'sage',
    mode: 'light',
    name: 'Sage Garden',
    description: 'Soft sage background, warm white cards, muted olive & forest-green text',
    colors: ['#F1F6EF', '#D6E7D2', '#A5C49F', '#5D7E58', '#394D3B'],
  },
  {
    id: 'vintage',
    mode: 'light',
    name: 'Vintage Rose',
    description: 'Antique pink background, champagne cards, muted burgundy & dusty rose',
    colors: ['#F9EDEC', '#EED5D3', '#CB9296', '#8E4E5A', '#563E43'],
  },
  {
    id: 'cloud',
    mode: 'light',
    name: 'Cloud Blue',
    description: 'Powder blue background, soft white cards, periwinkle & muted navy text',
    colors: ['#EEF4FA', '#D6E3F3', '#9FB9DB', '#5877A6', '#394A5E'],
  },
  // Dark Themes
  {
    id: 'midnight-rose',
    mode: 'dark',
    name: 'Midnight Rose',
    description: 'Deep rose background, dark burgundy surfaces, muted pink & blush highlights',
    colors: ['#1B1015', '#2B1921', '#B46E87', '#EBBECE', '#F9EDF2'],
  },
  {
    id: 'lavender-night',
    mode: 'dark',
    name: 'Lavender Night',
    description: 'Deep plum background, dark violet surfaces, muted lavender & lilac highlights',
    colors: ['#150F21', '#231A36', '#9579C9', '#DACCF6', '#F2EEFC'],
  },
  {
    id: 'midnight-cocoa',
    mode: 'dark',
    name: 'Midnight Cocoa',
    description: 'Deep chocolate background, warm espresso surfaces, champagne & caramel',
    colors: ['#18110E', '#271C17', '#B38D72', '#E5CBAF', '#F6EDE4'],
  },
  {
    id: 'forest-evening',
    mode: 'dark',
    name: 'Forest Evening',
    description: 'Deep forest background, dark olive surfaces, muted sage & botanical highlights',
    colors: ['#0E1712', '#18271E', '#6E9977', '#C2DEC5', '#EAF5EB'],
  },
  {
    id: 'vintage-plum',
    mode: 'dark',
    name: 'Vintage Plum',
    description: 'Deep plum background, burgundy surfaces, dusty mauve & muted rose highlights',
    colors: ['#1A0E15', '#2B1723', '#A96E88', '#E6B8C8', '#F7EBF0'],
  },
  {
    id: 'midnight-blue',
    mode: 'dark',
    name: 'Midnight Blue',
    description: 'Deep navy background, dark slate surfaces, powder blue & silver highlights',
    colors: ['#0E1521', '#182334', '#6A8DB8', '#C9DCEE', '#EDF4FB'],
  },
];

const THEME_IDS = new Set(DEARLY_THEMES.map((t) => t.id));

exports.getThemes = asyncHandler(async (req, res) => {
  const settings = await getSettingsMap();
  const disabledSet = new Set(Array.isArray(settings.disabledThemes) ? settings.disabledThemes : []);
  res.json({
    success: true,
    defaultTheme: settings.defaultTheme || 'blush',
    disabledThemes: Array.from(disabledSet),
    themes: DEARLY_THEMES.map((t) => ({ ...t, disabled: disabledSet.has(t.id) })),
  });
});

exports.updateThemePreference = asyncHandler(async (req, res) => {
  const { theme, themeMode } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (theme !== undefined) {
    const normalized = theme === 'midnight' ? 'midnight-rose' : theme;
    if (!THEME_IDS.has(normalized)) {
      throw new AppError('Unsupported theme selection.', 400);
    }
    const themeObj = DEARLY_THEMES.find((t) => t.id === normalized);
    user.preferences.theme = normalized;
    user.preferences.themeMode = themeMode || themeObj.mode;
  } else if (themeMode !== undefined) {
    if (!['light', 'dark'].includes(themeMode)) {
      throw new AppError('Theme mode must be light or dark.', 400);
    }
    user.preferences.themeMode = themeMode;
    const current = DEARLY_THEMES.find((t) => t.id === user.preferences.theme);
    if (!current || current.mode !== themeMode) {
      user.preferences.theme = themeMode === 'dark' ? 'midnight-rose' : 'blush';
    }
  }

  await user.save({ validateBeforeSave: false });
  res.json({
    success: true,
    message: 'Theme preference saved ♡',
    preferences: user.preferences,
    user: user.toSafeJSON(),
  });
});

module.exports.DEARLY_THEMES = DEARLY_THEMES;
