// ============================================================
// PLANT LAYOUT RENDERER — SVG floor plan of the production plant
// ============================================================
const PlantRenderer = (function () {
    'use strict';

    const NS = 'http://www.w3.org/2000/svg';
    const C = {
        bg: '#f0f4f8', wall: '#334155', wallThin: '#64748b',
        equip: '#cbd5e1', equipDark: '#94a3b8', grid: '#e2e8f0',
        headerBg: '#dfe6ee', corridor: '#f8fafc', hatchBg: '#d1d9e4',
        hatchLine: '#b0bec5', labelLine: '#475569', labelSection: '#1e293b',
    };

    // Layout constants
    const PROD = { x: 170, y: 80, w: 890, h: 540 };
    const LEFT = { x: 30, y: 80, w: 140, h: 540 };
    const RIGHT = { x: 1060, y: 80, w: 310, h: 540 };
    const BOTTOM = { x: 170, y: 640, w: 890, h: 280 };

    const SECTIONS = [
        { label: 'PRENSA', x1: 170, x2: 390 },
        { label: 'VERNIZ INTERNO', x1: 390, x2: 580 },
        { label: 'ESMALTADEIRA', x1: 580, x2: 810 },
        { label: 'CONIFICADORA', x1: 810, x2: 1060 },
    ];

    const LINES = [
        { label: 'LINE 09', y1: 110, y2: 190, c: 150 },
        { label: 'LINE 08', y1: 190, y2: 270, c: 230 },
        { label: 'LINE 07', y1: 270, y2: 350, c: 310 },
        { label: 'LINE 06', y1: 350, y2: 430, c: 390 },
        { label: 'LINE 05', y1: 430, y2: 520, c: 475 },
        { label: 'LINE 04', y1: 520, y2: 620, c: 570 },
    ];

    // Extended zones that include production lines + bottom area
    const ALL_ZONES = [
        ...LINES,
        { label: 'ÁREA SUP.', y1: 640, y2: 730, c: 685 },
        { label: 'ÁREA INF.', y1: 730, y2: 830, c: 780 },
        { label: 'ÁREA BASE', y1: 830, y2: 920, c: 870 },
    ];

    function el(tag, attrs) {
        const e = document.createElementNS(NS, tag);
        if (attrs) Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
        return e;
    }

    function addRect(parent, x, y, w, h, fill, stroke, sw, rx) {
        parent.appendChild(el('rect', {
            x, y, width: w, height: h,
            fill: fill || 'none', stroke: stroke || 'none',
            'stroke-width': sw || 1, rx: rx || 0,
        }));
    }

    function addLine(parent, x1, y1, x2, y2, stroke, sw, dash) {
        const a = { x1, y1, x2, y2, stroke, 'stroke-width': sw || 1 };
        if (dash) a['stroke-dasharray'] = dash;
        parent.appendChild(el('line', a));
    }

    function addText(parent, x, y, text, size, fill, anchor, weight, rotate) {
        const t = el('text', {
            x, y, fill: fill || C.labelSection,
            'font-size': size || 12, 'font-family': "'JetBrains Mono', monospace",
            'font-weight': weight || 600, 'text-anchor': anchor || 'middle',
            'dominant-baseline': 'central',
        });
        if (rotate) t.setAttribute('transform', `rotate(${rotate}, ${x}, ${y})`);
        t.textContent = text;
        parent.appendChild(t);
    }

    // ---- Definitions (patterns, filters) ----
    function createDefs(svg) {
        const defs = el('defs');

        // Hatch pattern
        const hp = el('pattern', { id: 'hatch', width: 8, height: 8, patternTransform: 'rotate(45)', patternUnits: 'userSpaceOnUse' });
        hp.appendChild(el('rect', { width: 8, height: 8, fill: C.hatchBg }));
        hp.appendChild(el('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: C.hatchLine, 'stroke-width': 1.5 }));
        defs.appendChild(hp);

        // Grid pattern
        const gp = el('pattern', { id: 'smallgrid', width: 20, height: 20, patternUnits: 'userSpaceOnUse' });
        gp.appendChild(el('path', { d: 'M 20 0 L 0 0 0 20', fill: 'none', stroke: C.grid, 'stroke-width': 0.5 }));
        defs.appendChild(gp);

        // Totem shadow filter
        const f = el('filter', { id: 'totemShadow', x: '-30%', y: '-30%', width: '160%', height: '160%' });
        const gb = el('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: 3 });
        const fo = el('feOffset', { dx: 1, dy: 2, result: 'shadow' });
        const fc = el('feFlood', { 'flood-color': 'rgba(0,0,0,0.25)' });
        const comp = el('feComposite', { in2: 'shadow', operator: 'in' });
        const merge = el('feMerge');
        const mn1 = el('feMergeNode'); const mn2 = el('feMergeNode', { in: 'SourceGraphic' });
        merge.appendChild(mn1); merge.appendChild(mn2);
        f.appendChild(gb); f.appendChild(fo); f.appendChild(fc); f.appendChild(comp); f.appendChild(merge);
        defs.appendChild(f);

        // Drag glow filter
        const fg = el('filter', { id: 'dragGlow', x: '-50%', y: '-50%', width: '200%', height: '200%' });
        fg.appendChild(el('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: 6 }));
        fg.appendChild(el('feOffset', { dx: 0, dy: 0 }));
        const fcg = el('feFlood', { 'flood-color': 'rgba(59,130,246,0.5)' });
        fg.appendChild(fcg);
        fg.appendChild(el('feComposite', { in2: 'SourceAlpha', operator: 'in', result: 'glow' }));
        const mg = el('feMerge');
        mg.appendChild(el('feMergeNode')); mg.appendChild(el('feMergeNode', { in: 'SourceGraphic' }));
        fg.appendChild(mg);
        defs.appendChild(fg);

        svg.appendChild(defs);
    }

    // ---- Background ----
    function drawBackground(svg) {
        addRect(svg, 0, 0, 1400, 950, C.bg);
        addRect(svg, 0, 0, 1400, 950, 'url(#smallgrid)');
    }

    // ---- Building outline ----
    function drawBuilding(svg) {
        const g = el('g', { id: 'building' });

        // Main building outline
        addRect(g, 28, 28, 1034, 594, 'none', C.wall, 2.5, 2);

        // Left hatched staging area
        addRect(g, LEFT.x, LEFT.y, LEFT.w, LEFT.h, 'url(#hatch)', C.wall, 1.5);

        // Production area
        addRect(g, PROD.x, PROD.y, PROD.w, PROD.h, '#f4f7fb', C.wall, 1.5);

        // Right wing outline
        addRect(g, RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, '#f6f8fb', C.wall, 1.5);

        // Bottom area outline
        addRect(g, BOTTOM.x, BOTTOM.y, BOTTOM.w, BOTTOM.h, '#f4f7fb', C.wall, 1.5);

        svg.appendChild(g);
    }

    // ---- Section headers ----
    function drawSections(svg) {
        const g = el('g', { id: 'sections' });

        // Header bar background
        addRect(g, PROD.x, PROD.y, PROD.w, 30, C.headerBg, C.wall, 1);

        SECTIONS.forEach((s, i) => {
            // Vertical section dividers
            if (i > 0) {
                addLine(g, s.x1, PROD.y, s.x1, PROD.y + PROD.h, C.wallThin, 0.8, '6 4');
            }
            // Section label
            const cx = (s.x1 + s.x2) / 2;
            addText(g, cx, PROD.y + 16, s.label, 10, C.labelSection, 'middle', 700);
        });

        svg.appendChild(g);
    }

    // ---- Production lines (lanes) ----
    function drawLines(svg) {
        const g = el('g', { id: 'lines' });

        LINES.forEach((ln, i) => {
            // Lane separator
            if (i > 0) {
                addLine(g, PROD.x, ln.y1, PROD.x + PROD.w, ln.y1, C.equip, 0.6, '4 3');
            }
            // Subtle alternate fill
            if (i % 2 === 1) {
                addRect(g, PROD.x + 1, ln.y1 + 1, PROD.w - 2, ln.y2 - ln.y1 - 2, 'rgba(226,232,240,0.25)');
            }
            // Line label (rotated, inside left area)
            addText(g, LEFT.x + LEFT.w / 2, ln.c, ln.label, 10, C.labelLine, 'middle', 600, -90);
        });

        svg.appendChild(g);
    }

    // ---- Equipment blocks ----
    function drawEquipment(svg) {
        const g = el('g', { id: 'equipment' });
        const eq = C.equip;
        const eqd = C.equipDark;

        // Equipment in Prensa section
        const eqBlocks = [
            // Prensa equipment
            [195, 125, 35, 20], [195, 200, 35, 20], [195, 280, 35, 20],
            [195, 360, 35, 20], [195, 445, 35, 20], [195, 535, 35, 20],
            [330, 130, 25, 15], [335, 210, 25, 15], [330, 290, 25, 15],
            // Verniz equipment
            [420, 135, 30, 15], [420, 215, 30, 15], [430, 295, 30, 15],
            [420, 375, 30, 15], [430, 450, 30, 15],
            // Esmaltadeira equipment
            [620, 135, 30, 18], [620, 215, 30, 18], [625, 295, 30, 18],
            [620, 375, 30, 18], [625, 455, 30, 18],
            [770, 135, 25, 14], [770, 215, 25, 14],
            // Conificadora equipment
            [840, 135, 28, 16], [840, 215, 28, 16], [840, 295, 28, 16],
            [840, 375, 28, 16], [845, 455, 28, 16],
            [990, 140, 30, 14], [990, 220, 30, 14], [990, 300, 30, 14],
            [990, 380, 30, 14], [990, 460, 30, 14], [990, 545, 30, 14],
        ];

        eqBlocks.forEach(([x, y, w, h]) => {
            addRect(g, x, y, w, h, eq, eqd, 0.8, 2);
        });

        // Right wing — storage bays
        for (let i = 0; i < 12; i++) {
            const by = RIGHT.y + 20 + i * 42;
            addRect(g, RIGHT.x + 15, by, 280, 30, '#edf1f6', C.equip, 0.8, 2);
            // Internal dividers inside each bay
            for (let j = 1; j < 6; j++) {
                addLine(g, RIGHT.x + 15 + j * 47, by, RIGHT.x + 15 + j * 47, by + 30, C.equip, 0.5);
            }
        }

        // Bottom area — rooms and offices
        const rooms = [
            [185, 655, 120, 70], [320, 655, 100, 70], [435, 655, 130, 70],
            [580, 655, 100, 70], [695, 655, 120, 70], [830, 655, 130, 70],
            [185, 740, 180, 60], [380, 740, 140, 60], [535, 740, 160, 60],
            [710, 740, 120, 60], [845, 740, 115, 60],
            [185, 815, 120, 90], [320, 815, 200, 90], [540, 815, 150, 90],
            [705, 815, 140, 90], [860, 815, 100, 90],
        ];
        rooms.forEach(([x, y, w, h]) => {
            addRect(g, x, y, w, h, '#f8fafb', C.equip, 0.6, 1);
        });

        // Corridors in bottom
        addRect(g, BOTTOM.x, 730, BOTTOM.w, 8, C.corridor, C.equip, 0.4);
        addRect(g, BOTTOM.x, 805, BOTTOM.w, 8, C.corridor, C.equip, 0.4);

        svg.appendChild(g);
    }

    // ---- Corridor markers in production area ----
    function drawCorridors(svg) {
        const g = el('g', { id: 'corridors' });

        // Main horizontal corridor between line 04 and line 05
        addRect(g, PROD.x + 2, 510, PROD.w - 4, 12, 'rgba(248,250,252,0.6)', C.equip, 0.4, 1);
        addText(g, PROD.x + PROD.w / 2, 517, 'CORREDOR PRINCIPAL', 7, C.equipDark, 'middle', 400);

        svg.appendChild(g);
    }

    // ---- Snap guide layer (rendered but hidden until drag) ----
    function createSnapLayer(svg) {
        const g = el('g', { id: 'snap-guides', opacity: 0 });
        svg.appendChild(g);
        return g;
    }

    // ---- Totem layer ----
    function createTotemLayer(svg) {
        const g = el('g', { id: 'totem-layer' });
        svg.appendChild(g);
        return g;
    }

    // ========== PUBLIC RENDER ==========
    function render(svgId) {
        const svg = document.getElementById(svgId);
        svg.innerHTML = '';

        createDefs(svg);
        drawBackground(svg);
        drawBuilding(svg);
        drawSections(svg);
        drawLines(svg);
        drawEquipment(svg);
        drawCorridors(svg);
        createSnapLayer(svg);
        createTotemLayer(svg);
    }

    return {
        render,
        LINES,
        ALL_ZONES,
        SECTIONS,
        PROD,
        LEFT,
        BOTTOM,
    };
})();
