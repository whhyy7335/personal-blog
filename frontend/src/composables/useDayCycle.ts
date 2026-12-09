import { computed, ref, watchEffect } from 'vue'

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night'

export interface TimeStopPreset {
  label: string
  clock: string
  hour: number
}

export const TIME_STOPS: TimeStopPreset[] = [
  { label: '早饭', clock: '07:30', hour: 7.5 },
  { label: '午后', clock: '14:00', hour: 14.0 },
  { label: '傍晚', clock: '18:30', hour: 18.5 },
  { label: '睡前', clock: '23:00', hour: 23.0 },
]

interface SkyStop {
  hour: number
  top: [number, number, number]
  mid: [number, number, number]
  bot: [number, number, number]
}

/* Soft painterly Morandi watercolor stops harmonious with #F3EDE2 bookpaper & #A8475A rose */
const SKY_STOPS: SkyStop[] = [
  { hour: 0, top: [26, 22, 24], mid: [44, 35, 38], bot: [62, 48, 49] },
  { hour: 4.5, top: [34, 29, 34], mid: [64, 52, 58], bot: [108, 84, 82] },
  { hour: 6.5, top: [106, 98, 114], mid: [194, 148, 146], bot: [243, 214, 192] },
  { hour: 9.0, top: [122, 152, 176], mid: [186, 206, 214], bot: [243, 237, 226] },
  { hour: 13.5, top: [112, 146, 174], mid: [180, 202, 212], bot: [243, 237, 226] },
  { hour: 16.8, top: [134, 134, 154], mid: [208, 176, 162], bot: [243, 226, 206] },
  { hour: 18.5, top: [64, 48, 66], mid: [158, 86, 100], bot: [232, 168, 132] },
  { hour: 20.3, top: [34, 28, 34], mid: [60, 46, 52], bot: [84, 62, 62] },
  { hour: 24, top: [26, 22, 24], mid: [44, 35, 38], bot: [62, 48, 49] },
]

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t)
}

function lerpRgb(c1: [number, number, number], c2: [number, number, number], t: number): string {
  return `rgb(${lerp(c1[0], c2[0], t)}, ${lerp(c1[1], c2[1], t)}, ${lerp(c1[2], c2[2], t)})`
}

function getCurrentSystemHour(): number {
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60
}

const manualHour = ref<number | null>(null)
const systemHour = ref<number>(getCurrentSystemHour())
let clockTimer: number | null = null

function ensureClockRunning() {
  if (clockTimer !== null || typeof window === 'undefined') return
  clockTimer = window.setInterval(() => {
    systemHour.value = getCurrentSystemHour()
  }, 30000)
}

export function useDayCycle() {
  ensureClockRunning()

  const isManual = computed(() => manualHour.value !== null)
  const hour = computed(() => {
    const raw = manualHour.value !== null ? manualHour.value : systemHour.value
    return ((raw % 24) + 24) % 24
  })

  const phase = computed<DayPhase>(() => {
    const h = hour.value
    if (h >= 5.5 && h < 8.0) return 'dawn'
    if (h >= 8.0 && h < 17.2) return 'day'
    if (h >= 17.2 && h < 19.6) return 'dusk'
    return 'night'
  })

  const phaseLabel = computed(() => {
    const map: Record<DayPhase, string> = {
      dawn: '晨曦微光',
      day: '晴朗白昼',
      dusk: '日落余晖',
      night: '灯火夜色',
    }
    return map[phase.value]
  })

  const isNight = computed(() => hour.value < 6 || hour.value >= 19.0)

  const skyGradient = computed(() => {
    const h = hour.value
    let left = SKY_STOPS[0]
    let right = SKY_STOPS[SKY_STOPS.length - 1]
    for (let i = 0; i < SKY_STOPS.length - 1; i++) {
      if (h >= SKY_STOPS[i].hour && h <= SKY_STOPS[i + 1].hour) {
        left = SKY_STOPS[i]
        right = SKY_STOPS[i + 1]
        break
      }
    }
    const span = right.hour - left.hour || 1
    const t = Math.max(0, Math.min(1, (h - left.hour) / span))
    return `linear-gradient(180deg, ${lerpRgb(left.top, right.top, t)} 0%, ${lerpRgb(
      left.mid,
      right.mid,
      t
    )} 54%, ${lerpRgb(left.bot, right.bot, t)} 100%)`
  })

  const sunStyle = computed(() => {
    const h = hour.value
    if (h < 5.5 || h > 18.8) {
      return { opacity: 0, left: '50%', top: '110%' }
    }
    const t = (h - 5.5) / (18.8 - 5.5)
    const x = 12 + t * 76
    const y = 84 - Math.sin(t * Math.PI) * 64
    const edgeFade = Math.min(1, Math.sin(t * Math.PI) * 2.2)
    return {
      opacity: Number((edgeFade * 0.85).toFixed(2)),
      left: `${x.toFixed(1)}%`,
      top: `${y.toFixed(1)}%`,
    }
  })

  const moonStyle = computed(() => {
    const h = hour.value
    if (h > 6.4 && h < 17.8) {
      return { opacity: 0, left: '50%', top: '110%' }
    }
    const shifted = h >= 17.8 ? h - 17.8 : h + (24 - 17.8)
    const totalNight = 24 - 17.8 + 6.4
    const t = Math.max(0, Math.min(1, shifted / totalNight))
    const x = 14 + t * 72
    const y = 82 - Math.sin(t * Math.PI) * 60
    const edgeFade = Math.min(1, Math.sin(t * Math.PI) * 2.2)
    return {
      opacity: Number((edgeFade * 0.9).toFixed(2)),
      left: `${x.toFixed(1)}%`,
      top: `${y.toFixed(1)}%`,
    }
  })

  const starOpacity = computed(() => {
    const h = hour.value
    if (h >= 20.2 || h <= 4.6) return 0.85
    if (h > 4.6 && h < 6.5) return Number((0.85 * (1 - (h - 4.6) / 1.9)).toFixed(2))
    if (h > 18.2 && h < 20.2) return Number((0.85 * ((h - 18.2) / 2.0)).toFixed(2))
    return 0
  })

  const formattedClock = computed(() => {
    const totalMinutes = Math.round(hour.value * 60) % (24 * 60)
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0')
    const mm = String(totalMinutes % 60).padStart(2, '0')
    return `${hh}:${mm}`
  })

  function setManualHour(h: number) {
    manualHour.value = Math.max(0, Math.min(23.95, h))
  }

  function followClock() {
    manualHour.value = null
    systemHour.value = getCurrentSystemHour()
  }

  function setDragging(dragging: boolean) {
    if (typeof document === 'undefined') return
    document.documentElement.classList.toggle('day-fast', dragging)
  }

  watchEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.blogTheme = isNight.value ? 'dark' : 'light'
    }
  })

  return {
    hour,
    isManual,
    phase,
    phaseLabel,
    isNight,
    skyGradient,
    sunStyle,
    moonStyle,
    starOpacity,
    formattedClock,
    setManualHour,
    followClock,
    setDragging,
  }
}
