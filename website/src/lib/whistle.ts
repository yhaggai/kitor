export {};

// Transparent frames from Kitor-Whistle-Pair, arranged ten per row at 30 fps.
const sprite = new Image();
const sound = new Audio();
const canvas = document.createElement("canvas");
canvas.width = 340;
canvas.height = 240;
canvas.setAttribute("aria-hidden", "true");
const context = canvas.getContext("2d");
let animation = 0;

function play(brand: HTMLAnchorElement) {
  cancelAnimationFrame(animation);
  canvas.remove();
  if (!sprite.src) sprite.src = "/whistle.webp";
  if (!sound.src) sound.src = "/whistle.m4a";
  sound.currentTime = 0;
  let silentStart: number | undefined;
  sound.play().catch(() => {
    // A browser may block audio following navigation to the home page.
    silentStart = performance.now();
  });

  function draw() {
    const time = silentStart === undefined ? sound.currentTime : (performance.now() - silentStart) / 1000;
    const frame = Math.floor(time * 30);
    if (frame >= 95 || (silentStart === undefined && sound.ended)) {
      canvas.remove();
      return;
    }
    if (context && sprite.naturalWidth && sprite.complete) {
      context.clearRect(0, 0, 340, 240);
      context.drawImage(sprite, (frame % 10) * 340, Math.floor(frame / 10) * 240, 340, 240, 0, 0, 340, 240);
      if (!canvas.isConnected) brand.append(canvas);
    }
    animation = requestAnimationFrame(draw);
  }
  draw();
}

const pending = "kitor-whistle-home";
const header = document.querySelector<HTMLAnchorElement>(".site-header .brand");
if (header && header.pathname === location.pathname) {
  try {
    const target = sessionStorage.getItem(pending);
    sessionStorage.removeItem(pending);
    if (target === location.href) play(header);
  } catch { /* Storage is optional. */ }
}

document.querySelectorAll<HTMLAnchorElement>("a.brand").forEach(brand => {
  brand.addEventListener("click", event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (brand.origin !== location.origin) return;
    if (brand.pathname !== location.pathname) {
      try {
        sessionStorage.setItem(pending, brand.href);
      } catch { /* Keep the native home link working. */ }
      return;
    }
    event.preventDefault();
    if (location.href !== brand.href) history.pushState(null, "", brand.href);
    window.scrollTo(0, 0);
    play(header ?? brand);
  });
});
