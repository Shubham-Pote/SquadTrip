import { useEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import PassageArtwork from './PassageArtwork';

gsap.registerPlugin(useGSAP);

const flock = [[0, 0, 1], [-41, -17, .8], [-78, -25, .65], [-52, 19, .9], [-99, 26, .7], [-141, 16, .55]];
const trainWindows = [[814,752],[880,747],[937,743],[1019,739],[1053,735],[1132,733],[1181,730],[1250,727],[1320,723],[1390,710]];
const { random, clamp } = gsap.utils;
// Blossom and leaf attachment points in the original painting.
const sources = [
  [[68, 146], [192, 188], [81, 220]],
  [[122, 143], [332, 129], [27, 230], [141, 180]],
  [[54, 187], [288, 115], [162, 164]],
];

// A fixed pool lets a gust release several leaves without reallocating on every frame.
function startPetals(root: HTMLDivElement) {
  const leaves = Array.from(root.querySelectorAll<SVGUseElement>('.petal'), (node, i) => ({
    node, kind: i % 3, age: 0, life: 0, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, size: 1, phase: 0,
  }));
  let next = 0.85;
  let elapsed = 0;
  let lastBurst = -5;
  function release(count: number, branchOnly = false) {
    const free = leaves.filter(leaf => leaf.age >= leaf.life);
    for (let i = 0; i < Math.min(count, free.length); i++) {
      const leaf = free[i];
      const right = !branchOnly && leaf.kind !== 0 && (i === 2 || Math.random() < .5);
      const [x, y] = right ? random([[1444, 543], [1566, 525], [1491, 482]]) : random(sources[leaf.kind]);
      Object.assign(leaf, {
        age: -i * .34, life: right ? random(6, 9) : random(8, 12), x, y,
        vx: random(-25, 25), vy: random(20, 44), angle: random(-90, 90),
        phase: random(0, Math.PI * 2), spin: random(-85, 85), size: random(.7, 1.25),
      });
    }
  }
  function tick(_time: number, delta: number) {
    const dt = Math.min(delta / 1000, .05);
    elapsed += dt;
    if (elapsed >= next) {
      release(next < 1 ? 4 : 1);
      next = elapsed + random(2, 3.2);
    }
    for (const leaf of leaves) {
      if (leaf.age >= leaf.life) continue;
      leaf.age += dt;
      if (leaf.age < 0) continue;
      const phase = leaf.age * 2.3 + leaf.phase;
      const progress = leaf.age / leaf.life;
      const direction = leaf.x < 836 ? 1 : -1;
      const distanceFromEdge = Math.min(leaf.x, 1672 - leaf.x);
      const breeze = (185 - distanceFromEdge) * .38;
      leaf.vx += (direction * breeze + 86 * Math.sin(phase) - leaf.vx) * dt * 2;
      leaf.vy += (54 + 20 * progress - leaf.vy) * dt * 1.8;
      leaf.x = direction > 0 ? clamp(12, 350, leaf.x + leaf.vx * dt) : clamp(1320, 1660, leaf.x + leaf.vx * dt);
      leaf.y += (leaf.vy + 13 * Math.sin(phase * 2)) * dt;
      leaf.angle += (leaf.spin + leaf.vx) * dt;
      const tilt = .68 + .32 * Math.sin(phase);
      const opacity = clamp(0, 1, Math.min(leaf.age * 3, (1 - progress) * 7, (880 - leaf.y) / 55));
      leaf.node.setAttribute('opacity', String(opacity));
      leaf.node.setAttribute('transform',
        `translate(${leaf.x} ${leaf.y}) rotate(${leaf.angle}) scale(${leaf.size * tilt} ${leaf.size})`);
    }
  }
  function scatter(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    const bounds = root.getBoundingClientRect();
    const x = (e.clientX - bounds.left) / bounds.width * 1672;
    const y = (e.clientY - bounds.top) / bounds.height * 941;
    for (const leaf of leaves) {
      if (leaf.age <= 0 || leaf.age >= leaf.life) continue;
      const dx = leaf.x - x;
      const dy = leaf.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance >= 150) continue;
      const force = (1 - distance / 150) * Math.min(55, Math.hypot(e.movementX, e.movementY) * 4);
      leaf.vx = clamp(-330, 330, leaf.vx + force * dx / (distance + 1));
      leaf.vy = clamp(-185, 230, leaf.vy + force * dy / (distance + 1));
    }
  }
  gsap.ticker.add(tick);
  window.addEventListener('pointermove', scatter);
  return {
    burst() {
      if (elapsed - lastBurst < 1.8) return;
      release(4, true);
      lastBurst = elapsed;
    },
    stop() {
      gsap.ticker.remove(tick);
      window.removeEventListener('pointermove', scatter);
      for (const { node } of leaves) node.setAttribute('opacity', '0');
    },
  };
}

