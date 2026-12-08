import {ui} from '../shared/profile.js';

export function widthGuide(container, controls) {
  const key = 'paseo-agent-graph-width-ratio';
  const badge = document.createElement('output');
  badge.hidden = true;
  badge.style.cssText = 'position:absolute;top:40px;right:8px;z-index:2;pointer-events:none;padding:3px 7px;border-radius:4px;background:var(--graph-bg);color:var(--graph-ink);font:600 12px system-ui;box-shadow:0 0 0 1px var(--graph-edge)';
  container.append(badge);
  const button = document.createElement('button');
  function showReference() {
    const target = Number(localStorage.getItem(key));
    button.textContent = ui.referenceWidth + (target ? ' · ' + (target*100).toFixed(1) + '%' : '');
  }
  controls.addEventListener('toggle', showReference);
  showReference();
  controls.append(button);
  const ratio = () => container.clientWidth / window.innerWidth;
  button.onclick = () => {
    localStorage.setItem(key, String(ratio()));
    showReference();
  };
  const hide = () => { badge.hidden = true; };
  window.addEventListener('pointerup', hide, true);
  window.addEventListener('pointercancel', hide, true);
  window.addEventListener('blur', hide);
  let lastWidth = container.clientWidth;
  return {
    resize() {
      const width = container.clientWidth;
      if (width !== lastWidth && width && document.body.style.cursor === 'col-resize') {
        const current = ratio(), target = Number(localStorage.getItem(key));
        const matched = target > 0 && Math.abs(target-current) <= .005;
        badge.style.color = matched ? 'var(--graph-match)' : 'var(--graph-ink)';
        badge.textContent = (current*100).toFixed(1) + '% · ' + width + 'px' +
          (target ? ' / ' + (target*100).toFixed(1) + '%' : '');
        badge.hidden = false;
      } else if (!width || document.body.style.cursor !== 'col-resize') hide();
      lastWidth = width;
    },
    dispose() {
      window.removeEventListener('pointerup', hide, true);
      window.removeEventListener('pointercancel', hide, true);
      window.removeEventListener('blur', hide);
    }
  };
}

