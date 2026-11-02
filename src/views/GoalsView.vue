<script setup lang="ts">
import { BadgeCheck, Bell, Plus, Target, Zap } from "@lucide/vue";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EmptyState from "@/components/EmptyState.vue";
import {
  archiveGoalRecord,
  archivePromptRecord,
  archiveReminderRecord,
  bumpGoalRecord,
  commitGoalArchive,
  commitPromptArchive,
  commitReminderArchive,
  completeReminderRecord,
  goalSummary,
  goals,
  prompts,
  reminders,
  saveGoalRecord,
  savePromptRecord,
  saveReminderRecord,
  saveTransactionRecord,
} from "@/lib/finance";
import { customCategories } from "@/lib/device-options";
import {
  goalsSection,
  openGoalDialog,
  openPromptDialog,
  openReminderDialog,
} from "@/lib/fab";
import { collectCategories } from "@/lib/money";
import { isPlannedReminderId } from "@/lib/planned";
import { transactions } from "@/lib/finance";
import {
  fireIsoFromDateInput,
  formatReminderSchedule,
  reminderDateInputValue,
  reminderKindLabel,
  sortReminders,
} from "@/lib/schedule";
import {
  EXPENSE_TAGS,
  type ExpensePrompt,
  type ExpenseTag,
  type Goal,
  type GoalPeriod,
  type GoalReminderSlot,
  type Reminder,
  type ReminderKind,
} from "@/lib/types";

const NAMAZ_SLOTS = [
  { label: "Fajr", time: "05:00" },
  { label: "Dhuhr", time: "13:00" },
  { label: "Asr", time: "16:30" },
  { label: "Maghrib", time: "18:30" },
  { label: "Isha", time: "20:00" },
];
const INTERVAL_PRESETS = [7, 14, 20, 30];

function blankSlot(): GoalReminderSlot {
  return { id: crypto.randomUUID(), label: "", time: "09:00" };
}

function applyNamaz() {
  goalSlots.value = NAMAZ_SLOTS.map((slot) => ({
    id: crypto.randomUUID(),
    label: slot.label,
    time: slot.time,
  }));
}

const tab = ref("reminders");

watch(
  tab,
  (value) => {
    if (value === "goals" || value === "reminders" || value === "prompts") {
      goalsSection.value = value;
    }
  },
  { immediate: true },
);

onMounted(() => {
  openGoalDialog.value = () => openGoal();
  openReminderDialog.value = () => openReminder();
  openPromptDialog.value = () => openPrompt();
});

onUnmounted(() => {
  openGoalDialog.value = null;
  openReminderDialog.value = null;
  openPromptDialog.value = null;
  goalsSection.value = "reminders";
});
const goalOpen = ref(false);
const reminderOpen = ref(false);
const promptOpen = ref(false);
const editingGoal = ref<Goal | null>(null);
const editingReminder = ref<Reminder | null>(null);
const editingPrompt = ref<ExpensePrompt | null>(null);

const goalTitle = ref("");
const goalEmoji = ref("💧");
const goalTarget = ref("1");
const goalPeriod = ref<GoalPeriod>("daily");
const goalReminders = ref(true);
const goalTime = ref("09:00");
const goalPerPeriod = ref("1");
const useCustomTimes = ref(false);
const goalSlots = ref<GoalReminderSlot[]>([blankSlot()]);

watch(goalPeriod, (value) => {
  if (value !== "daily") useCustomTimes.value = false;
});

const reminderTitle = ref("");
const reminderNote = ref("");
const reminderKind = ref<ReminderKind>("once");
const reminderTime = ref("09:00");
const reminderDate = ref("");
const reminderMonthDay = ref("1");
const reminderInterval = ref("20");
const reminderFireDates = ref<string[]>([]);
const reminderEnabled = ref(true);

const promptTitle = ref("");
const promptTime = ref("14:00");
const promptCategory = ref("Food");
const promptEnabled = ref(true);
const promptAmounts = ref<Record<string, string>>({});
const promptTags = ref<Record<string, ExpenseTag | undefined>>({});

const orderedReminders = computed(() =>
  sortReminders(reminders.value.filter((item) => !isPlannedReminderId(item.id))),
);
const activePrompts = computed(() =>
  prompts.value.filter((item) => item.isActive),
);
const categories = computed(() => {
  const names = new Set<string>([
    ...collectCategories(transactions.value),
    ...customCategories.value,
  ]);
  return [...names].sort((a, b) => a.localeCompare(b));
});

