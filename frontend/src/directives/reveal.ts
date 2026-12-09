import type { Directive } from 'vue'

export const revealDirective: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    const delay = typeof binding.value === 'number' ? binding.value : 0
    if (delay > 0) {
      el.style.transitionDelay = `${delay}ms`
    }
    el.classList.add('reveal')

    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)
    ) {
      el.classList.add('is-revealed')
      return
    }

    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight + 120) {
      requestAnimationFrame(() => {
        el.classList.add('is-revealed')
      })
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.classList.add('is-revealed')
            observer.unobserve(el)
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px 100px 0px' }
    )
    observer.observe(el)
  },
}
