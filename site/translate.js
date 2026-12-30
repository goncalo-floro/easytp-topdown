"use strict";
// Outras línguas, com o tradutor do próprio browser (Chrome e Edge). É igual ao do Easy Templates. Onde não há, fica em inglês.
(() => {
  const other = globalThis.OTHER_LANGUAGE, ATTRIBUTES = ["placeholder", "aria-label", "alt", "title"];
  async function useBrowser() {
    if (!("Translator" in self)) return;
    const pair = { sourceLanguage: "en", targetLanguage: other };
    const state = await Translator.availability(pair);
    if (state === "unavailable") return;
    // Se ainda for preciso descarregar a língua, o browser só deixa depois de a pessoa carregar em alguma coisa.
    if (state !== "available" && !navigator.userActivation?.isActive) await new Promise(resolve => {
      const go = () => { removeEventListener("pointerup", go); removeEventListener("keyup", go); resolve(); };
      addEventListener("pointerup", go); addEventListener("keyup", go);
    });
    const translator = await Translator.create(pair);
    const cache = new Map(), done = new WeakMap(); // nó -> o texto que lá pusemos, para não o traduzir outra vez
    const ask = text => { if (!cache.has(text)) cache.set(text, translator.translate(text)); return cache.get(text); };
    const skip = el => !el || el.closest("[translate=no], script, style, kbd, code, select, textarea");
    const words = text => /\p{L}{2}/u.test(text);
    async function node(n) {
      const text = n.data;
      if (!words(text) || done.get(n) === text || skip(n.parentElement)) return;
      const result = text.match(/^\s*/)[0] + (await ask(text.trim())).trim() + text.match(/\s*$/)[0];
      if (n.data === text) { done.set(n, result); n.data = result; }
    }
    async function attributes(el) {
      const mine = done.get(el) || {};
      done.set(el, mine);
      for (const name of ATTRIBUTES) {
        const text = el.getAttribute(name);
        if (!text || !words(text) || mine[name] === text || el.closest("[translate=no]")) continue;
        const result = await ask(text);
        if (el.getAttribute(name) === text) { mine[name] = result; el.setAttribute(name, result); }
      }
    }
    const quiet = promise => promise.catch(() => {});
    function zone(start) {
      if (start.nodeType === 3) return quiet(node(start));
      if (start.nodeType !== 1) return;
      const walker = document.createTreeWalker(start, NodeFilter.SHOW_TEXT);
      for (let n; (n = walker.nextNode());) quiet(node(n));
      for (const el of [start, ...start.querySelectorAll(ATTRIBUTES.map(a => `[${a}]`).join())]) quiet(attributes(el));
    }
    new MutationObserver(changes => {
      for (const c of changes) c.type === "childList" ? c.addedNodes.forEach(zone) : c.type === "attributes" ? quiet(attributes(c.target)) : quiet(node(c.target));
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
    zone(document.body);
    document.documentElement.lang = other;
  }
  if (other) useBrowser().catch(() => {});
})();