function openGoal(goal?: Goal) {
  editingGoal.value = goal ?? null;
  goalTitle.value = goal?.title ?? "";
  goalEmoji.value = goal?.emoji ?? "💧";
  goalTarget.value = String(goal?.targetCount ?? 1);
  goalPeriod.value = goal?.period ?? "daily";
  goalReminders.value = goal?.reminderEnabled ?? true;
  goalTime.value = goal?.reminderTime ?? "09:00";
  goalPerPeriod.value = String(goal?.remindersPerPeriod ?? 1);
  useCustomTimes.value =
    goal?.period === "daily" && (goal.reminderSlots?.length ?? 0) > 0;
  goalSlots.value = goal?.reminderSlots?.length
    ? goal.reminderSlots.map((slot) => ({ ...slot }))
    : [blankSlot()];
  goalOpen.value = true;
}

function openReminder(reminder?: Reminder) {
  editingReminder.value = reminder ?? null;
  reminderTitle.value = reminder?.title ?? "";
  reminderNote.value = reminder?.note ?? "";
  reminderKind.value = reminder?.kind ?? "once";
  reminderTime.value = reminder?.time ?? "09:00";
  reminderDate.value = reminder?.fireAt
    ? reminderDateInputValue(reminder.fireAt)
    : "";
  reminderMonthDay.value = String(reminder?.monthDay ?? new Date().getDate());
  reminderInterval.value = String(reminder?.intervalDays ?? 20);
  reminderFireDates.value =
    reminder?.kind === "multi" && reminder.fireDates?.length
      ? reminder.fireDates.map((d) => reminderDateInputValue(d))
      : [];
  reminderEnabled.value = reminder?.enabled ?? true;
  reminderOpen.value = true;
}

function addFireDate() {
  const last = reminderFireDates.value.at(-1);
  const base = last ? new Date(`${last}T12:00:00`) : new Date();
  const next = new Date(base);
  next.setDate(next.getDate() + 7);
  reminderFireDates.value = [
    ...reminderFireDates.value,
    reminderDateInputValue(next.toISOString()),
  ];
}

function removeFireDate(idx: number) {
  reminderFireDates.value = reminderFireDates.value.filter((_, i) => i !== idx);
}

function openPrompt(prompt?: ExpensePrompt) {
  editingPrompt.value = prompt ?? null;
  promptTitle.value = prompt?.title ?? "";
  promptTime.value = prompt?.time ?? "14:00";
  promptCategory.value = prompt?.category ?? "Food";
  promptEnabled.value = prompt?.enabled ?? true;
  promptOpen.value = true;
}

async function saveGoal() {
  if (!goalTitle.value.trim()) {
    toast.error("Give this goal a name.");
    return;
  }
  try {
    await saveGoalRecord({
      id: editingGoal.value?.id,
      title: goalTitle.value,
      emoji: goalEmoji.value,
      targetCount: Number(goalTarget.value) || 1,
      period: goalPeriod.value,
      reminderEnabled: goalReminders.value,
      remindersPerPeriod: Number(goalPerPeriod.value) || 1,
      reminderTime: goalTime.value,
      reminderSlots:
        goalPeriod.value === "daily" && useCustomTimes.value
          ? goalSlots.value
          : [],
    });
    goalOpen.value = false;
    toast.success("Goal saved.");
  } catch (error) {
    toast.error(
      error instanceof Error ? error.message : "Could not save the goal.",
    );
  }
}

