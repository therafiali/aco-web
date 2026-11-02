<script setup lang="ts">
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  ArcElement,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js'
import { addDays, format, isSameDay, parseISO, startOfWeek } from 'date-fns'
import { computed, ref } from 'vue'
import { Bar, Doughnut } from 'vue-chartjs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { profile, transactions } from '@/lib/finance'
import {
  applyAnalyticsFilters,
  categoryBreakdown,
  collectCategories,
  countMissingDetails,
  FOOD_SNACKING_CATEGORIES,
  formatMoney,
  incomeBreakdown,
  monthlyTrend,
  noteBreakdown,
  rangeForPreset,
  sumByCategories,
  VEHICLE_CATEGORIES,
  type DatePreset,
  type NoteFilter,
  type TypeFilter,
} from '@/lib/money'

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend)

const preset = ref<DatePreset>('thisMonth')
const customFrom = ref('')
const customTo = ref('')
const type = ref<TypeFilter>('all')
const noteFilter = ref<NoteFilter>('all')
const search = ref('')
const amountMin = ref('')
const amountMax = ref('')
const selectedCategories = ref<string[]>([])

function optionalAmount(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : undefined
}

const range = computed(() => rangeForPreset(preset.value, customFrom.value, customTo.value))
const ranged = computed(() =>
  transactions.value.filter((tx) => {
    const time = new Date(tx.date).getTime()
    return time >= range.value.from.getTime() && time <= range.value.to.getTime()
  }),
)
const filtered = computed(() =>
  applyAnalyticsFilters(ranged.value, {
    categories: selectedCategories.value,
    type: type.value,
    search: search.value,
    noteFilter: noteFilter.value,
    amountMin: optionalAmount(amountMin.value),
    amountMax: optionalAmount(amountMax.value),
  }),
)
const expenses = computed(() => filtered.value.filter((tx) => tx.type === 'expense'))
const income = computed(() => filtered.value.filter((tx) => tx.type === 'income'))
const categories = computed(() => collectCategories(transactions.value))
const breakdown = computed(() => categoryBreakdown(expenses.value))
const sources = computed(() => incomeBreakdown(income.value))
const trend = computed(() => monthlyTrend(transactions.value, new Date(), 6))
const missing = computed(() => countMissingDetails(filtered.value))
const notes = computed(() => noteBreakdown(expenses.value))
const week = computed(() => {
  const start = startOfWeek(range.value.to, { weekStartsOn: 0 })
  return Array.from({ length: 7 }, (_, index) => {
    const day = addDays(start, index)
    const total = expenses.value
      .filter((tx) => isSameDay(parseISO(tx.date), day))
      .reduce((sum, tx) => sum + tx.amount, 0)
    return { label: format(day, 'EEE'), total }
  })
})
const maxWeek = computed(() => Math.max(1, ...week.value.map((day) => day.total)))
const maxTrend = computed(() => Math.max(1, ...trend.value.map((point) => Math.max(point.totalIncome, point.totalExpenses))))
const filtersOn = computed(
  () =>
    preset.value !== 'thisMonth' ||
    type.value !== 'all' ||
    noteFilter.value !== 'all' ||
    !!search.value.trim() ||
    !!amountMin.value.trim() ||
    !!amountMax.value.trim() ||
    selectedCategories.value.length > 0,
)

function clearFilters() {
  preset.value = 'thisMonth'
  customFrom.value = ''
  customTo.value = ''
  type.value = 'all'
  noteFilter.value = 'all'
  search.value = ''
  amountMin.value = ''
  amountMax.value = ''
  selectedCategories.value = []
}

function money(amount: number) {
  return formatMoney(amount, profile.value.currency || 'USD')
}

function toggleCategory(name: string) {
  selectedCategories.value = selectedCategories.value.includes(name)
    ? selectedCategories.value.filter((item) => item !== name)
    : [...selectedCategories.value, name]
}

