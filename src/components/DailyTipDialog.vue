<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { dailyTip, dailyTipOpen, dismissDailyTip, enableClosedPopup, popupReady } from '@/lib/dailyTip'

const canAsk = computed(
  () => popupReady.value && typeof Notification !== 'undefined' && Notification.permission !== 'granted',
)
</script>

<template>
  <Dialog :open="dailyTipOpen" @update:open="(open) => { if (!open) dismissDailyTip() }">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Today's tip</DialogTitle>
      </DialogHeader>
      <div class="space-y-2">
        <p class="text-sm font-semibold">{{ dailyTip?.title }}</p>
        <p class="text-sm text-muted-foreground">{{ dailyTip?.body }}</p>
      </div>
      <div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button v-if="canAsk" variant="outline" @click="enableClosedPopup">
          Pop up when ACO is closed
        </Button>
        <Button @click="dismissDailyTip">Got it</Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
