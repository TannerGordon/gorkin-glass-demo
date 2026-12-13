(() => {
  const estimating = window.GorkinEstimating;

  function newDraft() {
    const estimate = estimating.newEstimate();
    estimate.lines.glass[0].shared = "glass";
    estimate.lines.hardware[0].shared = "hinges";
    estimate.lines.hardware[1].shared = "handle";
    estimate.lines.hardware.splice(1, 0, { ...estimating.line("Clamps"), shared: "clamps" });
    return { estimate, areaMode: "manual", squareFeet: "", panels: [], started: false };
  }

  function panelArea(panels) {
    if (!panels.length) return null;
    let squareInches = 0;
    for (const panel of panels) {
      const width = estimating.decimal(panel.width, 4, 1200);
      const height = estimating.decimal(panel.height, 4, 1200);
      if (!width || !height) return null;
      squareInches += width * height / 100000000;
    }
    const area = Math.round(squareInches / 144 * 1000) / 1000;
    return area > 0 && area <= 10000 ? area : null;
  }

  function describe(item, specs) {
    const details = specs.filter(Boolean);
    return details.length ? item + " · " + details.join(" · ") : item;
  }

  function sync(draft, values) {
    const get = key => values.get(key)?.trim() || "";
    const thickness = get("thickness");
    const length = get("handle-length");
    const inches = value => value && (/["″]|\bin\.?$/i.test(value) ? value : value + " in");
    const area = draft.areaMode === "panels" ? panelArea(draft.panels) : null;
    const linked = {
      glass: [describe("Glass", [inches(thickness)]), draft.areaMode === "panels" ? String(area ?? "") : draft.squareFeet],
      hinges: [describe("Hinges", [get("hinge-type"), get("finish"), get("hardware-style")]), get("hinge-count")],
      clamps: [describe("Clamps", [get("finish"), get("hardware-style")]), get("clamp-count")],
      handle: [describe("Handle & seals", [inches(length), get("finish")])]
    };
    for (const line of [...draft.estimate.lines.glass, ...draft.estimate.lines.hardware]) {
      if (!line.shared) continue;
      const [description, quantity] = linked[line.shared];
      line.description = line.pricingLabel && line.pricingLabel !== description.split(" · ")[0]
        ? describe(line.pricingLabel, description.split(" · ").slice(1)) : description;
      if (quantity != null) line.quantity = quantity;
    }
  }

  function calculate(draft) {
    const result = estimating.calculateEstimate(draft.estimate);
    const missingDimensions = draft.areaMode === "panels" && panelArea(draft.panels) == null;
    const invalidHardwareCount = draft.estimate.lines.hardware.some(({ shared, quantity }) =>
      (shared === "hinges" || shared === "clamps") && quantity && estimating.decimal(quantity, 0, 10000) == null);
    return { ...result, complete: result.complete && !missingDimensions && !invalidHardwareCount, missingDimensions, invalidHardwareCount };
  }

  function loadFictionalRates(draft) {
    const sample = estimating.newEstimate(true);
    for (const [group, lines] of Object.entries(draft.estimate.lines)) {
      lines.forEach(line => {
        const sampleLine = line.shared
          ? { rate: { glass: "14", hinges: "45", clamps: "9", handle: "50" }[line.shared] }
          : sample.lines[group].find(item => item.description === line.description && item.unit === line.unit);
        if (sampleLine && !line.rate) line.rate = sampleLine.rate;
      });
    }
    draft.started = true;
  }

  window.GorkinCombinedQuote = Object.freeze({ newDraft, panelArea, sync, calculate, loadFictionalRates });
})();
