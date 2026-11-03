<script setup lang="ts">
import {
  addMonths,
  format,
  isToday,
  isYesterday,
  parseISO,
  startOfMonth,
  subMonths,
} from "date-fns";
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { toast } from "vue-sonner";
import BalanceCheckDialog from "@/components/BalanceCheckDialog.vue";
import ConfirmDialog from "@/components/ConfirmDialog.vue";
import TransactionDialog from "@/components/TransactionDialog.vue";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  forgetPaidWith,
  isCarrySkipped,
  lastCheckPromptMonth,
  reconciliationFor,
  setLastCheckPromptMonth,
  skipCarry,
} from "@/lib/device-options";
import { deleteTransaction } from "@/lib/api";
import {
  financeLoading,
  plannedExpenses,
  profile,
  removePlannedExpenseRecord,
  saveTransactionRecord,
  transactions,
} from "@/lib/finance";
import {
  dayKey,
  formatMoney,
  inMonth,
  matchesSearch,
  resolvePaidWith,
  summarize,
} from "@/lib/money";
import { plannedForView, type PlannedExpense } from "@/lib/planned";
import { expenseTagLabel, type PaidWith, type Transaction } from "@/lib/types";

const current = ref(startOfMonth(new Date()));
const search = ref("");
const paidFilter = ref<"all" | PaidWith>("all");
const fromDate = ref("");
const toDate = ref("");
const dialogOpen = ref(false);
const editing = ref<Transaction | null>(null);
const editingPlanned = ref<PlannedExpense | null>(null);
const upcomingForm = ref(false);
const comingOpen = ref(false);
const recording = ref<PlannedExpense | null>(null);
const recordOpen = ref(false);
const checkOpen = ref(false);
const checkMonth = ref(startOfMonth(new Date()));
const promptedCheck = ref(false);

const monthRows = computed(() =>
  inMonth(transactions.value, current.value)
    .filter((tx) => {
      if (paidFilter.value !== "all") {
        if (tx.type !== "expense" || resolvePaidWith(tx) !== paidFilter.value)
          return false;
      }
      const key = dayKey(tx.date);
      if (fromDate.value && key < fromDate.value) return false;
      if (toDate.value && key > toDate.value) return false;
      return matchesSearch(tx, search.value);
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
);
const summary = computed(() =>
  summarize(inMonth(transactions.value, current.value)),
);
const matched = computed(() =>
  reconciliationFor(format(current.value, "yyyy_MM")),
);
const filtersOn = computed(
  () =>
    paidFilter.value !== "all" ||
    !!fromDate.value ||
    !!toDate.value ||
    !!search.value.trim(),
);
const groups = computed(() => {
  const map = new Map<string, Transaction[]>();
  for (const tx of monthRows.value) {
    const key = dayKey(tx.date);
    const list = map.get(key);
    if (list) list.push(tx);
    else map.set(key, [tx]);
  }
  return [...map.entries()];
});

const carry = computed(() => {
  const previous = subMonths(current.value, 1);
  const previousSummary = summarize(inMonth(transactions.value, previous));
  const label = format(previous, "MMMM yyyy");
  const targetKey = format(current.value, "yyyy_MM");
  const already = inMonth(transactions.value, current.value).some((tx) =>
    tx.note?.startsWith("Balance from "),
  );
  return {
    show: !already && !isCarrySkipped(targetKey) && previousSummary.balance > 0,
    amount: previousSummary.balance,
    label,
    targetKey,
  };
});

const carryNext = computed(() => {
  const next = addMonths(current.value, 1);
  const targetKey = format(next, "yyyy_MM");
  const already = inMonth(transactions.value, next).some((tx) =>
    tx.note?.startsWith("Balance from "),
  );
  return {
    show: !already && !isCarrySkipped(targetKey) && summary.value.balance > 0,
    amount: summary.value.balance,
    label: format(current.value, "MMMM yyyy"),
    target: next,
    targetKey,
  };
});

function money(amount: number) {
  return formatMoney(amount, profile.value.currency || "USD");
}

function dayLabel(key: string) {
  const date = parseISO(key);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "EEEE, d MMM");
}

const defaultDate = computed(() => {
  const now = new Date();
  if (format(now, "yyyy-MM") === format(current.value, "yyyy-MM"))
    return format(now, "yyyy-MM-dd");
  return format(current.value, "yyyy-MM-dd");
});

const upcoming = computed(() => plannedForView(plannedExpenses.value));
const upcomingTotal = computed(() =>
  upcoming.value.reduce((sum, item) => sum + item.amount, 0),
);

function openNew() {
  editing.value = null;
  editingPlanned.value = null;
  upcomingForm.value = false;
  dialogOpen.value = true;
}

function openEdit(tx: Transaction) {
  editingPlanned.value = null;
  upcomingForm.value = false;
  editing.value = tx;
  dialogOpen.value = true;
}

function openPlanned(item: PlannedExpense) {
  editing.value = null;
  upcomingForm.value = true;
  editingPlanned.value = item;
  dialogOpen.value = true;
}

function openComingUp() {
  editing.value = null;
  editingPlanned.value = null;
  upcomingForm.value = true;
  dialogOpen.value = true;
}

function askRecord(item: PlannedExpense) {
  recording.value = item;
  recordOpen.value = true;
}

async function confirmRecord() {
  const item = recording.value;
  recording.value = null;
  if (!item) return;
  try {
    await saveTransactionRecord({
      amount: item.amount,
      type: "expense",
      category: item.category,
      note: item.note,
      date: new Date().toISOString(),
      paidWith: "cash",
    });
    await removePlannedExpenseRecord(item.id);
    toast.success("Expense recorded.");
  } catch (error) {
    toast.error(
      error instanceof Error ? error.message : "Could not record this expense.",
    );
  }
}

function remove(tx: Transaction) {
  const backup = tx;
  transactions.value = transactions.value.filter((t) => t.id !== backup.id);

  let resolved = false;
  const UNDO_MS = 5000;
  const timer = setTimeout(async () => {
    if (resolved) return;
    resolved = true;
    try {
      await deleteTransaction(backup.id);
      forgetPaidWith(backup.id);
    } catch {
      transactions.value = [backup, ...transactions.value].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      );
      toast.error("Could not complete the removal.");
    }
  }, UNDO_MS);

  toast("Transaction removed", {
    duration: UNDO_MS,
    action: {
      label: "Undo",
      onClick: () => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timer);
        transactions.value = [backup, ...transactions.value].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        );
      },
    },
  });
}

