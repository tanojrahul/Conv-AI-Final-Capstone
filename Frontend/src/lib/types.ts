export type Lang = 'te' | 'en'
export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1'
export type Kind = 'lesson' | 'flashcards' | 'quiz' | 'reading' | 'writing' | 'cheatsheet' | 'listening'
export type Skill = 'reading' | 'writing' | 'listening' | 'speaking' | 'vocabulary' | 'grammar'

export interface User {
  id: string
  email: string
  display_name: string
  native_lang: Lang
  target_lang: Lang
  ui_lang: Lang
  cefr_level: Level | null
  self_assessed_level: Level | null
  goals: string[]
  interests: string[]
  daily_goal_xp: number
  preferred_mode: 'cloud' | 'device' | 'auto'
  onboarded: boolean
  avatar_seed: string
  created_at: string
}

export interface TokenOut {
  access_token: string
  user: User
}

export interface Stats {
  xp: number
  level: number
  into_level: number
  level_span: number
  streak: number
  longest_streak: number
  today_xp: number
  daily_goal_xp: number
  words_learned: number
  due_reviews: number
}

export interface BadgeLite {
  id: string
  name: string
  name_te: string
  icon: string
  tier: 'bronze' | 'silver' | 'gold'
  description?: string
}

export interface Badge extends BadgeLite {
  description: string
  earned: boolean
  awarded_at: string | null
}

export interface NextRec {
  milestone_id: string
  milestone_title: string
  kind: Kind
  reason: 'start' | 'adaptive' | 'practice'
}

export interface Dashboard {
  stats: Stats
  next: NextRec | null
  current_milestone: {
    id: string
    title: string
    title_native: string
    cefr_level: Level
    unit: string
    icon: string
    activity_types: Kind[]
    completed_types: Kind[]
  } | null
  skills: Record<Skill, number>
  recent_badges: BadgeLite[]
}

export interface Milestone {
  id: string
  order: number
  unit: string
  cefr_level: Level
  title: string
  title_native: string
  description: string
  icon: string
  activity_types: Kind[]
  skills: Skill[]
  status: 'locked' | 'available' | 'completed'
  completed_types: Kind[]
  best_scores: Partial<Record<Kind, number>>
  progress: number
}

export interface RuleExample {
  target: string
  native: string
  transliteration?: string
}

export interface Rule {
  id: string
  cefr: Level
  title: string
  title_native: string
  summary: string
  summary_native: string
  examples: RuleExample[]
  common_errors: { wrong: string; right: string; why: string }[]
}

export interface MilestoneDetail extends Milestone {
  rules: Rule[]
}

export interface Curriculum {
  lang_pair: string
  current_id: string | null
  milestones: Milestone[]
}

export interface VocabItem {
  term: string
  translation: string
  transliteration?: string
  pos?: string
  example?: string
}

export interface Question {
  id: string
  type: 'mcq' | 'fill_blank' | 'translate' | 'true_false'
  prompt: string
  options: string[]
  skill?: Skill
  answer?: string
  explanation?: string
}

export interface LessonPayload {
  title: string
  objective: string
  explanation: string
  key_points: string[]
  examples: (RuleExample & { note?: string })[]
  vocabulary: VocabItem[]
  common_mistakes: { wrong: string; right: string; why: string }[]
}

export interface FlashcardPayload {
  title: string
  cards: { front: string; back: string; transliteration?: string; example?: string }[]
}

export interface QuizPayload {
  title: string
  questions: Question[]
}

export interface ReadingPayload {
  title: string
  passage: string
  passage_translation: string
  glossary: VocabItem[]
  questions: Question[]
}

export interface ListeningPayload {
  title: string
  script: string
  script_translation: string
  questions: Question[]
}

export interface WritingPayload {
  title: string
  prompt: string
  prompt_native: string
  hints: string[]
  target_words: string[]
  min_words: number
  sample_answer: string
}

export interface CheatsheetPayload {
  title: string
  sections: { heading: string; items: { target: string; native: string; note?: string }[] }[]
}

