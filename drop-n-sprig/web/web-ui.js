/* Standalone web controls for DropNSprig (replaces the macOS menu bar when opened in a browser).
   Inert when running inside the macOS Swift WKWebView host (window.webkit.messageHandlers.droplet). */
(function () {
  const hosted = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.droplet);
  const q = new URLSearchParams(location.search);
  const saver = q.get('saver') === '1' || !!window.__SAVER || !!(window.WALLPAPER && window.WALLPAPER.saver);
  if (hosted || saver) return;

  const style = document.createElement('style');
  style.textContent = `
    .dns-dock {
      position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 30;
      display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-radius: 999px;
      max-width: calc(100vw - 24px); flex-wrap: wrap; justify-content: center;
      font: 600 12px/1.2 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; color: #1f3d55;
      background: rgba(240, 249, 255, 0.58); backdrop-filter: blur(16px) saturate(1.4); -webkit-backdrop-filter: blur(16px) saturate(1.4);
      border: 1px solid rgba(255, 255, 255, 0.65); box-shadow: 0 8px 28px rgba(25, 65, 105, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.7);
      user-select: none; transition: background .5s, color .5s, border-color .5s, opacity .3s;
    }
    .dns-dock.night, .dns-pop.night, .dns-modal.night {
      color: #d6e4e8; background: rgba(12, 22, 28, 0.72); border-color: rgba(150, 190, 200, 0.22);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }
    .dns-sep { width: 1px; height: 22px; background: rgba(31, 61, 85, 0.16); margin: 0 2px; }
    .night .dns-sep { background: rgba(214, 228, 232, 0.18); }
    .dns-btn {
      position: relative; display: inline-flex; align-items: center; gap: 6px;
      height: 32px; padding: 0 11px; border-radius: 999px; border: 1px solid transparent;
      background: rgba(255, 255, 255, 0.62); color: inherit; font: inherit; cursor: pointer;
      box-shadow: 0 1px 4px rgba(25, 65, 105, 0.12); transition: transform .12s, background .18s, border-color .18s;
      white-space: nowrap;
    }
    .night .dns-btn { background: rgba(40, 62, 74, 0.78); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3); }
    .dns-btn:hover { background: rgba(255, 255, 255, 0.9); transform: translateY(-1px); }
    .night .dns-btn:hover { background: rgba(65, 95, 110, 0.92); }
    .dns-btn:active { transform: scale(0.94); }
    .dns-btn[aria-expanded="true"], .dns-btn.is-on { border-color: #2f7ec4; background: rgba(220, 240, 255, 0.92); color: #123656; }
    .night .dns-btn[aria-expanded="true"], .night .dns-btn.is-on { border-color: #7cc4f0; background: rgba(40, 90, 125, 0.92); color: #eef8ff; }
    .dns-btn:focus-visible { outline: 2px solid #2f7ec4; outline-offset: 2px; }
    .dns-btn svg { width: 15px; height: 15px; flex: none; }
    .dns-badge {
      position: absolute; top: -5px; right: -4px; min-width: 16px; height: 16px; padding: 0 4px;
      border-radius: 999px; background: #e2475c; color: #fff; font: 700 10px/16px -apple-system, system-ui, sans-serif;
      text-align: center; display: none;
    }
    .dns-badge.on { display: block; }
    .dns-pop {
      position: fixed; left: 50%; bottom: 68px; transform: translateX(-50%); z-index: 35;
      width: min(460px, calc(100vw - 24px)); padding: 14px 16px; border-radius: 18px;
      font: 600 12px/1.35 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; color: #1f3d55;
      background: rgba(244, 250, 255, 0.86); backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: blur(18px) saturate(1.4);
      border: 1px solid rgba(255, 255, 255, 0.72); box-shadow: 0 14px 36px rgba(25, 65, 105, 0.24);
      user-select: none;
    }
    .dns-pop[hidden] { display: none; }
    .dns-pop h3 { margin: 0 0 8px; font-size: 11px; text-transform: uppercase; letter-spacing: .07em; opacity: .7; }
    .dns-pop h3:not(:first-child) { margin-top: 12px; }
    .dns-grid { display: flex; flex-wrap: wrap; gap: 6px; }
    .dns-chip {
      display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 10px;
      border: 1px solid rgba(31, 61, 85, 0.14); background: rgba(255, 255, 255, 0.72); color: inherit;
      font: 600 12px/1 -apple-system, system-ui, sans-serif; cursor: pointer;
    }
    .night .dns-chip { background: rgba(40, 62, 74, 0.78); border-color: rgba(150, 190, 200, 0.2); }
    .dns-chip:hover { background: rgba(255, 255, 255, 0.96); }
    .night .dns-chip:hover { background: rgba(65, 95, 110, 0.95); }
    .dns-chip[aria-pressed="true"] { border-color: #2f7ec4; background: rgba(210, 236, 255, 0.95); color: #123656; }
    .night .dns-chip[aria-pressed="true"] { border-color: #7cc4f0; background: rgba(45, 98, 134, 0.95); color: #fff; }
    .dns-swatch { width: 12px; height: 12px; border-radius: 50%; border: 1px solid rgba(0, 0, 0, 0.2); flex: none; }
    .dns-credit {
      position: fixed; right: 14px; bottom: 10px; z-index: 25;
      font: 500 11px/1.2 -apple-system, system-ui, sans-serif; color: rgba(24, 52, 74, 0.65);
      display: flex; align-items: center; gap: 6px; user-select: none;
    }
    .dns-credit.night { color: rgba(214, 228, 232, 0.58); }
    .dns-credit button {
      background: none; border: 0; padding: 0; color: inherit; font: inherit;
      text-decoration: underline; text-underline-offset: 2px; cursor: pointer;
    }
    .dns-modal-back {
      position: fixed; inset: 0; z-index: 50; background: rgba(10, 22, 34, 0.52);
      display: grid; place-items: center; padding: 20px;
    }
    .dns-modal-back[hidden] { display: none; }
    .dns-modal {
      width: min(460px, 100%); padding: 20px 22px; border-radius: 18px;
      font: 500 13.5px/1.5 -apple-system, system-ui, sans-serif; color: #1f3d55;
      background: rgba(246, 251, 255, 0.95); backdrop-filter: blur(18px);
      border: 1px solid rgba(255, 255, 255, 0.8); box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
    }
    .dns-modal h2 { margin: 0 0 8px; font-size: 17px; }
    .dns-modal p { margin: 0 0 10px; }
    .dns-modal ul { margin: 0 0 14px; padding-left: 18px; }
    .dns-modal li { margin-bottom: 4px; }
    .dns-modal a { color: #2468a6; }
    .dns-modal.night a { color: #8ad0ff; }
    .dns-hud-hidden [data-testid="stats-bar"], .dns-hud-hidden .dns-dock, .dns-hud-hidden .dns-pop { opacity: 0; pointer-events: none; }
    .dns-show-hud {
      position: fixed; left: 14px; bottom: 14px; z-index: 35; display: none;
    }
    .dns-hud-hidden .dns-show-hud { display: inline-flex; }
    @media (max-width: 720px) {
      .dns-credit { right: auto; left: 14px; bottom: auto; top: 8px; }
      .dns-dock { bottom: 10px; padding: 5px 6px; gap: 4px; }
      .dns-btn { height: 30px; padding: 0 9px; font-size: 11.5px; }
    }
  `;
  document.head.appendChild(style);

  const ICONS = {
    feed: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#fff" stroke="#c8202c" stroke-width="1.5"/><path d="M12 12 L12 3 A9 9 0 0 1 18.4 5.6 Z M12 12 L21 12 A9 9 0 0 1 18.4 18.4 Z M12 12 L12 21 A9 9 0 0 1 5.6 18.4 Z M12 12 L3 12 A9 9 0 0 1 5.6 5.6 Z" fill="#d9232f"/></svg>',
    pet: '<svg viewBox="0 0 24 24"><path d="M12 20.5 C5 15.5 2.5 12 2.5 8.6 A4.6 4.6 0 0 1 12 6.4 A4.6 4.6 0 0 1 21.5 8.6 C21.5 12 19 15.5 12 20.5 Z" fill="#ff5277"/></svg>',
    clean: '<svg viewBox="0 0 24 24"><path d="M12 2 L13.6 9.4 L21 11 L13.6 12.6 L12 20 L10.4 12.6 L3 11 L10.4 9.4 Z" fill="#f2b632"/><path d="M19 15 L19.7 17.3 L22 18 L19.7 18.7 L19 21 L18.3 18.7 L16 18 L18.3 17.3 Z" fill="#7cc4f0"/></svg>',
    battle: '<svg viewBox="0 0 24 24"><path d="M4 3 L13 12 L11 14 L2 5 V3 Z M20 3 L11 12 L13 14 L22 5 V3 Z" fill="#7a8a99"/><path d="M5 15 L9 19 L7 21 L3 17 Z M19 15 L15 19 L17 21 L21 17 Z" fill="#c8902c"/></svg>'
  };

  const ACTS = [
    ['dance', 'Dance'],
    ['fly', 'Fly'],
    ['buildSnowman', 'Build snowman'],
    ['catchSnow', 'Catch snowflakes'],
    ['twins', 'Split in two'],
    ['stargaze', 'Stargaze'],
    ['bellySlide', 'Belly-slide'],
    ['bubbles', 'Blow bubbles'],
    ['kickBall', 'Kick ball'],
    ['ballWithSprig', 'Play catch'],
    ['buildTower', 'Stack blocks'],
    ['spinTop', 'Spin a top'],
    ['nap', 'Nap in nest']
  ];

  const TODS = [
    ['auto', 'Clock (auto)'],
    ['morning', 'Morning'],
    ['day', 'Day'],
    ['evening', 'Evening'],
    ['night', 'Night']
  ];

  function rgbCss(arr) {
    return 'rgb(' + arr.map((v) => Math.round(v * 255)).join(',') + ')';
  }

  function mount() {
    if (document.querySelector('[data-testid="dns-dock"]')) return;
    const dock = document.createElement('div');
    dock.className = 'dns-dock';
    dock.setAttribute('data-web-ui', '1');
    dock.setAttribute('data-testid', 'dns-dock');
    dock.innerHTML = `
      <button type="button" class="dns-btn" data-act="feed" data-testid="dns-feed">${ICONS.feed}<span>Feed</span></button>
      <button type="button" class="dns-btn" data-act="pet" data-testid="dns-pet">${ICONS.pet}<span>Pet</span></button>
      <button type="button" class="dns-btn" data-act="clean" data-testid="dns-clean">${ICONS.clean}<span>Clean</span><span class="dns-badge" id="dns-poop-badge"></span></button>
      <button type="button" class="dns-btn" data-act="battle" data-testid="dns-battle">${ICONS.battle}<span>Battle!</span></button>
      <span class="dns-sep" aria-hidden="true"></span>
      <button type="button" class="dns-btn" data-pop="do" aria-expanded="false" data-testid="dns-do-btn">Do&hellip;</button>
      <button type="button" class="dns-btn" data-pop="forms" aria-expanded="false" data-testid="dns-forms-btn">Forms&hellip;</button>
      <button type="button" class="dns-btn" data-pop="look" aria-expanded="false" data-testid="dns-look-btn">Look &amp; sky&hellip;</button>
      <button type="button" class="dns-btn" data-act="hud" title="Hide controls (H)" data-testid="dns-hide-hud">Hide UI</button>
    `;

    const pop = document.createElement('div');
    pop.className = 'dns-pop';
    pop.hidden = true;
    pop.setAttribute('data-web-ui', '1');
    pop.setAttribute('data-testid', 'dns-pop');

    const showBtn = document.createElement('button');
    showBtn.type = 'button';
    showBtn.className = 'dns-btn dns-show-hud';
    showBtn.setAttribute('data-web-ui', '1');
    showBtn.setAttribute('data-testid', 'dns-show-hud');
    showBtn.textContent = 'Show UI';

    const credit = document.createElement('div');
    credit.className = 'dns-credit';
    credit.setAttribute('data-web-ui', '1');
    credit.setAttribute('data-testid', 'dns-credit');
    credit.innerHTML = '<span>DropNSprig &middot; Key Clark</span><button type="button" id="dns-credits-open" data-testid="dns-credits-open">Credits</button>';

    const modalBack = document.createElement('div');
    modalBack.className = 'dns-modal-back';
    modalBack.hidden = true;
    modalBack.setAttribute('data-web-ui', '1');
    modalBack.setAttribute('data-testid', 'dns-credits-modal');
    modalBack.innerHTML = `
      <div class="dns-modal" role="dialog" aria-modal="true" aria-label="DropNSprig credits">
        <h2>DropNSprig</h2>
        <p>A live 3D ocean plaza with Drop (a jelly droplet) and Sprig (its robot-elf friend), converted from the macOS wallpaper app to run directly in the browser.</p>
        <ul>
          <li><b>Creator, procedural 3D art &amp; shaders:</b> Key Clark</li>
          <li><b>Graphics &amp; code libraries:</b> Zero external libraries &mdash; pure WebGPU and WGSL shaders in <code>ocean.js</code>, <code>water.js</code>, and <code>styles.js</code></li>
          <li><b>Source:</b> <a href="https://github.com/MaterDev/study-hub_projects/tree/main/drop-n-sprig" target="_blank" rel="noopener">MaterDev/study-hub_projects (drop-n-sprig)</a>, forked from <a href="https://github.com/MaterDev/DropNSprig" target="_blank" rel="noopener">MaterDev/DropNSprig</a></li>
          <li><b>Tips:</b> Click anywhere on the plaza to hop there, click Drop to pet it, click the sun or moon in the sky, or press <code>H</code> to hide the UI.</li>
        </ul>
        <button type="button" class="dns-btn" id="dns-credits-close" data-testid="dns-credits-close">Close</button>
      </div>
    `;

    document.body.appendChild(dock);
    document.body.appendChild(pop);
    document.body.appendChild(showBtn);
    document.body.appendChild(credit);
    document.body.appendChild(modalBack);

    let openPop = null;
    function setPop(kind) {
      openPop = openPop === kind ? null : kind;
      dock.querySelectorAll('[data-pop]').forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.pop === openPop)));
      if (!openPop) { pop.hidden = true; return; }
      pop.hidden = false;
      renderPop();
    }

    function renderPop() {
      const D = window.droplet;
      if (!D) return;
      if (openPop === 'do') {
        pop.innerHTML = '<h3>Things they do</h3><div class="dns-grid">' +
          ACTS.map(([k, l]) => `<button type="button" class="dns-chip" data-do="${k}" data-testid="dns-do-${k}">${l}</button>`).join('') +
          '</div>';
      } else if (openPop === 'forms') {
        const cur = D.b.mani || '';
        pop.innerHTML = '<h3>Drop\'s forms</h3><div class="dns-grid">' +
          `<button type="button" class="dns-chip" data-form="" aria-pressed="${cur === ''}" data-testid="dns-form-plain">Plain</button>` +
          D.forms.map((k) => `<button type="button" class="dns-chip" data-form="${k}" aria-pressed="${cur === k}" data-testid="dns-form-${k}">${D.formNames[k] || k}</button>`).join('') +
          '</div>';
      } else if (openPop === 'look') {
        const S = window.STYLES || { droplet: {}, helper: {} };
        const tod = D.getTod() || 'auto';
        const paused = D.getPaused();
        pop.innerHTML =
          '<h3>Droplet style</h3><div class="dns-grid">' +
          Object.entries(S.droplet).map(([k, v]) => `<button type="button" class="dns-chip" data-style-kind="droplet" data-style-key="${k}" aria-pressed="${D.style.d === k}" data-testid="dns-dstyle-${k}"><span class="dns-swatch" style="background:${rgbCss(v.color)}"></span>${v.name}</button>`).join('') +
          '</div><h3>Sprig style</h3><div class="dns-grid">' +
          Object.entries(S.helper).map(([k, v]) => `<button type="button" class="dns-chip" data-style-kind="helper" data-style-key="${k}" aria-pressed="${D.style.h === k}" data-testid="dns-hstyle-${k}"><span class="dns-swatch" style="background:${rgbCss(v.body)}"></span>${v.name}</button>`).join('') +
          '</div><h3>Time of day</h3><div class="dns-grid">' +
          TODS.map(([k, l]) => `<button type="button" class="dns-chip" data-tod="${k}" aria-pressed="${tod === k}" data-testid="dns-tod-${k}">${l}</button>`).join('') +
          '</div><h3>Session</h3><div class="dns-grid">' +
          `<button type="button" class="dns-chip" data-sess="pause" aria-pressed="${paused}" data-testid="dns-pause">${paused ? 'Resume scene' : 'Pause scene'}</button>` +
          '<button type="button" class="dns-chip" data-sess="reset" data-testid="dns-reset">New random pet</button></div>';
      }
    }

    dock.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.pop) { setPop(b.dataset.pop); return; }
      const act = b.dataset.act;
      if (act === 'feed') window.petFeed && window.petFeed();
      else if (act === 'pet') window.petPet && window.petPet();
      else if (act === 'clean') window.petClean && window.petClean();
      else if (act === 'battle') window.petBattle && window.petBattle();
      else if (act === 'hud') { setPop(null); document.body.classList.add('dns-hud-hidden'); }
    });

    showBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      document.body.classList.remove('dns-hud-hidden');
    });

    pop.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b || !window.droplet) return;
      if (b.dataset.do) { window.droplet.do(b.dataset.do); setPop(null); }
      else if ('form' in b.dataset) {
        if (b.dataset.form) window.droplet.manifest(b.dataset.form);
        else window.droplet.clearManifest();
        renderPop();
      } else if (b.dataset.styleKind) {
        window.setStyle && window.setStyle(b.dataset.styleKind, b.dataset.styleKey);
        renderPop();
      } else if (b.dataset.tod) {
        window.setTimeOfDay && window.setTimeOfDay(b.dataset.tod === 'auto' ? null : b.dataset.tod);
        renderPop();
      } else if (b.dataset.sess === 'pause') {
        window.setPaused && window.setPaused(!window.droplet.getPaused());
        renderPop();
      } else if (b.dataset.sess === 'reset') {
        window.droplet.resetPet();
        renderPop();
      }
    });

    credit.querySelector('#dns-credits-open').addEventListener('click', (e) => {
      e.stopPropagation();
      setPop(null);
      modalBack.hidden = false;
    });
    modalBack.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target === modalBack || e.target.id === 'dns-credits-close') modalBack.hidden = true;
    });

    addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { setPop(null); modalBack.hidden = true; }
      else if ((e.key === 'h' || e.key === 'H') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setPop(null);
        document.body.classList.toggle('dns-hud-hidden');
      }
    });

    addEventListener('click', (e) => {
      if (openPop && !e.target.closest('[data-web-ui]')) setPop(null);
    });

    const poopBadge = document.getElementById('dns-poop-badge');
    const modalBox = modalBack.querySelector('.dns-modal');
    setInterval(() => {
      const D = window.droplet;
      if (!D) return;
      const isNight = D.getNight() > 0.5;
      dock.classList.toggle('night', isNight);
      pop.classList.toggle('night', isNight);
      credit.classList.toggle('night', isNight);
      modalBox.classList.toggle('night', isNight);
      const dirty = D.pet.poops.filter((p) => p.clean < 0).length;
      poopBadge.textContent = dirty ? String(dirty) : '';
      poopBadge.classList.toggle('on', dirty > 0);
    }, 350);
  }

  if (window.droplet) mount();
  else window.addEventListener('dropnsprig:ready', mount, { once: true });
})();
