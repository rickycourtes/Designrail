// toast(message, { action: { label, onClick }, timeout }) → dismiss()
export function toast(message, { action, timeout = 4000 } = {}) {
  let region = document.querySelector('.toasts');
  if (!region) {
    region = document.createElement('div');
    region.className = 'toasts';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  const el = document.createElement('div');
  el.className = 'toast';
  const text = document.createElement('span');
  text.textContent = message;
  el.append(text);
  const dismiss = () => {
    if (!el.isConnected) return;
    el.classList.add('leaving');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 400);
  };
  if (action) {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.textContent = action.label;
    btn.addEventListener('click', () => { action.onClick?.(); dismiss(); });
    el.append(btn);
  }
  region.append(el);
  if (timeout) setTimeout(dismiss, timeout);
  return dismiss;
}