async function saveReminder() {
  if (!reminderTitle.value.trim()) {
    toast.error("Give this reminder a name.");
    return;
  }
  const fireAt =
    reminderKind.value === "once" && reminderDate.value
      ? new Date(`${reminderDate.value}T${reminderTime.value}`).toISOString()
      : undefined;
  if (
    reminderKind.value === "once" &&
    (!fireAt || new Date(fireAt).getTime() <= Date.now())
  ) {
    toast.error("One-time reminders need a date and time that is still ahead.");
    return;
  }
  if (reminderKind.value === "multi" && reminderFireDates.value.length === 0) {
    toast.error("Add at least one date for this reminder.");
    return;
  }
  try {
    await saveReminderRecord({
      id: editingReminder.value?.id,
      title: reminderTitle.value,
      note: reminderNote.value,
      kind: reminderKind.value,
      time: reminderTime.value,
      fireAt,
      monthDay: Number(reminderMonthDay.value),
      intervalDays: Number(reminderInterval.value),
      fireDates:
        reminderKind.value === "multi"
          ? [...reminderFireDates.value]
              .map((d) => reminderDateInputValue(d))
              .sort()
              .map((d) => fireIsoFromDateInput(d, reminderTime.value))
          : undefined,
      enabled: reminderEnabled.value,
    });
    reminderOpen.value = false;
    toast.success("Reminder saved.");
  } catch (error) {
    toast.error(
      error instanceof Error ? error.message : "Could not save the reminder.",
    );
  }
}

function savePrompt() {
  if (!promptTitle.value.trim()) {
    toast.error("Give this prompt a name.");
    return;
  }
  savePromptRecord({
    id: editingPrompt.value?.id,
    title: promptTitle.value,
    time: promptTime.value,
    category: promptCategory.value,
    enabled: promptEnabled.value,
  });
  promptOpen.value = false;
}

async function logPrompt(prompt: ExpensePrompt) {
  const amount = Number(promptAmounts.value[prompt.id] ?? "");
  if (!amount) {
    toast.error("Enter an amount to log.");
    return;
  }
  try {
    const [hour, minute] = prompt.time.split(":");
    const date = new Date();
    date.setHours(Number(hour) || 0, Number(minute) || 0, 0, 0);
    await saveTransactionRecord({
      amount,
      type: "expense",
      category: prompt.category,
      note: prompt.title,
      date: date.toISOString(),
      paidWith: "cash",
      tag: promptTags.value[prompt.id],
    });
    promptAmounts.value = { ...promptAmounts.value, [prompt.id]: "" };
    promptTags.value = { ...promptTags.value, [prompt.id]: undefined };
    toast.success("Expense logged.");
  } catch (error) {
    toast.error(
      error instanceof Error ? error.message : "Could not log the expense.",
    );
  }
}

async function run(action: () => Promise<void> | void) {
  try {
    await action();
  } catch (error) {
    toast.error(
      error instanceof Error ? error.message : "Something went wrong.",
    );
  }
}

const UNDO_MS = 5000

function removeGoal(goal: Goal) {
  goals.value = goals.value.filter((g) => g.id !== goal.id)
  let resolved = false
  const timer = setTimeout(async () => {
    if (resolved) return
    resolved = true
    commitGoalArchive(goal).catch(() => {
      goals.value = [goal, ...goals.value]
      toast.error('Could not archive the goal.')
    })
  }, UNDO_MS)
  toast(`"${goal.title}" archived`, {
    duration: UNDO_MS,
    action: {
      label: 'Undo',
      onClick: () => {
        if (resolved) return
        resolved = true
        clearTimeout(timer)
        goals.value = [goal, ...goals.value]
      },
    },
  })
}

function removeReminder(reminder: Reminder) {
  reminders.value = reminders.value.filter((r) => r.id !== reminder.id)
  let resolved = false
  const timer = setTimeout(async () => {
    if (resolved) return
    resolved = true
    commitReminderArchive(reminder).catch(() => {
      reminders.value = [...reminders.value, reminder]
      toast.error('Could not remove the reminder.')
    })
  }, UNDO_MS)
  toast(`"${reminder.title}" removed`, {
    duration: UNDO_MS,
    action: {
      label: 'Undo',
      onClick: () => {
        if (resolved) return
        resolved = true
        clearTimeout(timer)
        reminders.value = [...reminders.value, reminder]
      },
    },
  })
}

