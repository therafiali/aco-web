<script setup lang="ts">
import { nextTick, onMounted } from 'vue'
import AssistantChats from '@/components/AssistantChats.vue'
import AssistantThread from '@/components/AssistantThread.vue'
import { useAssistant } from '@/lib/assistantSession'

const { restoreHistory } = useAssistant()

onMounted(async () => {
  await restoreHistory()
  await nextTick()
  document.getElementById('aco-assistant-page-input')?.focus()
})
</script>

<template>
  <section class="flex h-[calc(100dvh-7.5rem)] flex-col overflow-hidden rounded-2xl border bg-card md:h-[calc(100dvh-3.5rem)]">
    <header class="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-4 md:px-6">
      <div>
        <h1 class="text-2xl font-bold">Assistant</h1>
        <p class="text-sm text-muted-foreground">Earlier chats stay in the list.</p>
      </div>
    </header>
    <div class="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
      <AssistantChats class="max-h-56 min-h-0 shrink-0 overflow-hidden border-b md:h-full md:max-h-none md:w-72 md:border-r md:border-b-0" />
      <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <AssistantThread variant="page" input-id="aco-assistant-page-input" />
      </div>
    </div>
  </section>
</template>
