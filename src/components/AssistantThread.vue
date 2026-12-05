<script setup lang="ts">
import { format, isToday } from 'date-fns'
import { Loader2, Send } from '@lucide/vue'
import { computed, nextTick, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAssistant } from '@/lib/assistantSession'
import { renderAssistant } from '@/lib/chatFormat'

const props = withDefaults(
  defineProps<{
    variant?: 'panel' | 'page'
    inputId?: string
  }>(),
  {
    variant: 'panel',
    inputId: 'aco-assistant-input',
  },
)

const suggestions = [
  'How does this month compare with last month?',
  'Where did cash go recently?',
  'What is the balance right now?',
  'Which goals are still open?',
]

const scroller = ref<HTMLElement | null>(null)
const { turns, draft, sending, loadingHistory, clearing, errorText, send, retry } = useAssistant()

const page = computed(() => props.variant === 'page')
const canSend = computed(() => draft.value.trim().length > 0 && !sending.value && !loadingHistory.value && !clearing.value)
const canRetry = computed(() => turns.value[turns.value.length - 1]?.role === 'user')

watch([turns, sending], () => {
  void scrollDown()
})

async function scrollDown() {
  await nextTick()
  const el = scroller.value
  if (el) el.scrollTop = el.scrollHeight
}

function onEnter(event: KeyboardEvent) {
  if (event.shiftKey) return
  event.preventDefault()
  void send()
}

function turnTime(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return isToday(date) ? format(date, 'h:mm a') : format(date, 'd MMM, h:mm a')
}
</script>

<template>
  <div ref="scroller" class="min-h-0 min-w-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-4 py-4 md:px-6" aria-live="polite">
    <div v-if="loadingHistory && !turns.length" class="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 class="size-3.5 animate-spin" />
      Bringing this conversation back...
    </div>

    <div v-else-if="!turns.length" class="space-y-3">
      <p class="text-sm text-muted-foreground">Pick a starting point, or type your own.</p>
      <div class="flex gap-2" :class="page ? 'flex-wrap' : 'flex-col items-start'">
        <button
          v-for="suggestion in suggestions"
          :key="suggestion"
          type="button"
          class="rounded-full border px-3 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
          @click="send(suggestion)"
        >
          {{ suggestion }}
        </button>
      </div>
    </div>

    <div
      v-for="turn in turns"
      :key="turn.id"
      class="flex"
      :class="turn.role === 'user' ? 'justify-end' : 'justify-start'"
    >
      <div :class="turn.role === 'user' ? 'max-w-[85%] md:max-w-xl' : page ? 'w-full max-w-3xl' : 'w-full max-w-[92%]'">
        <div
          class="px-3 py-2"
          :class="[
            page ? 'text-base' : 'text-sm',
            turn.role === 'user'
              ? 'whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary text-primary-foreground'
              : 'assistant-md rounded-2xl rounded-bl-md bg-muted',
            page && turn.role === 'assistant' ? 'assistant-page px-4 py-3' : '',
          ]"
        >
          <template v-if="turn.role === 'user'">{{ turn.content }}</template>
          <div v-else v-html="renderAssistant(turn.content)" />
        </div>
        <p v-if="page && turnTime(turn.createdAt)" class="mt-1 px-1 text-[11px] text-muted-foreground" :class="turn.role === 'user' ? 'text-right' : ''">
          {{ turnTime(turn.createdAt) }}
        </p>
      </div>
    </div>

    <div v-if="sending" class="flex justify-start">
      <p class="flex items-center gap-2 rounded-2xl rounded-bl-md bg-muted px-3 py-2 text-sm text-muted-foreground">
        <Loader2 class="size-3.5 animate-spin" />
        Looking through the records...
      </p>
    </div>
  </div>

  <footer class="space-y-2 border-t p-3 md:p-4" :class="page ? 'md:pr-20' : ''">
    <p v-if="errorText" class="flex items-center justify-between gap-2 text-xs text-destructive">
      <span>{{ errorText }}</span>
      <button
        v-if="canRetry"
        type="button"
        class="shrink-0 font-medium underline-offset-2 hover:underline"
        @click="retry"
      >
        Try again
      </button>
    </p>
    <form class="flex items-end gap-2" @submit.prevent="send()">
      <Textarea
        :id="inputId"
        v-model="draft"
        :rows="page ? 3 : 2"
        maxlength="1500"
        placeholder="Type a question"
        class="min-h-16 flex-1 resize-none"
        :class="page ? 'md:min-h-20' : ''"
        :disabled="sending"
        @keydown.enter="onEnter"
      />
      <Button type="submit" size="icon" aria-label="Send" :disabled="!canSend">
        <Send />
      </Button>
    </form>
  </footer>
</template>

<style scoped>
.assistant-md :deep(p) {
  margin: 0;
}
.assistant-md :deep(p + p),
.assistant-md :deep(.md-table),
.assistant-md :deep(ul),
.assistant-md :deep(ol) {
  margin-top: 0.5rem;
}
.assistant-md :deep(.md-title),
.assistant-md :deep(strong) {
  font-weight: 600;
}
.assistant-md :deep(ul),
.assistant-md :deep(ol) {
  padding-left: 1.1rem;
}
.assistant-md :deep(li + li) {
  margin-top: 0.15rem;
}
.assistant-md :deep(code) {
  font-size: 0.85em;
}
.assistant-md :deep(.md-table) {
  overflow-x: auto;
}
.assistant-md :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.75rem;
  line-height: 1.25rem;
}
.assistant-md :deep(th),
.assistant-md :deep(td) {
  padding: 0.25rem 0.4rem;
  text-align: left;
  white-space: nowrap;
  border-bottom: 1px solid var(--border);
}
.assistant-md :deep(th) {
  font-weight: 600;
}
.assistant-md :deep(.num) {
  text-align: right;
}
.assistant-page :deep(table) {
  font-size: 0.875rem;
  line-height: 1.4rem;
}
.assistant-page :deep(th),
.assistant-page :deep(td) {
  padding: 0.4rem 0.75rem;
}
</style>
