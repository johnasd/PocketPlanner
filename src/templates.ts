export interface Template {
  key: string;
  title: string;
  icon: string;
  startMin: number;
  durationMin: number;
  remind: boolean;
  alarm: boolean;
}

const t = (
  key: string,
  title: string,
  icon: string,
  hour: number,
  durationMin: number,
  remind = true,
  alarm = false,
): Template => ({ key, title, icon, startMin: hour * 60, durationMin, remind, alarm });

// Predefined activities shown as quick-pick chips when adding. Times are only
// starting suggestions; the user can change everything after picking one.
export const TEMPLATES: Template[] = [
  t('wake', 'Wake up', '🌅', 7, 15, true, true), // alarm style on by default
  t('breakfast', 'Breakfast', '🍳', 7.5, 30),
  t('commute', 'Commute', '🚌', 8, 45),
  t('work', 'Go to work', '🏢', 9, 480),
  t('meeting', 'Meeting', '👥', 10, 60),
  t('lunch', 'Lunch', '🍽️', 12, 60),
  t('ooo', 'Out of office', '🚪', 14, 120),
  t('doctor', 'Visit doctor', '🩺', 10, 60),
  t('errands', 'Errands', '🛒', 16, 60),
  t('gym', 'Workout', '🏋️', 18, 60),
  t('dinner', 'Dinner', '🍲', 19, 60),
  t('family', 'Family time', '👨‍👩‍👧', 20, 90, false),
  t('study', 'Study', '📚', 20, 60),
  t('party', 'Night out', '🎉', 23, 300),
  t('sleep', 'Sleep', '😴', 22.5, 480),
];
