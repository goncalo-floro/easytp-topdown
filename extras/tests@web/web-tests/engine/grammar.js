"use strict";
// A lista de testes: que passos há, como se leem e o que pode estar mal. Usa-se na interface, no comando e no projeto criado.
globalThis.Grammar = (() => {
  // needs: o que vem a seguir à palavra. target é uma coisa da página, value o que vem depois de " = ".
  const VERBS = {
    open: { needs: ["page"], group: "go" }, reload: { needs: [], group: "go" }, back: { needs: [], group: "go" },
    click: { needs: ["target"], group: "do" }, double: { needs: ["target"], group: "do" }, hover: { needs: ["target"], group: "do" },
    type: { needs: ["target", "value"], group: "do" }, choose: { needs: ["target", "value"], group: "do" }, check: { needs: ["target"], group: "do" }, uncheck: { needs: ["target"], group: "do" },
    press: { needs: ["key"], group: "do" }, hold: { needs: ["keys"], group: "do" }, drag: { needs: ["target", "to"], group: "do" }, upload: { needs: ["target", "value"], group: "do" },
    see: { needs: ["target"], may: "value", group: "see" }, gone: { needs: ["target"], group: "see" }, count: { needs: ["target", "number"], group: "see" }, list: { needs: ["target", "value"], group: "see" }, on: { needs: ["target"], group: "see" }, off: { needs: ["target"], group: "see" }, title: { needs: ["text"], group: "see" }, address: { needs: ["text"], group: "see" },
    phone: { needs: [], group: "how" }, computer: { needs: [], group: "how" }, dark: { needs: [], group: "how" }, light: { needs: [], group: "how" }, language: { needs: ["text"], group: "how" },
    frame: { needs: [], may: "target", group: "how" }, wait: { needs: ["number"], group: "how" }, js: { needs: ["text"], group: "how" }
  };
  const CHECKS = ["links", "errors", "pictures", "phone", "contrast", "words", "names", "buttons"], BROWSERS = ["chromium", "firefox", "webkit"];
  const CSS = /^(?:css:|[#.][A-Za-z_-]|\[|(?:h[1-6]|main|nav|header|footer|body)$)/; // sem isto, procura-se pelo texto

  /** Uma coisa da página: { text, exact, css, nth, scope }. "Guardar" (2) in #menu é a segunda Guardar dentro de #menu. */
  function target(raw) {
    let text = raw.trim(), scope = null, nth = 1;
    const inside = /^(.+)\s+in\s+((?:[#.][A-Za-z_-]|\[)\S*)$/.exec(text); if (inside) { text = inside[1]; scope = inside[2]; }
    const which = /^(.+?)\s+\((\d+)\)$/.exec(text); if (which && +which[2] > 0) { text = which[1]; nth = +which[2]; }
    const quoted = /^"(.+)"$/.exec(text);
    if (quoted) return { text: quoted[1], exact: true, css: null, nth, scope };
    return CSS.test(text) ? { text, exact: false, css: text.replace(/^css:/, ""), nth, scope } : { text, exact: false, css: null, nth, scope };
  }
  /** Corta no primeiro sinal que não esteja entre aspas. */
  function cut(text, sign) { let quoted = false; for (let i = 0; i < text.length; i++) { if (text[i] === '"') quoted = !quoted; if (!quoted && text.startsWith(sign, i)) return [text.slice(0, i).trim(), text.slice(i + sign.length).trim()]; } return null; }

  /** Um passo escrito, como "type Email = ana@x.pt". Devolve o que se percebeu, ou { problem }. */
  function parse(step) {
    if (typeof step !== "string" || !step.trim()) return { problem: "empty" };
    const [, verb, more] = /^(\S+)\s*([\s\S]*)$/.exec(step.trim()), rest = more.trim();
    if (!Object.hasOwn(VERBS, verb)) return { problem: "verb", verb };
    const { needs, may } = VERBS[verb], out = { verb, raw: step.trim() };
    if (!needs.length && !may) return rest ? { problem: "extra", verb } : out;
    if (!rest) return needs.length ? { problem: "missing", verb } : out;
    if (verb === "drag") {
      const to = cut(rest, " -> "), by = /^(.+)\s+by\s+(-?\d+)\s+(-?\d+)$/.exec(rest);
      if (to?.[0] && to[1]) return { ...out, target: target(to[0]), to: target(to[1]) };
      return by ? { ...out, target: target(by[1]), by: [+by[2], +by[3]] } : { problem: "drag", verb };
    }
    if (needs.includes("target") || may === "target") {
      const wants = needs.includes("value") || needs.includes("number"), pair = wants || may === "value" ? cut(`${rest} `, " = ") : null;
      if (wants && !pair) return { problem: "value", verb };
      if (pair && !pair[0]) return { problem: "missing", verb };
      if (needs.includes("number") && !/^\d+$/.test(pair[1])) return { problem: "number", verb };
      if (verb === "list" && !target(pair[0]).css) { const t = target(pair[0]); return { ...out, target: { ...t, css: t.text }, value: pair[1] }; } // uma lista é sempre CSS, mesmo só com li
      return { ...out, target: target(pair ? pair[0] : rest), ...(pair && { value: pair[1].replace(/^"(.*)"$/s, "$1") }) };
    }
    if (needs[0] === "keys") { const m = /^(\S+(?:\s*\+\s*\S+)*?)\s+(\d+(?:\.\d+)?)$/.exec(rest); return m ? { ...out, keys: m[1].split("+").map(k => k.trim()), seconds: Math.min(30, +m[2]) } : { problem: "hold", verb }; }
    if (needs[0] === "number") return /^\d+$/.test(rest) ? { ...out, value: rest } : { problem: "number", verb };
    if (needs[0] === "page" && !/^(\/|https?:\/\/)/.test(rest)) return { ...out, value: `/${rest}` };
    return { ...out, value: verb === "js" ? rest : rest.replace(/^=\s*/, "").replace(/^"(.*)"$/s, "$1") };
  }

  /** Um teste com "each" vira vários: { lang: "/en" } troca {lang} no nome e nos passos, e um texto sozinho troca {}. */
  function expand(test) {
    if (!Array.isArray(test?.each)) return [test];
    const { each, ...one } = test, put = (text, row) => typeof text !== "string" ? text : text.replace(/\{([\p{L}\w]*)\}/gu, (all, k) => typeof row === "object" && row ? Object.hasOwn(row, k) ? String(row[k]) : all : k ? all : String(row)), marked = /\{[\p{L}\w]*\}/u.test(test.name ?? "");
    return each.map(row => ({ ...one, name: marked ? put(test.name, row) : `${test.name} (${typeof row === "object" && row ? Object.values(row)[0] : row})`, ...(Array.isArray(test.do) && { do: test.do.map(s => put(s, row)) }) }));
  }

  const isText = v => typeof v === "string" && Boolean(v.trim());
  /** O que está mal numa lista: [{ where, code, ... }]. Vazio quer dizer que se pode correr. */
  function problems(list) {
    const out = [], bad = (where, code, more = {}) => out.push({ where, code, ...more });
    if (!list || typeof list !== "object" || Array.isArray(list)) return [{ where: "tests.json", code: "object" }];
    const known = (object, where, keys) => { for (const k of Object.keys(object)) if (!keys.includes(k)) bad(where ? `${where}.${k}` : k, "unknown", { can: keys }); };
    known(list, "", ["site", "browsers", "check", "pages", "skip", "ignore", "language", "motion", "speak", "tests"]);
    if (list.site !== undefined) {
      if (!list.site || typeof list.site !== "object" || Array.isArray(list.site)) bad("site", "object");
      else { known(list.site, "site", ["folder", "build", "start", "url", "base"]); for (const [k, v] of Object.entries(list.site)) if (!isText(v)) bad(`site.${k}`, "text"); if (list.site.start && !list.site.url) bad("site.url", "url"); if (isText(list.site.url) && !/^https?:\/\/[^\s/]+/.test(list.site.url)) bad("site.url", "url"); }
    }
    const among = (key, can) => { if (list[key] === undefined) return; if (!Array.isArray(list[key])) return bad(key, "list"); list[key].forEach((v, i) => { if (can ? !can.includes(v) : !isText(v)) bad(`${key}[${i}]`, can ? "choice" : "text", can ? { got: String(v), can } : {}); }); };
    among("browsers", BROWSERS); among("check", CHECKS); among("pages"); among("skip"); among("ignore");
    if (list.speak !== undefined && !["pt", "en"].includes(list.speak)) bad("speak", "choice", { got: String(list.speak), can: ["pt", "en"] });
    if (list.language !== undefined && !/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(list.language)) bad("language", "language");
    if (list.tests !== undefined && !Array.isArray(list.tests)) bad("tests", "list");
    else (list.tests ?? []).forEach((test, i) => {
      const at = `tests[${i}]`;
      if (!test || typeof test !== "object" || Array.isArray(test)) return bad(at, "object");
      known(test, at, ["name", "do", "browsers", "each"]);
      if (test.each !== undefined && (!Array.isArray(test.each) || !test.each.length || test.each.some(r => r === null || Array.isArray(r) || !["string", "number", "object"].includes(typeof r)))) return bad(`${at}.each`, "each");
      const rows = expand(test), missing = test.each ? rows.flatMap(t => [t.name, ...(Array.isArray(t.do) ? t.do : [])]).map(s => /\{[\p{L}\w]*\}/u.exec(s)?.[0]).find(Boolean) : null; if (missing) bad(`${at}.each`, "hole", { got: missing });
      if (!isText(test.name)) bad(`${at}.name`, "text"); else { const all = list.tests.flatMap((t, k) => expand(t).map(x => [k, x?.name])), twice = rows.find((t, n) => all.some(([k, name]) => name === t.name && k !== i) || rows.findIndex(o => o.name === t.name) !== n); if (twice && list.tests.findIndex(t => expand(t).some(x => x?.name === twice.name)) <= i && (rows.length > 1 || list.tests.findIndex(t => expand(t).some(x => x?.name === twice.name)) !== i)) bad(`${at}.name`, "twice", { got: twice.name }); }
      if (test.browsers !== undefined && (!Array.isArray(test.browsers) || test.browsers.some(b => !BROWSERS.includes(b)))) bad(`${at}.browsers`, "choice", { got: String(test.browsers), can: BROWSERS });
      if (!Array.isArray(test.do) || !test.do.length) return bad(`${at}.do`, "steps");
      test.do.forEach((_, n) => { const [step, p] = rows.map(t => [t.do[n], parse(t.do[n])]).find(([, p]) => p.problem) ?? [test.do[n], {}]; if (p.problem) bad(`${at}.do[${n}]`, p.problem, { verb: p.verb, got: String(step), can: Object.keys(VERBS) }); });
      if (!rows[0].do.some(step => VERBS[parse(step).verb]?.group === "see" || parse(step).verb === "js")) bad(at, "blind", { got: test.name });
    });
    return out;
  }
  const HOW = { type: "type Email = ana@x.pt", choose: "choose País = Portugal", count: "count .card = 3", list: "list .card = Um | Dois", upload: "upload Foto = foto.png", drag: "drag Peça -> Caixa", open: "open /sobre.html", click: "click Jogar", see: "see Nível 1", gone: "gone A carregar", press: "press Enter", hold: "hold ArrowRight 0.5", wait: "wait 500" };
  /** Um problema numa frase. say(pt, en) escolhe a língua. */
  function explain(p, say) {
    const how = HOW[p.verb] ? ` ${say("Assim:", "Like this:")} ${HOW[p.verb]}` : "";
    return `${p.where}: ` + ({
      object: () => say("tem de ser um objeto { }", "must be an object { }"), list: () => say("tem de ser uma lista [ ]", "must be a list [ ]"), text: () => say("falta o texto", "text is missing"),
      unknown: () => say("não existe. Há: ", "doesn't exist. There is: ") + p.can.join(", "), choice: () => `“${p.got}” ${say("não existe. Há: ", "doesn't exist. There is: ")}${p.can.join(", ")}`,
      url: () => say("falta o endereço, como http://localhost:5173", "the address is missing, like http://localhost:5173"), language: () => say("tem de ser um código, como pt-PT", "must be a code, like en-GB"),
      twice: () => say(`já há outro teste chamado “${p.got}”`, `there is another test called “${p.got}”`), steps: () => say("faltam os passos", "the steps are missing"),
      each: () => say('tem de ser uma lista, como ["/", "/sobre.html"] ou [{ "língua": "/en" }]', 'must be a list, like ["/", "/about.html"] or [{ "lang": "/en" }]'), hole: () => say(`falta o valor de ${p.got} em alguma linha`, `the value of ${p.got} is missing in some row`),
      blind: () => say(`“${p.got}” não confirma nada. Junta um see, gone, count, list, on, off, title, address ou js`, `“${p.got}” doesn't confirm anything. Add a see, gone, count, list, on, off, title, address or js`),
      empty: () => say("passo vazio", "empty step"), verb: () => `“${p.verb}” ${say("não é um passo. Há: ", "isn't a step. There is: ")}${p.can.join(", ")}`,
      extra: () => say(`${p.verb} não leva mais nada`, `${p.verb} takes nothing else`), missing: () => say(`${p.verb} precisa de saber em quê.`, `${p.verb} needs to know what.`) + how,
      value: () => say(`falta o “ = ” com o valor.`, `the “ = ” with the value is missing.`) + how, number: () => say("tem de ser um número.", "must be a number.") + how, drag: () => say("diz para onde.", "say where to.") + how, hold: () => say("diz a tecla e quantos segundos.", "say the key and how many seconds.") + how
    })[p.code]();
  }
  return { expand, VERBS, CHECKS, BROWSERS, parse, target, problems, explain };
})();
