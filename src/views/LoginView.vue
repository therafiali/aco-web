<script setup lang="ts">
import { AlertCircle, Info } from '@lucide/vue'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorText, notice, sendPasswordReset, signIn, signUp } from '@/lib/auth'

const router = useRouter()
type AuthMode = 'login' | 'signup' | 'forgot'
const mode = ref<AuthMode>('login')
const email = ref('')
const password = ref('')
const name = ref('')
const busy = ref(false)
const message = ref<{ title: string; body: string; tone: 'info' | 'error' } | null>(null)

async function submit() {
  message.value = null

  if (mode.value === 'forgot') {
    if (!email.value.trim()) {
      message.value = { title: 'Email required', body: 'Enter the email you used to sign up.', tone: 'error' }
      return
    }
    busy.value = true
    try {
      await sendPasswordReset(email.value)
      message.value = { title: 'Check your inbox', body: 'A password reset link has been sent to your email.', tone: 'info' }
      mode.value = 'login'
      password.value = ''
    } catch (error) {
      message.value = { title: 'Reset failed', body: errorText(error, 'Could not send the reset email. Try again.'), tone: 'error' }
    } finally {
      busy.value = false
    }
    return
  }

  if (!email.value.trim() || !password.value.trim()) {
    message.value = { title: 'Required fields missing', body: 'Please enter your email and password.', tone: 'error' }
    return
  }

  busy.value = true
  try {
    if (mode.value === 'login') {
      await signIn(email.value, password.value)
      notice.value = null
      await router.replace('/')
      return
    }
    await signUp(email.value, password.value, name.value.trim())
    message.value = { title: 'Check your inbox', body: 'A confirmation link was sent. Open it to activate your account.', tone: 'info' }
    mode.value = 'login'
    password.value = ''
  } catch (error) {
    message.value = { title: 'Something went wrong', body: errorText(error, 'Please try again.'), tone: 'error' }
  } finally {
    busy.value = false
  }
}

function switchMode() {
  message.value = null
  if (mode.value === 'forgot') {
    mode.value = 'login'
  } else {
    mode.value = mode.value === 'login' ? 'signup' : 'login'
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
          <p class="mt-0.5 text-sm text-muted-foreground">
            {{ mode === 'login' ? 'Sign in to your account' : mode === 'signup' ? 'Create your account' : 'Reset your password' }}
          </p>
        </div>
      </div>

      <Card class="shadow-sm">
        <CardHeader class="pb-0 pt-5">
          <CardTitle class="text-lg">
            {{ mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Get started' : 'Forgot password?' }}
          </CardTitle>
        </CardHeader>
        <CardContent class="pt-4">
          <form class="grid gap-4" @submit.prevent="submit">
            <!-- Alert message -->
            <div
              v-if="message"
              class="flex gap-3 rounded-lg border px-3 py-3 text-sm"
              :class="message.tone === 'error'
                ? 'border-destructive/30 bg-destructive/10 text-destructive'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'"
            >
              <component :is="message.tone === 'error' ? AlertCircle : Info" class="mt-0.5 size-4 shrink-0" />
              <div>
                <p class="font-semibold">{{ message.title }}</p>
                <p class="mt-0.5 text-xs opacity-90">{{ message.body }}</p>
              </div>
            </div>

            <!-- Name (signup only) -->
            <div v-if="mode === 'signup'" class="grid gap-1.5">
              <Label for="name">Full name</Label>
              <Input id="name" v-model="name" autocomplete="name" placeholder="Your name" :disabled="busy" class="h-10" />
            </div>

            <!-- Email -->
            <div class="grid gap-1.5">
              <Label for="email">Email</Label>
              <Input id="email" v-model="email" type="email" autocomplete="email" placeholder="you@example.com" :disabled="busy" class="h-10" />
            </div>

            <!-- Password -->
            <div v-if="mode !== 'forgot'" class="grid gap-1.5">
              <div class="flex items-center justify-between">
                <Label for="password">Password</Label>
                <button
                  v-if="mode === 'login'"
                  type="button"
                  class="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  :disabled="busy"
                  @click="mode = 'forgot'"
                >
                  Forgot password?
                </button>
              </div>
              <Input
                id="password"
                v-model="password"
                type="password"
                :autocomplete="mode === 'signup' ? 'new-password' : 'current-password'"
                placeholder="••••••••"
                :disabled="busy"
                class="h-10"
              />
            </div>

            <!-- Submit -->
            <Button type="submit" class="mt-1 h-11 text-base" :disabled="busy">
              {{ busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link' }}
            </Button>

            <!-- Mode switch -->
            <div class="text-center text-sm text-muted-foreground">
              <template v-if="mode === 'login'">
                Don't have an account?
                <button type="button" class="font-medium text-foreground underline-offset-2 hover:underline" :disabled="busy" @click="switchMode">
                  Sign up
                </button>
              </template>
              <template v-else-if="mode === 'signup'">
                Already have an account?
                <button type="button" class="font-medium text-foreground underline-offset-2 hover:underline" :disabled="busy" @click="switchMode">
                  Sign in
                </button>
              </template>
              <template v-else>
                <button type="button" class="font-medium text-foreground underline-offset-2 hover:underline" :disabled="busy" @click="switchMode">
                  Back to sign in
                </button>
              </template>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
