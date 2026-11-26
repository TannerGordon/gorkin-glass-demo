(() => {
  const root = document.getElementById("gorkin-preview");
  const find = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const form = find("[data-template-settings]");
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const fieldPattern = /\{\{([a-z][a-z0-9-]{0,39})\|([^{}|]+)\}\}/g;
  const fileNames = { drawings: "Glass diagrams", documents: "Other documents" };
  const contactFields = { name: "Client name", phone: "Primary phone", email: "Email", address: "Job site address" };
  let defaults = {
    title: "Frameless shower enclosure",
    header: "{{customer|Customer Name}}\n{{date|Date}}\n{{salesman|Salesman}}\n{{room|Room}}",
    copy: "Supply and install (1) {{thickness|Glass thickness}} regular clear glass frameless shower enclosure with {{finish|Hardware finish}} hardware. The {{door-width|Door width}} door will be hinged {{hinge-side|Hinge side}} hung on ({{hinge-count|Hinge count}}) {{hinge-type|Hinge type}} hinges with a {{handle-length|Handle length}}″ x ¾″ D-pull handle and clear acrylic seals. Door will be {{door-action|Door action}} acting. Hinges and clamps will be {{hardware-style|Hardware style}} style. The stationary panel{{panel-suffix|Panel plural suffix}} will be fastened with ({{clamp-count|Clamp count}}) clamps and sealed with clear silicone. Approximately {{height|Height}}″ high.",
    addons: "Ultra Clear Glass\nShower Guard Permanent Sealant\nRobe Hook (+1 Hole)\nDecorative Handle"
  };
  let current = "oak";
  let settingsScope = "company";
  let nextNumber = 25;
  const jobs = new Map();
  const appointments = [];
  const calendarForm = find("[data-appointment-form]");
  const today = new Date();
  let calendarWeek = monday(today);
  let appointmentContext = null;
  let nextAttachmentId = 1;
  let nextQuoteId = 1;
  let nextTemplateField = 1;
  let templateReturnMode = "list";

  function addJob(id, data) {
    jobs.set(id, {
      status: "New job", next: "Add job details", detail: "", notes: "", contact: {},
      quotes: new Map(), quoteId: null, orderNotes: "", books: {},
      template: { ...defaults }, files: { drawings: [], documents: [] }, ...data
    });
  }

  addJob("oak", {
    number: "GG-024", name: "Oak Lane shower", room: "Second-floor bath", status: "Quote draft",
    next: "Get the quote ready for the office", detail: "Site visit complete · Final sizes to confirm",
    contact: { name: "Jamie Bennett", phone: "(202) 555-0142", email: "jamie@example.com", address: "24 Oak Lane" }
  });
  const oak = jobs.get("oak");
  oak.files.drawings.push({ id: "sample-drawing", name: "Oak Lane site diagram.pdf", kind: "pdf", url: "./samples/oak-lane-diagram.pdf", label: "For quote" });
  oak.files.documents.push({ id: "sample-doc", name: "Oak Lane site notes.pdf", kind: "pdf", url: "./samples/oak-lane-notes.pdf", label: "Sample PDF" });
  oak.orderNotes = "Confirm the final sizes before ordering the glass. Check availability of the polished chrome hinges.";
  oak.books = { hours: "8", labor: "520", materials: "960", other: "75", revenue: "2150" };
  createQuote(oak, "Polished chrome", {
    values: new Map([["customer","Jamie Bennett"],["room","Second-floor bath"],["thickness","⅜"],["finish","Polished chrome"],["door-width","28″"],["hinge-side","right"],["hinge-count","2"],["hinge-type","wall-mount"],["handle-length","6"],["door-action","single"],["hardware-style","square"],["clamp-count","2"],["height","69¼"]]),
    amounts: { base: "2150", discount: "160" }, hasDiscount: true, attachments: new Set(["sample-drawing"])
  });
  addJob("mirror", {
    number: "GG-023", name: "Maple Street mirrors", room: "Primary bath", status: "Site visit booked",
    next: "Initial site visit", detail: "Check outlet clearance and final mirror size.",
    notes: "Confirm vanity width and outlet locations at the site visit."
  });
  addJob("wine", {
    number: "GG-021", name: "West Ridge wine room", room: "Lower level", status: "Install booked",
    next: "Install", detail: "Material received. The crew can install."
  });
  const activeJob = () => jobs.get(current);
  const activeQuote = () => activeJob().quotes.get(activeJob().quoteId);
  const dateFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });

  const seedAppointments = [
    ["oak", "Site visit", 0, "09:00", "Measure the shower opening."],
    ["mirror", "Site visit", 2, "10:30", "Confirm mirror dimensions."],
    ["wine", "Install", 2, "13:00", "Crew installation."],
    ["wine", "Material delivery", 1, "14:00", "Receive glass and hardware."]
  ];
  seedAppointments.forEach(([jobId, type, offset, time, notes], index) => {
    appointments.push({ id: "sample-" + index, jobId, type, date: dayKey(shiftDays(calendarWeek, offset)), time, notes });
  });

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content != null) node.textContent = content;
    return node;
  }

  function button(label, className, dataset) {
    const control = element("button", className, label);
    control.type = "button";
    Object.assign(control.dataset, dataset);
    return control;
  }

  function focus(element) {
    element?.focus({ preventScroll: true });
  }

  function renderJobs() {
    find("[data-jobs-list]").replaceChildren(...[...jobs].reverse().map(([id, job]) => {
      const item = element("div", "list-row");
      const details = element("div");
      details.append(button(job.name, "", { job: id }), element("span", "meta", [job.room, job.number].filter(Boolean).join(" · ")));
      item.append(details, element("span", "tag", job.status));
      return item;
    }));
  }

  function showPage(page) {
    all("[data-screen]").forEach(screen => { screen.hidden = screen.dataset.screen !== page; });
    const calendarPage = page === "schedule" || page === "appointment" && appointmentContext?.origin === "calendar";
    const navPage = calendarPage ? "schedule" : page === "settings" ? "settings" : "jobs";
    all(".sidebar button").forEach(control => {
      if (control.dataset.page === navPage || navPage === "settings" && settingsScope === "company" && control.dataset.settings === "company") {
        control.setAttribute("aria-current", "page");
      } else {
        control.removeAttribute("aria-current");
      }
    });
    if (page === "jobs") renderJobs();
    if (page === "schedule") renderCalendar();
    if (page === "new") focus(find("[data-new-job] input"));
  }

  function openJob(id, section = "overview", focusTab = true) {
    current = id;
    const job = activeJob();
    find("[data-job-title]").textContent = job.name;
    find("[data-job-meta]").textContent = [job.number, job.room].filter(Boolean).join(" · ");
    find("[data-job-status]").textContent = job.status;
    find("[data-job-next]").textContent = job.next;
    find("[data-job-next-detail]").textContent = job.detail;
    find("[data-activity-oak]").hidden = id !== "oak";
    find("[data-activity-empty]").hidden = id === "oak";
    find("[data-overview-sketch]").hidden = id !== "oak";
    renderContact();
    renderNotes();
    renderOperations();
    renderFiles();
    showPage("job");
    showSection(section, focusTab);
  }

  function showSection(section, focusTab = true) {
    all("[data-section]").forEach(panel => { panel.hidden = panel.dataset.section !== section; });
    all(".tabs [data-section-choice]").forEach(control => {
      control.setAttribute("aria-pressed", String(control.dataset.sectionChoice === section));
    });
    if (section === "quote") showQuoteMode("list");
    if (focusTab) focus(find(".tabs [data-section-choice=" + section + "]"));
  }

  function renderContact(message = "") {
    const contact = activeJob().contact;
    const entries = Object.entries(contactFields).filter(([key]) => contact[key]);
    const summary = find("[data-contact-summary]");
    const edit = find("[data-contact-action=edit]");
    const editor = find("[data-contact-form]");
    summary.replaceChildren(...entries.map(([key, label]) => {
      const pair = element("div");
      pair.append(element("dt", "", label), element("dd", "", contact[key]));
      return pair;
    }));
    summary.hidden = !entries.length;
    find("[data-contact-empty]").hidden = entries.length > 0;
    find("[data-contact-status]").textContent = message;
    edit.textContent = entries.length ? "Edit client details" : "Add client details";
    edit.hidden = false;
    edit.setAttribute("aria-expanded", "false");
    editor.hidden = true;
    editor.reset();
  }

  function editContact() {
    const editor = find("[data-contact-form]");
    const edit = find("[data-contact-action=edit]");
    const contact = activeJob().contact;
    Object.keys(contactFields).forEach(key => { editor.elements.namedItem(key).value = contact[key] || ""; });
    find("[data-contact-summary]").hidden = true;
    find("[data-contact-empty]").hidden = true;
    find("[data-contact-status]").textContent = "";
    edit.setAttribute("aria-expanded", "true");
    edit.hidden = true;
    editor.hidden = false;
    focus(editor.elements.namedItem("name"));
  }

  function renderNotes() {
    all("[data-notes-location]").forEach(panel => {
      const heading = element("h2", "", "Additional notes");
      heading.id = "gorkin-notes-" + panel.dataset.notesLocation;
      const input = element("textarea");
      input.setAttribute("aria-labelledby", heading.id);
      input.rows = 3;
      input.maxLength = 4000;
      input.placeholder = "Add job details that don’t fit on the form.";
      input.value = activeJob().notes;
      input.dataset.notes = "";
      panel.replaceChildren(heading, input);
    });
  }

  function makeField(key, label, inline) {
    const input = element("input");
    input.type = key === "date" ? "date" : "text";
    input.maxLength = 120;
    input.dataset.field = key;
    input.value = activeQuote().values.get(key) || "";
    if (inline) {
      const short = { thickness: "Thickness", "door-width": "Width", "hinge-count": "Qty", "clamp-count": "Qty",
        "handle-length": "Length", "panel-suffix": "s", height: "Height" }[key] || label;
      input.placeholder = short;
      input.style.setProperty("--field-width", Math.max(4, Math.min(short.length + 2, 21)) + "ch");
      input.setAttribute("aria-label", label);
    }
    return input;
  }

  function fillClause(container, editing) {
    const copy = activeJob().template.copy;
    const parts = [];
    let end = 0;
    for (const [token, key, label] of copy.matchAll(fieldPattern)) {
      const start = copy.indexOf(token, end);
      parts.push(copy.slice(end, start));
      if (editing) {
        parts.push(makeField(key, label, true));
      } else {
        parts.push(activeQuote().values.get(key) || (key === "panel-suffix" ? "" : "_____"));
      }
      end = start + token.length;
    }
    parts.push(copy.slice(end));
    container.replaceChildren(...parts);
  }

  function addOnNames() {
    return [...new Set(activeJob().template.addons.split("\n").map(name => name.trim()).filter(Boolean))];
  }

  function renderQuote() {
    const job = activeJob();
    const quote = activeQuote();
    find("[data-quote-name]").value = quote.name;
    find("[data-template-name]").textContent = job.template.title;
    find("[data-template-header]").replaceChildren(...[...job.template.header.matchAll(fieldPattern)].map(([, key, label]) => {
      const field = element("label", "", label);
      field.append(makeField(key, label, false));
      return field;
    }));
    fillClause(find("[data-template-copy]"), true);
    all("[data-amount]").forEach(input => { input.value = quote.amounts[input.dataset.amount] || ""; });
    find("[data-discount-enabled]").checked = quote.hasDiscount;
    find("[data-template-addons]").replaceChildren(...addOnNames().map((name, index) => {
      const entry = quote.addons.get(name) || {};
      const wrapper = element("div", "add-on");
      const id = "gorkin-addon-" + index;
      const label = element("label", "", name);
      label.htmlFor = id;
      const input = element("input");
      Object.assign(input, { id, type: "number", min: "0", step: "0.01", inputMode: "decimal", placeholder: "$", value: entry.amount || "" });
      input.dataset.addOnAmount = name;
      const include = element("label", "check");
      const toggle = element("input");
      toggle.type = "checkbox";
      toggle.dataset.addOnSelected = name;
      toggle.checked = !!entry.selected;
      toggle.setAttribute("aria-label", "Include " + name + " in total");
      include.append(toggle, "Include in total");
      wrapper.append(label, input, include);
      return wrapper;
    }));
    updatePrice();
    renderQuoteFiles();
  }

  function cents(value) {
    return value && /^\d+(\.\d{0,2})?$/.test(value) && Number(value) <= 10000000 ? Math.round(Number(value) * 100) : null;
  }

  function amount(value) {
    return value == null ? "—" : money.format(value / 100);
  }

  function renderPricing() {
    const quote = activeQuote();
    const base = cents(quote.amounts.base);
    const discount = cents(quote.amounts.discount);
    const deposit = cents(quote.amounts.deposit);
    const extras = addOnNames().map(name => ({ name, ...quote.addons.get(name) })).filter(entry => cents(entry.amount) != null);
    const total = base == null ? null : extras.reduce((sum, entry) => sum + (entry.selected ? cents(entry.amount) : 0), base);
    const rows = element("dl");
    const row = (label, value, totalRow = false) => {
      const line = element("div", totalRow ? "amount-row totals" : "amount-row");
      line.append(element("dt", "", label), element("dd", "money", value));
      rows.append(line);
    };
    row("Base price", amount(base));
    extras.forEach(entry => row(entry.name, (entry.selected ? "+" : "Optional +") + amount(cents(entry.amount))));
    row("Total", amount(total), true);
    if (quote.hasDiscount && discount != null && total != null) {
      if (discount <= total) {
        row("Cash or check discount", "−" + amount(discount));
        row("Cash or check total", amount(total - discount), true);
      } else {
        const message = element("p", "meta", "Enter a discount no higher than the total.");
        message.setAttribute("role", "alert");
        return [rows, message];
      }
    }
    if (deposit != null) {
      row("Deposit", amount(deposit));
      row("Balance", amount(total == null || deposit > total ? null : total - deposit));
    }
    return [rows];
  }

  function updatePrice() {
    find("[data-discount-control]").hidden = !activeQuote().hasDiscount;
    find("[data-pricing]").replaceChildren(...renderPricing());
  }

  function createQuote(job, name, data = {}) {
    const id = "quote-" + nextQuoteId++;
    job.quotes.set(id, {
      name, values: new Map(), amounts: {}, addons: new Map(),
      hasDiscount: false, attachments: new Set(), ...data
    });
    job.quoteId = id;
    return id;
  }

  function renderQuoteList() {
    const rows = [...activeJob().quotes].map(([id, quote]) => {
      const row = element("div", "list-row");
      row.append(button(quote.name || "Untitled quote", "", { quoteId: id }), element("span", "tag", "Draft"));
      return row;
    });
    if (!rows.length) rows.push(element("p", "list-empty meta", "No quotes yet. Create a draft for this job."));
    find("[data-quote-rows]").replaceChildren(...rows);
  }

  function showQuoteMode(mode) {
    find("[data-quote-list]").hidden = mode !== "list";
    find("[data-quote-editor]").hidden = mode !== "editor";
    find("[data-quote-customer]").hidden = mode !== "customer";
    if (mode === "list") renderQuoteList();
    if (mode === "editor") renderQuote();
    if (mode !== "customer") return;

    const job = activeJob();
    const quote = activeQuote();
    const scope = element("p", "scope");
    fillClause(scope, false);
    const header = element("dl");
    for (const [, key, label] of job.template.header.matchAll(fieldPattern)) {
      const value = quote.values.get(key);
      if (!value) continue;
      const line = element("div", "amount-row");
      line.append(element("dt", "", label), element("dd", "", value));
      header.append(line);
    }
    const attachments = element("ul", "attachment-links");
    for (const [category, files] of Object.entries(job.files)) {
      files.forEach((file, index) => {
        if (!quote.attachments.has(file.id)) return;
        const item = element("li");
        item.append(button(file.name, "doc", { fileCategory: category, fileIndex: index, quoteViewer: "customer" }));
        attachments.append(item);
      });
    }
    const content = find("[data-customer-content]");
    content.replaceChildren(element("h2", "", quote.name || job.template.title),
      element("p", "meta", "Gorkin Glass · Sample quote"), header, scope, ...renderPricing());
    if (attachments.children.length) {
      const viewer = element("div", "file-preview");
      viewer.dataset.quoteCustomerViewer = "";
      content.append(element("h3", "", "Attachments"), attachments, viewer);
    }
    focus(find("[data-quote-customer] .back"));
  }

  function fileActions(category, fromQuote = false) {
    const actions = element("div", "file-actions");
    const formats = ".pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.webp,.heic,.heif";
    const choices = [
      ["Take photo", "mobile-capture", "image/*", true],
      ["Choose photos", "phone-photos", "image/*", false],
      ["Choose files", "", formats, false]
    ];
    choices.forEach(([name, deviceClass, accept, capture]) => {
      const input = element("input");
      input.type = "file";
      input.hidden = true;
      input.multiple = !capture;
      input.accept = accept;
      if (capture) input.setAttribute("capture", "environment");
      input.dataset.upload = category;
      if (fromQuote) input.dataset.quoteUpload = "";
      const action = button(name, "secondary " + deviceClass);
      action.setAttribute("aria-label", name + " for " + fileNames[category].toLowerCase());
      action.addEventListener("click", () => input.click());
      actions.append(action, input);
    });
    const feedback = element("p", "meta upload-status");
    feedback.setAttribute("role", "status");
    feedback.dataset.uploadStatus = (fromQuote ? "quote-" : "") + category;
    const wrapper = element("div");
    wrapper.append(actions, feedback);
    return wrapper;
  }

  function renderFiles() {
    all("[data-file-area]").forEach(panel => {
      const category = panel.dataset.fileArea;
      const label = fileNames[category];
      const files = activeJob().files[category];
      const list = element("div", "list");
      if (!files.length) list.append(element("p", "meta", "No files attached."));
      files.forEach((file, index) => {
        const row = element("div", "list-row");
        const open = button(file.name, "file-name", { fileCategory: category, fileIndex: index });
        row.append(open, element("span", "meta", file.label || fileSize(file.blob.size)));
        list.append(row);
      });
      const viewer = element("div", "file-preview");
      viewer.dataset.filePreview = category;
      panel.replaceChildren(element("h2", "", label), fileActions(category), list, viewer);
      find("[data-file-count=" + category + "]").textContent = label + " · " + files.length;
    });
  }

  function renderQuoteFiles() {
    const quote = activeQuote();
    const columns = Object.entries(activeJob().files).map(([category, files]) => {
      const column = element("section", "quote-file-category");
      column.append(element("h3", "", fileNames[category]), fileActions(category, true));
      files.forEach((file, index) => {
        const row = element("div", "quote-file-row");
        const label = element("label", "check");
        const check = element("input");
        check.type = "checkbox";
        check.dataset.quoteFile = file.id;
        check.checked = quote.attachments.has(file.id);
        label.append(check, "Attach " + file.name);
        row.append(label, button("View", "doc", { fileCategory: category, fileIndex: index, quoteViewer: "editor" }));
        column.append(row);
      });
      if (!files.length) column.append(element("p", "meta", "No files in this category yet."));
      return column;
    });
    const viewer = element("div", "file-preview quote-file-viewer");
    viewer.dataset.quoteEditorViewer = "";
    find("[data-quote-files]").replaceChildren(...columns, viewer);
  }

  function fileSize(bytes) {
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  async function openFile(category, index, quoteViewer) {
    const viewer = quoteViewer === "customer" ? find("[data-quote-customer-viewer]") :
      quoteViewer === "editor" ? find("[data-quote-editor-viewer]") : find("[data-file-preview=" + category + "]");
    const file = activeJob().files[category][index];
    if (!viewer || !file) return;
    viewer.replaceChildren(element("h3", "file-name", file.name));

    const link = element("a", "", file.kind === "pdf" ? "Open original PDF" : "Download original");
    link.href = file.url;
    if (file.kind === "pdf") {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const frame = element("iframe");
      frame.src = file.url;
      frame.title = "PDF preview for " + file.name;
      viewer.append(link, frame);
      return;
    }
    link.download = file.name;
    viewer.append(link);
    if (file.kind === "image") {
      const photo = element("img");
      photo.alt = file.name;
      photo.addEventListener("error", () => photo.replaceWith(element("p", "meta", "This browser couldn’t display the image. The original is available to download.")));
      photo.src = file.url;
      viewer.append(photo);
    } else if (file.kind === "text") {
      const content = element("pre");
      viewer.append(content);
      try {
        content.textContent = await file.blob.slice(0, 80000).text();
      } catch {
        content.textContent = "Text preview unavailable.";
      }
    } else {
      viewer.append(element("p", "meta", "Download the original to view it in a compatible app."));
    }
  }

  async function inspectFile(file) {
    if (!file.size || file.size > 30 * 1024 * 1024) return null;
    const extension = file.name.split(".").at(-1).toLowerCase();
    let kind = "download";
    let type = "application/octet-stream";
    const raster = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", heic: "image/heic", heif: "image/heif" };
    if (extension === "pdf") {
      if (!(await file.slice(0, 5).text() === "%PDF-")) return null;
      [kind, type] = ["pdf", "application/pdf"];
    } else if (Object.hasOwn(raster, extension)) {
      [kind, type] = ["image", raster[extension]];
    } else if (["txt", "csv"].includes(extension)) {
      [kind, type] = ["text", "text/plain"];
    } else if (!["doc", "docx", "xls", "xlsx"].includes(extension)) {
      return null;
    }
    return { id: "file-" + nextAttachmentId++, name: file.name, blob: file, kind, url: URL.createObjectURL(file.slice(0, file.size, type)) };
  }

  function addTemplateRow(group, { key, value = "" } = {}) {
    const destinedGroup = group === "custom" ? "copy" : group;
    const list = find("[data-template-rows=" + destinedGroup + "]");
    const row = element("div", "template-row");
    if (key || group === "header" || group === "custom") {
      row.dataset.templateKey = key || "extra-" + nextTemplateField++;
    }
    const labelText = destinedGroup === "addons" ? "Option name" : row.dataset.templateKey ? "Field label" : "Wording";
    const label = element("label", "stacked", labelText);
    const input = element(row.dataset.templateKey || destinedGroup === "addons" ? "input" : "textarea");
    input.value = value;
    input.maxLength = row.dataset.templateKey || destinedGroup === "addons" ? 100 : 800;
    if (input.tagName === "TEXTAREA") input.rows = 2;
    label.append(input);
    const remove = button("Remove", "secondary", { removeTemplateRow: "" });
    remove.setAttribute("aria-label", "Remove " + labelText.toLowerCase());
    row.append(label, remove);
    list.append(row);
    return input;
  }

  function unpackWording(copy) {
    let end = 0;
    for (const match of copy.matchAll(fieldPattern)) {
      if (match.index > end) addTemplateRow("copy", { value: copy.slice(end, match.index) });
      addTemplateRow("copy", { key: match[1], value: match[2] });
      end = match.index + match[0].length;
    }
    if (end < copy.length || !copy) addTemplateRow("copy", { value: copy.slice(end) });
  }

  function packTemplate() {
    const readRows = group => [...find("[data-template-rows=" + group + "]").children].map(row => {
      const input = row.querySelector("input,textarea");
      const value = input.value;
      if (!row.dataset.templateKey) return value.replaceAll("{{", "{ {").replaceAll("}}", "} }");
      const label = value.replace(/[{}|]/g, "").trim();
      if (!label) return "";
      return "{{" + row.dataset.templateKey + "|" + label + "}}";
    });
    return {
      title: form.elements.namedItem("title").value.trim(),
      header: readRows("header").filter(Boolean).join("\n"),
      copy: readRows("copy").join("").trim(),
      addons: readRows("addons").map(value => value.trim()).filter(Boolean).join("\n")
    };
  }

  function updateTemplateExample() {
    find("[data-template-example]").textContent = packTemplate().copy.replace(fieldPattern, (_, key, label) => "[" + label + "]");
  }

  function openSettings(scope, returnMode) {
    settingsScope = scope;
    templateReturnMode = returnMode;
    const company = scope === "company";
    const template = company ? defaults : activeJob().template;
    find("[data-settings-title]").textContent = company ? "Company quote template" : "Job template settings";
    find("[data-settings-description]").textContent = company ? "Starting form for new jobs." : "Quote form for " + activeJob().name + ".";
    find("[data-settings-back]").textContent = company ? "Back to jobs" : "Back to quotes";
    find("[data-settings-state]").textContent = "";
    form.elements.namedItem("title").value = template.title;
    all("[data-template-rows]").forEach(rows => rows.replaceChildren());
    for (const [, key, value] of template.header.matchAll(fieldPattern)) addTemplateRow("header", { key, value });
    unpackWording(template.copy);
    for (const value of template.addons.split("\n").filter(Boolean)) addTemplateRow("addons", { value });
    updateTemplateExample();
    showPage("settings");
    focus(form.elements.namedItem("title"));
  }

  function shiftDays(date, n) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n, 12);
  }

  function monday(date) {
    return shiftDays(date, -((date.getDay() + 6) % 7));
  }

  function dayKey(date) {
    const pad = n => String(n).padStart(2, "0");
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function parseDay(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }

  function appointmentTime(time) {
    const [hour, minute] = time.split(":").map(Number);
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(2000, 0, 1, hour, minute));
  }

  function sortedAppointments() {
    return [...appointments].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }

  function renderCalendar() {
    const dates = Array.from({ length: 7 }, (_, index) => shiftDays(calendarWeek, index));
    const range = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
    find("[data-week-range]").textContent = range.formatRange ? range.formatRange(dates[0], dates[6]) :
      range.format(dates[0]) + " – " + range.format(dates[6]);
    const entries = sortedAppointments();
    const agenda = [];
    const week = dates.map(date => {
      const key = dayKey(date);
      const day = element("section", "day");
      if (key === dayKey(new Date())) day.dataset.today = "";
      const label = dateFormat.format(date);
      day.append(element("h2", "", label));
      const dayEntries = entries.filter(item => item.date === key);
      const list = element("div", "panel list");
      for (const item of dayEntries) {
        const job = jobs.get(item.jobId);
        const action = button("", "calendar-event", { appointment: item.id });
        action.append(element("span", "", appointmentTime(item.time) + " · " + item.type), element("strong", "", job.name));
        day.append(action);

        const row = element("div", "list-row");
        const details = element("div");
        details.append(button(job.name, "", { appointment: item.id }), element("span", "meta", item.type));
        row.append(details, element("span", "money", appointmentTime(item.time)));
        list.append(row);
      }
      if (dayEntries.length) {
        const heading = element("div", "date-band");
        heading.append(element("h2", "", label));
        agenda.push(heading, list);
      }
      return day;
    });
    find("[data-calendar-week]").replaceChildren(...week);
    find("[data-calendar-agenda]").replaceChildren(...(agenda.length ? agenda : [element("p", "muted", "No appointments this week.")]));
  }

  function renderJobAppointments() {
    const entries = sortedAppointments().filter(item => item.jobId === current);
    for (const [selector, filtered] of [
      ["[data-job-appointments]", entries],
      ["[data-order-appointments]", entries.filter(item => item.type === "Material delivery" || item.type === "Install")]
    ]) {
      const container = find(selector);
      if (!filtered.length) {
        container.replaceChildren(element("p", "meta", "Nothing scheduled yet."));
        continue;
      }
      const list = element("ul", "appointment-list");
      for (const item of filtered) {
        const row = element("li");
        row.append(button(item.type, "doc", { appointment: item.id, appointmentOrigin: selector.includes("order") ? "orders" : "job" }),
          element("p", "meta", dateFormat.format(parseDay(item.date)) + " · " + appointmentTime(item.time) + (item.notes ? " · " + item.notes : "")));
        list.append(row);
      }
      container.replaceChildren(list);
    }
  }

  function calendarJobChoice() {
    const creating = calendarForm.elements.namedItem("jobId").value === "new";
    find("[data-schedule-new-job]").hidden = !creating;
    calendarForm.elements.namedItem("jobName").required = creating;
    for (const field of ["jobName", "room"]) calendarForm.elements.namedItem(field).disabled = !creating;
  }

  function openAppointment(origin, type = "Site visit", id = null) {
    const item = appointments.find(appointment => appointment.id === id);
    appointmentContext = { origin, id, jobId: current };
    calendarForm.reset();
    const picker = calendarForm.elements.namedItem("jobId");
    const options = [...jobs].map(([key, job]) => {
      const option = element("option", "", job.name);
      option.value = key;
      return option;
    });
    if (origin === "calendar") {
      const create = element("option", "", "Create a new job");
      create.value = "new";
      const prompt = element("option", "", "Choose a job");
      prompt.value = "";
      options.unshift(prompt);
      options.push(create);
    }
    picker.replaceChildren(...options);
    picker.value = item?.jobId || (origin === "calendar" ? "" : current);
    picker.disabled = origin !== "calendar";
    calendarJobChoice();
    calendarForm.elements.namedItem("type").value = item?.type || type;
    calendarForm.elements.namedItem("date").value = item?.date || dayKey(dayKey(calendarWeek) === dayKey(monday(new Date())) ? new Date() : calendarWeek);
    calendarForm.elements.namedItem("time").value = item?.time || "";
    calendarForm.elements.namedItem("notes").value = item?.notes || "";
    find("[data-appointment-title]").textContent = item ? "Edit appointment" : "Add to schedule";
    find("[data-appointment-submit]").textContent = item ? "Update appointment" : "Add appointment";
    find("[data-appointment-remove]").hidden = !item;
    const jobLink = find("[data-appointment-job]");
    jobLink.hidden = !item;
    if (item) jobLink.dataset.job = item.jobId;
    find(".back[data-appointment-back]").textContent = origin === "calendar" ? "Back to schedule" : origin === "orders" ? "Back to orders" : "Back to job";
    showPage("appointment");
    focus(picker.disabled ? calendarForm.elements.namedItem("type") : picker);
  }

  function finishAppointment() {
    const { origin, jobId } = appointmentContext;
    if (origin === "calendar") showPage("schedule");
    else openJob(jobId, origin === "orders" ? "orders" : "overview");
  }

  function createJob(name, room) {
    const id = "job-" + nextNumber;
    addJob(id, { number: "GG-" + String(nextNumber++).padStart(3, "0"), name, room });
    return id;
  }

  function renderBookTotals() {
    const books = activeJob().books;
    const expenses = [books.labor, books.materials, books.other].map(cents);
    const costs = expenses.some(value => value != null) ? expenses.reduce((sum, value) => sum + (value || 0), 0) : null;
    const revenue = cents(books.revenue);
    const profit = revenue == null ? null : revenue - (costs || 0);
    const margin = revenue > 0 ? (profit / revenue * 100).toFixed(1) + "%" : "—";
    const values = [
      ["Total cost", amount(costs)],
      ["Profit", amount(profit)],
      ["Margin", margin]
    ];
    find("[data-books-totals]").replaceChildren(...values.map(([label, value]) => {
      const line = element("div", "amount-row totals");
      line.append(element("dt", "", label), element("dd", "money", value));
      return line;
    }));
  }

  function renderOperations() {
    find("[data-order-notes]").value = activeJob().orderNotes;
    all("[data-books]").forEach(input => { input.value = activeJob().books[input.dataset.books] || ""; });
    renderBookTotals();
    renderJobAppointments();
  }

  root.addEventListener("click", event => {
    const control = event.target.closest("button");
    if (!control) return;
    const data = control.dataset;
    if (data.page) showPage(data.page);
    if (data.job) openJob(data.job);
    if (data.sectionChoice) showSection(data.sectionChoice);
    if (data.quoteMode) showQuoteMode(data.quoteMode);
    if (data.quoteId) {
      activeJob().quoteId = data.quoteId;
      showQuoteMode("editor");
      focus(find("[data-quote-name]"));
    }
    if (data.newQuote != null) {
      const job = activeJob();
      createQuote(job, "Quote " + (job.quotes.size + 1));
      showQuoteMode("editor");
      focus(find("[data-quote-name]"));
    }
    if (data.settings) openSettings(data.settings, control.closest("[data-quote-editor]") ? "editor" : "list");
    if (data.contactAction === "edit") editContact();
    if (data.contactAction === "cancel") {
      renderContact();
      focus(find("[data-contact-action=edit]"));
    }
    if (data.fileCategory) openFile(data.fileCategory, Number(data.fileIndex), data.quoteViewer);
    if (data.settingsBack != null) {
      if (settingsScope === "company") showPage("jobs");
      else {
        openJob(current, "quote");
        showQuoteMode(templateReturnMode);
      }
    }
    if (data.addTemplateRow) {
      focus(addTemplateRow(data.addTemplateRow));
      updateTemplateExample();
    }
    if (data.removeTemplateRow != null) {
      const row = control.closest(".template-row");
      const fieldset = row.closest("fieldset");
      row.remove();
      focus(fieldset.querySelector("[data-add-template-row]"));
      updateTemplateExample();
    }
    if (data.weekMove != null) {
      const change = Number(data.weekMove);
      calendarWeek = change ? shiftDays(calendarWeek, change * 7) : monday(new Date());
      renderCalendar();
    }
    if (data.scheduleStart) openAppointment(data.scheduleStart, data.appointmentType);
    if (data.appointment) openAppointment(data.appointmentOrigin || "calendar", undefined, data.appointment);
    if (data.appointmentBack != null) finishAppointment();
    if (data.appointmentRemove != null) {
      const index = appointments.findIndex(item => item.id === appointmentContext.id);
      if (index >= 0) appointments.splice(index, 1);
      finishAppointment();
    }
    if (data.printQuote != null) window.print();
  });

  root.addEventListener("input", ({ target: input }) => {
    const data = input.dataset;
    const job = activeJob();
    const quote = activeQuote();
    if (data.field) quote.values.set(data.field, input.value);
    if (data.quoteName != null) quote.name = input.value;
    if (data.notes != null) {
      job.notes = input.value;
      all("[data-notes]").forEach(other => { if (other !== input) other.value = input.value; });
    }
    if (data.orderNotes != null) job.orderNotes = input.value;
    if (data.books) {
      job.books[data.books] = input.value;
      renderBookTotals();
    }
    if (data.amount) quote.amounts[data.amount] = input.value;
    if (data.discountEnabled != null) quote.hasDiscount = input.checked;
    const addOn = data.addOnAmount || data.addOnSelected;
    if (addOn) {
      const entry = quote.addons.get(addOn) || {};
      if (data.addOnAmount) entry.amount = input.value;
      else entry.selected = input.checked;
      quote.addons.set(addOn, entry);
    }
    if (data.amount || data.discountEnabled != null || addOn) updatePrice();
    if (data.quoteFile) {
      if (input.checked) quote.attachments.add(data.quoteFile);
      else quote.attachments.delete(data.quoteFile);
    }
  });

  form.addEventListener("input", updateTemplateExample);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const template = packTemplate();
    const status = find("[data-settings-state]");
    if (!template.title || !template.copy) {
      status.textContent = "Enter a template name and quote wording.";
      return;
    }
    if (settingsScope === "company") defaults = template;
    else activeJob().template = template;
    status.textContent = settingsScope === "company" ? "Applied to new jobs for this session." : "Applied to this job.";
  });

  root.addEventListener("change", async ({ target: input }) => {
    if (!input.dataset.upload || !input.files.length) return;
    const category = input.dataset.upload;
    const fromQuote = input.dataset.quoteUpload != null;
    const job = activeJob();
    const quote = fromQuote ? activeQuote() : null;
    const incoming = [...input.files];
    input.value = "";
    const result = await Promise.allSettled(incoming.map(inspectFile));
    const valid = result.flatMap(entry => entry.status === "fulfilled" && entry.value ? [entry.value] : []);
    const files = job.files[category];
    const first = files.length;
    files.push(...valid);
    if (quote) for (const file of valid) quote.attachments.add(file.id);
    if (job !== activeJob()) return;
    renderFiles();
    if (quote && quote === activeQuote()) renderQuoteFiles();
    if (quote && quote !== activeQuote()) return;
    const scope = (fromQuote ? "quote-" : "") + category;
    const status = find("[data-upload-status=" + scope + "]");
    if (status) {
      const rejected = incoming.length - valid.length;
      status.textContent = [
        valid.length ? valid.length + (valid.length === 1 ? " file added." : " files added.") : "",
        rejected ? rejected + (rejected === 1 ? " file couldn’t be added." : " files couldn’t be added.") + " Choose a supported file up to 30 MB." : ""
      ].filter(Boolean).join(" ");
    }
    if (valid.length) openFile(category, first, fromQuote ? "editor" : undefined);
  });

  find("[data-contact-form]").addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    activeJob().contact = Object.fromEntries(Object.keys(contactFields).map(key => [key, values.get(key).trim()]));
    renderContact("Client details updated.");
    focus(find("[data-contact-action=edit]"));
  });

  find("[data-new-job]").addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = values.get("jobName").trim();
    if (!name) return;
    const id = createJob(name, values.get("room").trim());
    event.currentTarget.reset();
    openJob(id);
  });

  calendarForm.elements.namedItem("jobId").addEventListener("change", calendarJobChoice);
  calendarForm.addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(calendarForm);
    const picker = calendarForm.elements.namedItem("jobId");
    let jobId = picker.value;
    if (jobId === "new") {
      const name = values.get("jobName").trim();
      if (!name) return;
      jobId = createJob(name, values.get("room").trim());
    }
    if (!jobs.has(jobId)) return;
    const detail = { jobId, type: values.get("type"), date: values.get("date"), time: values.get("time"), notes: values.get("notes").trim() };
    const existing = appointments.find(item => item.id === appointmentContext.id);
    if (existing) Object.assign(existing, detail);
    else appointments.push({ id: crypto.randomUUID(), ...detail });
    calendarWeek = monday(parseDay(detail.date));
    finishAppointment();
  });

  openJob(current, "overview", false);
})();
