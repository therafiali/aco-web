<script setup lang="ts">
import { BarChart3, FileText, Home, LogOut, MessageCircle, Plus, Printer, Target, UserRound } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import ChatPanel from '@/components/ChatPanel.vue'
import DailyTipDialog from '@/components/DailyTipDialog.vue'
import TransactionDialog from '@/components/TransactionDialog.vue'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { session, signOut } from '@/lib/auth'
import {
  goalsSection,
  openGoalDialog,
  openPromptDialog,
  openReminderDialog,
} from '@/lib/fab'
import { prepareDailyTip } from '@/lib/dailyTip'
import { financeError, profile, refreshFinance } from '@/lib/finance'
import { format } from 'date-fns'

const acoIcon = '/icon.png'

const route = useRoute()
const router = useRouter()

// Global add-transaction dialog (accessible from mobile FAB)
const addOpen = ref(false)
const chatOpen = ref(false)
const addDefaultDate = computed(() => format(new Date(), 'yyyy-MM-dd'))

const links = [
  { name: 'Home', to: '/', icon: Home },
  { name: 'Goals', to: '/goals', icon: Target },
  { name: 'Charts', to: '/charts', icon: BarChart3 },
  { name: 'Reports', to: '/reports', icon: FileText },
  { name: 'Profile', to: '/profile', icon: UserRound },
]

const email = computed(() => profile.value.email || session.value?.user.email || '')

const initials = computed(() => {
  const name = profile.value.name || email.value
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0]
  const second = parts[1]?.[0]
  if (first && second) return (first + second).toUpperCase()
  return name.slice(0, 2).toUpperCase()
})

watch(
  session,
  (value) => {
    if (value) {
      void refreshFinance()
      void prepareDailyTip()
    }
  },
  { immediate: true },
)

watch(financeError, (message) => {
  if (message) toast.error(message)
})

function active(path: string) {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}

const onGoals = computed(() => route.path.startsWith('/goals'))
const onReports = computed(() => route.path.startsWith('/reports'))
const onAssistant = computed(() => route.name === 'assistant')

watch(onAssistant, (value) => {
  if (value) chatOpen.value = false
})

const fabLabel = computed(() => {
  if (onReports.value) return 'Print report'
  if (!onGoals.value) return 'Add transaction'
  if (goalsSection.value === 'goals') return 'Add goal'
  if (goalsSection.value === 'prompts') return 'Add expense prompt'
  return 'Add reminder'
})

function onFabPress() {
  if (onReports.value) {
    window.print()
    return
  }
  if (onGoals.value) {
    if (goalsSection.value === 'goals') openGoalDialog.value?.()
    else if (goalsSection.value === 'prompts') openPromptDialog.value?.()
    else openReminderDialog.value?.()
    return
  }
  addOpen.value = true
}