function removePrompt(prompt: ExpensePrompt) {
  prompts.value = prompts.value.filter((p) => p.id !== prompt.id)
  let resolved = false
  const timer = setTimeout(() => {
    if (resolved) return
    resolved = true
    commitPromptArchive(prompt)
  }, UNDO_MS)
  toast(`"${prompt.title}" removed`, {
    duration: UNDO_MS,
    action: {
      label: 'Undo',
      onClick: () => {
        if (resolved) return
        resolved = true
        clearTimeout(timer)
        prompts.value = [...prompts.value, prompt].filter((p) => p.isActive)
      },
    },
  })
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold">Goals</h1>
        <p class="text-sm text-muted-foreground">Habits, reminders, and daily expense prompts.</p>
      </div>
      <Button
        @click="tab === 'goals' ? openGoal() : tab === 'reminders' ? openReminder() : openPrompt()"
      >
        <Plus class="size-4" />
        {{ tab === 'goals' ? 'New goal' : tab === 'reminders' ? 'New reminder' : 'New prompt' }}
      </Button>
    </div>

    <Tabs v-model="tab">
      <TabsList>
        <TabsTrigger value="goals">Goals</TabsTrigger>
        <TabsTrigger value="reminders">Reminders</TabsTrigger>
        <TabsTrigger value="prompts">Prompts</TabsTrigger>
      </TabsList>

      <TabsContent value="goals" class="space-y-4">
        <EmptyState
          v-if="!goals.length"
          :icon="Target"
          title="No active goals"
          description="Create a goal to start tracking your habits."
          ><Button size="sm" @click="openGoal()">New goal</Button></EmptyState
        >
        <div class="grid gap-3 lg:grid-cols-2">
          <Card v-for="goal in goals" :key="goal.id">
            <CardHeader class="pb-3">
              <div class="flex items-start justify-between gap-2">
                <CardTitle class="flex items-center gap-1.5 text-base">
                  {{ goal.emoji }} {{ goal.title }}
                </CardTitle>
                <BadgeCheck
                  v-if="goal.completedCount >= goal.targetCount"
                  class="size-5 shrink-0 text-emerald-600"
                />
              </div>
              <CardDescription>
                {{ goalSummary(goal.id).totalDone }} total ·
                {{ goalSummary(goal.id).thisMonthDone }} this month
              </CardDescription>
              <!-- Progress bar -->
              <div class="mt-2 space-y-1">
                <div class="flex justify-between text-xs text-muted-foreground">
                  <span
                    >{{ goal.completedCount }} / {{ goal.targetCount }} this
                    {{
                      goal.period === "daily"
                        ? "day"
                        : goal.period === "weekly"
                          ? "week"
                          : "month"
                    }}</span
                  >
                  <span
                    >{{
                      Math.min(
                        100,
                        Math.round(
                          (goal.completedCount / goal.targetCount) * 100,
                        ),
                      )
                    }}%</span
                  >
                </div>
                <div class="h-1.5 w-full rounded-full bg-muted">
                  <div
                    class="h-1.5 rounded-full bg-primary transition-all"
                    :style="{
                      width: `${Math.min(100, (goal.completedCount / goal.targetCount) * 100)}%`,
                    }"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent class="flex flex-wrap items-center gap-2">
              <!-- Count controls: − N + -->
              <div
                class="flex items-center gap-1 rounded-lg border bg-muted/40 p-1"
              >
                <Button
                  variant="ghost"
                  size="icon-sm"
                  @click="run(() => bumpGoalRecord(goal.id, -1))"
                  >−</Button
                >
                <span class="min-w-8 text-center text-sm font-bold">{{
                  goal.completedCount
                }}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  @click="run(() => bumpGoalRecord(goal.id, 1))"
                  >+</Button
                >
              </div>
              <Button variant="ghost" @click="openGoal(goal)">Edit</Button>
              <Button
                variant="ghost"
                @click="removeGoal(goal)"
                >Archive</Button
              >
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      <TabsContent value="reminders" class="space-y-4">
        <EmptyState
          v-if="!orderedReminders.length"
          :icon="Bell"
          title="No reminders"
          description="Add a reminder to stay on top of recurring tasks."
          ><Button size="sm" @click="openReminder()"
            >New reminder</Button
          ></EmptyState
        >
        <div class="grid gap-3 lg:grid-cols-2">
          <Card v-for="reminder in orderedReminders" :key="reminder.id">
            <CardHeader>
              <CardTitle>{{ reminder.title }}</CardTitle>
              <CardDescription>
                {{ reminderKindLabel(reminder.kind) }} ·
                {{ formatReminderSchedule(reminder) }}
                <span v-if="!reminder.enabled"> · Off</span>
              </CardDescription>
            </CardHeader>
            <CardContent class="flex flex-wrap gap-2">
              <Button
                v-if="reminder.kind === 'interval'"
                variant="outline"
                @click="run(() => completeReminderRecord(reminder.id))"
                >Done</Button
              >
              <Button variant="ghost" @click="openReminder(reminder)"
                >Edit</Button
              >
              <Button
                variant="ghost"
                @click="removeReminder(reminder)"
                >Delete</Button
              >
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      <TabsContent value="prompts" class="space-y-4">
        <p class="text-sm text-muted-foreground">
          Expense prompts are saved locally on this device. Logging one adds the
          expense to your account.
        </p>
        <EmptyState
          v-if="!activePrompts.length"
          :icon="Zap"
          title="No expense prompts"
          description="Prompts remind you to log recurring expenses at a set time each day."
          ><Button size="sm" @click="openPrompt()"
            >New prompt</Button
          ></EmptyState
        >
        <div class="grid gap-3 lg:grid-cols-2">
          <Card v-for="prompt in activePrompts" :key="prompt.id">
            <CardHeader>
              <CardTitle>{{ prompt.title }}</CardTitle>
              <CardDescription
                >{{ prompt.time }} · {{ prompt.category || "No category" }} ·
                {{ prompt.enabled ? "On" : "Off" }}</CardDescription
              >
            </CardHeader>
            <CardContent class="flex flex-wrap items-center gap-2">
              <Input
                v-model="promptAmounts[prompt.id]"
                class="max-w-28"
                placeholder="Amount"
              />
              <button
                v-for="item in EXPENSE_TAGS"
                :key="item.id"
                type="button"
                class="rounded-full border px-2.5 py-1 text-xs font-semibold text-muted-foreground"
                :class="promptTags[prompt.id] === item.id ? 'border-foreground bg-accent font-extrabold text-foreground' : ''"
                @click="promptTags[prompt.id] = promptTags[prompt.id] === item.id ? undefined : item.id"
              >
                {{ item.label }}
              </button>
              <Button variant="outline" @click="logPrompt(prompt)"
                >Log expense</Button
              >
              <Button variant="ghost" @click="openPrompt(prompt)">Edit</Button>
              <Button variant="ghost" @click="removePrompt(prompt)"
                >Delete</Button
              >
            </CardContent>
          </Card>
        </div>
      </TabsContent>
    </Tabs>

    <Dialog v-model:open="goalOpen">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader
          ><DialogTitle>{{
            editingGoal ? "Edit goal" : "Create goal"
          }}</DialogTitle></DialogHeader
        >
        <form class="grid gap-4" @submit.prevent="saveGoal">
          <div class="grid gap-2">
            <Label>Name</Label
            ><Input v-model="goalTitle" placeholder="Drink water" />
          </div>
          <div class="grid gap-2">
            <Label>Emoji</Label><Input v-model="goalEmoji" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="grid gap-2">
              <Label>Target</Label
              ><Input v-model="goalTarget" inputmode="numeric" />
            </div>
            <div class="grid gap-2">
              <Label>Period</Label>
              <Select v-model="goalPeriod">
                <SelectTrigger class="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div class="flex items-center justify-between">
            <Label>Reminders</Label><Switch v-model="goalReminders" />
          </div>
          <div
            v-if="goalPeriod === 'daily'"
            class="flex items-center justify-between"
          >
            <Label>Custom exact times</Label>
            <Switch v-model="useCustomTimes" />
          </div>
          <div
            v-if="goalPeriod === 'daily' && useCustomTimes"
            class="grid gap-2"
          >
            <div>
              <Button type="button" variant="outline" @click="applyNamaz">
                Namaz preset
              </Button>
              <p class="mt-1 text-xs text-muted-foreground">
                Fills in the 5 daily prayer times (Fajr, Dhuhr, Asr, Maghrib,
                Isha).
              </p>
            </div>
            <div
              v-for="slot in goalSlots"
              :key="slot.id"
              class="grid grid-cols-[1fr_8rem_auto] gap-2"
            >
              <Input v-model="slot.label" placeholder="Label" />
              <Input v-model="slot.time" type="time" />
              <Button
                type="button"
                variant="ghost"
                @click="
                  goalSlots =
                    goalSlots.length <= 1
                      ? goalSlots
                      : goalSlots.filter((item) => item.id !== slot.id)
                "
                >Remove</Button
              >
            </div>
            <Button
              type="button"
              variant="outline"
              @click="goalSlots = [...goalSlots, blankSlot()]"
              >Add time</Button
            >
          </div>
          <div v-else class="grid grid-cols-2 gap-3">
            <div class="grid gap-2">
              <Label>Time</Label><Input v-model="goalTime" type="time" />
            </div>
            <div class="grid gap-2">
              <Label>Times per period</Label
              ><Input v-model="goalPerPeriod" inputmode="numeric" />
            </div>
          </div>
          <DialogFooter><Button type="submit" class="h-10">Save goal</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="reminderOpen">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader
          ><DialogTitle>{{
            editingReminder ? "Edit reminder" : "Create reminder"
          }}</DialogTitle></DialogHeader
        >
        <form class="grid gap-4" @submit.prevent="saveReminder">
          <div class="grid gap-2">
            <Label>Name</Label
            ><Input v-model="reminderTitle" placeholder="Bike oil" />
          </div>
          <div class="grid gap-2">
            <Label>Note</Label><Input v-model="reminderNote" />
          </div>
          <div class="grid gap-2">
            <Label>Schedule</Label>
            <Select v-model="reminderKind">
              <SelectTrigger class="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="once">One time</SelectItem>
                <SelectItem value="multi">Multiple dates</SelectItem>
                <SelectItem value="monthly">Every month</SelectItem>
                <SelectItem value="interval">Every few days</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="grid gap-2">
            <Label>Time</Label><Input v-model="reminderTime" type="time" />
          </div>
          <div v-if="reminderKind === 'once'" class="grid gap-2">
            <Label>Date</Label><Input v-model="reminderDate" type="date" />
          </div>
          <div v-if="reminderKind === 'multi'" class="grid gap-2">
            <Label>Dates</Label>
            <p class="text-xs text-muted-foreground">
              Add each date separately — e.g. one per quiz or session.
            </p>
            <div
              v-for="(date, idx) in reminderFireDates"
              :key="`${idx}-${date}`"
              class="flex items-center gap-2"
            >
              <span class="w-5 shrink-0 text-center text-xs font-semibold text-muted-foreground">{{ idx + 1 }}</span>
              <Input
                :model-value="reminderDateInputValue(date)"
                type="date"
                class="flex-1"
                @update:model-value="(v) => (reminderFireDates[idx] = String(v))"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="shrink-0 px-2 text-muted-foreground"
                @click="removeFireDate(idx)"
              >
                ✕
              </Button>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              @click="addFireDate"
            >
              + Add date
            </Button>
          </div>
          <div v-if="reminderKind === 'monthly'" class="grid gap-2">
            <Label>Day of month</Label
            ><Input v-model="reminderMonthDay" inputmode="numeric" />
          </div>
          <div v-if="reminderKind === 'interval'" class="grid gap-2">
            <Label>Every how many days</Label>
            <div class="flex flex-wrap gap-2">
              <Button
                v-for="days in INTERVAL_PRESETS"
                :key="days"
                type="button"
                size="sm"
                :variant="
                  reminderInterval === String(days) ? 'default' : 'outline'
                "
                @click="reminderInterval = String(days)"
              >
                {{ days }}d
              </Button>
            </div>
            <Input v-model="reminderInterval" inputmode="numeric" />
          </div>
          <div class="flex items-center justify-between">
            <Label>Enabled</Label><Switch v-model="reminderEnabled" />
          </div>
          <DialogFooter><Button type="submit" class="h-10">Save reminder</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="promptOpen">
      <DialogContent>
        <DialogHeader
          ><DialogTitle>{{
            editingPrompt ? "Edit prompt" : "Create expense prompt"
          }}</DialogTitle></DialogHeader
        >
        <form class="grid gap-4" @submit.prevent="savePrompt">
          <div class="grid gap-2">
            <Label>Name</Label
            ><Input v-model="promptTitle" placeholder="Lunch" />
          </div>
          <div class="grid gap-2">
            <Label>Time</Label><Input v-model="promptTime" type="time" />
          </div>
          <div class="grid gap-2">
            <Label>Category</Label>
            <Select v-model="promptCategory">
              <SelectTrigger class="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="item in categories"
                  :key="item"
                  :value="item"
                  >{{ item }}</SelectItem
                >
              </SelectContent>
            </Select>
          </div>
          <div class="flex items-center justify-between">
            <Label>Enabled</Label><Switch v-model="promptEnabled" />
          </div>
          <DialogFooter><Button type="submit" class="h-10">Save prompt</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>
