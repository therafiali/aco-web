<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  icon?: Component
  title: string
  description?: string
}>()
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-3 py-12 text-center">
    <span v-if="icon" class="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <component :is="icon" class="size-6" />
    </span>
    <div class="space-y-1">
      <p class="text-sm font-semibold">{{ title }}</p>
      <p v-if="description" class="text-sm text-muted-foreground">{{ description }}</p>
    </div>
    <slot />
  </div>
</template>
