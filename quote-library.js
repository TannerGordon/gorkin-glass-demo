(() => {
  const storageKey = "gorkin-glass.template-library.v1";
  const estimating = window.GorkinEstimating;
  const projectFields = new Set(["customer", "date", "room"]);
  const kinds = ["quote", "pricing"];

  const stringFields = (item, keys) => Boolean(item && keys.every(key => typeof item[key] === "string"));

  function validQuote(record) {
    return stringFields(record.definition, ["title", "header", "copy", "addons"]) &&
      stringFields(record, ["title", "scope"]) &&
      Array.isArray(record.values) && record.values.every(entry => Array.isArray(entry) &&
        entry.length === 2 && entry.every(value => typeof value === "string") && !projectFields.has(entry[0])) &&
      stringFields(record.amounts, ["base", "deposit", "discount"]) && typeof record.hasDiscount === "boolean" &&
      Array.isArray(record.addons) && record.addons.every(entry => Array.isArray(entry) && entry.length === 2 &&
        typeof entry[0] === "string" && stringFields(entry[1], ["amount"]) && typeof entry[1].selected === "boolean");
  }

  function validPricing(record) {
    const estimate = record.estimate;
    return stringFields(estimate, ["glassSurcharge", "markup", "markupBasis", "tax", "taxBasis"]) &&
      ["materials", "labor", "all"].includes(estimate.markupBasis) &&
      ["subtotal", "materials"].includes(estimate.taxBasis) &&
      Object.keys(estimating.categories).every(group => Array.isArray(estimate.lines?.[group]) &&
        estimate.lines[group].every(line => stringFields(line, ["description", "unit", "quantity", "rate"]) &&
          (line.shared == null || (group === "glass" ? ["glass"] : group === "hardware" ? ["hinges", "clamps", "handle"] : []).includes(line.shared))));
  }

  function read() {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(saved)) throw new Error("Invalid template library");
    return saved.filter(record => stringFields(record, ["id", "kind", "name"]) &&
      kinds.includes(record.kind) && (record.kind === "quote" ? validQuote(record) : validPricing(record)));
  }

  function save(record) {
    const records = read();
    if (records.some(item => item.id !== record.id && item.kind === record.kind && item.name.toLowerCase() === record.name.toLowerCase())) return false;
    window.localStorage.setItem(storageKey, JSON.stringify([...records.filter(item => item.id !== record.id), record]));
    return true;
  }

  function remove(id) {
    window.localStorage.setItem(storageKey, JSON.stringify(read().filter(item => item.id !== id)));
  }

  window.GorkinQuoteLibrary = Object.freeze({ read, save, remove, projectFields, storageKey });
})();
