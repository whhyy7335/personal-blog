<template>
  <div class="stationery-note">
    <span class="pushpin" aria-hidden="true" />

    <div class="note-head">
      <span class="pulse-dot" :class="`state-${status.state}`" />
      <span class="note-label">{{ status.label || '正在写字' }}</span>
      <span v-if="status.app_name" class="note-app">{{ status.app_name }}</span>
    </div>

    <p v-if="status.note" class="note-hand-text">{{ status.note }}</p>

    <div class="note-footer">
      <span class="note-sign">— 此刻近况</span>
      <span v-if="status.updated_at" class="note-time">
        {{ formatDateTime(status.updated_at, 'MM-DD HH:mm') }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BloggerStatus } from '@/api/mediaAndSetting'
import { formatDateTime } from '@/utils/format'

defineProps<{ status: BloggerStatus }>()
</script>

<style scoped>
.stationery-note {
  position: relative;
  padding: 18px 20px 14px;
  border-radius: 12px;
  background: var(--card-glass);
  backdrop-filter: blur(16px);
  color: var(--ink);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-paper);
  min-width: 260px;
  max-width: 330px;
  transform: rotate(1deg);
  transition: transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.36s ease;
}

.stationery-note:hover {
  transform: rotate(0deg) translateY(-3px);
  box-shadow: var(--shadow-lift);
}

.pushpin {
  position: absolute;
  top: -5px;
  left: 50%;
  width: 11px;
  height: 11px;
  margin-left: -5.5px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #e58d9c 0%, var(--rose-deep) 85%);
  box-shadow: 0 3px 6px rgba(60, 40, 25, 0.3);
}

.note-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.pulse-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #4d8b55;
  position: relative;
  flex-shrink: 0;
}

.pulse-dot::after {
  content: '';
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  border: 2px solid currentColor;
  opacity: 0.42;
  animation: pulse-ring 2.2s ease-out infinite;
}

.state-online {
  background: #4d8b55;
  color: #4d8b55;
}

.state-coding {
  background: var(--rose);
  color: var(--rose);
}

.state-music {
  background: #8b5c96;
  color: #8b5c96;
}

.state-gaming {
  background: #c85a53;
  color: #c85a53;
}

.state-sleeping {
  background: var(--pencil);
  color: var(--pencil);
}

.state-away {
  background: #c2883a;
  color: #c2883a;
}

@keyframes pulse-ring {
  0% {
    transform: scale(0.8);
    opacity: 0.65;
  }
  100% {
    transform: scale(1.7);
    opacity: 0;
  }
}

.note-label {
  font-family: var(--serif);
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.note-app {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--rose-tint);
  color: var(--rose-deep);
}

.note-hand-text {
  margin: 10px 0 8px;
  font-family: var(--hand);
  font-size: 14px;
  line-height: 1.65;
  color: var(--ink-soft);
}

.note-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 8px;
  border-top: 1px dashed var(--line);
  font-size: 12px;
  color: var(--pencil);
}

.note-sign {
  font-family: var(--hand);
}
</style>
