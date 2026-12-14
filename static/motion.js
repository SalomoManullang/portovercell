/* Motion layer: smooth scroll, hero intro, cursor, magnetic buttons, tilt, marquee, reveals.
   Everything degrades: no Lenis -> native scroll; reduced motion -> static page; touch -> no cursor/tilt. */
(() => {
    const root = document.documentElement;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const lerp = (a, b, t) => a + (b - a) * t;

    /* ---------- Smooth scroll ---------- */
    let lenis = null;
    if (!reduce && window.Lenis) {
        lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 1 });
    }
    let lastY = scrollY, velocity = 0;

    document.querySelectorAll('a[href^="#"]').forEach(a => {
        a.addEventListener('click', e => {
            const target = document.querySelector(a.getAttribute('href'));
            if (!target) return;
            e.preventDefault();
            if (lenis) lenis.scrollTo(target, { offset: -80, duration: 1.4 });
            else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        });
    });

    /* ---------- Scroll progress bar ---------- */
    const bar = document.createElement('div');
    bar.className = 'scroll-progress';
    document.body.appendChild(bar);

    /* ---------- Hero name: split into letters that keep the gradient ---------- */
    const h1 = document.querySelector('#home h1');
    let chars = [];
    if (h1) {
        const gradient = getComputedStyle(h1).backgroundImage;
        const hasGradient = gradient && gradient !== 'none';
        const lines = h1.innerHTML.split(/<br\s*\/?>/i).map(s => s.trim());
        h1.innerHTML = '';
        h1.style.position = 'relative';
        h1.setAttribute('aria-label', lines.join(' '));
        lines.forEach(line => {
            const lineEl = document.createElement('span');
            lineEl.className = 'hero-line';
            lineEl.setAttribute('aria-hidden', 'true');
            [...line].forEach(ch => {
                const s = document.createElement('span');
                s.className = 'hero-char';
                s.textContent = ch;
                if (hasGradient) { s.classList.add('grad'); s.style.backgroundImage = gradient; }
                lineEl.appendChild(s);
                chars.push(s);
            });
            h1.appendChild(lineEl);
        });
        h1.style.backgroundImage = 'none';

        // give every letter the slice of the gradient it would have had as one word
        const paintGradient = () => {
            if (!hasGradient) return;
            const w = h1.offsetWidth, h = h1.offsetHeight;
            chars.forEach(s => {
                s.style.backgroundSize = `${w}px ${h}px`;
                s.style.backgroundPosition = `${-s.offsetLeft}px ${-s.offsetTop}px`;
            });
        };
        paintGradient();
        document.fonts && document.fonts.ready.then(paintGradient);
        addEventListener('resize', paintGradient);

        if (!reduce) {
            chars.forEach(s => {
                s.addEventListener('mouseenter', () => {
                    if (s.classList.contains('is-jump')) return;
                    s.classList.add('is-jump');
                });
                s.addEventListener('animationend', () => s.classList.remove('is-jump'));
            });
        }
    }

    /* ---------- Hero intro ---------- */
    const heroText = document.querySelector('#home > div:first-child');
    const fades = heroText ? [...heroText.children].filter(el => el !== h1) : [];
    const photo = document.querySelector('#home .floating-animation');
    fades.forEach((el, i) => { el.classList.add('hero-fade'); el.style.transitionDelay = `${450 + i * 120}ms`; });
    if (photo) { photo.parentElement.classList.add('hero-photo'); photo.parentElement.style.transitionDelay = '300ms'; }
    chars.forEach((s, i) => { s.style.transitionDelay = `${120 + i * 45}ms`; });

    root.classList.add('motion-ready');
    requestAnimationFrame(() => requestAnimationFrame(() => {
        chars.forEach(s => s.classList.add('is-in'));
        root.classList.remove('motion-intro');
        setTimeout(() => {
            chars.forEach(s => { s.style.transitionDelay = ''; s.classList.remove('is-in'); });
            h1 && h1.classList.add('intro-done');
        }, 2200);
    }));

    /* ---------- Marquee (speed + direction follow your scrolling) ---------- */
    const marquee = document.querySelector('.marquee-track');
    let mx = 0, mDir = 1, groupW = 0;
    if (marquee) {
        const group = marquee.firstElementChild;
        const fill = () => {
            groupW = group.offsetWidth;
            while (marquee.children.length < Math.ceil((innerWidth * 2) / groupW) + 1) {
                const c = group.cloneNode(true);
                c.setAttribute('aria-hidden', 'true');
                marquee.appendChild(c);
            }
        };
        fill();
        addEventListener('resize', fill);
    }
    const stars = document.querySelectorAll('.marquee .star');

    /* ---------- Cursor follower ---------- */
    let ring = null, mouseX = innerWidth / 2, mouseY = innerHeight / 2, ringX = mouseX, ringY = mouseY;
    if (finePointer && !reduce) {
        ring = document.createElement('div');
        ring.className = 'cursor-ring';
        ring.innerHTML = '<span>View</span>';
        document.body.appendChild(ring);

        addEventListener('mousemove', e => {
            mouseX = e.clientX; mouseY = e.clientY;
            root.classList.add('has-cursor');
        }, { passive: true });
        document.addEventListener('mouseleave', () => root.classList.remove('has-cursor'));

        const setState = el => {
            ring.classList.remove('is-link', 'is-view', 'is-text');
            if (!el) return;
            if (el.matches('input, textarea')) ring.classList.add('is-text');
            else if (el.closest('#projects .grid a')) ring.classList.add('is-view');
            else ring.classList.add('is-link');
        };
        document.addEventListener('mouseover', e => setState(e.target.closest('a, button, input, textarea')));
    }

    /* ---------- Magnetic buttons ---------- */
    const magnets = [
        ...document.querySelectorAll('#home a.rounded-full, footer a, button[type="submit"]')
    ];
    if (finePointer && !reduce) {
        magnets.forEach(el => {
            el.setAttribute('data-magnetic', '');
            const strength = el.closest('footer') ? 0.45 : 0.3;
            el.addEventListener('mousemove', e => {
                const r = el.getBoundingClientRect();
                const dx = e.clientX - (r.left + r.width / 2);
                const dy = e.clientY - (r.top + r.height / 2);
                el.classList.add('is-pulling');
                el.style.translate = `${dx * strength}px ${dy * strength}px`;
            });
            el.addEventListener('mouseleave', () => {
                el.classList.remove('is-pulling');
                el.style.translate = '0 0';
            });
        });
    }

    /* ---------- Photo tilt + glare ---------- */
    const card = photo && photo.querySelector('.relative.bg-gradient-to-br');
    if (card && finePointer && !reduce) {
        card.classList.add('tilt');
        const glare = document.createElement('div');
        glare.className = 'tilt-glare';
        card.appendChild(glare);
        card.addEventListener('mousemove', e => {
            const r = card.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
            card.style.transform = `perspective(900px) rotateY(${(px - .5) * 16}deg) rotateX(${(.5 - py) * 16}deg) scale(1.03)`;
            card.style.setProperty('--gx', `${px * 100}%`);
            card.style.setProperty('--gy', `${py * 100}%`);
        });
        card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    }

    /* ---------- Hero blob following the mouse ---------- */
    const home = document.getElementById('home');
    let blob = null, bx = 0, by = 0, btx = 0, bty = 0;
    if (home && finePointer && !reduce) {
        home.style.position = 'relative';
        const layer = document.createElement('div');
        layer.className = 'hero-blob-layer';
        blob = document.createElement('div');
        blob.className = 'hero-blob';
        layer.appendChild(blob);
        home.prepend(layer);
        const layerLeft = () => layer.getBoundingClientRect().left - home.getBoundingClientRect().left;
        const r0 = home.getBoundingClientRect();
        bx = btx = r0.width * 0.7 - layerLeft(); by = bty = r0.height * 0.45 + 80;
        home.addEventListener('mousemove', e => {
            const r = layer.getBoundingClientRect();
            btx = e.clientX - r.left; bty = e.clientY - r.top;
        });
    }

    /* ---------- Scroll reveals ---------- */
    if (!reduce && 'IntersectionObserver' in window) {
        const targets = new Set([
            ...document.querySelectorAll('section:not(#home) > .text-center'),
            ...document.querySelectorAll('section:not(#home) > h3'),
            ...document.querySelectorAll('section:not(#home) > .grid > *'),
            ...document.querySelectorAll('#experience .space-y-8 > *'),
        ]);
        const io = new IntersectionObserver(entries => {
            entries.forEach(en => {
                if (!en.isIntersecting) return;
                const el = en.target;
                el.classList.add('in');
                const divider = el.querySelector('.section-divider');
                if (divider) divider.classList.add('divider-in');
                io.unobserve(el);
                // hand the element back to its own hover transitions once it has arrived
                setTimeout(() => { el.classList.remove('reveal', 'in'); el.style.removeProperty('--d'); }, 1400);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

        targets.forEach(el => {
            const siblings = [...el.parentElement.children].filter(c => targets.has(c));
            el.style.setProperty('--d', `${Math.min(siblings.indexOf(el), 5) * 90}ms`);
            el.classList.add('reveal');
            io.observe(el);
        });
    } else {
        document.querySelectorAll('.section-divider').forEach(d => d.classList.add('divider-in'));
    }

    /* ---------- One loop drives everything ---------- */
    const tick = time => {
        if (lenis) lenis.raf(time);

        const y = scrollY;
        const v = lenis ? lenis.velocity : y - lastY;
        lastY = y;
        velocity = lerp(velocity, v, 0.1);

        const max = document.documentElement.scrollHeight - innerHeight;
        bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

        if (marquee && groupW && !reduce) {
            if (Math.abs(v) > 0.3) mDir = v > 0 ? 1 : -1;
            mx -= (1.1 + Math.min(Math.abs(velocity) * 0.6, 22)) * mDir;
            if (mx <= -groupW) mx += groupW;
            if (mx > 0) mx -= groupW;
            marquee.style.transform = `translate3d(${mx}px,0,0)`;
            const spin = `rotate(${mx * 0.6}deg)`;
            stars.forEach(s => { s.style.transform = spin; });
        }

        if (ring) {
            ringX = lerp(ringX, mouseX, 0.18);
            ringY = lerp(ringY, mouseY, 0.18);
            ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
        }

        if (blob) {
            bx = lerp(bx, btx, 0.06);
            by = lerp(by, bty, 0.06);
            blob.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
        }

        requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
})();
