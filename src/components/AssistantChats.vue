<script setup lang="ts">
import { format, isToday } from 'date-fns'
import { Plus, Trash2 } from '@lucide/vue'
import { ref } from 'vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { Button } from '@/components/ui/button'
import { useAssistant } from '@/lib/assistantSession'

const emit = defineEmits<{ picked: [] }>()

const { threads, activeThreadId, draftingNew, sending, clearing, beginNewChat, openThread, removeThread } = useAssistant()
const pendingDelete = ref<string | null>(null)

function startNew() {
  beginNewChat()
  emit('picked')
}

async function pick(id: string) {
  await openThread(id)
  emit('picked')
}

function askDelete(id: string) {
  if (sending.value || clearing.value) return
  pendingDelete.value = id
}

async function confirmDelete() {
  const id = pendingDelete.value
  pendingDelete.value = null
  if (!id) return
  await removeThread(id)
}

function when(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return isToday(date) ? format(date, 'h:mm a') : format(date, 'd MMM')
}
</script>

<template>
  <div class="flex min-h-0 flex-col">
    <div class="flex items-center justify-between gap-2 border-b px-3 py-3">
      <p class="text-sm font-semibold">Chats</p>
      <Button size="sm" :disabled="sending || clearing" @click="startNew">
        <Plus class="size-3.5" />
        New chat
      </Button>
    </div>
    <div class="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
      <p v-if="!threads.length" class="px-2 py-3 text-xs text-muted-foreground">Nothing saved yet.</p>
      <div v-for="thread in threads" :key="thread.id" class="flex items-center gap-1">
        <button
          type="button"
          class="min-w-0 flex-1 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted"
          :class="!draftingNew && thread.id === activeThreadId ? 'bg-muted' : ''"
          @click="pick(thread.id)"
        >
          <span class="block truncate text-sm">{{ thread.title }}</span>
          <span class="text-[11px] text-muted-foreground">{{ when(thread.updatedAt) }}</span>
        </button>
        <button
          type="button"
          class="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
          aria-label="Delete"
          :disabled="sending || clearing"
          @click="askDelete(thread.id)"
        >
          <Trash2 class="size-3.5" />
        </button>
      </div>
    </div>
    <ConfirmDialog
      :open="pendingDelete != null"
      title="Delete this chat?"
      description="Its questions and answers will be removed."
      confirm-label="Delete"
      @update:open="(open) => { if (!open) pendingDelete = null }"
      @confirm="confirmDelete"
    />
  </div>
</template>
