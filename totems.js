// ============================================================
// TOTEM MANAGER — creation, rendering, color management
// ============================================================
const TotemManager = (function () {
    'use strict';

    const NS = 'http://www.w3.org/2000/svg';
    const COLORS = {
        blue:   { fill: '#2563eb', stroke: '#1d4ed8', label: 'BallVigilant' },
        yellow: { fill: '#f5c542', stroke: '#d4a017', label: 'MGPRO' },
        green:  { fill: '#34d399', stroke: '#059669', label: 'Bloqueado' },
    };
    const RADIUS = 22;

    // Initial totem positions and colors (from the plant photo)
    const INITIAL = [
        // LINE 09
        { id: 5,  x: 290, y: 150, color: 'blue' },
        { id: 2,  x: 500, y: 150, color: 'yellow' },
        { id: 1,  x: 700, y: 150, color: 'green' },
        { id: 23, x: 870, y: 150, color: 'blue' },
        { id: 12, x: 970, y: 150, color: 'blue' },
        // LINE 08
        { id: 18, x: 100, y: 230, color: 'green' },
        { id: 7,  x: 270, y: 230, color: 'blue' },
        { id: 3,  x: 395, y: 230, color: 'green' },
        { id: 4,  x: 510, y: 230, color: 'yellow' },
        { id: 10, x: 700, y: 230, color: 'blue' },
        { id: 11, x: 920, y: 230, color: 'blue' },
        // LINE 07
        { id: 16, x: 250, y: 310, color: 'blue' },
        { id: 6,  x: 480, y: 310, color: 'yellow' },
        { id: 8,  x: 615, y: 310, color: 'yellow' },
        { id: 24, x: 750, y: 310, color: 'yellow' },
        { id: 14, x: 930, y: 310, color: 'blue' },
        // LINE 06
        { id: 17, x: 280, y: 390, color: 'blue' },
        { id: 15, x: 400, y: 390, color: 'blue' },
        { id: 9,  x: 590, y: 390, color: 'blue' },
        { id: 19, x: 740, y: 390, color: 'blue' },
        { id: 20, x: 890, y: 390, color: 'blue' },
        // LINE 05
        { id: 21, x: 680, y: 475, color: 'yellow' },
        // Bottom / LINE 04 area
        { id: 22, x: 550, y: 750, color: 'yellow' },
    ];

    // Annotations from handwritten notes (shown as tooltips)
    const ANNOTATIONS = {
        18: 'Localizado — lado esquerdo',
        1:  'Totem bloqueado — rede corporativa',
        3:  'Bloqueio já realizado',
        22: 'Área inferior — 7ª linha',
    };

    let totems = [];

    function el(tag, attrs) {
        const e = document.createElementNS(NS, tag);
        if (attrs) Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
        return e;
    }

    function getLineName(y) {
        const lines = PlantRenderer.LINES;
        for (const ln of lines) {
            if (y >= ln.y1 && y <= ln.y2) return ln.label;
        }
        return 'Fora de Linha';
    }

    function getSectionName(x) {
        const secs = PlantRenderer.SECTIONS;
        for (const s of secs) {
            if (x >= s.x1 && x <= s.x2) return s.label;
        }
        return 'Externa';
    }

    // Create a single totem SVG group
    function createTotemElement(t) {
        const c = COLORS[t.color];
        const g = el('g', { class: 'totem-group', 'data-id': t.id });
        g.setAttribute('transform', `translate(${t.x}, ${t.y})`);

        // Shadow circle (slightly offset)
        g.appendChild(el('circle', {
            cx: 1, cy: 2, r: RADIUS,
            fill: 'rgba(0,0,0,0.15)', class: 'totem-shadow',
        }));

        // Main circle
        g.appendChild(el('circle', {
            cx: 0, cy: 0, r: RADIUS,
            fill: c.fill, stroke: c.stroke, 'stroke-width': 2,
            class: 'totem-circle',
        }));

        // Highlight arc (top gloss)
        g.appendChild(el('ellipse', {
            cx: 0, cy: -6, rx: 13, ry: 8,
            fill: 'rgba(255,255,255,0.2)', 'pointer-events': 'none',
        }));

        // Number label
        const txt = el('text', {
            x: 0, y: 1,
            fill: t.color === 'yellow' ? '#1e293b' : '#ffffff',
            'font-size': 13, 'font-weight': 700,
            'font-family': "'JetBrains Mono', monospace",
            'text-anchor': 'middle', 'dominant-baseline': 'central',
            'pointer-events': 'none',
        });
        txt.textContent = t.id;
        g.appendChild(txt);

        return g;
    }

    // Render all totems into the totem layer
    function renderAll() {
        const layer = document.getElementById('totem-layer');
        if (!layer) return;
        layer.innerHTML = '';
        totems.forEach(t => {
            const elem = createTotemElement(t);
            layer.appendChild(elem);
            t.element = elem;
        });
    }

    // Initialize totems from INITIAL data
    function init() {
        totems = INITIAL.map(t => ({ ...t }));
        renderAll();
        updateCounts();
    }

    // Reset all totems to initial positions/colors
    function reset() {
        totems = INITIAL.map(t => ({ ...t }));
        renderAll();
        updateCounts();
    }

    // Change totem color/state
    function setColor(id, newColor) {
        const t = totems.find(t => t.id === id);
        if (!t) return;
        t.color = newColor;
        const c = COLORS[newColor];
        const circle = t.element.querySelector('.totem-circle');
        circle.setAttribute('fill', c.fill);
        circle.setAttribute('stroke', c.stroke);
        const txt = t.element.querySelector('text');
        txt.setAttribute('fill', newColor === 'yellow' ? '#1e293b' : '#ffffff');
        updateCounts();
    }

    // Update position
    function setPosition(id, x, y) {
        const t = totems.find(t => t.id === id);
        if (!t) return;
        t.x = x; t.y = y;
        t.element.setAttribute('transform', `translate(${x}, ${y})`);
    }

    function getById(id) { return totems.find(t => t.id === id); }
    function getAll() { return totems; }

    function getAnnotation(id) { return ANNOTATIONS[id] || null; }

    function updateCounts() {
        const totalEl = document.getElementById('total-count');
        const blueEl = document.getElementById('blue-count');
        const yellowEl = document.getElementById('yellow-count');
        if (totalEl) totalEl.textContent = totems.length;
        if (blueEl) blueEl.textContent = totems.filter(t => t.color === 'blue').length;
        if (yellowEl) yellowEl.textContent = totems.filter(t => t.color === 'yellow').length;
    }

    return {
        init, reset, renderAll, setColor, setPosition,
        getById, getAll, getAnnotation, getLineName, getSectionName,
        COLORS, RADIUS, INITIAL,
    };
})();
