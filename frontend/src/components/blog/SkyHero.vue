<template>
  <section class="sky-hero">
    <!-- Illustrated Day & Night Watercolor Scene Layers (cross-faded) -->
    <div class="hero-scene" aria-hidden="true">
      <img
        :src="`${baseUrl}art/hero-day.jpg`"
        alt=""
        class="scene-layer sky-transition"
        :style="{ opacity: dayLayerOpacity, filter: dayWashFilter }"
      />
      <img
        :src="`${baseUrl}art/hero-night.jpg`"
        alt=""
        class="scene-layer sky-transition"
        :style="{ opacity: nightLayerOpacity }"
      />
      <div class="scene-tint sky-transition" :style="{ background: phaseTintOverlay }" />
    </div>

    <!-- Left-side Editorial Scrim & Bottom Bookpaper Dissolve -->
    <div class="hero-scrim sky-transition" aria-hidden="true" />
    <div class="hero-fade sky-transition" aria-hidden="true" />

    <div class="sky-hero-inner">
      <p class="hero-dateline">
        <span>{{ phaseLabel }}</span>
        <i class="dot" aria-hidden="true" />
        <span class="live-clock">
          <i class="live-dot" aria-hidden="true" />
          <span>{{ formattedClock }}</span>
        </span>
        <span v-if="isManual" class="manual-tag">时间漫游中</span>
      </p>

      <slot />

      <!-- Social Links Pill Bar (GitHub / X / Reddit) -->
      <nav class="socialbar" aria-label="博主社交链接">
        <a
          :href="githubUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="social-stop"
        >
          <svg viewBox="0 0 24 24" class="social-ico" fill="currentColor" aria-hidden="true">
            <path
              d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
            />
          </svg>
          <span>GitHub</span>
          <span class="social-handle">@whhyy7335</span>
        </a>

        <a
          :href="twitterUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="social-stop"
        >
          <svg viewBox="0 0 24 24" class="social-ico" fill="currentColor" aria-hidden="true">
            <path
              d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
            />
          </svg>
          <span>X</span>
          <span class="social-handle">@whhyy709</span>
        </a>

        <a
          :href="redditUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="social-stop"
        >
          <svg viewBox="0 0 24 24" class="social-ico" fill="currentColor" aria-hidden="true">
            <path
              d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5.8 11.33c.02.16.03.32.03.48 0 2.46-2.86 4.46-6.38 4.46-3.52 0-6.38-2-6.38-4.46 0-.16.01-.32.03-.48a1.47 1.47 0 01-.6-1.18c0-.81.66-1.47 1.47-1.47.39 0 .75.15 1.01.41 1.01-.73 2.41-1.2 3.96-1.26l.75-3.51a.36.36 0 01.43-.28l2.49.53a1.05 1.05 0 011.98.48c0 .58-.47 1.05-1.05 1.05-.56 0-1.02-.44-1.05-1l-2.19-.46-.66 3.09c1.52.07 2.89.54 3.88 1.26.27-.25.62-.41 1.01-.41.81 0 1.47.66 1.47 1.47 0 .48-.23.91-.59 1.18zM9.2 12.6a1.05 1.05 0 100 2.1 1.05 1.05 0 000-2.1zm5.6 0a1.05 1.05 0 100 2.1 1.05 1.05 0 000-2.1zm-5.15 3.6c-.14-.14-.14-.36 0-.5.14-.14.36-.14.5 0 .64.63 1.65.87 2.85.87 1.2 0 2.21-.24 2.85-.87.14-.14.36-.14.5 0 .14.14.14.36 0 .5-.8.8-1.99 1.13-3.35 1.13-1.36 0-2.55-.33-3.35-1.13z"
            />
          </svg>
          <span>Reddit</span>
          <span class="social-handle">u/Novel_Review2687</span>
        </a>
      </nav>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDayCycle } from '@/composables/useDayCycle'
import { usePublicSite } from '@/composables/usePublicSite'

const { hour, isManual, phase, phaseLabel, formattedClock } = useDayCycle()
const { siteInfo } = usePublicSite()
const baseUrl = import.meta.env.BASE_URL

const githubUrl = computed(
  () => siteInfo.value.social_links.github || 'https://github.com/whhyy7335'
)
const twitterUrl = computed(
  () => siteInfo.value.social_links.twitter || 'https://x.com/whhyy709'
)
const redditUrl = computed(
  () => siteInfo.value.social_links.reddit || 'https://www.reddit.com/user/Novel_Review2687/'
)

