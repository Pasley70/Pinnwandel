// Safari mit dauerhaft sichtbaren Scrollbalken (Maus angeschlossen oder Systemeinstellung „Immer“):
// Der Balken der Seite blieb beim Scrollen mit dem Scrollrad stehen und sprang erst beim Fensterwechsel nach
// (Safari 18.6, macOS 13). Selbst gestaltete Balken zeichnet Safari als Teil der Seite statt über macOS.
// Die Klasse schaltet sie ein (css/app.css); eingeblendete dünne Balken und andere Browser bleiben, wie sie sind.

export function fixSafariScrollbars() {
  if (!window.CSS?.supports?.('font', '-apple-system-body')) return; // kennt nur Safari
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;top:-200px;left:0;width:100px;height:100px;overflow:scroll;visibility:hidden';
  document.body.append(probe);
  const check = () => {
    if (probe.offsetWidth === probe.clientWidth) return false; // Balken liegen über dem Inhalt
    document.documentElement.classList.add('own-scrollbars');
    probe.remove();
    return true;
  };
  if (check()) return;
  // Safari meldet die Art der Balken manchmal erst nach dem Start, oder die Maus kommt später dazu.
  const ro = new ResizeObserver(() => { if (check()) ro.disconnect(); });
  ro.observe(probe);
}
