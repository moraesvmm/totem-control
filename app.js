// ============================================================
// APP.JS — Main application controller
// Drag-and-drop, context menu, tooltips, event wiring
// ============================================================
(function () {
    'use strict';

    const svg = () => document.getElementById('plant-svg');
    const ctxMenu = () => document.getElementById('context-menu');
    const toast = () => document.getElementById('toast');
    const tooltip = () => document.getElementById('tooltip');

    let dragState = null;  // { id, startX, startY, offsetX, offsetY, originX, originY }
    let ctxTotemId = null;
    let toastTimer = null;

    // ========== COORDINATE HELPERS ==========
    function svgPoint(clientX, clientY) {
        const s = svg();
        const pt = s.createSVGPoint();
        pt.x = clientX; pt.y = clientY;
        const ctm = s.getScreenCTM().inverse();
        return pt.matrixTransform(ctm);
    }

    function getNearestLine(y) {
        let best = null, bestDist = Infinity;
        for (const ln of PlantRenderer.LINES) {
            const d = Math.abs(y - ln.c);
            if (d < bestDist) { bestDist = d; best = ln; }
        }
        return best;
    }

    function clampToProductionArea(x, y) {
        const P = PlantRenderer.PROD;
        const R = TotemManager.RADIUS;
        return {
            x: Math.max(P.x + R + 5, Math.min(P.x + P.w - R - 5, x)),
            y: Math.max(P.y + 35 + R, Math.min(P.y + P.h - R - 5, y)),
        };
    }

    // ========== DRAG AND DROP ==========
    function startDrag(e, totemId) {
        e.preventDefault();
        e.stopPropagation();
        hideContextMenu();

        const t = TotemManager.getById(totemId);
        if (!t) return;

        const isTouch = e.type === 'touchstart';
        const cx = isTouch ? e.touches[0].clientX : e.clientX;
        const cy = isTouch ? e.touches[0].clientY : e.clientY;
        const pt = svgPoint(cx, cy);

        dragState = {
            id: totemId,
            offsetX: pt.x - t.x,
            offsetY: pt.y - t.y,
            originX: t.x,
            originY: t.y,
        };

        t.element.classList.add('dragging');
        t.element.setAttribute('filter', 'url(#dragGlow)');

        // Move totem to top of layer
        const layer = document.getElementById('totem-layer');
        layer.appendChild(t.element);

        showSnapGuides(t.y);
    }

    function onDrag(e) {
        if (!dragState) return;
        e.preventDefault();

        const isTouch = e.type === 'touchmove';
        const cx = isTouch ? e.touches[0].clientX : e.clientX;
        const cy = isTouch ? e.touches[0].clientY : e.clientY;
        const pt = svgPoint(cx, cy);

        let nx = pt.x - dragState.offsetX;
        let ny = pt.y - dragState.offsetY;

        // Allow free movement (no clamping during drag for flexibility)
        TotemManager.setPosition(dragState.id, nx, ny);

        // Update snap guides to nearest line
        const nearest = getNearestLine(ny);
        if (nearest) updateSnapGuides(nearest.c);
    }

    function endDrag(e) {
        if (!dragState) return;

        const t = TotemManager.getById(dragState.id);
        if (!t) { dragState = null; return; }

        t.element.classList.remove('dragging');
        t.element.removeAttribute('filter');

        // Snap to nearest line
        const nearest = getNearestLine(t.y);
        if (nearest) {
            const clamped = clampToProductionArea(t.x, nearest.c);
            // Animate snap
            animateSnap(t, clamped.x, clamped.y);
        }

        hideSnapGuides();
        dragState = null;
    }

    function animateSnap(t, targetX, targetY) {
        const startX = t.x, startY = t.y;
        const dx = targetX - startX, dy = targetY - startY;
        const duration = 150;
        const start = performance.now();

        function step(now) {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 3); // ease-out cubic
            const cx = startX + dx * ease;
            const cy = startY + dy * ease;
            TotemManager.setPosition(t.id, cx, cy);
            if (progress < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }

    // ========== SNAP GUIDES ==========
    function showSnapGuides(currentY) {
        const g = document.getElementById('snap-guides');
        g.setAttribute('opacity', '1');
        updateSnapGuides(currentY);
    }

    function updateSnapGuides(highlightY) {
        const g = document.getElementById('snap-guides');
        g.innerHTML = '';
        const P = PlantRenderer.PROD;
        PlantRenderer.LINES.forEach(ln => {
            const isActive = Math.abs(ln.c - highlightY) < 30;
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', P.x);
            line.setAttribute('y1', ln.c);
            line.setAttribute('x2', P.x + P.w);
            line.setAttribute('y2', ln.c);
            line.setAttribute('stroke', isActive ? 'rgba(59,130,246,0.6)' : 'rgba(59,130,246,0.15)');
            line.setAttribute('stroke-width', isActive ? 2 : 0.8);
            line.setAttribute('stroke-dasharray', isActive ? '8 4' : '4 4');
            line.setAttribute('pointer-events', 'none');
            g.appendChild(line);
        });
    }

    function hideSnapGuides() {
        const g = document.getElementById('snap-guides');
        g.setAttribute('opacity', '0');
        g.innerHTML = '';
    }

    // ========== CONTEXT MENU ==========
    function showContextMenu(e, totemId) {
        e.preventDefault();
        e.stopPropagation();

        ctxTotemId = totemId;
        const menu = ctxMenu();
        const t = TotemManager.getById(totemId);

        // Update info line
        const info = document.getElementById('ctx-totem-info');
        const lineName = TotemManager.getLineName(t.y);
        const secName = TotemManager.getSectionName(t.x);
        info.textContent = `Totem #${t.id} — ${lineName} / ${secName}`;

        menu.classList.remove('hidden');

        // Position
        const mx = e.clientX || (e.touches && e.touches[0].clientX) || 0;
        const my = e.clientY || (e.touches && e.touches[0].clientY) || 0;
        menu.style.left = Math.min(mx, window.innerWidth - 200) + 'px';
        menu.style.top = Math.min(my, window.innerHeight - 160) + 'px';
    }

    function hideContextMenu() {
        ctxMenu().classList.add('hidden');
        ctxTotemId = null;
    }

    function handleContextAction(state) {
        if (ctxTotemId == null) return;
        const colorMap = { ballvigilant: 'blue', mgpro: 'yellow' };
        const newColor = colorMap[state];
        if (!newColor) return;

        const t = TotemManager.getById(ctxTotemId);
        const oldLabel = TotemManager.COLORS[t.color].label;
        const newLabel = TotemManager.COLORS[newColor].label;

        TotemManager.setColor(ctxTotemId, newColor);
        showToast(`Totem #${ctxTotemId}: ${oldLabel} → ${newLabel}`);
        hideContextMenu();
    }

    // ========== TOOLTIP ==========
    function showTooltip(e, totemId) {
        const t = TotemManager.getById(totemId);
        if (!t || dragState) return;

        const tip = tooltip();
        const lineName = TotemManager.getLineName(t.y);
        const secName = TotemManager.getSectionName(t.x);
        const colorLabel = TotemManager.COLORS[t.color].label;
        const annotation = TotemManager.getAnnotation(t.id);

        let html = `<strong>Totem #${t.id}</strong> — ${colorLabel}<br>`;
        html += `${lineName} / ${secName}`;
        if (annotation) html += `<br><em style="color:#94a3b8">${annotation}</em>`;

        tip.innerHTML = html;
        tip.classList.remove('hidden');

        const mx = (e.clientX || 0) + 14;
        const my = (e.clientY || 0) - 10;
        tip.style.left = Math.min(mx, window.innerWidth - 220) + 'px';
        tip.style.top = Math.max(my, 10) + 'px';
    }

    function hideTooltip() {
        tooltip().classList.add('hidden');
    }

    // ========== TOAST ==========
    function showToast(msg) {
        const t = toast();
        t.textContent = msg;
        t.classList.remove('hidden');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => t.classList.add('hidden'), 2500);
    }

    // ========== EVENT WIRING ==========
    function wireTotemEvents() {
        const layer = document.getElementById('totem-layer');

        // Delegate mouse/touch events on the totem layer
        layer.addEventListener('mousedown', e => {
            const group = e.target.closest('.totem-group');
            if (!group) return;
            const id = parseInt(group.getAttribute('data-id'));
            if (e.button === 2) return; // right click handled separately
            startDrag(e, id);
        });

        layer.addEventListener('touchstart', e => {
            const group = e.target.closest('.totem-group');
            if (!group) return;
            const id = parseInt(group.getAttribute('data-id'));
            startDrag(e, id);
        }, { passive: false });

        // Context menu (right-click)
        layer.addEventListener('contextmenu', e => {
            const group = e.target.closest('.totem-group');
            if (!group) return;
            const id = parseInt(group.getAttribute('data-id'));
            showContextMenu(e, id);
        });

        // Tooltip on hover
        layer.addEventListener('mouseover', e => {
            const group = e.target.closest('.totem-group');
            if (!group) return;
            const id = parseInt(group.getAttribute('data-id'));
            showTooltip(e, id);
        });

        layer.addEventListener('mouseout', e => {
            const group = e.target.closest('.totem-group');
            if (group) hideTooltip();
        });

        layer.addEventListener('mousemove', e => {
            if (!dragState) {
                const group = e.target.closest('.totem-group');
                if (group) {
                    const id = parseInt(group.getAttribute('data-id'));
                    showTooltip(e, id);
                }
            }
        });
    }

    function wireGlobalEvents() {
        // Global drag handlers
        document.addEventListener('mousemove', onDrag);
        document.addEventListener('mouseup', endDrag);
        document.addEventListener('touchmove', onDrag, { passive: false });
        document.addEventListener('touchend', endDrag);

        // Close context menu on click outside
        document.addEventListener('click', e => {
            if (!ctxMenu().contains(e.target)) hideContextMenu();
        });

        // Context menu actions
        ctxMenu().querySelectorAll('.ctx-item[data-state]').forEach(item => {
            item.addEventListener('click', () => {
                handleContextAction(item.getAttribute('data-state'));
            });
        });

        // Prevent default context menu on SVG
        svg().addEventListener('contextmenu', e => e.preventDefault());

        // Reset button
        document.getElementById('btn-reset').addEventListener('click', () => {
            TotemManager.reset();
            wireTotemEvents(); // Re-wire after reset re-renders elements
            showToast('Posições e estados resetados');
        });

        // Hide tooltip during drag
        document.addEventListener('mousemove', () => {
            if (dragState) hideTooltip();
        });
    }

    // ========== INITIALIZATION ==========
    function init() {
        PlantRenderer.render('plant-svg');
        TotemManager.init();
        wireTotemEvents();
        wireGlobalEvents();
    }

    // Boot when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