/* Smooth cross-fade between day illustration and night illustration */
const nightLayerOpacity = computed(() => {
  const h = hour.value
  if (h >= 19.5 || h <= 5.2) return 1
  if (h > 5.2 && h < 7.5) return Number((1 - (h - 5.2) / 2.3).toFixed(2))
  if (h > 17.2 && h < 19.5) return Number(((h - 17.2) / 2.3).toFixed(2))
  return 0
})

const dayLayerOpacity = computed(() => Number((1 - nightLayerOpacity.value).toFixed(2)))

const dayWashFilter = computed(() => {
  if (phase.value === 'dawn') return 'sepia(0.14) saturate(1.06) brightness(0.96)'
  if (phase.value === 'dusk') return 'sepia(0.24) saturate(1.14) brightness(0.92)'
  return 'none'
})

const phaseTintOverlay = computed(() => {
  if (phase.value === 'dawn') return 'linear-gradient(180deg, rgba(244, 178, 146, 0.16), transparent 70%)'
  if (phase.value === 'dusk') return 'linear-gradient(180deg, rgba(168, 71, 90, 0.18), rgba(236, 152, 108, 0.14))'
  return 'transparent'
})
</script>

<style scoped>
.sky-hero {
  position: relative;
  overflow: hidden;
  min-height: 470px;
  padding: 54px 20px 44px;
  display: flex;
  align-items: center;
}

.hero-scene {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.scene-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: right center;
  animation: scene-breathe 26s ease-in-out infinite alternate;
}

@keyframes scene-breathe {
  from {
    transform: scale(1);
  }
  to {
    transform: scale(1.04);
  }
}

.scene-tint {
  position: absolute;
  inset: 0;
}

.hero-scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: var(--hero-scrim);
}

.hero-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 92px;
  background: var(--hero-fade);
  pointer-events: none;
}

.sky-hero-inner {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
}

.hero-dateline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 14px;
  margin: 0 0 20px;
  border-radius: 999px;
  font-family: var(--serif);
  font-size: 13px;
  letter-spacing: 0.08em;
  color: var(--ink);
  background: var(--card-glass);
  border: 1px solid var(--line);
  backdrop-filter: blur(12px);
  box-shadow: var(--shadow-paper);
  animation: fade-down 0.65s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.dot {
  display: inline-block;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--pencil);
}

.live-clock {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--latin);
  font-size: 15px;
  font-weight: 600;
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--rose);
  box-shadow: 0 0 0 0 rgba(168, 71, 90, 0.55);
  animation: live-pulse 2s infinite;
}

@keyframes live-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(168, 71, 90, 0.55);
  }
  70% {
    box-shadow: 0 0 0 7px rgba(168, 71, 90, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(168, 71, 90, 0);
  }
}

.manual-tag {
  font-family: var(--hand);
  font-size: 12px;
  color: var(--rose-deep);
  padding: 0 7px;
  border-radius: 999px;
  background: var(--rose-soft);
}

.socialbar {
  margin-top: 30px;
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 5px;
  border-radius: 999px;
  background: var(--card-glass);
  border: 1px solid var(--line);
  backdrop-filter: blur(14px);
  box-shadow: var(--shadow-paper);
  animation: fade-up 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.25s both;
}

.social-stop {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 14px;
  border-radius: 999px;
  color: var(--ink);
  font-family: var(--serif);
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 0.24s ease, color 0.24s ease, transform 0.22s ease;
}

.social-ico {
  width: 15px;
  height: 15px;
  color: var(--rose);
  flex-shrink: 0;
  transition: color 0.24s ease, transform 0.22s ease;
}

.social-handle {
  font-family: var(--latin);
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-soft);
  transition: color 0.24s ease;
}

.social-stop:hover {
  background: var(--rose);
  color: #fbf3ea;
  transform: translateY(-1px);
}

.social-stop:hover .social-ico,
.social-stop:hover .social-handle {
  color: #fbf3ea;
}

.social-stop:hover .social-ico {
  transform: scale(1.08);
}

@keyframes fade-down {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes fade-up {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 900px) {
  .hero-scrim {
    background: var(--hero-scrim-mobile);
  }
}
</style>
