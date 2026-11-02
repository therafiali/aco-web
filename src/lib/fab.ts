import { ref } from 'vue'

export type GoalsSection = 'goals' | 'reminders' | 'prompts'

export const goalsSection = ref<GoalsSection>('reminders')

export const openGoalDialog = ref<(() => void) | null>(null)
export const openReminderDialog = ref<(() => void) | null>(null)
export const openPromptDialog = ref<(() => void) | null>(null)
