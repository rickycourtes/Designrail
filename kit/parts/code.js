// copyCode: a press on a .codeblock .copy button copies its data-copy text and
// shows its .done look for a moment.
export function copyCode(root = document) {
  root.addEventListener('click', async (e) => {
    const btn = e.target.closest?.('.codeblock .copy');
    if (!btn) return;
    await navigator.clipboard.writeText(btn.dataset.copy ?? '');
    btn.classList.add('copied');
    setTimeout(() => btn.classList.remove('copied'), 1500);
  });
}
