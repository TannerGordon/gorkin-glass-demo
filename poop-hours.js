(() => {
  const bookkeepingTab = document.querySelector('[data-section-choice="books"]');
  const bookkeepingPanel = document.querySelector('[data-section="books"]');
  if (!bookkeepingTab || !bookkeepingPanel) return;

  const tab = document.createElement("button");
  tab.type = "button";
  tab.textContent = "Poop Hours";
  tab.dataset.sectionChoice = "poop-hours";
  tab.setAttribute("aria-pressed", "false");

  const panel = document.createElement("div");
  panel.dataset.section = "poop-hours";
  panel.hidden = true;
  panel.innerHTML = `
    <section class="panel settings-form">
      <h2>Poop Hours</h2>
      <p class="muted">This tab will be used primarily by Coleman.</p>
      <form autocomplete="off">
        <hr class="rule">
        <div class="field-grid">
          <label>Hours on the toilet<input name="hours" type="number" min="0" max="24" step="1" inputmode="numeric" value="0" required></label>
          <label>Extra minutes<input name="minutes" type="number" min="0" max="59" step="1" inputmode="numeric" value="0" required></label>
        </div>
        <button class="action" type="submit">Log toilet time</button>
      </form>
      <dl>
        <div class="amount-row totals">
          <dt>Total toilet time this session</dt>
          <dd><output aria-live="polite">0 hr 0 min</output></dd>
        </div>
      </dl>
      <p class="meta" role="status"></p>
    </section>
  `;

  let totalMinutes = 0;
  const form = panel.querySelector("form");
  const total = panel.querySelector("output");
  const status = panel.querySelector('[role="status"]');

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.checkValidity()) return;
    const hours = form.elements.namedItem("hours");
    const minutes = form.elements.namedItem("minutes");
    const duration = hours.valueAsNumber * 60 + minutes.valueAsNumber;
    if (duration === 0 || duration > 24 * 60) {
      status.textContent = "Enter a trip between 1 minute and 24 hours.";
      return;
    }
    totalMinutes += duration;
    total.value = Math.floor(totalMinutes / 60) + " hr " + totalMinutes % 60 + " min";
    status.textContent = "";
    form.reset();
    hours.focus();
  });

  bookkeepingTab.after(tab);
  bookkeepingPanel.after(panel);
})();
