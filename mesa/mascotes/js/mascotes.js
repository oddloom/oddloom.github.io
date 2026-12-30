/* Arte dos mascotes em tiras PNG (geradas por ferramentas/recortar.js). */
(() => {
  const states = { idle: 3, walk: 4, happy: 3, attack: 3, hit: 3, faint: 3, sleep: 3, eat: 3 };
  const hex = (s) => /^#[0-9a-f]{6}$/i.test(s || '');
  window.ArenaArte = {
    states, validColor: hex,
    preparar(especie, poses) { poses.forEach(p => { new Image().src = 'arte/sprites/' + especie + '-' + p + '.webp?v=2'; }); },
    renderSprites(root) {
      root.querySelectorAll('[data-sprite]').forEach(el => {
        const d = el.dataset;
        el.style.backgroundImage = 'url(arte/sprites/' + d.sprite + '-' + d.pose + '.webp?v=2)';
        el.style.setProperty('--quadros', states[d.pose]);
      });
    }
  };
})();
