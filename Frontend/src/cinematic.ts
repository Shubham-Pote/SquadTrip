import { useEffect, useLayoutEffect, type RefObject } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
export { gsap, ScrollTrigger };

/** Desktop-only inertial scroll for discovery surfaces. Rooms and forms keep native scrolling. */
export function useSmoothScroll(active = true) {
  useEffect(() => {
    if (!active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    const update = () => ScrollTrigger.update();
    lenis.on("scroll", update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.off("scroll", update);
      lenis.destroy();
    };
  }, [active]);
}

/** Scoped entrance + scroll reveals. `data-reveal-hero` children stagger in, `[data-reveal-item]` items reveal on scroll. */
export function useReveal(scope: RefObject<HTMLElement | null>, dependencies: unknown[] = [], itemSelector = "[data-reveal-item]") {
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = scope.current;
    if (!root) return;
    const context = gsap.context(ctx => {
      const hero = root.querySelectorAll<HTMLElement>("[data-reveal-hero] > *");
      if (hero.length) {
        gsap.from(hero, { y: 20, autoAlpha: 0, duration: 0.62, stagger: 0.07, ease: "power2.out", clearProps: "transform,opacity,visibility" });
      }
      const items = [...root.querySelectorAll<HTMLElement>(itemSelector)].filter(el => !el.closest("[data-reveal-hero]"));
      if (items.length) {
        // Animate in as items enter; never leave un-scrolled content hidden if a trigger is missed.
        ScrollTrigger.batch(items, {
          start: "top 92%",
          once: true,
          onEnter: batch => ctx.add(() => {
            gsap.fromTo(batch, { y: 22, autoAlpha: 0 }, {
              y: 0, autoAlpha: 1, duration: 0.55, stagger: 0.06, ease: "power2.out",
              overwrite: true, clearProps: "transform,opacity,visibility",
            });
          }),
        });
      }
    }, root);
    return () => context.revert();
  }, [scope, itemSelector, ...dependencies]);
}