// Chart data computed properties
const trendChartData = computed(() => ({
  labels: trend.value.map((p) => p.label),
  datasets: [
    {
      label: 'Income',
      data: trend.value.map((p) => p.totalIncome),
      backgroundColor: '#10b981',
      borderRadius: 4,
    },
    {
      label: 'Expenses',
      data: trend.value.map((p) => p.totalExpenses),
      backgroundColor: '#ef4444',
      borderRadius: 4,
    },
  ],
}))

const weekChartData = computed(() => ({
  labels: week.value.map((d) => d.label),
  datasets: [
    {
      label: 'Spending',
      data: week.value.map((d) => d.total),
      backgroundColor: '#6366f1',
      borderRadius: 4,
    },
  ],
}))

const categoryChartData = computed(() => ({
  labels: breakdown.value.map((r) => r.label),
  datasets: [
    {
      data: breakdown.value.map((r) => r.amount),
      backgroundColor: breakdown.value.map((r) => r.color),
      hoverOffset: 6,
      borderWidth: 0,
    },
  ],
}))

const incomeChartData = computed(() => ({
  labels: sources.value.map((r) => r.label),
  datasets: [
    {
      data: sources.value.map((r) => r.amount),
      backgroundColor: ['#10b981', '#34d399', '#6ee7b7', '#a7f3d0', '#d1fae5'],
      hoverOffset: 6,
      borderWidth: 0,
    },
  ],
}))

const barOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'top' as const },
    tooltip: { mode: 'index' as const, intersect: false },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: { maxTicksLimit: 5 },
      grid: { color: 'rgba(0,0,0,0.05)' },
    },
    x: { grid: { display: false } },
  },
}

const singleBarOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: { mode: 'index' as const, intersect: false },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: { maxTicksLimit: 5 },
      grid: { color: 'rgba(0,0,0,0.05)' },
    },
    x: { grid: { display: false } },
  },
}

const doughnutOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'right' as const, labels: { boxWidth: 12, padding: 12 } },
    tooltip: { callbacks: { label: (ctx: { label: string; formattedValue: string }) => ` ${ctx.label}: ${ctx.formattedValue}` } },
  },
  cutout: '60%',
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold">Analytics</h1>
      <p class="text-sm text-muted-foreground">
        {{ format(range.from, 'd MMM') }} – {{ format(range.to, 'd MMM yyyy') }}
        · {{ filtered.length }} of {{ ranged.length }} transactions
      </p>
    </div>

    <Card>
      <CardContent class="space-y-3 pt-4 pb-4">
        <p class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Filters</p>
        <div class="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <Select v-model="preset">
            <SelectTrigger class="w-full"><SelectValue placeholder="Range" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="thisMonth">This month</SelectItem>
              <SelectItem value="lastMonth">Last month</SelectItem>
              <SelectItem value="custom">Custom</SelectItem>
            </SelectContent>
          </Select>
          <Select v-model="type">
            <SelectTrigger class="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="expense">Expenses</SelectItem>
              <SelectItem value="income">Income</SelectItem>
            </SelectContent>
          </Select>
          <Select v-model="noteFilter">
            <SelectTrigger class="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any note</SelectItem>
              <SelectItem value="hasNote">Has a note</SelectItem>
              <SelectItem value="missingNote">Missing note</SelectItem>
            </SelectContent>
          </Select>
          <Input v-model="search" placeholder="Search" />
        </div>
        <div class="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          <Input v-model="amountMin" inputmode="decimal" placeholder="Min amount" />
          <Input v-model="amountMax" inputmode="decimal" placeholder="Max amount" />
          <Button v-if="filtersOn" variant="outline" @click="clearFilters">Clear filters</Button>
        </div>
        <div v-if="preset === 'custom'" class="grid gap-3 sm:grid-cols-2">
          <Input v-model="customFrom" type="date" />
          <Input v-model="customTo" type="date" />
        </div>
        <div v-if="categories.length" class="flex flex-wrap gap-2 pt-1">
          <p class="w-full text-xs text-muted-foreground">Filter by category:</p>
          <button v-for="name in categories" :key="name" type="button" @click="toggleCategory(name)">
            <Badge :variant="selectedCategories.includes(name) ? 'default' : 'outline'">{{ name }}</Badge>
          </button>
        </div>
      </CardContent>
    </Card>

    <div class="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
      <Card class="border-emerald-100 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40">
        <CardHeader class="pb-1"><CardTitle class="text-xs font-medium text-emerald-700 dark:text-emerald-400">Income</CardTitle></CardHeader>
        <CardContent class="text-xl font-bold text-emerald-700 dark:text-emerald-400">{{ money(income.reduce((sum, tx) => sum + tx.amount, 0)) }}</CardContent>
      </Card>
      <Card class="border-red-100 bg-red-50 dark:border-red-900 dark:bg-red-950/40">
        <CardHeader class="pb-1"><CardTitle class="text-xs font-medium text-destructive">Expenses</CardTitle></CardHeader>
        <CardContent class="text-xl font-bold text-destructive">{{ money(expenses.reduce((sum, tx) => sum + tx.amount, 0)) }}</CardContent>
      </Card>
      <Card>
        <CardHeader class="pb-1"><CardTitle class="text-xs font-medium text-muted-foreground">Food & snacks</CardTitle></CardHeader>
        <CardContent class="text-xl font-bold">{{ money(sumByCategories(expenses, FOOD_SNACKING_CATEGORIES)) }}</CardContent>
      </Card>
      <Card>
        <CardHeader class="pb-1"><CardTitle class="text-xs font-medium text-muted-foreground">Petrol & repair</CardTitle></CardHeader>
        <CardContent class="text-xl font-bold">{{ money(sumByCategories(expenses, VEHICLE_CATEGORIES)) }}</CardContent>
      </Card>
    </div>

    <div v-if="missing.missingNote || missing.uncategorizedExpense" class="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
      <span class="font-medium">Data gaps:</span>
      {{ missing.missingNote }} transactions missing notes · {{ missing.uncategorizedExpense }} without a category
    </div>

    <!-- Category & Income doughnut charts -->
    <div class="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Spending by category</CardTitle></CardHeader>
        <CardContent>
          <p v-if="!breakdown.length" class="text-sm text-muted-foreground">No expenses in this range.</p>
          <div v-else class="h-56">
            <Doughnut :data="categoryChartData" :options="doughnutOptions" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Income sources</CardTitle></CardHeader>
        <CardContent>
          <p v-if="!sources.length" class="text-sm text-muted-foreground">No income in this range.</p>
          <div v-else class="h-56">
            <Doughnut :data="incomeChartData" :options="doughnutOptions" />
          </div>
        </CardContent>
      </Card>
    </div>

    <!-- Last 6 months bar chart -->
    <Card>
      <CardHeader><CardTitle>Last 6 months</CardTitle></CardHeader>
      <CardContent>
        <div class="h-56">
          <Bar :data="trendChartData" :options="barOptions" />
        </div>
      </CardContent>
    </Card>

    <!-- This week + Notes -->
    <div class="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Spending this week</CardTitle></CardHeader>
        <CardContent>
          <div class="h-48">
            <Bar :data="weekChartData" :options="singleBarOptions" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Spending by notes</CardTitle></CardHeader>
        <CardContent class="space-y-3">
          <p v-if="!notes.length" class="text-sm text-muted-foreground">No notes in this range.</p>
          <div v-for="row in notes" :key="row.note">
            <div class="mb-1 flex justify-between gap-3 text-sm">
              <span class="truncate">{{ row.note }}</span>
              <span class="shrink-0 font-medium">{{ money(row.amount) }} · {{ row.percentage.toFixed(0) }}%</span>
            </div>
            <div class="h-1.5 rounded-full bg-muted">
              <div class="h-1.5 rounded-full bg-primary transition-all" :style="{ width: `${row.percentage}%` }" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
