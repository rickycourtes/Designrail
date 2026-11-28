// dropdown: open, close and keyboard for every .dropdown on the page.
// Call once: dropdowns(); it delegates, so dropdowns added later work too.
export function dropdowns(root = document) {
  const close = (dd, focus) => {
    const btn = dd.querySelector('[aria-haspopup]');
    const menu = dd.querySelector('.menu');
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (focus) btn.focus();
  };
  const open = (dd) => {
    const btn = dd.querySelector('[aria-haspopup]');
    const menu = dd.querySelector('.menu');
    root.querySelectorAll('.dropdown').forEach((o) => o !== dd && close(o));
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    menu.querySelector('.menu-item')?.focus();
  };
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('.dropdown > [aria-haspopup]');
    if (btn) { const dd = btn.parentElement; dd.querySelector('.menu').hidden ? open(dd) : close(dd); return; }
    const item = e.target.closest('.menu-item');
    root.querySelectorAll('.dropdown').forEach((dd) => { if (!dd.contains(e.target) || item) close(dd, !!item && dd.contains(item)); });
  });
  root.addEventListener('keydown', (e) => {
    const dd = e.target.closest?.('.dropdown');
    if (!dd) return;
    const items = [...dd.querySelectorAll('.menu-item:not([disabled])')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { close(dd, true); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { if (dd.querySelector('.menu').hidden) open(dd); else items[(i + 1) % items.length]?.focus(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { items[(i - 1 + items.length) % items.length]?.focus(); e.preventDefault(); }
    else if (e.key === 'Home') { items[0]?.focus(); e.preventDefault(); }
    else if (e.key === 'End') { items[items.length - 1]?.focus(); e.preventDefault(); }
    else if (e.key === 'Tab') close(dd);
  });
}
