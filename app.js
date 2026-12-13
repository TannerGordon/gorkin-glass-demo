(() => {
  const estimating = window.GorkinEstimating;
  const combinedQuote = window.GorkinCombinedQuote;
  const library = window.GorkinQuoteLibrary;
  const root = document.getElementById("gorkin-preview");
  const find = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const form = find("[data-template-settings]");
  const quoteNumberInput = find("[data-quote-number]");
  const quoteNumberStatus = find("#quote-number-status");
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const fieldPattern = /\{\{([a-z][a-z0-9-]{0,39})\|([^{}|]+)\}\}/g;
  const fileNames = { drawings: "Glass diagrams", photos: "Jobsite photos", documents: "Other documents" };
  const contactFields = { name: "Client name", phone: "Primary phone", email: "Email", address: "Job site address" };
  let defaults = {
    title: "Frameless shower enclosure",
    header: "{{customer|Customer Name}}\n{{date|Date}}\n{{salesman|Salesman}}\n{{room|Room}}",
    copy: "Supply and install (1) {{thickness|Glass thickness}} regular clear glass frameless shower enclosure with {{finish|Hardware finish}} hardware. The {{door-width|Door width}} door will be hinged {{hinge-side|Hinge side}} hung on ({{hinge-count|Hinge count}}) {{hinge-type|Hinge type}} hinges with a {{handle-length|Handle length}}″ x ¾″ D-pull handle and clear acrylic seals. Door will be {{door-action|Door action}} acting. Hinges and clamps will be {{hardware-style|Hardware style}} style. The stationary panel{{panel-suffix|Panel plural suffix}} will be fastened with ({{clamp-count|Clamp count}}) clamps and sealed with clear silicone. Approximately {{height|Height}}″ high.",
    addons: "Ultra Clear Glass\nShower Guard Permanent Sealant\nRobe Hook (+1 Hole)\nDecorative Handle"
  };
  let current = "oak";
  let nextNumber = 25;
  const jobs = new Map();
  const customers = new Map();
  let currentCustomer = "bennett";
  let nextCustomer = 1;
  let nextWorkOrder = 1;
  let orderKind = "customer";
  let nextCombinedQuote = 1;
  let editingCost = null;
  const appointments = [];
  const calendarForm = find("[data-appointment-form]");
  const today = new Date();
  let calendarWeek = monday(today);
  let appointmentContext = null;
  let nextAttachmentId = 1;
  let nextQuoteId = 1;
  let quoteEditor = "original";
  let editingPreset = null;
  let nextTemplateField = 1;

  function addJob(id, data) {
    jobs.set(id, {
      status: "New job", next: "Add job details", detail: "", notes: "", costs: [], paidOn: "",
      quotes: new Map(), quoteId: null, orderNotes: "", books: {},
      template: { ...defaults }, files: { drawings: [], photos: [], documents: [] }, ...data
    });
  }

  customers.set("bennett", { name: "Jamie Bennett", contact: { name: "Jamie Bennett", phone: "(202) 555-0142", email: "jamie@example.com", address: "24 Oak Lane" }, combined: [] });
  customers.set("maple", { name: "118 Maple Street", contact: { address: "118 Maple Street" }, combined: [] });
  customers.set("west-ridge", { name: "9 West Ridge Drive", contact: { address: "9 West Ridge Drive" }, combined: [] });
  addJob("oak", {
    number: "GG-024", name: "Upstairs shower", customerId: "bennett", room: "Second-floor bath", status: "Quote draft",
    next: "Get the quote ready for the office", detail: "Site visit complete · Final sizes to confirm"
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
    number: "GG-023", name: "Primary bath mirrors", customerId: "maple", room: "Primary bath", status: "Site visit booked",
    next: "Initial site visit", detail: "Check outlet clearance and final mirror size.",
    notes: "Confirm vanity width and outlet locations at the site visit."
  });
  addJob("wine", {
    number: "GG-021", name: "Wine room", customerId: "west-ridge", room: "Lower level", status: "Install booked",
    next: "Install", detail: "Material received. The crew can install."
  });
  addJob("oak-downstairs", { number: "GG-025", customerId: "bennett", name: "Downstairs shower", room: "First-floor bath", status: "Quote draft" });
  createQuote(jobs.get("oak-downstairs"), "Downstairs enclosure", { amounts: { base: "1875" } });
  addJob("oak-archive", { number: "GG-010", customerId: "bennett", name: "Guest bath enclosure", room: "Guest bathroom", status: "Paid", paidOn: dayKey(new Date(today.getFullYear() - 2, 5, 13)) });
  createQuote(jobs.get("oak-archive"), "Guest bath enclosure", { amounts: { base: "1650" }, saved: true });
  nextNumber = 26;
  const activeCustomer = () => customers.get(currentCustomer);
  const activeJob = () => jobs.get(current);
  const activeQuote = () => activeJob().quotes.get(activeJob().quoteId);
  const quoteDefinition = (project = activeJob(), quote = activeQuote()) => quote.definition || project.template;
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

  function customerProjects(customerId = currentCustomer) {
    return [...jobs].filter(([, project]) => project.customerId === customerId);
  }

  function openCustomer(id) {
    currentCustomer = id;
    find("[data-project-form]").hidden = true;
    renderCustomer();
    showPage("customer");
    focus(find("[data-new-project]"));
  }

  function renderJobs() {
    find("[data-jobs-list]").replaceChildren(...[...customers].reverse().map(([id, customer]) => {
      const item = element("div", "list-row");
      const details = element("div");
      const count = customerProjects(id).filter(([, project]) => !project.paidOn).length;
      details.append(button(customer.name, "", { customer: id }), element("span", "meta", customer.contact.address));
      item.append(details, element("span", "tag", count + " active"));
      return item;
    }));
  }

  function renderCustomer() {
    const customer = activeCustomer();
    find("[data-customer-title]").textContent = customer.name;
    find("[data-customer-address]").textContent = customer.contact.address || "";
    renderContact();
    find("[data-combine-status]").textContent = "";
    const projects = customerProjects();
    const activeCount = projects.filter(([, project]) => !project.paidOn).length;
    find("[data-customer-project-count]").textContent = activeCount + " active";
    for (const group of ["active", "paid"]) {
      const rows = projects.filter(([, project]) => Boolean(project.paidOn) === (group === "paid")).map(([id, project]) => {
        const row = element("div", "list-row");
        const details = element("div");
        const date = project.paidOn ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(parseDay(project.paidOn)) : "";
        details.append(button(project.name, "", { job: id }), element("span", "meta", [project.room, project.number, date].filter(Boolean).join(" · ")));
        row.append(details, element("span", "tag", project.paidOn ? "Paid" : project.status));
        return row;
      });
      find('[data-project-list="' + group + '"]').replaceChildren(...(rows.length ? rows : [element("p", "list-empty meta", group === "paid" ? "No paid projects yet." : "No active projects.")]));
    }
    renderCombined();
  }

  function estimateFor(quote, mode) {
    return mode === "combined" ? quote.combined.estimate : quote.estimate;
  }

  function estimateResult(quote, mode) {
    return mode === "combined" ? combinedQuote.calculate(quote.combined) : estimating.calculateEstimate(quote.estimate);
  }

  function quoteAmounts(project, quote) {
    const estimate = quote.priceFrom ? estimateResult(quote, quote.priceFrom) : null;
    const base = estimate ? (estimate.complete ? estimate.subtotal : null) : cents(quote.amounts.base);
    const options = addOnNames(quoteDefinition(project, quote)).flatMap(name => {
      const item = quote.addons.get(name);
      const value = cents(item?.amount);
      return value == null ? [] : [{ name, value, selected: item.selected }];
    });
    const included = options.reduce((sum, item) => sum + (item.selected ? item.value : 0), 0);
    const tax = estimate?.complete ? estimating.quoteTax(estimate, estimateFor(quote, quote.priceFrom).taxBasis, included) : 0;
    return { base, options, tax, total: base == null ? null : base + included + tax };
  }

  function selectedQuoteTotal(project, quote) {
    return quoteAmounts(project, quote).total;
  }

  function moneyRow(label, value, total = false) {
    const row = element("div", total ? "amount-row totals" : "amount-row");
    row.append(element("dt", "", label), element("dd", "money", value));
    return row;
  }

  function lineInput(label, key, value) {
    const wrapper = element("label", "", label);
    const input = element("input");
    input.dataset.lineKey = key;
    input.value = value;
    if (key === "quantity" || key === "rate") {
      input.type = "number";
      input.min = "0";
      input.max = key === "quantity" ? "10000" : "10000000";
      input.step = key === "quantity" ? "0.001" : "0.01";
      input.inputMode = "decimal";
    } else input.maxLength = key === "unit" ? 20 : 140;
    wrapper.append(input);
    return wrapper;
  }

  function editLines(lines, group, combined = false) {
    const fields = [["Item or charge", "description"], ["Unit", "unit"], ["Qty", "quantity"], ["Rate ($)", "rate"]];
    return lines.map((entry, index) => {
      const row = element("div", "estimate-line");
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", "Line " + (index + 1));
      row.dataset.lineGroup = group;
      row.dataset.lineIndex = index;
      for (const [label, key] of fields) {
        const field = lineInput(label, key, entry[key]);
        if (combined && entry.shared && (key === "description" || key === "unit" || key === "quantity" && entry.shared !== "handle")) {
          field.querySelector("input").readOnly = true;
        }
        row.append(field);
      }
      const total = element("output", "money");
      total.dataset.lineTotal = "";
      total.setAttribute("aria-label", "Line total");
      row.append(total);
      if (!combined || !entry.shared) row.append(button("Remove", "secondary", { removeLine: group, lineIndex: index }));
      return row;
    });
  }

  function renderEstimateGroups(container, estimate, combined = false) {
    container.replaceChildren(...Object.entries(estimating.categories).map(([key, name]) => {
      const group = element("fieldset", "estimate-group");
      group.append(element("legend", "", name), ...editLines(estimate.lines[key], key, combined));
      group.append(button("Add line", "secondary", { addLine: key }));
      return group;
    }));
  }

  function renderEstimate() {
    const quote = activeQuote();
    const estimate = estimateFor(quote, quoteEditor);
    renderEstimateGroups(find("[data-estimate-groups]"), estimate, quoteEditor === "combined");
    find("[data-quote-estimate-settings]").querySelectorAll("[data-estimate-setting]").forEach(input => {
      input.value = estimate[input.dataset.estimateSetting];
    });
    find("[data-estimate-sample-tools]").hidden = quoteEditor === "original" && quote.estimateStarted;
    updateEstimate();
  }

  function updateLineOutputs(container, linesByGroup) {
    container.querySelectorAll("[data-line-group]").forEach(row => {
      const entry = linesByGroup[row.dataset.lineGroup][Number(row.dataset.lineIndex)];
      const { entries } = estimating.calculateLines([entry]);
      for (const input of row.querySelectorAll("input[readonly]")) input.value = entry[input.dataset.lineKey];
      row.querySelector("[data-line-total]").textContent = entries.length ? amount(entries[0].total) : "—";
    });
  }

  function updateEstimate() {
    const quote = activeQuote();
    const estimate = estimateFor(quote, quoteEditor);
    const result = estimateResult(quote, quoteEditor);
    const activeSource = quote.priceFrom === quoteEditor;
    const started = quoteEditor === "combined" ? quote.combined.started : quote.estimateStarted;
    updateLineOutputs(find("[data-estimate-groups]"), estimate.lines);
    find("[data-estimate-totals]").replaceChildren(
      moneyRow("Glass fabrication", amount(result.groups.glass.subtotal)),
      moneyRow("Glass surcharge", amount(result.surcharge)),
      moneyRow("Hardware & materials", amount(result.groups.hardware.subtotal)),
      moneyRow("Labor times", amount(result.laborTime)),
      moneyRow("Other job costs", amount(result.groups.labor.subtotal - result.laborTime)),
      moneyRow("Markup", amount(result.markup)),
      moneyRow("Estimated price before tax and add-ons", amount(result.complete ? result.subtotal : null), true),
      moneyRow("Estimated tax before add-ons", amount(result.complete ? estimating.quoteTax(result, estimate.taxBasis) : null))
    );
    find("[data-apply-estimate]").disabled = !result.complete || activeSource;
    find("[data-estimate-status]").textContent = result.missingDimensions ? "Finish entering the glass panel measurements to use this estimate."
      : result.invalidHardwareCount ? "Enter whole numbers for hinges and clamps."
      : activeSource && result.complete ? "The quote updates as you edit this estimate."
      : !result.complete && started ? "Enter a valid quantity and rate for each used line. Check the percentage limits." : "";
    const base = quoteAmounts(activeJob(), quote).base;
    find('[data-amount="base"]').value = quote.priceFrom ? (base == null ? "" : (base / 100).toFixed(2)) : quote.amounts.base || "";
    const editorName = quote.priceFrom === "combined" ? "combined" : "original";
    find("[data-estimate-source]").textContent = quote.priceFrom
      ? "Using the " + editorName + " editor’s estimate. Edit the base price to switch to manual pricing." : "";
    updatePrice();
  }

  function renderCombined() {
    const projects = customerProjects().filter(([, project]) => !project.paidOn);
    const options = projects.flatMap(([id, project]) => {
      const quotes = [...project.quotes].filter(([, quote]) => selectedQuoteTotal(project, quote) != null);
      if (!quotes.length) return [];
      const label = element("label", "stacked", project.name);
      const select = element("select");
      select.name = id;
      select.append(element("option", "", "Skip this project"));
      select.firstElementChild.value = "";
      for (const [quoteId, quote] of quotes) {
        const option = element("option", "", quote.number + " · " + (quote.name || "Untitled quote") + " · " + amount(selectedQuoteTotal(project, quote)));
        option.value = quoteId;
        select.append(option);
      }
      label.append(select);
      return [label];
    });
    find("[data-combine-options]").replaceChildren(...(options.length ? options : [element("p", "meta", "Add a priced quote to an active project first.")]));
    find("[data-combine-form] button").disabled = !options.length;
    find("[data-combined-list]").replaceChildren(...activeCustomer().combined.map(record => {
      const section = element("section");
      section.append(element("h3", "", record.number + " · " + amount(record.total)));
      for (const line of record.lines) section.append(element("p", "meta", line.projectName + " · " + jobs.get(line.projectId).quotes.get(line.quoteId).number + " · " + amount(line.total)));
      if (record.paidOn) section.append(element("span", "tag", "Demo payment recorded"));
      else if (record.lines.some(line => jobs.get(line.projectId).paidOn)) section.append(element("span", "meta", "A project on this quote has already been paid."));
      else section.append(button("Record demo payment", "secondary", { demoPayment: record.number }));
      return section;
    }));
  }

  function showPage(page) {
    all("[data-screen]").forEach(screen => { screen.hidden = screen.dataset.screen !== page; });
    const calendarPage = page === "schedule" || page === "appointment" && appointmentContext?.origin === "calendar";
    const navPage = calendarPage ? "schedule" : page === "settings" ? "settings" : "jobs";
    all(".sidebar button").forEach(control => {
      if (control.dataset.page === navPage || navPage === "settings" && control.hasAttribute("data-settings")) {
        control.setAttribute("aria-current", "page");
      } else {
        control.removeAttribute("aria-current");
      }
    });
    if (page === "jobs") renderJobs();
    if (page === "schedule") renderCalendar();
    if (page === "new") focus(find("[data-new-job] input"));
    if (["jobs", "customer", "job"].includes(page) && window.matchMedia("(max-width: 520px)").matches) window.scrollTo(0, 0);
  }

  function openJob(id, section = "overview", focusTab = true) {
    if (current !== id) orderKind = "customer";
    current = id;
    const job = activeJob();
    currentCustomer = job.customerId;
    find("[data-job-title]").textContent = job.name;
    find("[data-job-meta]").textContent = [activeCustomer().name, job.number, job.room].filter(Boolean).join(" · ");
    find("[data-job-status]").textContent = job.status;
    find("[data-job-next]").textContent = job.next;
    find("[data-job-next-detail]").textContent = job.detail;
    find("[data-activity-oak]").hidden = id !== "oak";
    find("[data-activity-empty]").hidden = id === "oak";
    find("[data-overview-sketch]").hidden = id !== "oak";
    renderReferences();
    resetCostForm();
    renderCosts();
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
    if (section === "orders") renderOrderEditor();
    if (focusTab) focus(find(".tabs [data-section-choice=" + section + "]"));
  }

  function renderContact(message = "") {
    const contact = activeCustomer().contact;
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
    const contact = activeCustomer().contact;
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
    const copy = quoteDefinition().copy;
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

  function renderQuoteVariant() {
    const quote = activeQuote();
    const combined = quoteEditor === "combined";
    if (combined && !quote.combined) {
      quote.combined = combinedQuote.newDraft();
      const customer = activeCustomer();
      if (!quote.values.has("customer")) quote.values.set("customer", customer.contact.name || customer.name);
      if (!quote.values.has("room")) quote.values.set("room", activeJob().room || "");
      combinedQuote.sync(quote.combined, quote.values);
    }

    find("[data-toggle-combined]").setAttribute("aria-pressed", String(combined));
    find("[data-combined-details]").hidden = !combined;
    find("[data-original-quote-details]").hidden = combined;
    find("[data-combined-pricing-title]").hidden = !combined;
    const scopeSlot = combined ? "[data-combined-scope-slot]" : "[data-original-scope-slot]";
    find(scopeSlot).append(find("[data-quote-scope-control]"));

    if (combined) {
      const { header, copy } = quoteDefinition();
      const fields = new Map();
      for (const [, key, label] of (header + "\n" + copy).matchAll(fieldPattern)) {
        if (!fields.has(key)) fields.set(key, label);
      }
      find("[data-combined-fields]").replaceChildren(...[...fields].map(([key, label]) => {
        const wrapper = element("label", "", label);
        const input = makeField(key, label, false);
        if (key === "hinge-count" || key === "clamp-count") input.inputMode = "numeric";
        wrapper.append(input);
        return wrapper;
      }));
      fillClause(find("[data-combined-scope-preview]"), false);
      const draft = quote.combined;
      find("[data-area-mode]").value = draft.areaMode;
      find("[data-glass-area]").value = draft.squareFeet;
      renderPanels(draft);
    } else {
      find("[data-template-header]").replaceChildren(...[...quoteDefinition().header.matchAll(fieldPattern)].map(([, key, label]) => {
        const field = element("label", "", label);
        field.append(makeField(key, label, false));
        return field;
      }));
      fillClause(find("[data-template-copy]"), true);
    }

    find("[data-estimate-title]").textContent = combined ? "Internal pricing" : "Estimate from quantities";
    find("[data-estimate-intro]").textContent = combined
      ? "Glass, hinge and clamp quantities come from Job details. Enter rates for the specified materials, then review the base price before applying it."
      : "Enter quantities and unit rates to calculate the base quote. Only the selling price and selected options appear on the customer quote.";
    find("[data-load-estimate]").textContent = combined ? "Load fictional rates" : "Load fictional example";
    find("[data-estimate-panel]").open = combined || quote.estimateStarted;
    renderEstimate();
  }

  function renderPanels(draft) {
    const rows = draft.panels.map(({ width, height }, index) => {
      const row = element("div", "field-grid combined-panel-row");
      row.dataset.panelIndex = index;
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", "Glass panel " + (index + 1));
      const fields = [["Width (in)", "width", width], ["Height (in)", "height", height]];
      for (const [label, key, value] of fields) {
        const field = element("label", "", label);
        const input = element("input");
        Object.assign(input, { type: "number", min: "0.0001", max: "1200", step: "0.0001", inputMode: "decimal", value });
        input.dataset.panelSide = key;
        field.append(input);
        row.append(field);
      }
      const remove = button("Remove", "secondary", { removePanel: index });
      remove.setAttribute("aria-label", "Remove glass panel " + (index + 1));
      row.append(remove);
      return row;
    });
    find("[data-measurement-rows]").replaceChildren(...rows);
    updateAreaPreview(draft);
  }

  function updateAreaPreview(draft) {
    const panels = draft.areaMode === "panels";
    find("[data-area-manual]").hidden = panels;
    find("[data-area-panels]").hidden = !panels;
    const area = combinedQuote.panelArea(draft.panels);
    find("[data-panel-area]").textContent = area == null ? "Enter a width and height for every panel." : area + " sq ft total";
  }

  function syncCombinedDraft(quote) {
    combinedQuote.sync(quote.combined, quote.values);
    if (quoteEditor === "combined") {
      fillClause(find("[data-combined-scope-preview]"), false);
      updateAreaPreview(quote.combined);
    }
    updateEstimate();
  }

  function addOnNames(definition = quoteDefinition()) {
    return [...new Set(definition.addons.split("\n").map(name => name.trim()).filter(Boolean))];
  }

  function renderQuote() {
    const quote = activeQuote();
    renderPresetPickers();
    find("[data-quote-name]").value = quote.name;
    find("[data-quote-scope]").value = quote.scope || "";
    find("[data-quote-work-order]").textContent = "Work order # " + (quote.workOrder || "Not assigned");
    quoteNumberInput.value = quote.number;
    quoteNumberStatus.textContent = "";
    find("[data-template-name]").textContent = quoteDefinition().title;
    all("[data-preset-status]").forEach(status => { status.textContent = ""; });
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
    renderQuoteVariant();
    renderQuoteFiles();
  }

  function cents(value) {
    return estimating.decimal(value, 2, 10000000);
  }

  function amount(value) {
    return value == null ? "—" : money.format(value / 100);
  }

  function renderPricing() {
    const quote = activeQuote();
    const { base, options, tax, total } = quoteAmounts(activeJob(), quote);
    const discount = cents(quote.amounts.discount);
    const deposit = cents(quote.amounts.deposit);
    const rows = element("dl");
    const row = (label, value, totalRow = false) => {
      const line = element("div", totalRow ? "amount-row totals" : "amount-row");
      line.append(element("dt", "", label), element("dd", "money", value));
      rows.append(line);
    };
    row("Base price", amount(base));
    options.forEach(entry => row(entry.name, (entry.selected ? "+" : "Optional +") + amount(entry.value)));
    if (tax) row("Sales tax", amount(tax));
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
      if (quote.hasDiscount && discount > 0 && total != null && discount + deposit <= total) {
        row("Cash or check balance", amount(total - discount - deposit));
      }
    }
    return [rows];
  }

  function updatePrice() {
    find("[data-discount-control]").hidden = !activeQuote().hasDiscount;
    find("[data-pricing]").replaceChildren(...renderPricing());
  }

  function createQuote(job, name, data = {}) {
    const id = "quote-" + nextQuoteId;
    let number;
    do {
      number = "Q-" + String(nextQuoteId++).padStart(4, "0");
    } while (quoteNumberInUse(number));
    job.quotes.set(id, {
      number, saved: false, workOrder: "", estimate: estimating.newEstimate(), estimateStarted: false, priceFrom: null,
      name, values: new Map(), amounts: {}, addons: new Map(),
      hasDiscount: false, attachments: new Set(), ...data
    });
    job.quoteId = id;
    return id;
  }

  function renderQuoteList() {
    const rows = [...activeJob().quotes].map(([id, quote]) => {
      const row = element("div", "list-row");
      row.append(button(quote.number + " · " + (quote.name || "Untitled quote"), "", { quoteId: id }), element("span", "tag", quote.workOrder || (quote.saved ? "Saved this session" : "Draft")));
      return row;
    });
    if (!rows.length) rows.push(element("p", "list-empty meta", "No quotes yet. Create a draft for this job."));
    find("[data-quote-rows]").replaceChildren(...rows);
  }

  function showQuoteMode(mode) {
    find("[data-quote-list]").hidden = mode !== "list";
    find("[data-quote-editor]").hidden = mode !== "editor";
    find("[data-quote-customer]").hidden = mode !== "customer";
    if (mode === "list") {
      find('[data-preset-picker="new"]').value = "";
      renderPresetPickers();
      renderQuoteList();
    }
    if (mode === "editor") renderQuote();
    if (mode !== "customer") return;

    const job = activeJob();
    const quote = activeQuote();
    const scope = element("p", "scope");
    if (quote.scope?.trim()) scope.textContent = quote.scope.trim();
    else fillClause(scope, false);
    const header = element("dl");
    for (const [, key, label] of quoteDefinition(job, quote).header.matchAll(fieldPattern)) {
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
    content.replaceChildren(element("h2", "", quote.name || quoteDefinition(job, quote).title),
      element("p", "meta", quoteReference(quote)), header, scope, ...renderPricing());
    find("[data-quote-message]").textContent = "";
    find("[data-work-order]").disabled = Boolean(job.workOrder || job.paidOn);
    const total = selectedQuoteTotal(job, quote);
    const discount = cents(quote.amounts.discount);
    find("[data-work-order-discount-option]").hidden = Boolean(job.workOrder || job.paidOn) ||
      !quote.hasDiscount || discount == null || total == null || discount > total;
    find("[data-work-order-discount]").checked = false;
    const email = find("[data-email-quote]");
    const subject = quote.number + " · " + (quote.name || job.name);
    const body = scope.textContent + "\n\nQuote total: " + amount(selectedQuoteTotal(job, quote)) + "\n";
    email.href = "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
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
      ["Choose files", "", category === "photos" ? "image/*" : formats, false]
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

  function openSettings() {
    const template = defaults;
    find("[data-settings-state]").textContent = "";
    form.elements.namedItem("title").value = template.title;
    all("[data-template-rows]").forEach(rows => rows.replaceChildren());
    for (const [, key, value] of template.header.matchAll(fieldPattern)) addTemplateRow("header", { key, value });
    unpackWording(template.copy);
    for (const value of template.addons.split("\n").filter(Boolean)) addTemplateRow("addons", { value });
    updateTemplateExample();
    showPage("settings");
    closeLibraryEditor();
    renderLibrary();
    focus(find('[data-new-preset="quote"]'));
  }

  function presetRecords() {
    try {
      return library.read().sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      return [];
    }
  }

  function renderPresetPickers() {
    const records = presetRecords();
    for (const picker of all("[data-preset-picker]")) {
      const mode = picker.dataset.presetPicker;
      const kind = mode === "pricing" ? "pricing" : "quote";
      const currentValue = picker.value;
      const options = records.filter(record => record.kind === kind);
      const placeholder = element("option", "", mode === "new" ? "Blank quote" : options.length ? "Choose a template" : "No saved templates");
      placeholder.value = "";
      picker.replaceChildren(placeholder, ...options.map(record => {
        const option = element("option", "", record.name);
        option.value = record.id;
        return option;
      }));
      if (options.some(record => record.id === currentValue)) picker.value = currentValue;
      picker.disabled = !options.length;
      if (mode !== "new") find('[data-use-preset="' + mode + '"]').disabled = !picker.value;
    }
  }

  function renderLibrary(message = "") {
    let records = [];
    try {
      records = library.read().sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      message = "This browser’s template storage could not be opened.";
    }
    for (const kind of ["quote", "pricing"]) {
      const list = find('[data-preset-list="' + kind + '"]');
      const entries = records.filter(record => record.kind === kind);
      list.replaceChildren(...entries.map(record => {
        const row = element("div", "library-row");
        const remove = button("Delete", "secondary", { deletePreset: record.id });
        remove.setAttribute("aria-label", "Delete " + record.name);
        row.append(button(record.name, "doc", { editPreset: record.id }), remove);
        return row;
      }));
      if (!entries.length) list.append(element("p", "meta", "No saved templates yet."));
    }
    find("[data-library-status]").textContent = message;
    renderPresetPickers();
  }

  function libraryQuoteFields(record) {
    const definition = record.definition;
    const grid = element("div", "field-grid");
    const title = orderField("Quote title", "title", record.title);
    const controls = new Map();
    for (const [, key, label] of (definition.header + "\n" + definition.copy).matchAll(fieldPattern)) {
      if (!library.projectFields.has(key) && !controls.has(key)) controls.set(key, label);
    }
    const values = new Map(record.values);
    for (const [key, label] of controls) {
      const field = orderField(label, key, values.get(key) || "");
      field.querySelector("input").dataset.presetValue = key;
      grid.append(field);
    }
    const scope = orderField("Custom scope", "scope", record.scope, "textarea");
    const scopeInput = scope.querySelector("textarea");
    scopeInput.maxLength = 5000;
    scopeInput.placeholder = "Use for wording specific to this quote template.";
    const amounts = element("div", "field-grid library-amounts");
    const discount = element("label", "check");
    const checkbox = element("input");
    checkbox.type = "checkbox";
    checkbox.checked = record.hasDiscount;
    checkbox.dataset.presetDiscount = "";
    discount.append(checkbox, "Show cash or check discount");
    for (const [label, key] of [["Base price ($)", "base"], ["Deposit ($)", "deposit"], ["Discount amount ($)", "discount"]]) {
      amounts.append(orderField(label, key, record.amounts[key], "number"));
    }
    const options = new Map(record.addons);
    const addOns = element("fieldset", "estimate-group");
    addOns.append(element("legend", "", "Add-on options"));
    for (const name of addOnNames(definition)) {
      const option = options.get(name) || {};
      const row = element("div", "field-grid library-addon");
      const label = element("label", "check");
      const selected = element("input");
      selected.type = "checkbox";
      selected.checked = !!option.selected;
      label.append(selected, "Include " + name);
      row.dataset.presetAddon = name;
      row.append(orderField(name + " ($)", "amount", option.amount || "", "number"), label);
      addOns.append(row);
    }
    if (addOns.children.length === 1) addOns.hidden = true;
    return [element("p", "meta library-note", "Customer name, room and date are filled on the job’s quote."), title, grid, scope, discount, amounts, addOns];
  }

  function renderLibraryPricing() {
    const container = find("[data-library-fields]");
    const estimate = editingPreset.estimate;
    const fields = find("[data-quote-estimate-settings]").cloneNode(true);
    fields.removeAttribute("data-quote-estimate-settings");
    const pricedGroups = element("div");
    pricedGroups.dataset.libraryPriceGroups = "";
    renderEstimateGroups(pricedGroups, estimate);
    fields.querySelectorAll("[data-estimate-setting]").forEach(input => { input.value = estimate[input.dataset.estimateSetting]; });
    container.replaceChildren(
      element("p", "meta library-note", "Set rates and any default quantities you reuse. Leave job-specific quantities blank."),
      pricedGroups, fields
    );
    updateLineOutputs(pricedGroups, estimate.lines);
  }

  function openLibraryEditor(kind, existing) {
    const common = { kind, id: crypto.randomUUID(), name: "" };
    editingPreset = existing ? structuredClone(existing) : kind === "quote" ? {
      ...common, definition: { ...defaults }, title: "", scope: "", values: [], amounts: { base: "", deposit: "", discount: "" },
      hasDiscount: false, addons: []
    } : { ...common, estimate: combinedQuote.newDraft().estimate };
    const editor = find("[data-library-editor]");
    const libraryForm = find("[data-library-form]");
    const name = libraryForm.elements.namedItem("name");
    name.value = editingPreset.name;
    name.placeholder = kind === "quote" ? "Frameless hinged door quote" : "Supplier · ½-inch glass";
    find("[data-library-editor-title]").textContent = (existing ? "Edit " : "New ") + (kind === "quote" ? "quote template" : "pricing template");
    find("[data-copy-preset]").hidden = !existing;
    find("[data-library-form-status]").textContent = "";
    if (kind === "pricing") renderLibraryPricing();
    else find("[data-library-fields]").replaceChildren(...libraryQuoteFields(editingPreset));
    editor.hidden = false;
    name.focus();
  }

  function closeLibraryEditor() {
    editingPreset = null;
    find("[data-library-editor]").hidden = true;
    find("[data-library-fields]").replaceChildren();
  }

  function storePreset(saveAsNew = false) {
    const libraryForm = find("[data-library-form]");
    const status = find("[data-library-form-status]");
    if (!libraryForm.reportValidity()) return;
    const name = libraryForm.elements.namedItem("name").value.trim();
    if (!name) {
      status.textContent = "Enter a template name.";
      return;
    }
    const record = { ...editingPreset, name };
    if (saveAsNew) record.id = crypto.randomUUID();
    if (record.kind === "quote") {
      const fields = find("[data-library-fields]");
      const textValue = key => fields.querySelector('[data-order-field="' + key + '"]').value.trim();
      record.title = textValue("title");
      record.scope = textValue("scope");
      record.amounts = { base: textValue("base"), deposit: textValue("deposit"), discount: textValue("discount") };
      record.hasDiscount = fields.querySelector("[data-preset-discount]").checked;
      record.values = [...fields.querySelectorAll("[data-preset-value]")].map(input => [input.dataset.presetValue, input.value.trim()]);
      record.addons = [...fields.querySelectorAll("[data-preset-addon]")].map(row => [row.dataset.presetAddon, {
        amount: row.querySelector('input[type="number"]').value,
        selected: row.querySelector('input[type="checkbox"]').checked
      }]);
    }
    try {
      if (!library.save(record)) {
        status.textContent = "A template already uses that name.";
        return;
      }
    } catch {
      status.textContent = "Template could not be saved. Check this browser’s storage settings.";
      return;
    }
    closeLibraryEditor();
    renderLibrary("Saved “" + name + "” in this browser.");
    focus(all("[data-edit-preset]").find(control => control.dataset.editPreset === record.id));
  }

  function selectedPreset(mode) {
    const id = find('[data-preset-picker="' + mode + '"]').value;
    return id && presetRecords().find(record => record.id === id);
  }

  function applyQuotePreset(quote, record) {
    quote.definition = { ...record.definition };
    quote.name = record.title || record.name;
    quote.scope = record.scope;
    const projectValues = [...quote.values].filter(([key]) => library.projectFields.has(key));
    quote.values = new Map([...record.values, ...projectValues]);
    const contact = activeCustomer().contact;
    if (!quote.values.has("customer")) quote.values.set("customer", contact.name || activeCustomer().name);
    if (!quote.values.has("room")) quote.values.set("room", activeJob().room || "");
    quote.addons = new Map(structuredClone(record.addons));
    quote.hasDiscount = record.hasDiscount;
    quote.amounts = { ...quote.amounts, deposit: record.amounts.deposit, discount: record.amounts.discount };
    if (record.amounts.base !== "") {
      quote.amounts.base = record.amounts.base;
      quote.priceFrom = null;
    }
    if (quote.combined) combinedQuote.sync(quote.combined, quote.values);
    quote.saved = false;
  }

  function applyPricingPreset(quote, record) {
    const estimate = structuredClone(record.estimate);
    if (quoteEditor === "original") {
      quote.estimate = estimate;
      quote.estimateStarted = true;
    } else {
      const draft = quote.combined;
      const linkedUnits = { glass: "sq ft", hinges: "each", clamps: "each", handle: "set" };
      for (const line of [...estimate.lines.glass, ...estimate.lines.hardware]) {
        if (!line.shared) continue;
        if (line.unit.trim().toLowerCase() !== linkedUnits[line.shared]) delete line.shared;
        else line.pricingLabel = line.description;
      }
      const glass = estimate.lines.glass.find(entry => entry.shared === "glass");
      if (glass && !draft.squareFeet && draft.areaMode === "manual") draft.squareFeet = glass.quantity;
      draft.estimate = estimate;
      draft.started = true;
      combinedQuote.sync(draft, quote.values);
      find("[data-glass-area]").value = draft.squareFeet;
    }
    quote.saved = false;
    renderEstimate();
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
    return [...appointments].sort((a, b) => a.date.localeCompare(b.date) || (a.time || "99:99").localeCompare(b.time || "99:99"));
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
        const customerName = customers.get(job.customerId).name;
        const action = button("", "calendar-event", { appointment: item.id });
        action.append(element("span", "", appointmentRange(item) + " · " + item.type), element("strong", "", job.name), element("span", "", customerName));
        day.append(action);

        const row = element("div", "list-row");
        const details = element("div");
        details.append(button(job.name, "", { appointment: item.id }), element("span", "meta", customerName + " · " + item.type));
        row.append(details, element("span", "money", appointmentRange(item)));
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
          element("p", "meta", dateFormat.format(parseDay(item.date)) + " · " + appointmentRange(item) + (item.notes ? " · " + item.notes : "")));
        list.append(row);
      }
      container.replaceChildren(list);
    }
  }

  function calendarJobChoice() {
    const creating = calendarForm.elements.namedItem("jobId").value === "new";
    find("[data-schedule-new-job]").hidden = !creating;
    calendarForm.elements.namedItem("jobName").required = creating;
    calendarForm.elements.namedItem("projectName").required = creating;
    for (const field of ["jobName", "projectName", "room"]) calendarForm.elements.namedItem(field).disabled = !creating;
  }

  function openAppointment(origin, type = "Site visit", id = null) {
    const item = appointments.find(appointment => appointment.id === id);
    appointmentContext = { origin, id, jobId: current };
    calendarForm.reset();
    const picker = calendarForm.elements.namedItem("jobId");
    const options = [...jobs].map(([key, job]) => {
      const option = element("option", "", customers.get(job.customerId).name + " · " + job.name);
      option.value = key;
      return option;
    });
    if (origin === "calendar") {
      const create = element("option", "", "Create a new customer and project");
      create.value = "new";
      const prompt = element("option", "", "Choose a project");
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
    calendarForm.elements.namedItem("endTime").value = item?.endTime || "";
    calendarForm.elements.namedItem("endTime").setCustomValidity("");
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

  function createCustomer(name, address = "") {
    const id = "customer-" + nextCustomer++;
    customers.set(id, { name, contact: { address }, combined: [] });
    return id;
  }

  function createProject(customerId, name, room) {
    const id = "project-" + nextNumber;
    addJob(id, { number: "GG-" + String(nextNumber++).padStart(3, "0"), customerId, name, room, status: "New project", next: "Add project details" });
    return id;
  }

  function quoteNumberInUse(number, except) {
    return [...jobs.values()].some(project => [...project.quotes.values()].some(quote =>
      quote !== except && quote.number.toLowerCase() === number.toLowerCase()));
  }

  function workOrderNumberInUse(number, except) {
    return [...jobs.values()].some(project =>
      project !== except && project.workOrder?.toLowerCase() === number.toLowerCase());
  }

  function quoteReference(quote) {
    return "Quote # " + quote.number + " · Work order # " + (quote.workOrder || "Not assigned");
  }

  function renderReferences() {
    const project = activeJob();
    const numbers = [...project.quotes.values()].map(quote => quote.number).join(", ");
    find("[data-project-references]").textContent = "Quote # " + (numbers || "Not assigned") + " · Work order # " + (project.workOrder || "Not assigned");
    find("[data-order-reference]").textContent = project.workOrder ? "Work order # " + project.workOrder : "";
    const form = find("[data-work-order-reference-form]");
    form.hidden = !project.workOrder;
    find("[data-work-order-reference-help]").hidden = Boolean(project.workOrder);
    form.elements.number.value = project.workOrder || "";
    find("[data-work-order-reference-status]").textContent = "";
  }

  function resetCostForm() {
    editingCost = null;
    find("[data-cost-form]").reset();
    find("[data-cost-submit]").textContent = "Add cost";
    find("[data-cancel-cost]").hidden = true;
  }

  function renderCosts() {
    const costs = activeJob().costs;
    const groups = new Map();
    costs.forEach((entry, index) => {
      if (!groups.has(entry.manufacturer)) groups.set(entry.manufacturer, []);
      groups.get(entry.manufacturer).push([entry, index]);
    });
    const sections = [...groups].map(([manufacturer, lines]) => {
      const group = element("section", "customer-block");
      const subtotal = lines.reduce((sum, [entry]) => sum + cents(entry.cost), 0);
      group.append(element("h3", "", manufacturer + " · " + amount(subtotal)));
      for (const [entry, index] of lines) {
        const row = element("div", "list-row");
        row.append(element("span", "", entry.item + " · " + amount(cents(entry.cost))), button("Edit", "secondary", { editCost: index }));
        group.append(row);
      }
      return group;
    });
    find("[data-cost-list]").replaceChildren(...(sections.length ? sections : [element("p", "meta", "No manufacturer costs yet.")]));
  }

  function appointmentRange(item) {
    if (!item.time) return "Start time TBD" + (item.endTime ? " · Ends " + appointmentTime(item.endTime) : "");
    return appointmentTime(item.time) + (item.endTime ? " – " + appointmentTime(item.endTime) : "");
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

  const orderKindLabels = { glass: "Glass purchase order", hardware: "Hardware & materials purchase order" };

  function createOrderRecord(project, quote) {
    const pricing = quoteAmounts(project, quote);
    const discount = cents(quote.amounts.discount);
    const useDiscount = quote.hasDiscount && discount != null && discount <= pricing.total &&
      find("[data-work-order-discount]").checked;
    const total = pricing.total - (useDiscount ? discount : 0);
    const clause = element("p");
    if (quote.scope?.trim()) clause.textContent = quote.scope.trim();
    else fillClause(clause, false);
    const customer = activeCustomer();
    const deposit = cents(quote.amounts.deposit);
    const date = dayKey(new Date());
    const estimate = estimateFor(quote, quote.priceFrom || quoteEditor);
    const purchaseOrders = Object.fromEntries(Object.keys(orderKindLabels).map(kind => [kind, {
      number: project.workOrder + (kind === "glass" ? "-G" : "-H"),
      supplier: "", attention: "", buyer: "", date, required: "", notes: "",
      surcharge: kind === "glass" ? estimate.glassSurcharge : "",
      lines: structuredClone(estimate.lines[kind].filter(entry => entry.quantity && Number(entry.quantity) !== 0))
    }]));
    return {
      quoteId: project.quoteId, quoteName: quote.name || quoteDefinition(project, quote).title, scope: clause.textContent,
      customer: customer.contact.name || customer.name, site: customer.contact.address || "",
      phone: customer.contact.phone || "", date, pricing,
      discount: useDiscount ? discount : 0, total, deposit: deposit != null && deposit <= total ? deposit : null,
      attachments: [...quote.attachments], terms: "", notes: "", coordinator: "", technician: "",
      paid: "", purchaseOrders
    };
  }

  function orderField(label, key, currentValue, type = "text") {
    const field = element("label", "", label);
    const control = element(type === "textarea" ? "textarea" : "input");
    if (type === "textarea") {
      field.className = "order-field-wide";
      control.rows = 3;
      control.maxLength = 2500;
    } else {
      control.type = type;
      control.maxLength = 120;
    }
    if (type === "number") {
      control.min = "0";
      control.max = key === "surcharge" ? "100" : "10000000";
      control.step = "0.01";
      control.inputMode = "decimal";
    }
    control.value = currentValue;
    control.dataset.orderField = key;
    field.append(control);
    return field;
  }

  function renderOrderEditor() {
    const project = activeJob();
    const record = project.orderRecord;
    find("[data-no-work-order]").hidden = Boolean(record);
    find("[data-order-documents]").hidden = !record;
    if (!record) return;
    all("[data-order-kind]").forEach(control => {
      control.setAttribute("aria-pressed", String(control.dataset.orderKind === orderKind));
    });
    const isCustomer = orderKind === "customer";
    const data = isCustomer ? record : record.purchaseOrders[orderKind];
    const fields = isCustomer ? [
      ["Office contact", "coordinator"], ["Technician or crew", "technician"],
      ["Payments received ($)", "paid", "number"], ["Terms", "terms", "textarea"],
      ["Customer notes", "notes", "textarea"]
    ] : [
      ["PO number or name", "number"], ["Supplier", "supplier"], ["Attention", "attention"],
      ["Buyer", "buyer"], ["Order date", "date", "date"], ["Date required", "required", "date"],
      ["Surcharge (%)", "surcharge", "number"], ["Fabrication, finish or shipping notes", "notes", "textarea"]
    ];
    const editor = find("[data-order-editor]");
    const grid = element("div", "field-grid order-fields");
    grid.append(...fields.map(([label, key, type]) => orderField(label, key, data[key], type)));
    editor.replaceChildren(grid);
    if (!isCustomer) {
      const section = element("fieldset", "estimate-group");
      section.append(element("legend", "", "Purchase order items"), ...editLines(data.lines, "purchase"));
      section.append(button("Add line", "secondary", { addLine: "purchase" }));
      editor.append(section);
    }
    renderOrderPreview();
  }

  function orderChart(rows) {
    const list = element("dl", "order-metadata");
    for (const [label, value] of rows) {
      if (!value) continue;
      const pair = element("div");
      pair.append(element("dt", "meta", label), element("dd", "", value));
      list.append(pair);
    }
    return list;
  }

  function orderDate(date) {
    return date ? dateFormat.format(parseDay(date)) + ", " + parseDay(date).getFullYear() : "";
  }

  function orderLines(items) {
    const table = element("table", "order-lines");
    const header = element("thead");
    const titles = element("tr");
    for (const label of ["Description", "Quantity", "Unit rate", "Total"]) {
      const heading = element("th", "", label);
      heading.scope = "col";
      titles.append(heading);
    }
    header.append(titles);
    const body = element("tbody");
    for (const [description, quantity, rate, total] of items) {
      const row = element("tr");
      row.append(element("td", "", description), element("td", "", quantity),
        element("td", "money", rate), element("td", "money", amount(total)));
      body.append(row);
    }
    table.append(header, body);
    return table;
  }

  function customerWorkOrder(project, record) {
    const quote = project.quotes.get(record.quoteId);
    const install = appointments.filter(item => item.jobId === current && item.type === "Install")
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const upcoming = install.find(item => item.date >= dayKey(new Date())) || install.at(-1);
    const summary = orderChart([
      ["Work order", project.workOrder], ["Quote", quote.number], ["Created", orderDate(record.date)],
      ["Sold to", record.customer], ["Job site", record.site], ["Phone", record.phone],
      ["Scheduled install", upcoming ? orderDate(upcoming.date) + " · " + appointmentRange(upcoming) : "To be scheduled"],
      ["Office contact", record.coordinator], ["Technician or crew", record.technician]
    ]);
    const items = [[record.quoteName + "\n" + record.scope, "1", "", record.pricing.base]];
    for (const item of record.pricing.options.filter(option => option.selected)) items.push([item.name, "1", "", item.value]);
    const paid = cents(record.paid);
    const valid = record.paid === "" || paid != null && paid <= record.total;
    const totals = element("dl", "order-totals");
    if (record.discount) totals.append(moneyRow("Cash or check discount", "−" + amount(record.discount)));
    totals.append(moneyRow("Tax", amount(record.pricing.tax)), moneyRow("Order total", amount(record.total), true));
    if (record.deposit != null) totals.append(moneyRow("Deposit required", amount(record.deposit)));
    totals.append(moneyRow("Payments received", valid ? amount(paid || 0) : "—"),
      moneyRow("Balance", valid ? amount(record.total - (paid || 0)) : "—", true));
    const content = [element("h2", "", "Customer work order"), summary, orderLines(items), totals];
    for (const [label, value] of [["Customer notes", record.notes], ["Terms", record.terms]]) {
      if (value) content.push(element("h3", "", label), element("p", "scope", value));
    }
    const attached = Object.values(project.files).flat().filter(file => record.attachments.includes(file.id));
    if (attached.length) {
      const list = element("ul");
      for (const file of attached) list.append(element("li", "", file.name));
      content.push(element("h3", "", "Referenced attachments"), list);
    }
    content.push(element("p", "order-signature", "Completion signature _____________________    Date __________"));
    return { content, error: valid ? "" : "Enter payments received no greater than the work order total." };
  }

  function supplierPurchaseOrder(project, order) {
    const result = estimating.calculateLines(order.lines);
    const rate = estimating.decimal(order.surcharge || "0", 2, 100);
    const surcharge = estimating.percent(result.subtotal, rate);
    const items = result.entries.map(item => [item.description, [item.quantity, item.unit].filter(Boolean).join(" "), amount(estimating.decimal(item.rate, 2, 10000000)), item.total]);
    const summary = orderChart([
      ["PO number or name", order.number], ["Work order", project.workOrder], ["Project", project.name],
      ["Supplier", order.supplier], ["Attention", order.attention], ["Buyer", order.buyer],
      ["Order date", orderDate(order.date)], ["Date required", orderDate(order.required)]
    ]);
    const totals = element("dl", "order-totals");
    totals.append(moneyRow("Subtotal", amount(result.subtotal)), moneyRow("Surcharge", amount(surcharge)),
      moneyRow("Total", amount(result.subtotal + surcharge), true));
    const content = [element("h2", "", orderKindLabels[orderKind]), summary, orderLines(items), totals];
    if (order.notes) content.push(element("h3", "", "Order notes"), element("p", "scope", order.notes));
    content.push(element("p", "order-signature", "Authorized signature _____________________    Date __________"));
    const error = result.incomplete || rate == null ? "Check the item quantities, rates and surcharge."
      : !result.entries.length || !order.supplier.trim() || !order.number.trim() ? "Enter a supplier, a PO number or name, and at least one item before printing." : "";
    return { content, error };
  }

  function renderOrderPreview() {
    const project = activeJob();
    const record = project.orderRecord;
    const order = record.purchaseOrders[orderKind];
    if (order) updateLineOutputs(find("[data-order-editor]"), { purchase: order.lines });
    const { content, error } = order ? supplierPurchaseOrder(project, order) : customerWorkOrder(project, record);
    find("[data-order-print]").replaceChildren(element("p", "order-brand", "Gorkin Glass Company"), ...content);
    find("[data-order-document-status]").textContent = error;
    find("[data-print-order]").disabled = Boolean(error);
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
    if (control.closest("[data-library-editor]")) {
      if (data.closeLibrary != null) {
        const kind = editingPreset.kind;
        closeLibraryEditor();
        focus(find('[data-new-preset="' + kind + '"]'));
      }
      if (data.copyPreset != null) storePreset(true);
      const group = data.addLine || data.removeLine;
      if (group) {
        const lines = editingPreset.estimate.lines[group];
        const index = data.addLine ? lines.length : Number(data.lineIndex);
        if (data.addLine) lines.push(estimating.line());
        else lines.splice(index, 1);
        renderLibraryPricing();
        const editor = find("[data-library-fields]");
        focus(editor.querySelector('[data-line-group="' + group + '"][data-line-index="' + Math.min(index, lines.length - 1) + '"] input') ||
          editor.querySelector('[data-add-line="' + group + '"]'));
      }
      return;
    }
    if (data.newPreset) openLibraryEditor(data.newPreset);
    if (data.editPreset) {
      const preset = presetRecords().find(record => record.id === data.editPreset);
      if (preset) openLibraryEditor(preset.kind, preset);
    }
    if (data.deletePreset) {
      const preset = presetRecords().find(record => record.id === data.deletePreset);
      if (!preset || !window.confirm("Delete “" + preset.name + "” from this browser?")) return;
      try {
        library.remove(preset.id);
      } catch {
        renderLibrary("Template could not be deleted.");
        return;
      }
      if (editingPreset?.id === preset.id) closeLibraryEditor();
      renderLibrary("Template deleted.");
      focus(find('[data-new-preset="' + preset.kind + '"]'));
    }
    if (data.usePreset) {
      const preset = selectedPreset(data.usePreset);
      if (!preset) return;
      const quote = activeQuote();
      if (data.usePreset === "quote") {
        applyQuotePreset(quote, preset);
        renderQuote();
      } else applyPricingPreset(quote, preset);
      find('[data-preset-status="' + preset.kind + '"]').textContent = "Loaded “" + preset.name + "”.";
    }
    if (data.page) showPage(data.page);
    if (data.job) openJob(data.job);
    if (data.customer) openCustomer(data.customer);
    if (data.backToCustomer != null) openCustomer(currentCustomer);
    if (data.newProject != null) {
      const projectForm = find("[data-project-form]");
      projectForm.reset();
      projectForm.hidden = false;
      focus(projectForm.elements.namedItem("name"));
    }
    if (data.cancelProject != null) {
      find("[data-project-form]").hidden = true;
      focus(find("[data-new-project]"));
    }
    if (data.demoPayment) {
      const record = activeCustomer().combined.find(item => item.number === data.demoPayment);
      if (!record || record.paidOn || record.lines.some(line => jobs.get(line.projectId).paidOn)) return;
      record.paidOn = dayKey(new Date());
      for (const line of record.lines) {
        const project = jobs.get(line.projectId);
        project.paidOn = record.paidOn;
        project.status = "Paid";
      }
      renderCustomer();
    }
    if (data.editCost != null) {
      editingCost = Number(data.editCost);
      const costForm = find("[data-cost-form]");
      for (const [name, value] of Object.entries(activeJob().costs[editingCost])) costForm.elements.namedItem(name).value = value;
      find("[data-cost-submit]").textContent = "Update cost";
      find("[data-cancel-cost]").hidden = false;
      focus(costForm.elements.namedItem("manufacturer"));
    }
    if (data.cancelCost != null) resetCostForm();
    if (data.saveQuote != null) {
      activeQuote().saved = true;
      find("[data-quote-message]").textContent = "Quote saved for this session. Refreshing clears demo changes.";
    }
    if (data.workOrder != null) {
      const project = activeJob();
      const quote = activeQuote();
      if (project.workOrder || project.paidOn) return;
      if (selectedQuoteTotal(project, quote) == null) {
        find("[data-quote-message]").textContent = "Enter a quote price before creating a work order.";
        return;
      }
      const total = selectedQuoteTotal(project, quote) - (find("[data-work-order-discount]").checked ? cents(quote.amounts.discount) : 0);
      if (cents(quote.amounts.deposit) > total) {
        find("[data-quote-message]").textContent = "The deposit is higher than the selected work order total.";
        return;
      }
      let number;
      do {
        number = "WO-" + String(nextWorkOrder++).padStart(4, "0");
      } while (workOrderNumberInUse(number));
      project.workOrder = quote.workOrder = number;
      quote.saved = true;
      project.orderRecord = createOrderRecord(project, quote);
      orderKind = "customer";
      project.status = "Ordering";
      project.next = "Review the work order";
      project.detail = quoteReference(quote);
      openJob(current, "orders");
    }
    if (data.sectionChoice) showSection(data.sectionChoice);
    if (data.quoteMode) showQuoteMode(data.quoteMode);
    if (data.quoteId) {
      activeJob().quoteId = data.quoteId;
      showQuoteMode("editor");
      focus(find("[data-quote-name]"));
    }
    if (data.newQuote != null) {
      const job = activeJob();
      const preset = selectedPreset("new");
      createQuote(job, "Quote " + (job.quotes.size + 1));
      if (preset) applyQuotePreset(activeQuote(), preset);
      showQuoteMode("editor");
      focus(find("[data-quote-name]"));
    }
    if (data.settings != null) openSettings();
    if (data.contactAction === "edit") editContact();
    if (data.contactAction === "cancel") {
      renderContact();
      focus(find("[data-contact-action=edit]"));
    }
    if (data.fileCategory) openFile(data.fileCategory, Number(data.fileIndex), data.quoteViewer);
    if (data.settingsBack != null) showPage("jobs");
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
    if (data.printQuote != null || data.printOrder != null) {
      window.print();
    }
    if (data.orderKind) {
      orderKind = data.orderKind;
      renderOrderEditor();
    }
    if (data.toggleCombined != null) {
      quoteEditor = quoteEditor === "combined" ? "original" : "combined";
      renderQuoteVariant();
    }
    if (data.addPanel != null || data.removePanel != null) {
      const quote = activeQuote();
      const panels = quote.combined.panels;
      const index = data.addPanel != null ? panels.length : Number(data.removePanel);
      if (data.addPanel != null) panels.push({ width: "", height: "" });
      else panels.splice(index, 1);
      quote.combined.started = true;
      quote.saved = false;
      renderPanels(quote.combined);
      syncCombinedDraft(quote);
      focus(find('[data-panel-index="' + Math.min(index, panels.length - 1) + '"] input') || find("[data-add-panel]"));
    }
    if (data.loadEstimate != null) {
      const quote = activeQuote();
      if (quoteEditor === "combined") combinedQuote.loadFictionalRates(quote.combined);
      else if (!quote.estimateStarted) {
        quote.estimate = estimating.newEstimate(true);
        quote.estimateStarted = true;
      }
      quote.saved = false;
      renderEstimate();
      focus(find("[data-estimate-groups] input:not([readonly])"));
    }
    if (data.applyEstimate != null) {
      const quote = activeQuote();
      if (!estimateResult(quote, quoteEditor).complete) return;
      quote.priceFrom = quoteEditor;
      quote.saved = false;
      updateEstimate();
      focus(find('[data-amount="base"]'));
    }
    const group = data.addLine || data.removeLine;
    if (group) {
      const quote = activeQuote();
      const purchase = group === "purchase";
      const lines = purchase ? activeJob().orderRecord.purchaseOrders[orderKind].lines : estimateFor(quote, quoteEditor).lines[group];
      const index = data.addLine ? lines.length : Number(data.lineIndex);
      if (data.addLine) lines.push(estimating.line());
      else lines.splice(index, 1);
      if (purchase) renderOrderEditor();
      else {
        if (quoteEditor === "combined") quote.combined.started = true;
        else quote.estimateStarted = true;
        quote.saved = false;
        renderEstimate();
      }
      const nextIndex = Math.min(index, lines.length - 1);
      focus(find('[data-line-group="' + group + '"][data-line-index="' + nextIndex + '"] input') ||
        find('[data-add-line="' + group + '"]'));
    }
  });

  window.addEventListener("beforeprint", () => {
    const orders = find('[data-section="orders"]');
    if (!orders.hidden && !find('[data-screen="job"]').hidden &&
      !find("[data-order-documents]").hidden && !find("[data-print-order]").disabled) {
      document.body.dataset.printDocument = "order";
    }
  });
  window.addEventListener("afterprint", () => { delete document.body.dataset.printDocument; });

  root.addEventListener("input", ({ target: input }) => {
    const data = input.dataset;
    if (input.closest("[data-library-editor]")) {
      if (editingPreset.kind === "pricing") {
        const estimate = editingPreset.estimate;
        const lineRow = input.closest("[data-line-group]");
        if (data.lineKey) {
          estimate.lines[lineRow.dataset.lineGroup][Number(lineRow.dataset.lineIndex)][data.lineKey] = input.value;
          updateLineOutputs(find("[data-library-price-groups]"), estimate.lines);
        }
        if (data.estimateSetting) estimate[data.estimateSetting] = input.value;
      }
      return;
    }
    if (data.presetPicker && data.presetPicker !== "new") {
      find('[data-use-preset="' + data.presetPicker + '"]').disabled = !input.value;
      find('[data-preset-status="' + data.presetPicker + '"]').textContent = "";
    }
    const job = activeJob();
    const quote = activeQuote();
    if (data.field) {
      quote.values.set(data.field, input.value);
      if (quote.combined) syncCombinedDraft(quote);
    }
    if (data.areaMode != null || data.glassArea != null || data.panelSide) {
      const draft = quote.combined;
      if (data.areaMode != null) {
        draft.areaMode = input.value;
        if (draft.areaMode === "panels" && !draft.panels.length) {
          draft.panels.push({ width: "", height: "" });
          renderPanels(draft);
        }
      } else if (data.glassArea != null) draft.squareFeet = input.value;
      else {
        const panel = draft.panels[Number(input.closest("[data-panel-index]").dataset.panelIndex)];
        panel[data.panelSide] = input.value;
      }
      draft.started = true;
      quote.saved = false;
      syncCombinedDraft(quote);
    }
    if (data.quoteName != null) quote.name = input.value;
    if (data.quoteScope != null) quote.scope = input.value;
    if (quote && (data.field || data.amount || data.quoteName != null || data.quoteScope != null || data.discountEnabled != null || data.addOnAmount || data.addOnSelected || data.quoteFile)) quote.saved = false;
    if (data.notes != null) {
      job.notes = input.value;
      all("[data-notes]").forEach(other => { if (other !== input) other.value = input.value; });
    }
    if (data.orderNotes != null) job.orderNotes = input.value;
    if (data.books) {
      job.books[data.books] = input.value;
      renderBookTotals();
    }
    if (data.amount) {
      quote.amounts[data.amount] = input.value;
      if (data.amount === "base" && quote.priceFrom) {
        quote.priceFrom = null;
        updateEstimate();
      }
    }
    if (data.orderField) {
      const record = job.orderRecord;
      const order = record.purchaseOrders[orderKind] || record;
      order[data.orderField] = input.value;
      renderOrderPreview();
    }
    const lineRow = data.lineKey && input.closest("[data-line-group]");
    if (lineRow?.dataset.lineGroup === "purchase") {
      job.orderRecord.purchaseOrders[orderKind].lines[Number(lineRow.dataset.lineIndex)][data.lineKey] = input.value;
      renderOrderPreview();
    } else if (lineRow || data.estimateSetting) {
      const estimate = estimateFor(quote, quoteEditor);
      if (lineRow) estimate.lines[lineRow.dataset.lineGroup][Number(lineRow.dataset.lineIndex)][data.lineKey] = input.value;
      else estimate[data.estimateSetting] = input.value;
      if (quoteEditor === "combined") quote.combined.started = true;
      else {
        quote.estimateStarted = true;
        find("[data-estimate-sample-tools]").hidden = true;
      }
      quote.saved = false;
      updateEstimate();
    }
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

  find("[data-library-form]").addEventListener("submit", event => {
    event.preventDefault();
    storePreset();
  });

  window.addEventListener("storage", event => {
    if (event.key !== library.storageKey && event.key !== null) return;
    if (find('[data-screen="settings"]').hidden) renderPresetPickers();
    else renderLibrary();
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
    defaults = template;
    status.textContent = "Applied to new jobs for this session.";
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
    const valid = result.flatMap(entry => {
      if (entry.status !== "fulfilled" || !entry.value) return [];
      if (category === "photos" && entry.value.kind !== "image") {
        URL.revokeObjectURL(entry.value.url);
        return [];
      }
      return [entry.value];
    });
    const files = job.files[category];
    const first = files.length;
    files.push(...valid);
    if (quote && valid.length) {
      quote.saved = false;
      for (const file of valid) quote.attachments.add(file.id);
    }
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
    activeCustomer().contact = Object.fromEntries(Object.keys(contactFields).map(key => [key, values.get(key).trim()]));
    find("[data-customer-address]").textContent = activeCustomer().contact.address;
    renderContact("Client details updated.");
    focus(find("[data-contact-action=edit]"));
  });

  find("[data-new-job]").addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = values.get("jobName").trim();
    if (!name) return;
    const id = createCustomer(name, values.get("address").trim());
    event.currentTarget.reset();
    openCustomer(id);
  });

  find("[data-project-form]").addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = values.get("name").trim();
    if (!name) return;
    createProject(currentCustomer, name, values.get("room").trim());
    openCustomer(currentCustomer);
  });

  find("[data-combine-form]").addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const lines = customerProjects().flatMap(([projectId, project]) => {
      const quote = project.quotes.get(values.get(projectId));
      if (project.paidOn || !quote) return [];
      const total = selectedQuoteTotal(project, quote);
      return total == null ? [] : [{ projectId, projectName: project.name, quoteId: values.get(projectId), total }];
    });
    const status = find("[data-combine-status]");
    status.textContent = "";
    if (!lines.length) {
      status.textContent = "Select at least one quote.";
      return;
    }
    const record = { number: "CQ-" + String(nextCombinedQuote++).padStart(4, "0"), total: lines.reduce((sum, line) => sum + line.total, 0), lines };
    activeCustomer().combined.push(record);
    renderCombined();
    status.textContent = record.number + " created for " + amount(record.total) + ".";
  });

  find("[data-cost-form]").addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const entry = Object.fromEntries([...values].map(([key, value]) => [key, value.trim()]));
    if (!entry.manufacturer || !entry.item || cents(entry.cost) == null) return;
    const costs = activeJob().costs;
    if (editingCost == null) costs.push(entry);
    else costs[editingCost] = entry;
    resetCostForm();
    renderCosts();
  });

  quoteNumberInput.addEventListener("input", () => { quoteNumberStatus.textContent = ""; });

  quoteNumberInput.addEventListener("blur", () => {
    const quote = activeQuote();
    const project = activeJob();
    const number = quoteNumberInput.value.trim();
    quoteNumberInput.value = quote.number;
    if (number === quote.number) return;
    if (!number || quoteNumberInUse(number, quote)) {
      quoteNumberStatus.textContent = number ? "Duplicate number. Previous number kept." : "Enter a quote number. Previous number kept.";
      return;
    }
    quote.number = number;
    quoteNumberInput.value = number;
    if (quote.workOrder) {
      project.detail = quoteReference(quote);
      find("[data-job-next-detail]").textContent = project.detail;
    }
    renderReferences();
    quoteNumberStatus.textContent = "Quote number saved for this session.";
  });

  quoteNumberInput.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    quoteNumberInput.blur();
  });

  find("[data-work-order-reference-form]").addEventListener("submit", event => {
    event.preventDefault();
    const number = event.currentTarget.elements.number.value.trim();
    const project = activeJob();
    const status = find("[data-work-order-reference-status]");
    if (!number || workOrderNumberInUse(number, project)) {
      status.textContent = number ? "That work order number is already in use." : "Enter a work order number.";
      return;
    }
    const quote = [...project.quotes.values()].find(item => item.workOrder === project.workOrder);
    if (!quote) return;
    for (const [kind, suffix] of [["glass", "-G"], ["hardware", "-H"]]) {
      const po = project.orderRecord?.purchaseOrders[kind];
      if (po?.number === project.workOrder + suffix) po.number = number + suffix;
    }
    project.workOrder = quote.workOrder = number;
    project.detail = quoteReference(quote);
    find("[data-job-next-detail]").textContent = project.detail;
    renderReferences();
    status.textContent = "Work order number updated.";
  });

  const endTime = calendarForm.elements.namedItem("endTime");
  calendarForm.addEventListener("input", () => endTime.setCustomValidity(""));
  calendarForm.elements.namedItem("jobId").addEventListener("change", calendarJobChoice);
  calendarForm.addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(calendarForm);
    const picker = calendarForm.elements.namedItem("jobId");
    if (values.get("time") && values.get("endTime") && values.get("endTime") <= values.get("time")) {
      endTime.setCustomValidity("End time must be after start time.");
      endTime.reportValidity();
      return;
    }
    let jobId = picker.value;
    if (jobId === "new") {
      const name = values.get("jobName").trim();
      if (!name) return;
      const project = values.get("projectName").trim();
      if (!project) return;
      jobId = createProject(createCustomer(name), project, values.get("room").trim());
    }
    if (!jobs.has(jobId)) return;
    const detail = { jobId, type: values.get("type"), date: values.get("date"), time: values.get("time"), endTime: values.get("endTime"), notes: values.get("notes").trim() };
    const existing = appointments.find(item => item.id === appointmentContext.id);
    if (existing) Object.assign(existing, detail);
    else appointments.push({ id: crypto.randomUUID(), ...detail });
    calendarWeek = monday(parseDay(detail.date));
    finishAppointment();
  });

  openCustomer(currentCustomer);
})();