export type Payload = LessonPayload | FlashcardPayload | QuizPayload | ReadingPayload | ListeningPayload | WritingPayload | CheatsheetPayload

export interface Content<P = Payload> {
  id: string
  kind: Kind
  milestone_id: string | null
  payload: P
  judge_score: number | null
  model: string
  difficulty: number
  created_at: string
}

export interface QuestionResult {
  id: string
  correct: boolean
  credit: number
  given: string
  expected: string
  explanation: string
}

export interface WritingFeedback {
  score: number
  corrected_text: string
  errors: { original: string; correction: string; rule: string; explanation: string }[]
  strengths: string[]
  encouragement: string
}

export interface SubmitResult {
  attempt_id: string
  score: number
  xp: number
  results: QuestionResult[]
  feedback: Partial<WritingFeedback>
  passed: boolean
  milestone_completed: boolean
  unlocked_milestone: string | null
  new_badges: BadgeLite[]
  streak: number
  today_xp: number
  daily_goal_xp: number
}

export interface PlacementItem {
  id: string
  level: Level
  skill: Skill
  prompt: string
  options: string[]
  index: number
  max_items: number
}

export type PlacementAnswer =
  | { done: false; next: PlacementItem }
  | { done: true; level: Level; correct: number; total: number; beginner: boolean }

export interface WordState {
  word_id: number
  term: string
  translation: string
  transliteration: string
  pos: string
  example: string
  state: 'new' | 'learning' | 'review' | 'mastered'
  due_at: string
  reps: number
  lapses: number
  interval_days: number
  accuracy: number | null
}

export interface LeaderEntry {
  rank: number
  user_id?: string
  name: string
  avatar_seed: string
  pair?: string
  xp?: number
  score?: number
  time_ms?: number
  is_me: boolean
}

export interface Leaderboard {
  scope: 'global' | 'pair'
  period: 'week' | 'all'
  entries: LeaderEntry[]
  me: LeaderEntry | null
  total: number
}

export interface DailyGame {
  id: string
  day: string
  title: string
  time_limit_s: number
  items: { id: string; prompt: string; transliteration: string; options: string[] }[]
  played: boolean
  my_score: number | null
  leaderboard: LeaderEntry[]
}

export interface GameResult {
  score: number
  correct: number
  total: number
  results: { id: string; correct: boolean; expected: string }[]
  xp: number
  new_badges: BadgeLite[]
  leaderboard: LeaderEntry[]
}

export interface Analytics {
  heatmap: Record<string, { xp: number; activities: number }>
  accuracy: { date: string; accuracy: number; count: number }[]
  skills: Record<Skill, number>
  activity_types: { type: Kind; count: number; avg_score: number; minutes: number }[]
  words: Record<'new' | 'learning' | 'review' | 'mastered', number>
  totals: Stats & { minutes: number; activities: number; milestones_completed: number; milestones_total: number }
}

export interface HistoryItem {
  attempt_id: string
  content_id: string
  kind: Kind
  title: string
  score: number
  xp: number
  duration_ms: number
  created_at: string
  milestone: { id: string; title: string } | null
}

export interface AttemptDetail {
  attempt_id: string
  kind: Kind
  score: number
  answers: Record<string, unknown>
  feedback: { results?: QuestionResult[] } & Partial<WritingFeedback>
  content: Payload | null
  created_at: string
}

export interface Channel {
  id: string
  name: string
  description: string
  emoji: string
  lang_pair: string | null
  online: number
}

export interface ChatMessage {
  id: string
  channel_id: string
  content: string
  is_ai: boolean
  reply_to: string | null
  created_at: string
  user: { id: string; name: string; avatar_seed: string; pair: string } | null
}

export interface StudyPlan {
  summary: string
  days: { day: string; focus: string; activities: string[]; minutes: number }[]
  tips: string[]
}

export type Consents = Record<'training_data' | 'analytics' | 'voice_recordings', { granted: boolean; updated_at: string }>
