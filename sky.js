'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const el = document.documentElement;
  const body = document.body;
  const lobby = byId('lobby');
  const canvas = byId('flight');
  const play = byId('play');
  const screenButton = byId('screen');
  const manual = byId('manual');
  const trailer = byId('trailer');
  const film = byId('film');
  const problem = byId('problem');
  const progress = byId('progress');
  const scene = byId('scene');
  if (!scene.complete && scene.decode) {
    scene.classList.add('pending');
    scene.decode().finally(() => scene.classList.remove('pending')).catch(() => {});
  }
  const touch = matchMedia('(pointer:coarse)').matches;
  const normalCorners = byId('corners').getAttribute('d');
  const build = 'Build/Browser';
  const revision = '?v=1.0.0';
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const sparks = byId('sparks');
    for (let i=0; i<(touch?16:37); i++) {
      const mote = document.createElement('i');
      const random = Math.random;
      const seconds = 5 + random() * 15;
      mote.style.setProperty('--y', (29 + random() * 89) + 'vh');
      mote.style.setProperty('--h', (-10 - random()*34) + 'vh');
      mote.style.setProperty('--t', seconds + 's');
      mote.style.setProperty('--d', -seconds*random() + 's');
      mote.style.setProperty('--r', (1.1 + random() * 2.2) + 'px');
      sparks.append(mote);
    }
  }

  function fullscreenState() {
    const on = !!document.fullscreenElement;
    const label = on ? 'Выйти из полноэкранного режима' : 'На весь экран';
    screenButton.title = label;
    screenButton.setAttribute('aria-label', label);
    byId('corners').setAttribute('d',on?'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3':normalCorners);
  }
  if (!document.fullscreenEnabled) screenButton.hidden = true;
  document.addEventListener('fullscreenchange', fullscreenState);
  screenButton.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen({navigationUI:'hide'});
    } catch { screenButton.hidden = true; }
  };
  byId('guide').onclick = () => manual.showModal();
  byId('preview').onclick = () => {
    if (!film.hasAttribute('src')) {
      film.poster = 'art/flight.jpg';
      film.src = 'art/flight.mp4';
    }
    trailer.showModal();
    film.play().catch(() => { /* The native player also provides Play. */ });
  };
  trailer.onclose = () => {
    film.pause();
    film.currentTime = 0;
  };
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (dialog !== event.target) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
        dialog.close();
    });
  }
  byId('return').onclick = () => location.reload();
  byId('again').onclick = () => location.reload();
  function fail(message) {
    if (body.dataset.state === 'error') return;
    body.dataset.state = 'error';
    lobby.hidden = false;
    lobby.inert = false;
    canvas.hidden = true;
    progress.hidden = true;
    play.hidden = false;
    play.disabled = false;
    byId('guide').disabled = false;
    byId('preview').disabled = false;
    byId('because').textContent = message;
    if (!problem.open) problem.showModal();
  }
  function showProgress(fraction) {
    const percent = Math.min(100, Math.round(100*fraction));
    byId('bar').style.width = percent + '%';
    byId('value').textContent = percent + '%';
    byId('phase').textContent = percent < 87 ? 'Загрузка · 69 МБ' : percent < 100 ? 'Подготовка полёта' : 'Игра готова';
  }
  function loadUnity() {
    return new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = () => reject(new Error('Unity loader unavailable'));
      script.src = build + '.loader.js' + revision;
      document.head.appendChild(script);
    });
  }

  canvas.oncontextmenu = event => event.preventDefault();
  canvas.addEventListener('pointerdown', () => canvas.focus({preventScroll:true}));
  document.addEventListener('keydown', event => {
    if (body.dataset.state === 'home' && event.key === 'Enter' && event.target === body && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      if (!event.repeat) play.click();
    }
    if (body.dataset.state === 'playing' && ['Tab','Backspace','Space','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(event.code))
      event.preventDefault();
  });
  play.onclick = async () => {
    if (body.dataset.state === 'error') { location.reload(); return; }
    if (body.dataset.state !== 'home') return;
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe || typeof WebAssembly === 'undefined') {
      fail('Нужны WebGL 2 и WebAssembly. Включите аппаратное ускорение в браузере или скачайте версию для Windows.');
      return;
    }
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    body.dataset.state = 'loading';
    byId('guide').disabled = true;
    byId('preview').disabled = true;
    play.disabled = true;
    play.hidden = true;
    progress.hidden = false;
    showProgress(0);
    canvas.hidden = false;
    if (touch && document.fullscreenEnabled && !document.fullscreenElement)
      el.requestFullscreen({navigationUI:'hide'}).catch(() => {});
    try {
      await loadUnity();
      const longSide = Math.max(innerWidth,innerHeight);
      const shortSide = Math.min(innerWidth,innerHeight);
      const scale = Math.min(devicePixelRatio || 1, (touch ? 1366 : 2048)/longSide, (touch ? 768 : 1152)/shortSide);
      const config = {
        dataUrl: build + '.data.unityweb' + revision,
        frameworkUrl: build + '.framework.js.unityweb' + revision,
        codeUrl: build + '.wasm.unityweb' + revision,
        streamingAssetsUrl: 'StreamingAssets',
        companyName: 'Aerie',
        productName: 'Ashen Wings',
        productVersion: '1.0.0',
        devicePixelRatio: scale,
        matchWebGLToCanvasSize: true,
        autoSyncPersistentDataPath: true,
        showBanner(message,type) {
          if (type !== 'error') { console.info(message); return; }
          console.error(message);
          fail('Браузер не смог открыть игру. Обновите страницу и проверьте, что аппаратное ускорение включено.');
        }
      };
      await createUnityInstance(canvas, config, fraction => showProgress(Math.max(.02, fraction*.97)));
      if (body.dataset.state === 'error') return;
      showProgress(1);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      body.dataset.state = 'playing';
      lobby.inert = true;
      canvas.focus({preventScroll:true});
      setTimeout(() => {
        if (body.dataset.state === 'playing') {
          lobby.hidden = true;
          byId('sparks').replaceChildren();
        }
      },620);
    } catch (error) {
      console.error(error);
      fail('Не удалось загрузить игру. Проверьте соединение и обновите страницу. При нехватке памяти закройте другие вкладки.');
    }
  };
})();
