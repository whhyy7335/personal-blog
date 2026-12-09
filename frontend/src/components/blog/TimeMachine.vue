<template>
  <div class="tm-wrap">
    <button
      class="tm-trigger"
      :class="{ active: isManual || open }"
      title="时间机器：拖动查看 24 小时昼夜光影"
      @click="open = !open"
    >
      <el-icon><Clock /></el-icon>
      <span class="tm-clock">{{ formattedClock }}</span>
    </button>

    <transition name="tm-pop">
      <div v-if="open" class="tm-panel">
        <div class="tm-panel-head">
          <div>
            <div class="tm-title">时间机器 · 昼夜手账</div>
            <div class="tm-sub">{{ phaseLabel }}（{{ formattedClock }}）</div>
          </div>
          <button v-if="isManual" class="tm-reset-btn" @click="handleReset">回到现在</button>
        </div>

        <div class="tm-slider-wrap">
          <input
            type="range"
            min="0"
            max="23.95"
            step="0.1"
            :value="hour"
            class="tm-ribbon-slider"
            @mousedown="setDragging(true)"
            @touchstart.passive="setDragging(true)"
            @mouseup="setDragging(false)"
            @touchend="setDragging(false)"
            @change="setDragging(false)"
            @input="onScrub"
          />
          <div class="tm-marks">
            <span>00:00</span>
            <span>06:00 日出</span>
            <span>12:00</span>
            <span>18:00 日落</span>
            <span>24:00</span>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useDayCycle } from '@/composables/useDayCycle'

const { hour, isManual, phaseLabel, formattedClock, setManualHour, followClock, setDragging } =
  useDayCycle()

const open = ref(false)

function onScrub(event: Event) {
  const val = Number((event.target as HTMLInputElement).value)
  setManualHour(val)
}

function handleReset() {
  setDragging(false)
  followClock()
}

function handleEsc(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) {
    open.value = false
    setDragging(false)
  }
}

onMounted(() => window.addEventListener('keydown', handleEsc))
onUnmounted(() => {
  window.removeEventListener('keydown', handleEsc)
  setDragging(false)
})
</script>

<style scoped>
.tm-wrap {
  position: relative;
}

.tm-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card-glass);
  color: var(--ink-soft);
  font-family: var(--latin);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.22s ease, color 0.22s ease, transform 0.2s ease;
}

.tm-trigger:hover,
.tm-trigger.active {
  border-color: var(--rose);
  color: var(--rose-deep);
  transform: translateY(-1px);
}

.tm-panel {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  width: 316px;
  padding: 16px 18px;
  border-radius: 14px;
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-lift);
  z-index: 60;
}

.tm-panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}

.tm-title {
  font-family: var(--serif);
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.tm-sub {
  font-family: var(--hand);
  font-size: 12px;
  color: var(--ink-soft);
  margin-top: 2px;
}

.tm-reset-btn {
  border: none;
  padding: 4px 11px;
  border-radius: 999px;
  font-family: var(--serif);
  font-size: 12px;
  cursor: pointer;
  background: var(--rose-soft);
  color: var(--rose-deep);
  transition: filter 0.2s ease;
}

.tm-reset-btn:hover {
  filter: brightness(0.95);
}

.tm-ribbon-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 10px;
  border-radius: 999px;
  outline: none;
  cursor: pointer;
  background: linear-gradient(
    90deg,
    #221c19 0%,
    #40343a 20%,
    #d4927a 28%,
    #95b8cc 50%,
    #c66e72 75%,
    #3d2e38 86%,
    #221c19 100%
  );
}

.tm-ribbon-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fbf8f1;
  border: 2.5px solid var(--rose);
  box-shadow: 0 2px 8px rgba(42, 35, 32, 0.28);
  transition: transform 0.15s ease;
}

.tm-ribbon-slider::-webkit-slider-thumb:hover {
  transform: scale(1.15);
}

.tm-marks {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--pencil);
  margin-top: 6px;
}

.tm-pop-enter-active,
.tm-pop-leave-active {
  transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.tm-pop-enter-from,
.tm-pop-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
}
</style>
