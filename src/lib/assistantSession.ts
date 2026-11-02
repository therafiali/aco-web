import { ref } from 'vue'
import {
  askAssistant,
  createAssistantThread,
  deleteAssistantThread,
  loadAssistantHistory,
  loadAssistantThreads,
  saveAssistantTurns,
  touchAssistantThread,
  type ChatThread,
  type ChatTurn,
} from '@/lib/chat'

const threads = ref<ChatThread[]>([])
const activeThreadId = ref<string | null>(null)
const draftingNew = ref(false)
const turns = ref<ChatTurn[]>([])
const draft = ref('')
const sending = ref(false)
const loadingHistory = ref(false)
const clearing = ref(false)
const errorText = ref('')

let restoreTask: Promise<void> | null = null

export function useAssistant() {
  async function restoreHistory() {
    if (sending.value || clearing.value) return
    if (restoreTask) return restoreTask
    loadingHistory.value = true
    restoreTask = (async () => {
      try {
        threads.value = await loadAssistantThreads()
        errorText.value = ''
        if (draftingNew.value) return
        const current = activeThreadId.value
        const stillThere = current != null && threads.value.some((thread) => thread.id === current)
        const nextId = stillThere ? current : (threads.value[0]?.id ?? null)
        activeThreadId.value = nextId
        turns.value = nextId ? await loadAssistantHistory(nextId) : []
      } catch (error) {
        errorText.value = error instanceof Error ? error.message : 'Your conversation could not be kept.'
      } finally {
        loadingHistory.value = false
        restoreTask = null
      }
    })()
    return restoreTask
  }

  function beginNewChat() {
    if (sending.value) return
    draftingNew.value = true
    activeThreadId.value = null
    turns.value = []
    draft.value = ''
    errorText.value = ''
  }

  async function openThread(id: string) {
    if (sending.value || clearing.value) return
    if (id === activeThreadId.value && !draftingNew.value) return
    draftingNew.value = false
    activeThreadId.value = id
    loadingHistory.value = true
    errorText.value = ''
    try {
      turns.value = await loadAssistantHistory(id)
    } catch (error) {
      errorText.value = error instanceof Error ? error.message : 'Your conversation could not be kept.'
    } finally {
      loadingHistory.value = false
    }
  }

  async function removeThread(id: string) {
    if (sending.value || clearing.value) return
    clearing.value = true
    errorText.value = ''
    try {
      await deleteAssistantThread(id)
      threads.value = threads.value.filter((thread) => thread.id !== id)
      if (activeThreadId.value !== id) return
      const next = threads.value[0]
      if (next) {
        draftingNew.value = false
        activeThreadId.value = next.id
        turns.value = await loadAssistantHistory(next.id)
      } else {
        beginNewChat()
      }
    } catch (error) {
      errorText.value = error instanceof Error ? error.message : 'Your conversation could not be kept.'
    } finally {
      clearing.value = false
    }
  }

  async function send(text?: string) {
    const content = (text ?? draft.value).trim()
    if (!content || sending.value || loadingHistory.value || clearing.value) return
    const history = turns.value[turns.value.length - 1]?.role === 'user' ? turns.value.slice(0, -1) : turns.value
    const askedAt = new Date()
    const userTurn: ChatTurn = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      createdAt: askedAt.toISOString(),
    }
    draft.value = ''
    errorText.value = ''
    turns.value = [...history, userTurn]
    sending.value = true
    try {
      const reply = await askAssistant(turns.value)
      const assistantTurn: ChatTurn = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: reply,
        createdAt: new Date(askedAt.getTime() + 1).toISOString(),
      }
      turns.value = [...turns.value, assistantTurn]
      try {
        await keepExchange(content, askedAt.toISOString(), assistantTurn.createdAt ?? askedAt.toISOString(), [
          userTurn,
          assistantTurn,
        ])
      } catch (error) {
        errorText.value = error instanceof Error ? error.message : 'Your conversation could not be kept.'
      }
    } catch (error) {
      errorText.value = error instanceof Error ? error.message : 'I could not answer just now. Try again in a moment.'
    } finally {
      sending.value = false
    }
  }

  async function keepExchange(question: string, askedAt: string, answeredAt: string, exchange: ChatTurn[]) {
    let threadId = activeThreadId.value
    if (!threadId) {
      const thread: ChatThread = {
        id: crypto.randomUUID(),
        title: question.replace(/\s+/g, ' ').trim().slice(0, 72) || 'New chat',
        updatedAt: answeredAt,
      }
      await createAssistantThread({ ...thread, updatedAt: askedAt })
      thread.updatedAt = answeredAt
      threadId = thread.id
      activeThreadId.value = threadId
      draftingNew.value = false
      threads.value = [thread, ...threads.value.filter((item) => item.id !== thread.id)]
    }
    await saveAssistantTurns(threadId, exchange)
    try {
      await touchAssistantThread(threadId, answeredAt)
    } catch {
      // The messages are already stored.
    }
    const current = threads.value.find((thread) => thread.id === threadId)
    if (current) {
      current.updatedAt = answeredAt
      threads.value = [current, ...threads.value.filter((thread) => thread.id !== threadId)]
    }
  }

  function retry() {
    const last = turns.value[turns.value.length - 1]
    if (!last || last.role !== 'user' || sending.value) return
    const content = last.content
    turns.value = turns.value.slice(0, -1)
    void send(content)
  }

  return {
    threads,
    activeThreadId,
    draftingNew,
    turns,
    draft,
    sending,
    loadingHistory,
    clearing,
    errorText,
    restoreHistory,
    beginNewChat,
    openThread,
    removeThread,
    send,
    retry,
  }
}
