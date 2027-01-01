"use strict";
globalThis.SITE = true;
// O site próprio da ferramenta. Faz aqui o que o Easy Templates faz na app: guarda o trabalho, escolhe ficheiros e cria o projeto.
// Fala com a interface pelas mesmas mensagens (ver ui/easytp.js), por isso ela é a mesma nos dois sítios.
(() => {
  // A escolha fica guardada com o mesmo nome no Easy Templates: quem escolhe a língua num sítio já a tem no outro.
  const NAMES = { pt: "Português", en: "English", es: "Español", fr: "Français", de: "Deutsch" };
  const chosen = (() => { try { const code = localStorage.getItem("lang"); return Object.hasOwn(NAMES, code) ? code : ""; } catch { return ""; } })();
  const wanted = chosen ? [chosen] : (navigator.languages?.length ? navigator.languages : [navigator.language]).map(code => code.toLowerCase().split("-")[0]);
  const lang = wanted.find(code => NAMES[code]) ?? "en", say = (pt, en) => textIn(lang, pt, en);
  globalThis.OTHER_LANGUAGE = wanted.some(code => NAMES[code]) ? "" : wanted[0]; // uma que não temos: fica em inglês, e o browser traduz se souber (translate.js)
  const make = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children.flat().filter(Boolean)); return node; };
  const press = (text, onclick, className = "") => make("button", { type: "button", onclick, className }, text);
  const pickFolder = "showDirectoryPicker" in window, pickLinks = "showOpenFilePicker" in window;
  const load = url => fetch(url).then(r => { if (!r.ok) throw new Error(say("Não consegui carregar a página. Atualiza-a.", "The page didn't load. Refresh it.")); return r; });
  const tool = load("../tool.json").then(r => r.json());

  // ---------- guardar neste browser ----------
  function store(mode, use) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("easytp-topdown", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("all");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        let request;
        try { request = use(open.result.transaction("all", mode).objectStore("all")); } catch (e) { open.result.close(); return reject(e); }
        request.onsuccess = () => { resolve(request.result); open.result.close(); };
        request.onerror = () => { reject(request.error); open.result.close(); };
      };
    });
  }
  let saved = null; // a última gravação, para não se sair a meio dela
  const read = key => store("readonly", s => s.get(key)).catch(() => undefined), write = (key, value) => store("readwrite", s => s.put(value, key));

  // ---------- passar o trabalho a outra ferramenta ----------
  // Os sites das ferramentas estão todos no mesmo endereço, por isso o trabalho passa de um para o outro sem sair do computador.
  const SITES = { platformer: "easytp-platformer", topdown: "easytp-topdown", sites: "easytp-sites", scribble: "easytp-scribble", showcase: "easytp-showcase", novel: "easytp-novel" };
  const between = (mode, use) => new Promise((resolve, reject) => {
    const open = indexedDB.open("easytp-pass", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("all");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => { const work = open.result.transaction("all", mode), request = use(work.objectStore("all")); work.oncomplete = () => { open.result.close(); resolve(request.result); }; work.onabort = work.onerror = () => { open.result.close(); reject(work.error); }; };
  });
  async function pass({ to, work, files: mine = {} }) {
    if (!Object.hasOwn(SITES, to)) throw new Error(to);
    const list = await Promise.all(Object.entries(mine).map(async ([name, blob]) => ({ name, type: blob.type, bytes: await blob.arrayBuffer() })));
    const { id } = await tool; await between("readwrite", s => s.put({ from: id, time: Date.now(), work, files: list }, to));
    await saved;
  }
  /** O que outra ferramenta acabou de mandar para esta. Só se recebe uma vez. */
  async function received(id) {
    const got = await between("readonly", s => s.get(id)).catch(() => null); if (!got) return null;
    await between("readwrite", s => s.delete(id)).catch(() => {}); if (Date.now() - got.time > 600000) return null;
    const list = await add(got.files.map(f => ({ file: new File([f.bytes], f.name, { type: f.type }) })));
    return { from: got.from, work: got.work, files: Object.fromEntries(list.map(f => [f.name, f.file])), blobs: Object.fromEntries(list.map(f => [f.file, f.blob])) };
  }

  // ---------- ficheiros da pessoa ----------
  // Guarda-se só a ligação a cada um (Chrome e Edge no computador). Onde isso não dá, fica uma cópia neste browser.
  let known = null;
  const files = async () => known ??= await read("files") ?? {};
  const copy = async file => ({ name: file.name, type: file.type, time: file.lastModified, bytes: await file.arrayBuffer() }); // o Safari nem sempre deixa guardar um File
  const same = async (a, b) => a.handle && b.handle ? a.handle.isSameEntry(b.handle) : Boolean(a.file && b.bytes) && a.file.name === b.name && a.file.size === b.bytes.byteLength && a.file.lastModified === b.time;
  async function add(items) {
    const all = await files(), out = [];
    for (const item of items) {
      let code = null;
      for (const [k, other] of Object.entries(all)) if (await same(item, other)) code = k;
      code ??= [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, "0")).join("");
      const blob = item.file ?? await item.handle.getFile();
      all[code] = item.handle ? { handle: item.handle } : await copy(blob);
      out.push({ file: code, name: blob.name, blob });
    }
    try { await write("files", all); } catch {
      for (const item of out) all[item.file] = await copy(item.blob); // o browser não guarda ligações
      await write("files", all).catch(() => {}); // em modo privado só ficam até se fechar a página
    }
    if (Object.values(all).some(f => f.bytes)) navigator.storage?.persist?.().catch(() => {});
    return out;
  }
  async function open(codes) {
    const all = await files(), out = {};
    for (const code of codes) {
      const entry = Object.hasOwn(all, code) && all[code];
      try {
        if (entry?.bytes) out[code] = new File([entry.bytes], entry.name, { type: entry.type, lastModified: entry.time });
        else if (entry?.handle && await entry.handle.queryPermission({ mode: "read" }) === "granted") out[code] = await entry.handle.getFile();
      } catch { /* mudou de sítio */ }
    }
    return out;
  }

  // ---------- janelas ----------
  function show(...children) {
    const dialog = make("dialog", { className: "host" }, ...children);
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog); dialog.showModal();
    return dialog;
  }
  function choose(accept, multiple) {
    return new Promise(resolve => {
      let result = [];
      const fits = name => accept.some(x => name.toLowerCase().endsWith(x)), error = make("p", { className: "error" });
      const use = items => {
        result = items.filter(i => fits((i.handle ?? i.file).name)).slice(0, multiple ? 300 : 1);
        if (result.length) dialog.close(); else error.textContent = say("Não há aqui ficheiros destes: ", "No files of this kind here: ") + accept.join(" ");
      };
      const input = make("input", { type: "file", hidden: true, accept: accept.join(","), multiple, onchange: () => { if (input.files.length) use([...input.files].map(file => ({ file }))); } });
      const button = press(multiple ? say("Escolher ficheiros", "Choose files") : say("Escolher ficheiro", "Choose a file"), async () => {
        if (!pickLinks) return input.click();
        try { use((await showOpenFilePicker({ id: "ficheiros", multiple, excludeAcceptAllOption: true, types: [{ accept: { "application/octet-stream": accept } }] })).map(handle => ({ handle }))); }
        catch (e) { if (e.name !== "AbortError") input.click(); }
      }, "main");
      // Uma pasta também serve: apanha o que lá estiver dentro.
      const fromHandle = async handle => {
        if (handle.kind === "file") return [{ handle }];
        const out = [];
        for await (const child of handle.values()) if (out.length < 3000) out.push(...await fromHandle(child));
        return out;
      };
      const fromEntry = async entry => {
        if (entry.isFile) return [{ file: await new Promise((ok, no) => entry.file(ok, no)) }];
        const reader = entry.createReader(), out = [];
        for (let some; (some = await new Promise((ok, no) => reader.readEntries(ok, no))).length && out.length < 3000;) for (const e of some) out.push(...await fromEntry(e));
        return out;
      };
      const drop = make("div", { className: "drop", ondragover: e => { e.preventDefault(); drop.classList.add("over"); }, ondragleave: () => drop.classList.remove("over"), ondrop: async e => {
        e.preventDefault(); drop.classList.remove("over");
        const reads = [...e.dataTransfer.items].filter(i => i.kind === "file").map(i => { // tem de se pedir tudo já, antes de esperar
          const file = i.getAsFile(), entry = i.webkitGetAsEntry?.(), plain = () => entry?.isDirectory ? fromEntry(entry) : [{ file }];
          return pickLinks && i.getAsFileSystemHandle ? i.getAsFileSystemHandle().then(fromHandle).catch(plain) : plain();
        });
        try { use((await Promise.all(reads)).flat()); } catch (x) { error.textContent = x.message; }
      } }, make("b", {}, say("Arrasta para aqui", "Drag here")), make("span", { className: "hint" }, say("ficheiros ou uma pasta", "files or a folder")), button, input);
      const dialog = show(make("h2", {}, multiple ? say("Escolher ficheiros", "Choose files") : say("Escolher ficheiro", "Choose a file")), drop, make("p", { className: "hint" }, say("Os ficheiros não saem do teu computador.", "Your files never leave your computer.")), error,
        make("div", { className: "bar" }, press(say("Cancelar", "Cancel"), () => dialog.close())));
      dialog.addEventListener("close", () => resolve(result));
    });
  }
  /** Os ficheiros de que o trabalho guardado precisa. O browser pode querer que a pessoa os volte a autorizar. */
  async function restore(draft) {
    const all = await files(), codes = Object.keys(all).filter(code => draft.includes(code)), locked = [];
    for (const code of codes) if (all[code].handle && await all[code].handle.queryPermission({ mode: "read" }) === "prompt") locked.push(all[code].handle);
    if (locked.length) await new Promise(resolve => {
      document.body.classList.add("ready"); // para a janela se ver antes de a interface abrir
      const dialog = show(make("h2", {}, say("Voltar a usar os teus ficheiros?", "Use your files again?")), make("p", {}, say("Este trabalho usa ficheiros do teu computador. O browser precisa que os autorizes outra vez.", "This work uses files from your computer. The browser needs you to allow them again.")),
        make("div", { className: "bar" }, press(say("Autorizar", "Allow"), async () => { for (const handle of locked) try { await handle.requestPermission({ mode: "read" }); } catch { break; } dialog.close(); }, "main"), press(say("Agora não", "Not now"), () => dialog.close())));
      dialog.addEventListener("close", resolve);
    });
    return open(codes);
  }

  // ---------- zip, sem comprimir ----------
  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n >>> 0; });
  const crc = bytes => { let c = ~0; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ c >>> 8; return ~c >>> 0; };
  function zip(files) {
    const parts = [], index = [];
    let offset = 0, listed = 0;
    for (const [path, content] of Object.entries(files)) {
      const name = new TextEncoder().encode(path), data = typeof content === "string" ? new TextEncoder().encode(content) : content, sum = crc(data);
      const fields = [20, 0x800, 0, 0, 33], head = new DataView(new ArrayBuffer(30)), entry = new DataView(new ArrayBuffer(46));
      head.setUint32(0, 0x04034b50, true); entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true);
      for (const [view, at] of [[head, 4], [entry, 6]]) {
        fields.forEach((v, i) => view.setUint16(at + i * 2, v, true));
        [sum, data.length, data.length].forEach((v, i) => view.setUint32(at + 10 + i * 4, v, true));
        view.setUint16(at + 22, name.length, true);
      }
      entry.setUint32(42, offset, true);
      parts.push(head, name, data); index.push(entry, name);
      offset += 30 + name.length + data.length; listed += 46 + name.length;
    }
    const end = new DataView(new ArrayBuffer(22)), count = Object.keys(files).length;
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, count, true); end.setUint16(10, count, true); end.setUint32(12, listed, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...index, end]).arrayBuffer();
  }

  // ---------- criar o projeto: as mesmas regras de easy_templates/tools.py ----------
  const ESCAPED = /\.(json|toml|godot|tscn|tres|gd|cs|js|py)$/i;
  const slug = s => s.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "projeto";
  function checkName(name) {
    if (!name) throw new Error(say("Dá um nome ao projeto.", "Give the project a name."));
    if (/[<>:"/\\|?*\x00-\x1f]/.test(name) || name.endsWith(".") || name.startsWith(".") || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name)) throw new Error(say('Esse nome não serve para uma pasta. Tira os pontos das pontas e os símbolos < > : " / \\ | ? *', 'That name can\'t be a folder. Remove dots at the ends and the symbols < > : " / \\ | ? *'));
    return name;
  }
  async function plan(name, { base, options = {}, files: mine = {} }) {
    const info = await tool, list = await load("../files.json").then(r => r.json()), encoder = new TextEncoder(), today = new Date(), two = n => String(n).padStart(2, "0");
    const chosen = Object.fromEntries(Object.entries(info.options).map(([id, o]) => [id, options[id] ?? o.default ?? { choice: Object.keys(o.choices ?? {})[0], number: o.min ?? 0, text: "" }[o.type] ?? false]));
    const values = { nome: name, slug: slug(name), descricao: "", ano: String(today.getFullYear()), data: `${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`, ...Object.fromEntries(Object.entries(chosen).map(([k, v]) => [k, String(v)])) };
    const render = (text, path = "") => text.replace(/\{\{\s*([a-z][a-z0-9-]*)\s*\}\}/g, (all, key) => !Object.hasOwn(values, key) ? all : ESCAPED.test(path) ? JSON.stringify(values[key]).slice(1, -1) : values[key]);
    const part = folder => list.some(f => f.startsWith(`${folder}@${base}/`)) ? `${folder}@${base}/` : `${folder}/`; // uma base pode ter as suas próprias
    const roots = [`bases/${base}/`, part("common"), ...Object.entries(chosen).flatMap(([id, v]) => info.options[id].type === "choice" ? [`${part(`extras/${id}`)}${v}/`] : v === true ? [part(`extras/${id}`)] : [])];
    const parts = roots.flatMap(root => list.filter(f => f.startsWith(root) && !f.endsWith("/.gitkeep")).map(f => [f.slice(root.length), f])), out = {};
    let next = 0;
    const contents = new Array(parts.length);
    await Promise.all(Array.from({ length: 12 }, async () => { while (next < parts.length) { const i = next++; contents[i] = new Uint8Array(await (await load("../" + parts[i][1].split("/").map(encodeURIComponent).join("/"))).arrayBuffer()); } }));
    parts.forEach(([path], i) => {
      let data = contents[i];
      if (data.length <= 1024 * 1024 && !data.includes(0)) try { data = encoder.encode(render(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(data), path)); } catch { /* não é texto */ }
      out[render(path)] = data;
    });
    const own = await open(Object.values(mine).map(v => v?.file).filter(Boolean));
    for (const [path, value] of Object.entries(mine)) {
      if (value?.file && !own[value.file]) throw new Error(say("Não encontro o ficheiro ", "I can't find the file ") + path);
      out[path] = typeof value === "string" ? encoder.encode(value) : value.file ? new Uint8Array(await own[value.file].arrayBuffer()) : Uint8Array.from(atob(value.base64), c => c.charCodeAt(0));
    }
    out[".easytp.json"] = encoder.encode(JSON.stringify({ tool: info.id, version: info.version, base, options: chosen }, null, 2) + "\n");
    return out;
  }
  async function writeAll(folder, contents) {
    const folders = new Map([["", folder]]);
    const at = async path => { if (!folders.has(path)) { const cut = path.lastIndexOf("/"); folders.set(path, await (await at(path.slice(0, Math.max(0, cut)))).getDirectoryHandle(path.slice(cut + 1), { create: true })); } return folders.get(path); };
    for (const [path, data] of Object.entries(contents)) {
      const cut = path.lastIndexOf("/"), stream = await (await (await at(path.slice(0, Math.max(0, cut)))).getFileHandle(path.slice(cut + 1), { create: true })).createWritable();
      await stream.write(data); await stream.close();
    }
  }
  const NEXT = say("O README.md diz o que fazer a seguir.", "README.md says what to do next.");
  function askCreate(request) {
    const name = make("input", { type: "text", maxLength: 120, autocomplete: "off", value: request.name.replace(/[<>:"/\\|?*\x00-\x1f]|^\.+|[. ]+$/g, ""), placeholder: say("O meu jogo", "My game") }), error = make("p", { className: "error" }), done = make("p", { className: "done" });
    const go = async asZip => {
      error.textContent = done.textContent = "";
      const buttons = [...dialog.querySelectorAll("button")];
      try {
        const project = checkName(name.value.trim());
        let parent = null, target = null;
        if (!asZip) { // primeiro a pasta: o browser só deixa pedi-la logo a seguir ao clique
          try { parent = await showDirectoryPicker({ id: "projetos", mode: "readwrite" }); } catch (e) { if (e.name === "AbortError") return; throw e; }
          const taken = await parent.getDirectoryHandle(project).then(() => true, e => e.name !== "NotFoundError");
          if (taken) throw new Error(say("Já existe uma pasta com esse nome aí. Escolhe outro.", "There is already a folder with that name there. Choose another."));
        }
        for (const b of buttons) b.disabled = true;
        done.textContent = say("A criar...", "Creating...");
        const contents = await plan(project, request);
        if (asZip) {
          const url = URL.createObjectURL(new Blob([await zip(Object.fromEntries(Object.entries(contents).map(([k, v]) => [`${project}/${k}`, v])))], { type: "application/zip" }));
          make("a", { href: url, download: `${project}.zip` }).click();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          done.textContent = say("Descarregado: ", "Downloaded: ") + `${project}.zip. ` + NEXT;
        } else {
          target = await parent.getDirectoryHandle(project, { create: true });
          try { await writeAll(target, contents); } catch (e) { await parent.removeEntry(project, { recursive: true }).catch(() => {}); throw e; } // foi criada agora: não deixa nada a meio
          done.textContent = say("Criado em ", "Created in ") + `${parent.name}/${project}. ` + NEXT;
        }
      } catch (e) { done.textContent = ""; error.textContent = e.message; }
      for (const b of buttons) b.disabled = false;
    };
    const dialog = show(make("form", { onsubmit: e => { e.preventDefault(); go(!pickFolder); } }, make("h2", {}, say("Exportar", "Export")), make("label", { className: "field" }, make("span", {}, say("Nome do projeto", "Project name")), name),
      make("p", { className: "hint" }, pickFolder ? say("A seguir escolhes a pasta onde fica.", "Next, you choose the folder for it.") : say("Este browser não deixa um site criar pastas, por isso vem num .zip.", "This browser doesn't let a site create folders, so it comes as a .zip.")), error, done,
      make("div", { className: "bar" }, make("button", { className: "main" }, pickFolder ? say("Escolher pasta e criar", "Choose folder and create") : say("Descarregar .zip", "Download .zip")), pickFolder && press(say("Descarregar .zip", "Download .zip"), () => go(true)), press(say("Fechar", "Close"), () => dialog.close()))));
    done.setAttribute("role", "status"); error.setAttribute("role", "alert");
    name.focus();
  }

  // ---------- língua ----------
  addEventListener("DOMContentLoaded", () => {
    const select = make("select", { id: "language" }, new Option(say("Automática", "Automatic"), ""), ...Object.entries(NAMES).map(([code, name]) => new Option(name, code)));
    select.setAttribute("aria-label", say("Língua", "Language")); select.setAttribute("translate", "no");
    select.value = chosen;
    select.addEventListener("change", async () => {
      try { select.value ? localStorage.setItem("lang", select.value) : localStorage.removeItem("lang"); } catch { /* só não fica lembrada */ }
      settle();
      if (App.game) await write("draft", draftOf()).catch(() => {}); // o que se mudou há menos de um segundo
      location.reload();
    });
    document.querySelector("header .actions").prepend(select);
  });

  // ---------- as mensagens da interface ----------
  addEventListener("message", async ({ source, data: m }) => {
    if (source !== window || m?.easytp !== 1) return;
    const reply = message => postMessage({ easytp: 1, type: "reply", id: m.id, ...message }, "*");
    if (m.type === "ready") {
      const draft = await read("draft") ?? "", info = await tool;
      const { blobs, ...gift } = await received(info.id).catch(() => null) ?? {};
      postMessage({ easytp: 1, type: "init", tool: info, lang, draft, files: { ...await restore(draft), ...blobs }, can: ["pass"], gift: gift.from === undefined ? null : gift }, "*");
    }
    if (m.type === "save") saved = write("draft", m.draft).catch(() => {});
    if (m.type === "pass") pass(m).then(() => { reply({ ok: true }); location.href = new URL(`../${SITES[m.to]}/`, location.href).href; }, () => reply({ ok: false }));
    if (m.type === "pick") choose(m.accept, m.multiple).then(add).then(files => reply({ files }), () => reply({ files: [] }));
    if (m.type === "refresh") reply({ files: await open(m.files) });
    if (m.type === "near") reply({ files: {} }); // o browser não deixa ver os ficheiros ao lado
    if (m.type === "create") askCreate(m);
  });
})();
