(() => {
  const categories = {
    glass: "Glass & fabrication",
    hardware: "Hardware & other materials",
    labor: "Labor & other job costs"
  };

  function line(description = "", unit = "each", quantity = "", rate = "") {
    return { description, unit, quantity, rate };
  }

  function newEstimate(sample = false) {
    return {
      lines: {
        glass: [
          line("Glass", "sq ft", sample ? "28" : "", sample ? "14" : ""),
          line("Polished edges", "in", sample ? "190" : "", sample ? "0.20" : ""),
          line("Hinge cutouts", "each", sample ? "2" : "", sample ? "30" : "")
        ],
        hardware: [line("Hinges", "each", sample ? "2" : "", sample ? "45" : ""),
          line("Handle & seals", "set", sample ? "1" : "", sample ? "50" : "")],
        labor: [line("Delivery", "job", sample ? "1" : "", sample ? "95" : ""),
          line("Measure & layout", "hours", sample ? "2" : "", sample ? "90" : ""),
          line("Installation", "hours", sample ? "4" : "", sample ? "105" : ""),
          line("Office time", "hours")]
      },
      glassSurcharge: sample ? "10" : "",
      markup: sample ? "30" : "",
      markupBasis: "materials",
      tax: "",
      taxBasis: "subtotal"
    };
  }

  function decimal(value, precision, max) {
    const string = String(value ?? "").trim();
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(string)) return null;
    const [whole, fraction = ""] = string.split(".");
    if (fraction.length > precision || Number(string) > max) return null;
    return Number(whole || 0) * 10 ** precision + Number(fraction.padEnd(precision, "0"));
  }

  const asCents = value => decimal(value, 2, 10000000);
  const percent = (cents, basisPoints) => Math.round(cents * basisPoints / 10000);

  function calculateLines(lines) {
    let incomplete = false;
    const entries = lines.flatMap(entry => {
      if (!entry.quantity.trim()) return [];
      const quantity = decimal(entry.quantity, 3, 10000);
      if (quantity === 0) return [];
      const rate = asCents(entry.rate);
      if (quantity == null || rate == null || !entry.description.trim()) {
        incomplete = true;
        return [];
      }
      return [{ ...entry, total: Math.round(quantity * rate / 1000) }];
    });
    return { entries, incomplete, subtotal: entries.reduce((sum, entry) => sum + entry.total, 0) };
  }

  function calculateEstimate(estimate) {
    const groups = Object.fromEntries(Object.keys(categories).map(key => [key, calculateLines(estimate.lines[key])]));
    const glassRate = decimal(estimate.glassSurcharge || "0", 2, 100);
    const markupRate = decimal(estimate.markup || "0", 2, 1000);
    const taxRate = decimal(estimate.tax || "0", 2, 100);
    const surcharge = percent(groups.glass.subtotal, glassRate);
    const materials = groups.glass.subtotal + surcharge + groups.hardware.subtotal;
    const costs = materials + groups.labor.subtotal;
    const laborTime = groups.labor.entries.reduce((sum, entry) => {
      const timeUnit = /^(?:h|hr|hrs|hours?|min|mins|minutes?|days?)$/i.test(entry.unit.trim());
      return sum + (timeUnit ? entry.total : 0);
    }, 0);
    const markupBasis = estimate.markupBasis === "labor" ? laborTime : estimate.markupBasis === "all" ? materials + laborTime : materials;
    const markup = percent(markupBasis, markupRate);
    const subtotal = costs + markup;
    const complete = [glassRate, markupRate, taxRate].every(rate => rate != null) &&
      Object.values(groups).every(group => !group.incomplete) &&
      Object.values(groups).some(group => group.entries.length) && subtotal <= 1000000000;
    return { groups, surcharge, materials, costs, laborTime, markup, subtotal, taxRate, complete };
  }

  function quoteTax(result, taxBasis, options = 0) {
    return percent(taxBasis === "materials" ? result.materials : result.subtotal + options, result.taxRate);
  }

  window.GorkinEstimating = Object.freeze({ categories, line, newEstimate, decimal, calculateLines, calculateEstimate, quoteTax, percent });
})();
