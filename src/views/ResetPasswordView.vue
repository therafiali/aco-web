<script setup lang="ts">
import { AlertCircle, CheckCircle } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authReady, errorText, notice, recoveryActive, session, updatePassword } from '@/lib/auth'

const router = useRouter()
const password = ref('')
const confirm = ref('')
const saving = ref(false)
const linkError = ref<string | null>(null)
const localNotice = ref<{ title: string; body: string; tone: 'info' | 'error' } | null>(null)

const canUpdate = computed(() => authReady.value && (!!session.value || recoveryActive.value))

onMounted(() => {
  const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
  const query = window.location.search.startsWith('?') ? window.location.search.slice(1) : ''
  const hashParams = new URLSearchParams(hash)
  const params =
    hashParams.get('error_description') || hashParams.get('access_token') || hashParams.get('code')
      ? hashParams
      : new URLSearchParams(query)
  const description = params.get('error_description')
  linkError.value = description ? description.replace(/\+/g, ' ') : null
})

async function handleUpdate() {
  if (password.value.length < 6) {
    localNotice.value = { title: 'Password too short', body: 'Use at least 6 characters.', tone: 'error' }
    return
  }
  if (password.value !== confirm.value) {
    localNotice.value = { title: 'Passwords do not match', body: 'Type the same password in both fields.', tone: 'error' }
    return
  }
  saving.value = true
  localNotice.value = null
  try {
    await updatePassword(password.value)
    recoveryActive.value = false
    notice.value = {
      title: 'Password updated',
      body: 'You are signed in with your new password.',
      tone: 'info',
    }
    await router.replace('/')
  } catch (error) {
    localNotice.value = {
      title: 'Could not update password',
      body: errorText(error, 'Try requesting a new reset email.'),
      tone: 'error',
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
    <div class="w-full max-w-sm">
      <!-- Brand -->
      <div class="mb-8 flex flex-col items-center gap-3">
        <img src="/icon.png" alt="ACO" class="size-14 rounded-2xl shadow-sm" />
        <div class="text-center">
          <p class="text-2xl font-bold tracking-[0.15em] text-primary">ACO</p>
          <p class="mt-0.5 text-sm text-muted-foreground">Set a new password for your account</p>
        </div>
      </div>

      <Card class="shadow-sm">
        <CardHeader class="pb-0 pt-5">
          <CardTitle class="text-lg">Choose a new password</CardTitle>
        </CardHeader>
        <CardContent class="pt-4">
          <!-- Loading -->
          <p v-if="!authReady" class="py-4 text-center text-sm text-muted-foreground">Verifying your reset link...</p>

          <!-- Invalid / expired link -->
          <div v-else-if="!canUpdate" class="grid gap-4">
            <div class="flex gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-3 text-sm text-destructive">
              <AlertCircle class="mt-0.5 size-4 shrink-0" />
              <div>
                <p class="font-semibold">Link expired or invalid</p>
                <p class="mt-0.5 text-xs opacity-90">{{ linkError || 'This reset link is missing or has expired. Request a new one.' }}</p>
              </div>
            </div>
            <Button class="h-11" @click="router.replace('/login')">Back to sign in</Button>
          </div>

          <!-- Update form -->
          <form v-else class="grid gap-4" @submit.prevent="handleUpdate">
            <!-- Alert -->
            <div
              v-if="localNotice"
              class="flex gap-3 rounded-lg border px-3 py-3 text-sm"
              :class="localNotice.tone === 'error'
                ? 'border-destructive/30 bg-destructive/10 text-destructive'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'"
            >
              <component :is="localNotice.tone === 'error' ? AlertCircle : CheckCircle" class="mt-0.5 size-4 shrink-0" />
              <div>
                <p class="font-semibold">{{ localNotice.title }}</p>
                <p class="mt-0.5 text-xs opacity-90">{{ localNotice.body }}</p>
              </div>
            </div>

            <div class="grid gap-1.5">
              <Label for="password">New password</Label>
              <Input id="password" v-model="password" type="password" autocomplete="new-password" placeholder="••••••••" :disabled="saving" class="h-10" />
            </div>
            <div class="grid gap-1.5">
              <Label for="confirm">Confirm password</Label>
              <Input id="confirm" v-model="confirm" type="password" autocomplete="new-password" placeholder="••••••••" :disabled="saving" class="h-10" />
            </div>
            <Button type="submit" class="h-11 text-base" :disabled="saving">
              {{ saving ? 'Updating...' : 'Update password' }}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