export default function TravelScene({ paused }: { paused: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useGSAP(() => {
    if (paused || hidden) return;
    const root = scene.current!;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const find = gsap.utils.selector(root);
      const petals = startPetals(root);
      const wind = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut', yoyo: true, repeat: 1 } })
        .to(find('.branch'), { svgOrigin: '0 50', rotation: 2.1, duration: 1.45 }, 0)
        .to(find('.left-crown'), { svgOrigin: '80 496', rotation: 1.6, duration: 1.35 }, 0.7)
        .to(find('.left-bough'), { svgOrigin: '121 562', rotation: 1.8, duration: 1.2 }, 1)
        .to(find('.bloom'), { svgOrigin: '190 814', rotation: 3, duration: 1.2 }, 1.2)
        .to(find('.right-bough'), { svgOrigin: '1554 564', rotation: 1.7, duration: 1.4 }, 1.6)
        .to(find('.right-crown'), { svgOrigin: '1610 473', rotation: 2.3, duration: 1.45 }, 1.8);
      const peacock = gsap.timeline({ paused: true })
        .to(find('.neck'), { svgOrigin: '152 700', rotation: -7, duration: .48 }, 0)
        .to(find('.head'), { svgOrigin: '149 657', rotation: 20, duration: .38 }, .15)
        .to(find('.crest'), { svgOrigin: '150 644', rotation: -15, duration: .3, repeat: 1, yoyo: true }, .38)
        .to(find('.eyelid'), { opacity: 1, duration: .08, repeat: 1, yoyo: true }, .65)
        .to(find('.head, .neck'), { rotation: 0, duration: .7, ease: 'sine.inOut' }, 1.45);
      const shine = gsap.fromTo(find('.glint'), { opacity: 0 },
        { opacity: .75, duration: .4, yoyo: true, repeat: 1, stagger: .11, paused: true });
      const birds = gsap.timeline({ paused: true })
        .fromTo(find('.flock'), { x: -40, y: 540 }, { x: 1880, duration: 14, ease: 'none' }, 0)
        .to(find('.flock'), { y: 590, duration: 5, ease: 'sine.inOut' }, 0)
        .to(find('.flock'), { y: 577, duration: 4, ease: 'sine.inOut' }, 5)
        .to(find('.flock'), { y: 430, duration: 5, ease: 'sine.inOut' }, 9);
      find('.wings').forEach((wing, i) => {
        birds.to(wing, { attr: { d: 'M0 2Q-4 10 -19 9Q-8 7 0 -1Q5 7 19 10Q6 10 2 2Z' }, duration: .28 + i * .012,
          yoyo: true, repeat: 35, ease: 'sine.inOut' }, i * .17);
      });

      function occasionally(first: number, min: number, max: number, action: () => void) {
        const timer = gsap.delayedCall(first, () => {
          action();
          timer.delay(random(min, max)).restart(true);
        });
      }
      const breeze = () => {
        if (!wind.isActive()) wind.restart();
        petals.burst();
      };
      const tilt = () => { if (!peacock.isActive()) peacock.restart(); };
      const light = () => { if (!shine.isActive()) shine.restart(); };
      occasionally(.65, 14, 24, () => wind.restart());
      occasionally(3, 18, 35, tilt);
      occasionally(5, 26, 45, () => birds.restart());
      occasionally(8, 26, 48, light);

      const branch = find('.twig')[0];
      const drift = gsap.quickTo(branch, 'y', { duration: .65, ease: 'power2.out' });
      const sway = gsap.quickTo(find('.bloom')[0], 'x', { duration: .6, ease: 'power2.out' });
      const parallax = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        drift((e.clientY / window.innerHeight - .5) * 5);
        sway((e.clientX / window.innerWidth - .5) * 6);
      };
      const bird = find('.peacock')[0];
      const train = find('.windows')[0];
      const water = root.querySelector<SVGGElement>('.water')!;
      const rings = find('.ripple');
      const ripple = gsap.fromTo(rings, { attr: { rx: 2, ry: 1 }, opacity: .95 },
        { attr: { rx: 48, ry: 10 }, opacity: 0, duration: 1.45, stagger: .24, paused: true, immediateRender: false });
      const splash = (e: MouseEvent) => {
        if (e.type === 'pointermove' && ripple.isActive()) return;
        const matrix = water.getScreenCTM();
        if (!matrix) return;
        const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
        for (const ring of rings) {
          ring.setAttribute('cx', String(point.x));
          ring.setAttribute('cy', String(point.y));
        }
        ripple.restart();
      };
      branch.addEventListener('click', breeze);
      window.addEventListener('pointermove', parallax);
      bird.addEventListener('pointerenter', tilt);
      bird.addEventListener('click', tilt);
      train.addEventListener('click', light);
      water.addEventListener('click', splash);
      water.addEventListener('pointermove', splash);
      return () => {
        petals.stop();
        window.removeEventListener('pointermove', parallax);
        branch.removeEventListener('click', breeze);
        bird.removeEventListener('pointerenter', tilt);
        bird.removeEventListener('click', tilt);
        train.removeEventListener('click', light);
        water.removeEventListener('click', splash);
        water.removeEventListener('pointermove', splash);
      };
    });
    return () => media.revert();
  }, { scope: scene, dependencies: [paused, hidden], revertOnUpdate: true });

  return (
    <div className="passage-scene" ref={scene} aria-hidden="true" data-still={paused || hidden}>
      <svg viewBox="0 0 1672 941" preserveAspectRatio="none">
        <PassageArtwork />
      </svg>
      <svg viewBox="0 0 1672 941" preserveAspectRatio="none" className="passage-effects">
        <defs>
          <clipPath id="river-bed">
            <path d="M940 824H1003V854H1065V824H1148V855H1192L1120 881L1190 898H663L912 854Z" />
          </clipPath>
          <g id="scarlet-petal">
            <path d="M0 12Q-13 2 -9 -12Q-4 -15 0 -11Q6 -16 9 -12Q11 2 0 12" fill="#de4d23" stroke="#8a341b" />
            <path d="M0 10Q3 0 0 -10M-2 7Q-6 2 -7 -9" stroke="#ff9d52" fill="none" />
          </g>
          <g id="olive-leaf">
            <path d="M-4 15Q-15 -4 5 -17Q16 7 -4 15" fill="#96912c" stroke="#6c491d" />
            <path d="M-5 17L5 -16M-3 9L6 2M0 2L-4 -4" fill="none" stroke="#f5c55a" />
          </g>
          <g id="blossom">
            {[0,72,144,216,288].map(angle =>
              <ellipse key={angle} transform={`rotate(${angle})`} cy="-6" rx="4" ry="6" fill="#fff2c7" stroke="#bd6b20" />)}
            <circle r="3.4" fill="#ec821c" />
          </g>
        </defs>
        <g className="windows" fill="#fff6bb">
          <rect x="750" y="710" width="680" height="60" fill="transparent" />
          {trainWindows.map(([x,y]) => <ellipse key={x} className="glint" cx={x} cy={y} rx="7" ry="8" opacity="0" />)}
        </g>
        <g className="water" clipPath="url(#river-bed)" fill="none" stroke="#fff7c8" strokeWidth="2">
          <rect x="660" y="823" width="540" height="76" fill="transparent" stroke="none" />
          <g className="current" strokeLinecap="round">
            <path d="M957 829 Q936 832 961 841 T922 857 T863 878 T728 897" />
            <path d="M1096 830 Q1032 842 1091 850 T1054 873 Q1000 884 1054 895" />
            <path d="M1197 849 Q1130 853 1136 865 T1091 882 T1111 897" />
            <path d="M1000 853 Q1015 855 1046 855 T1005 872 T890 894" />
          </g>
          <use className="floating-petal" href="#scarlet-petal" stroke="none" opacity="0" />
          <ellipse className="reflection" cx="1035" cy="849" rx="30" ry="4" opacity="0" />
          {[0,1,2].map(i => <ellipse key={i} className="ripple" rx="0" ry="0" opacity="0" />)}
        </g>
        <g className="flock" transform="translate(-250 560)" fill="#253c50" opacity=".86" pointerEvents="none">
          {flock.map(([x, y, size]) =>
            <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
              <path d="M-15 -2L-6 -1Q1 2 7 -3Q10 -5 12 -2L16 -1L10 0Q3 6 -7 2L-16 4L-11 1Z" />
              <path className="wings" d="M0 2Q-4 -10 -20 -11Q-8 -13 0 -4Q5 -15 20 -12Q6 -9 2 2Z" />
            </g>)}
        </g>
        <g pointerEvents="none">
          {Array.from({ length: 10 }, (_, i) =>
            <use key={i} className="petal" href={['#scarlet-petal','#olive-leaf','#blossom'][i % 3]} opacity="0" />)}
        </g>
      </svg>
    </div>
  );
}
