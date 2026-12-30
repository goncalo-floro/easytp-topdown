"use strict";
// Ctrl+Z e Ctrl+Y (no Mac, ⌘Z e ⇧⌘Z), onde quer que a pessoa esteja na página. Igual em todas as ferramentas easytp.
globalThis.Keys = (() => {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform ?? ""); let act = null;
  /** Também serve para as teclas que uma moldura manda por mensagem: { key, ctrlKey, metaKey, shiftKey }. */
  function press(event) {
    const key = String(event.key).toLowerCase();
    if (!act || !(event.ctrlKey || event.metaKey) || event.altKey || !["z", "y"].includes(key) || document.querySelector("dialog[open]") || act.blocked?.()) return; // numa janela aberta, as teclas são dela
    event.preventDefault?.();
    const field = document.activeElement; if (field?.matches("input, textarea, select")) field.blur(); // o que se estava a escrever conta como uma mudança
    key === "y" || event.shiftKey ? act.redo() : act.undo();
  }
  function setup(options) {
    act = options; addEventListener("keydown", press);
    for (const [id, keys, aria] of [["undo", mac ? "⌘Z" : "Ctrl+Z", "Control+Z Meta+Z"], ["redo", mac ? "⇧⌘Z" : "Ctrl+Y", "Control+Y Meta+Shift+Z"]]) { const b = document.getElementById(id); b.title = `${b.textContent.trim()} (${keys})`; b.setAttribute("aria-keyshortcuts", aria); }
  }
  return { setup, press };
})();
