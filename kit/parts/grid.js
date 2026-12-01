// cardLinks: a .card.link's pill row sits above the title link's cover so it
// can scroll sideways, which also means it takes the press; hand a click on
// it to the card's link.
export function cardLinks(root = document) {
  root.addEventListener('click', (e) => {
    const row = e.target.closest?.('.card.link .pill-row');
    if (row && !e.defaultPrevented) row.closest('.card')?.querySelector('h3 a')?.click();
  });
}
