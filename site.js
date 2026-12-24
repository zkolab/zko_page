(() => {
  function revealLinkedDetails() {
    if (!location.hash) return;
    let target;
    try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); }
    catch { return; }
    if (!target) return;

    const initialTarget = target;
    let opened = false;
    for (let group = target.closest('details'); group; group = group.parentElement.closest('details')) {
      if (group.open) continue;
      group.open = true;
      opened = true;
    }
    if (opened) requestAnimationFrame(() => initialTarget.scrollIntoView({ block: 'start' }));
  }

  revealLinkedDetails();
  addEventListener('hashchange', revealLinkedDetails);
})();