async function carryForward(target: Date, sourceLabel: string, amount: number) {
  try {
    await saveTransactionRecord({
      type: "income",
      amount,
      note: `Balance from ${sourceLabel}`,
      date: startOfMonth(target).toISOString(),
    });
    toast.success("Opening balance added.");
  } catch (error) {
    toast.error(
      error instanceof Error ? error.message : "Could not carry the balance.",
    );
  }
}

function detailLine(tx: Transaction) {
  const paid =
    tx.type === "expense"
      ? resolvePaidWith(tx) === "online"
        ? "Online"
        : "Cash"
      : "Income";
  const category =
    tx.category || (tx.type === "income" ? "Income" : "Uncategorized");
  return [paid, category, expenseTagLabel(tx.tag)].filter(Boolean).join(" · ");
}

function clearFilters() {
  paidFilter.value = "all";
  fromDate.value = "";
  toDate.value = "";
  search.value = "";
}

function openCheck(month: Date) {
  checkMonth.value = startOfMonth(month);
  checkOpen.value = true;
}

watch(financeLoading, (loading, wasLoading) => {
  if (loading || !wasLoading || promptedCheck.value) return;
  promptedCheck.value = true;
  const now = new Date();
  const thisKey = format(now, "yyyy_MM");
  if (lastCheckPromptMonth() === thisKey) return;
  const previous = subMonths(startOfMonth(now), 1);
  if (reconciliationFor(format(previous, "yyyy_MM"))) return;
  if (summarize(inMonth(transactions.value, previous)).totalExpenses <= 0)
    return;
  setLastCheckPromptMonth(thisKey);
  openCheck(previous);
});
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold">Home</h1>
        <p class="text-sm text-muted-foreground">
          Track your income, expenses, and monthly balance.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <div class="flex items-center rounded-lg border bg-muted/40">
          <Button
            variant="ghost"
            size="icon"
            class="rounded-r-none"
            @click="current = subMonths(current, 1)"
          >
            <ChevronLeft />
          </Button>
          <p class="min-w-28 px-1 text-center text-sm font-medium">
            {{ format(current, "MMMM yyyy") }}
          </p>
          <Button
            variant="ghost"
            size="icon"
            class="rounded-l-none"
            @click="current = addMonths(current, 1)"
          >
            <ChevronRight />
          </Button>
        </div>
        <Button class="h-9 gap-2 px-4" @click="openNew">
          <Plus class="size-4" />
          Add
        </Button>
      </div>
    </div>

    <Card v-if="!profile.name" class="print:hidden">
      <CardContent
        class="flex flex-wrap items-center justify-between gap-3 pt-6"
      >
        <p class="text-sm">
          Add your name and preferred currency to personalize your experience.
        </p>
        <Button as-child variant="outline"
          ><RouterLink to="/profile">Open profile</RouterLink></Button
        >
      </CardContent>
    </Card>

    <div v-if="financeLoading" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <Skeleton v-for="item in 5" :key="item" class="h-24" />
    </div>
    <div v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <!-- Income -->
      <Card
        class="border-emerald-100 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40"
      >
        <CardHeader class="pb-1">
          <CardTitle
            class="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
          >
            <TrendingUp class="size-3.5" /> Income
          </CardTitle>
        </CardHeader>
        <CardContent
          class="text-xl font-bold text-emerald-700 dark:text-emerald-400"
          >{{ money(summary.totalIncome) }}</CardContent
        >
      </Card>
      <!-- Expenses -->
      <Card
        class="border-red-100 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
      >
        <CardHeader class="pb-1">
          <CardTitle
            class="flex items-center gap-1.5 text-xs font-medium text-destructive"
          >
            <TrendingDown class="size-3.5" /> Expenses
          </CardTitle>
        </CardHeader>
        <CardContent class="text-xl font-bold text-destructive">{{
          money(summary.totalExpenses)
        }}</CardContent>
      </Card>
      <!-- Cash -->
      <Card>
        <CardHeader class="pb-1">
          <CardTitle
            class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
          >
            <Banknote class="size-3.5" /> Cash Expenses
          </CardTitle>
        </CardHeader>
        <CardContent class="text-xl font-bold">{{
          money(summary.cashExpenses)
        }}</CardContent>
      </Card>
      <!-- Online -->
      <Card>
        <CardHeader class="pb-1">
          <CardTitle
            class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
          >
            <Smartphone class="size-3.5" /> Online Expenses
          </CardTitle>
        </CardHeader>
        <CardContent class="text-xl font-bold">{{
          money(summary.onlineExpenses)
        }}</CardContent>
      </Card>
      <!-- Balance -->
      <Card
        :class="
          summary.balance < 0
            ? 'border-red-100 bg-red-50 dark:border-red-900 dark:bg-red-950/40'
            : 'border-emerald-100 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'
        "
      >
        <CardHeader class="pb-1">
          <CardTitle
            class="flex items-center gap-1.5 text-xs font-medium"
            :class="
              summary.balance < 0
                ? 'text-destructive'
                : 'text-emerald-700 dark:text-emerald-400'
            "
          >
            <Wallet class="size-3.5" /> Wallet Balance
          </CardTitle>
        </CardHeader>
        <CardContent
          class="text-xl font-bold"
          :class="
            summary.balance < 0
              ? 'text-destructive'
              : 'text-emerald-700 dark:text-emerald-400'
          "
        >
          {{ money(summary.balance) }}
        </CardContent>
      </Card>
    </div>

    <!-- Balance reconciliation bar -->
    <div class="flex flex-wrap items-center gap-3 print:hidden">
      <p v-if="matched" class="text-sm font-medium text-muted-foreground">
        ✓ Reconciled: {{ money(matched.actualBalance) }}
      </p>
      <Button variant="outline" class="h-9 gap-2" @click="openCheck(current)"
        >Check balance</Button
      >
    </div>

    <!-- Carry forward from previous month -->
    <div
      v-if="carry.show"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-800 dark:bg-emerald-950/30"
    >
      <p class="text-sm font-medium text-emerald-800 dark:text-emerald-300">
        You had <span class="font-bold">{{ money(carry.amount) }}</span> left in
        {{ carry.label }}. Carry it into this month?
      </p>
      <div class="flex gap-2">
        <Button variant="outline" size="sm" @click="skipCarry(carry.targetKey)"
          >Start fresh</Button
        >
        <Button
          size="sm"
          @click="carryForward(current, carry.label, carry.amount)"
          >Carry forward</Button
        >
      </div>
    </div>

    <Button
      variant="outline"
      class="h-12 w-full justify-between px-4"
      @click="comingOpen = true"
    >
      <span class="font-semibold">Coming up</span>
      <span class="flex items-center gap-2">
        <span class="font-bold">{{ money(upcomingTotal) }}</span>
        <ChevronRight class="size-4 text-muted-foreground" />
      </span>
    </Button>

    <Dialog v-model:open="comingOpen">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Coming up</DialogTitle>
        </DialogHeader>
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-2xl font-bold">{{ money(upcomingTotal) }}</p>
            <p class="mt-1 text-sm text-muted-foreground">
              Stays off your balance.
            </p>
          </div>
          <Button variant="outline" size="sm" @click="openComingUp">Add</Button>
        </div>
        <p v-if="!upcoming.length" class="text-sm text-muted-foreground">
          Nothing here yet.
        </p>
        <div v-else class="divide-y">
          <div
            v-for="item in upcoming"
            :key="item.id"
            class="flex flex-wrap items-center gap-3 py-3"
          >
            <button
              type="button"
              class="min-w-0 flex-1 text-left"
              @click="openPlanned(item)"
            >
              <p class="truncate font-medium">
                {{ item.note || item.category }}
              </p>
              <p
                v-if="item.note && item.category"
                class="text-xs text-muted-foreground"
              >
                {{ item.category }}
              </p>
            </button>
            <p class="font-semibold text-amber-700 dark:text-amber-300">
              {{ money(item.amount) }}
            </p>
            <Button size="sm" variant="outline" @click="askRecord(item)"
              >Record expense</Button
            >
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <!-- Carry forward to next month -->
    <div
      v-if="carryNext.show"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-800 dark:bg-emerald-950/30"
    >
      <p class="text-sm font-medium text-emerald-800 dark:text-emerald-300">
        Move <span class="font-bold">{{ money(carryNext.amount) }}</span> to
        {{ format(carryNext.target, "MMMM yyyy") }}?
      </p>
      <div class="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          @click="skipCarry(carryNext.targetKey)"
          >No thanks</Button
        >
        <Button
          size="sm"
          @click="
            carryForward(carryNext.target, carryNext.label, carryNext.amount)
          "
          >Carry forward</Button
        >
      </div>
    </div>

    <Card class="print:hidden">
      <CardContent class="pt-4 pb-4">
        <div class="flex flex-wrap items-center gap-2">
          <div
            class="flex items-center gap-1 rounded-lg border bg-muted/40 p-1"
          >
            <Button
              size="sm"
              :variant="paidFilter === 'all' ? 'default' : 'ghost'"
              class="h-7"
              @click="paidFilter = 'all'"
              >All</Button
            >
            <Button
              size="sm"
              :variant="paidFilter === 'cash' ? 'default' : 'ghost'"
              class="h-7"
              @click="paidFilter = 'cash'"
              >Cash</Button
            >
            <Button
              size="sm"
              :variant="paidFilter === 'online' ? 'default' : 'ghost'"
              class="h-7"
              @click="paidFilter = 'online'"
              >Online</Button
            >
          </div>
          <Input
            v-model="fromDate"
            class="w-36"
            type="date"
            aria-label="From date"
          />
          <Input
            v-model="toDate"
            class="w-36"
            type="date"
            aria-label="To date"
          />
          <div class="ml-auto flex items-center gap-2">
            <Button
              v-if="filtersOn"
              size="sm"
              variant="ghost"
              @click="clearFilters"
              >Clear filters</Button
            >
          </div>
        </div>
        <div class="mt-3">
          <Input
            v-model="search"
            placeholder="Search notes, categories, amounts..."
          />
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardContent class="pt-6">
        <p v-if="!monthRows.length" class="text-sm text-muted-foreground">
          No transactions for this month.
        </p>
        <Table v-else>
          <TableHeader>
            <TableRow>
              <TableHead>Details</TableHead>
              <TableHead>Type</TableHead>
              <TableHead class="text-right">Amount</TableHead>
              <TableHead class="w-20"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-for="[day, items] in groups" :key="day">
              <!-- Day group header row -->
              <TableRow class="hover:bg-transparent">
                <TableCell
                  colspan="4"
                  class="bg-muted/40 py-1.5 pl-4 text-xs font-semibold text-muted-foreground"
                >
                  {{ dayLabel(day) }}
                </TableCell>
              </TableRow>
              <!-- Transaction rows -->
              <TableRow v-for="tx in items" :key="tx.id">
                <TableCell>
                  <p class="font-medium">
                    {{ tx.note || tx.category || "Untitled" }}
                  </p>
                  <p class="text-xs text-muted-foreground">
                    {{ detailLine(tx) }}
                  </p>
                </TableCell>
                <TableCell>
                  <Badge
                    :variant="tx.type === 'income' ? 'secondary' : 'outline'"
                    >{{ tx.type }}</Badge
                  >
                </TableCell>
                <TableCell
                  class="text-right font-semibold"
                  :class="
                    tx.type === 'income'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : ''
                  "
                >
                  {{ tx.type === "income" ? "+" : "-" }}{{ money(tx.amount) }}
                </TableCell>
                <TableCell>
                  <div class="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Edit transaction"
                      @click="openEdit(tx)"
                      ><Pencil
                    /></Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Delete transaction"
                      @click="remove(tx)"
                      ><Trash2
                    /></Button>
                  </div>
                </TableCell>
              </TableRow>
            </template>
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <TransactionDialog
      v-model:open="dialogOpen"
      :transaction="editing"
      :planned="editingPlanned"
      :upcoming-only="upcomingForm"
      :default-date="defaultDate"
    />
    <ConfirmDialog
      v-model:open="recordOpen"
      title="Record expense?"
      description="This amount will count in your balance."
      confirm-label="Record expense"
      variant="default"
      @confirm="confirmRecord"
    />
    <BalanceCheckDialog v-model:open="checkOpen" :month="checkMonth" />
  </div>
</template>
