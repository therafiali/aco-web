import { ref } from 'vue'
import { supabase } from '@/lib/supabase'

export type DailyTip = {
  title: string
  body: string
  day: string
  pushedAt: string | null
  popupReady: boolean
  vapidPublicKey: string
}

const SEEN_KEY = 'aco-daily-tip-seen'
const SHOWN_KEY = 'aco-daily-tip-shown'
const OPT_IN_KEY = 'aco-daily-tip-popup'

export const dailyTip = ref<DailyTip | null>(null)
export const dailyTipOpen = ref(false)
export const popupReady = ref(false)

let task: Promise<void> | null = null

export function prepareDailyTip() {
  if (task) return task
  task = run().finally(() => {
    task = null
  })
  return task
}

async function run() {
  const { data: sessionData } = await supabase.auth.getSession()
  if (!sessionData.session) return
  const { data, error } = await supabase.functions.invoke<DailyTip>('tip', {
    body: {
      action: 'today',
      timezoneOffsetMinutes: new Date().getTimezoneOffset(),
    },
  })
  if (error || !data?.body || !data.day) return
  const tip: DailyTip = {
    title: data.title || "Today's tip",
    body: data.body,
    day: data.day,
    pushedAt: data.pushedAt ?? null,
    popupReady: Boolean(data.popupReady && data.vapidPublicKey),
    vapidPublicKey: data.vapidPublicKey || '',
  }
  dailyTip.value = tip
  popupReady.value = tip.popupReady
  if (localStorage.getItem(SEEN_KEY) !== tip.day) dailyTipOpen.value = true
  if (localStorage.getItem(OPT_IN_KEY) === '1') await savePushSubscription(tip)
}

export function dismissDailyTip() {
  if (dailyTip.value) localStorage.setItem(SEEN_KEY, dailyTip.value.day)
  dailyTipOpen.value = false
}

export async function enableClosedPopup() {
  if (!dailyTip.value || !('Notification' in window)) return
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return
  localStorage.setItem(OPT_IN_KEY, '1')
  await savePushSubscription(dailyTip.value)
  await showSystemTip(dailyTip.value)
}

async function showSystemTip(tip: DailyTip) {
  if (tip.pushedAt || localStorage.getItem(SHOWN_KEY) === tip.day) return
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const notice = new Notification(tip.title, { body: tip.body, icon: '/icon-192.png' })
  notice.onclick = () => {
    window.focus()
    notice.close()
  }
  localStorage.setItem(SHOWN_KEY, tip.day)
  await supabase.functions.invoke('tip', {
    body: { action: 'markPushed', day: tip.day, timezoneOffsetMinutes: new Date().getTimezoneOffset() },
  })
  tip.pushedAt = new Date().toISOString()
}

async function savePushSubscription(tip: DailyTip) {
  if (!tip.vapidPublicKey || !('serviceWorker' in navigator)) return
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<ServiceWorkerRegistration | null>((resolve) => setTimeout(() => resolve(null), 3000)),
  ])
  if (!registration) return
  const key = urlBase64ToBytes(tip.vapidPublicKey)
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key as BufferSource,
  })
  const json = subscription.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return
  await supabase.functions.invoke('tip', {
    body: {
      action: 'subscribe',
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
      timezoneOffsetMinutes: new Date().getTimezoneOffset(),
    },
  })
}

function urlBase64ToBytes(value: string) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4)
  const raw = atob(padded)
  const bytes = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
  return bytes
}