async function logout() {
  try {
    await signOut()
    await router.push('/login')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not sign out.')
  }
}
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <div class="mx-auto flex min-h-screen w-full max-w-7xl">

      <!-- Desktop sidebar -->
      <aside class="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-sidebar print:hidden md:flex">
        <!-- Logo -->
        <div class="flex items-center gap-3 px-5 py-5">
          <img :src="acoIcon" alt="ACO" class="size-8 shrink-0 rounded-xl" />
          <p class="text-lg font-bold tracking-[0.15em] text-primary">ACO</p>
        </div>

        <Separator />

        <!-- Nav links -->
        <nav class="flex flex-1 flex-col gap-1 px-3 py-4">
          <RouterLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            :class="active(link.to) ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold border-l-[3px] border-primary pl-[9px]' : ''"
          >
            <component :is="link.icon" class="size-[18px] shrink-0" :class="active(link.to) ? 'stroke-[2.5]' : 'stroke-2'" />
            {{ link.name }}
          </RouterLink>
          <RouterLink
            to="/assistant"
            class="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            :class="active('/assistant') ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold border-l-[3px] border-primary pl-[9px]' : ''"
          >
            <MessageCircle class="size-[18px] shrink-0" :class="active('/assistant') ? 'stroke-[2.5]' : 'stroke-2'" />
            Assistant
          </RouterLink>
        </nav>

        <Separator />

        <!-- User footer -->
        <div class="space-y-3 px-3 py-4">
          <div class="flex items-center gap-3 rounded-xl bg-muted/50 px-3 py-2.5">
            <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {{ initials }}
            </span>
            <p class="min-w-0 truncate text-xs font-medium text-muted-foreground">{{ email }}</p>
          </div>
          <Button variant="outline" class="h-9 w-full justify-start gap-2.5" @click="logout">
            <LogOut class="size-4" />
            Sign out
          </Button>
        </div>
      </aside>

      <!-- Page content -->
      <div class="flex min-w-0 flex-1 flex-col">
        <main class="flex-1 px-4 py-6 pb-24 md:px-8 md:pb-8">
          <RouterView />
        </main>
      </div>
    </div>

    <!-- Mobile bottom tab bar -->
    <nav class="fixed bottom-0 left-0 right-0 z-40 border-t bg-background/95 backdrop-blur-md print:hidden md:hidden">
      <div class="mx-auto flex max-w-lg items-end justify-around px-1 pb-safe">
        <!-- First 2 nav items -->
        <RouterLink
          v-for="link in links.slice(0, 2)"
          :key="link.to"
          :to="link.to"
          class="flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors"
          :class="active(link.to) ? 'text-primary' : 'text-muted-foreground'"
        >
          <component :is="link.icon" class="size-5" :class="active(link.to) ? 'stroke-[2.5]' : 'stroke-[1.75]'" />
          {{ link.name }}
        </RouterLink>

        <!-- Center action button -->
        <div class="flex flex-1 justify-center pb-1">
          <button
            type="button"
            class="flex size-13 items-center justify-center rounded-full bg-primary shadow-lg transition-transform active:scale-95"
            :aria-label="fabLabel"
            @click="onFabPress"
          >
            <Printer v-if="onReports" class="size-6 stroke-[2.5] text-primary-foreground" />
            <Plus v-else class="size-6 stroke-[2.5] text-primary-foreground" />
          </button>
        </div>

        <!-- Last 3 nav items -->
        <RouterLink
          v-for="link in links.slice(2)"
          :key="link.to"
          :to="link.to"
          class="flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors"
          :class="active(link.to) ? 'text-primary' : 'text-muted-foreground'"
        >
          <component :is="link.icon" class="size-5" :class="active(link.to) ? 'stroke-[2.5]' : 'stroke-[1.75]'" />
          {{ link.name }}
        </RouterLink>
      </div>
    </nav>

    <div class="fixed bottom-24 right-4 z-40 flex flex-col-reverse items-end gap-3 print:hidden md:bottom-6 md:right-6">
          <button
        type="button"
        class="hidden size-13 items-center justify-center rounded-full bg-primary shadow-lg transition-transform hover:brightness-110 active:scale-95 md:flex"
        :aria-label="fabLabel"
        @click="onFabPress"
      >
        <Printer v-if="onReports" class="size-6 stroke-[2.5] text-primary-foreground" />
        <Plus v-else class="size-6 stroke-[2.5] text-primary-foreground" />
      </button>
      <button
        v-if="!onAssistant"
        type="button"
        class="size-12 items-center justify-center rounded-full bg-primary shadow-lg md:size-13"
        :class="chatOpen ? 'hidden md:flex' : 'flex'"
        :aria-expanded="chatOpen"
        aria-label="Assistant"
        @click="chatOpen = !chatOpen"
      >
        <MessageCircle class="size-5 stroke-[2.25] text-primary-foreground md:size-6" />
      </button>


    </div>
  </div>

  <!-- Global add transaction dialog (accessible from mobile FAB) -->
  <TransactionDialog v-model:open="addOpen" :transaction="null" :default-date="addDefaultDate" />
  <ChatPanel v-model:open="chatOpen" />
  <DailyTipDialog />
</template>
