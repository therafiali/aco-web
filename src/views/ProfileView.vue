<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { sendPasswordReset, session, signOut } from '@/lib/auth'
import { profile, updateProfileRecord } from '@/lib/finance'
import { CURRENCIES } from '@/lib/types'

const router = useRouter()
const name = ref('')
const currency = ref('USD')
const saving = ref(false)
const resetting = ref(false)
const signOutOpen = ref(false)

watch(
  profile,
  (value) => {
    name.value = value.name
    currency.value = value.currency || 'USD'
  },
  { immediate: true },
)

async function save() {
  if (!name.value.trim()) {
    toast.error('Name required. Please enter your name.')
    return
  }
  saving.value = true
  try {
    await updateProfileRecord({
      name: name.value,
      currency: currency.value,
      email: profile.value.email,
    })
    toast.success('Profile updated.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not save your profile.')
  } finally {
    saving.value = false
  }
}

async function reset() {
  const email = session.value?.user.email
  if (!email) return
  resetting.value = true
  try {
    await sendPasswordReset(email)
    toast.success('We sent a link to reset your password.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Could not send the reset email.')
  } finally {
    resetting.value = false
  }
}

async function logout() {
  await signOut()
  await router.push('/login')
}
</script>

<template>
  <div class="mx-auto max-w-xl space-y-6">
    <div>
      <h1 class="text-2xl font-bold">Profile</h1>
      <p class="text-sm text-muted-foreground">Changes here are reflected across all your ACO devices.</p>
    </div>
    <Card>
      <CardHeader>
        <CardTitle>{{ profile.email || 'Account' }}</CardTitle>
        <CardDescription>Name and currency are used across your transactions.</CardDescription>
      </CardHeader>
      <CardContent>
        <form class="grid gap-4" @submit.prevent="save">
          <div class="grid gap-1.5">
            <Label for="name">Name</Label>
            <Input id="name" v-model="name" autocomplete="name" class="h-10" />
          </div>
          <div class="grid gap-1.5">
            <Label>Currency</Label>
            <Select v-model="currency">
              <SelectTrigger class="h-10 w-full"><SelectValue placeholder="Currency" /></SelectTrigger>
              <SelectContent>
                <SelectItem v-for="item in CURRENCIES" :key="item.code" :value="item.code">
                  {{ item.code }} · {{ item.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" class="h-10" :disabled="saving">{{ saving ? 'Saving...' : 'Save changes' }}</Button>
        </form>
      </CardContent>
    </Card>
    <Card>
      <CardHeader>
        <CardTitle>Account</CardTitle>
        <CardDescription>A reset link will be sent to your email address.</CardDescription>
      </CardHeader>
      <CardContent class="flex flex-wrap gap-2">
        <Button variant="outline" class="h-10" :disabled="resetting" @click="reset">
          {{ resetting ? 'Sending...' : 'Send reset link' }}
        </Button>
        <Button variant="destructive" class="h-10" @click="signOutOpen = true">Sign out</Button>
      </CardContent>
    </Card>
  </div>

  <ConfirmDialog
    v-model:open="signOutOpen"
    title="Sign out?"
    description="You will be returned to the login screen."
    confirm-label="Sign out"
    variant="default"
    @confirm="logout"
  />
</template>
