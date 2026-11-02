<script setup lang="ts">
import { addMonths, format, startOfMonth, subMonths } from 'date-fns'
import { ChevronLeft, ChevronRight, FileText, Printer, TrendingDown, TrendingUp, Wallet } from '@lucide/vue'
import { computed, ref } from 'vue'
import EmptyState from '@/components/EmptyState.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { goalProgress, goals, profile, transactions } from '@/lib/finance'
import { formatMoney, inMonth, resolvePaidWith, summarize } from '@/lib/money'
import { EXPENSE_TAGS, expenseTagLabel } from '@/lib/types'

const current = ref(startOfMonth(new Date()))
const rows = computed(() =>
  inMonth(transactions.value, current.value).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
)
const summary = computed(() => summarize(rows.value))
const tagTotals = computed(() =>
  EXPENSE_TAGS.map((item) => {
    const matches = rows.value.filter((tx) => tx.type === 'expense' && tx.tag === item.id)
    return {
      ...item,
      count: matches.length,
      total: matches.reduce((sum, tx) => sum + tx.amount, 0),
    }
  }).filter((item) => item.count > 0),
)
const monthPrefix = computed(() => format(current.value, 'yyyy-MM'))
const goalRows = computed(() =>
  goals.value.map((goal) => {
    const done = goalProgress.value
      .filter((entry) => entry.goalId === goal.id && entry.dateKey.startsWith(monthPrefix.value))
      .reduce((sum, entry) => sum + entry.count, 0)
    return {
      ...goal,
      done,
      percent: goal.targetCount > 0 ? Math.min(100, Math.round((done / goal.targetCount) * 100)) : 0,
    }
  }),
)

function money(amount: number) {
  return formatMoney(amount, profile.value.currency || 'USD')
}

function printReport() {
  window.print()
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold">Reports</h1>
        <p class="text-sm text-muted-foreground">A summary of your income and expenses for {{ format(current, 'MMMM yyyy') }}.</p>
      </div>
      <div class="flex items-center gap-2 print:hidden">
        <div class="flex items-center rounded-lg border bg-muted/40">
          <Button variant="ghost" size="icon" class="rounded-r-none" @click="current = subMonths(current, 1)"><ChevronLeft /></Button>
          <p class="min-w-28 px-1 text-center text-sm font-medium">{{ format(current, 'MMMM yyyy') }}</p>
          <Button variant="ghost" size="icon" class="rounded-l-none" @click="current = addMonths(current, 1)"><ChevronRight /></Button>
        </div>
        <Button variant="outline" class="gap-2" @click="printReport"><Printer class="size-4" /> Print</Button>
      </div>
    </div>

    <div class="grid gap-3 md:grid-cols-3">
      <Card class="border-emerald-100 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40">
        <CardHeader class="pb-1">
          <CardTitle class="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <TrendingUp class="size-3.5" /> Income
          </CardTitle>
        </CardHeader>
        <CardContent class="text-xl font-bold text-emerald-700 dark:text-emerald-400">{{ money(summary.totalIncome) }}</CardContent>
      </Card>
      <Card class="border-red-100 bg-red-50 dark:border-red-900 dark:bg-red-950/40">
        <CardHeader class="pb-1">
          <CardTitle class="flex items-center gap-1.5 text-xs font-medium text-destructive">
            <TrendingDown class="size-3.5" /> Expenses
          </CardTitle>
        </CardHeader>
        <CardContent class="text-xl font-bold text-destructive">{{ money(summary.totalExpenses) }}</CardContent>
      </Card>
      <Card
        :class="summary.balance < 0
          ? 'border-red-100 bg-red-50 dark:border-red-900 dark:bg-red-950/40'
          : 'border-emerald-100 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'"
      >
        <CardHeader class="pb-1">
          <CardTitle
            class="flex items-center gap-1.5 text-xs font-medium"
            :class="summary.balance < 0 ? 'text-destructive' : 'text-emerald-700 dark:text-emerald-400'"
          >
            <Wallet class="size-3.5" /> Balance
          </CardTitle>
        </CardHeader>
        <CardContent
          class="text-xl font-bold"
          :class="summary.balance < 0 ? 'text-destructive' : 'text-emerald-700 dark:text-emerald-400'"
        >
          {{ money(summary.balance) }}
        </CardContent>
      </Card>
    </div>

    <div v-if="tagTotals.length" class="grid gap-3 md:grid-cols-3">
      <Card v-for="item in tagTotals" :key="item.id">
        <CardHeader class="pb-1">
          <CardTitle class="text-xs font-medium text-muted-foreground">{{ item.label }}</CardTitle>
        </CardHeader>
        <CardContent class="text-xl font-bold">{{ money(item.total) }}</CardContent>
      </Card>
    </div>

    <Card>
      <CardHeader><CardTitle>Goals this month</CardTitle></CardHeader>
      <CardContent>
        <EmptyState v-if="!goalRows.length" :icon="FileText" title="No active goals" description="No goals to display for this period." />
        <div v-else class="grid gap-3 md:grid-cols-2">
          <div v-for="goal in goalRows" :key="goal.id" class="rounded-lg border bg-card p-4">
            <div class="flex items-start justify-between gap-2">
              <p class="font-semibold">{{ goal.emoji }} {{ goal.title }}</p>
              <Badge :variant="goal.percent >= 100 ? 'default' : 'secondary'">{{ goal.percent }}%</Badge>
            </div>
            <p class="mt-0.5 text-sm text-muted-foreground">{{ goal.done }} logged · target {{ goal.targetCount }} per {{ goal.period }}</p>
            <div class="mt-2 h-1.5 w-full rounded-full bg-muted">
              <div
                class="h-1.5 rounded-full bg-primary transition-all"
                :style="{ width: `${Math.min(100, goal.percent)}%` }"
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardHeader><CardTitle>Transactions</CardTitle></CardHeader>
      <CardContent>
        <EmptyState v-if="!rows.length" :icon="FileText" title="No transactions" description="Nothing recorded for this month." />
        <Table v-else>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Details</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Paid</TableHead>
              <TableHead>Tag</TableHead>
              <TableHead class="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="tx in rows" :key="tx.id">
              <TableCell>{{ format(new Date(tx.date), 'd MMM') }}</TableCell>
              <TableCell>
                <p>{{ tx.note || tx.category || 'Untitled' }}</p>
                <p class="text-xs text-muted-foreground">{{ tx.category }}</p>
              </TableCell>
              <TableCell class="capitalize">{{ tx.type }}</TableCell>
              <TableCell>{{ tx.type === 'expense' ? (resolvePaidWith(tx) === 'online' ? 'Online' : 'Cash') : '' }}</TableCell>
              <TableCell>{{ expenseTagLabel(tx.tag) }}</TableCell>
              <TableCell class="text-right">{{ tx.type === 'income' ? '+' : '-' }}{{ money(tx.amount) }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  </div>
</template>
