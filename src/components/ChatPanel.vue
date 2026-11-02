<script setup lang="ts">
import { X } from '@lucide/vue'
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import AssistantChats from '@/components/AssistantChats.vue'
import AssistantThread from '@/components/AssistantThread.vue'
import { Button } from '@/components/ui/button'
import { useAssistant } from '@/lib/assistantSession'

const open = defineModel<boolean>('open', { default: false })
const showChats = ref(false)

const { restoreHistory } = useAssistant()

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false
}

watch(open, async (value) => {
  if (value) {
    window.addEventListener('keydown', onKeydown)
    await restoreHistory()
    await nextTick()
    document.getElementById('aco-assistant-panel-input')?.focus()
    return
  }
  window.removeEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <div v-if="open">
      <button
        type="button"
        class="fixed inset-0 z-40 bg-black/40 print:hidden md:hidden"
        aria-label="Close"
        @click="open = false"
      />
      <section
        class="fixed z-50 flex flex-col overflow-hidden border bg-background shadow-2xl print:hidden inset-x-3 top-4 bottom-24 rounded-2xl md:inset-auto md:bottom-40 md:right-6 md:top-auto md:h-[min(36rem,calc(100vh-12rem))] md:w-[24rem]"
        role="dialog"
        aria-labelledby="aco-assistant-title"
      >
        <header class="flex items-start justify-between gap-3 border-b px-4 py-3">
          <div class="min-w-0">
            <h2 id="aco-assistant-title" class="text-sm font-semibold">Assistant</h2>
            <p class="text-xs text-muted-foreground">Uses your income, spending, goals, and reminders.</p>
            <RouterLink
              to="/assistant"
              class="mt-1 inline-block text-xs font-medium text-primary underline-offset-2 hover:underline"
              @click="open = false"
            >
              Open the full page
            </RouterLink>
          </div>
          <div class="flex shrink-0 items-center gap-1">
            <Button variant="ghost" size="sm" @click="showChats = !showChats">
              {{ showChats ? 'Conversation' : 'Chats' }}
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Close" @click="open = false">
              <X />
            </Button>
          </div>
        </header>
        <AssistantChats v-if="showChats" class="min-h-0 flex-1" @picked="showChats = false" />
        <AssistantThread v-else variant="panel" input-id="aco-assistant-panel-input" />
      </section>
    </div>
  </Teleport>
</template>
