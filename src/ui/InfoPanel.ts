import type { Ambassador } from '../types/ambassador';
import type { EventItem } from '../types/event';

type PanelTabId = 'ambassador' | 'events';

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const toSafeExternalUrl = (value: string | undefined): string | null => {
  if (!value) {
    return null;
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
};

export class InfoPanel {
  private readonly contentEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly eventDateFormatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  private activeTab: PanelTabId = 'ambassador';

  constructor(private readonly panelEl: HTMLElement, onClose: () => void) {
    const content = panelEl.querySelector<HTMLElement>('#panel-content');
    const close = panelEl.querySelector<HTMLButtonElement>('#panel-close');

    if (!content || !close) {
      throw new Error('Info panel structure is incomplete.');
    }

    this.contentEl = content;
    this.closeBtn = close;

    this.closeBtn.addEventListener('click', () => {
      onClose();
      this.hide();
    });
  }

  public show(ambassador: Ambassador, events: EventItem[]): void {
    this.activeTab = 'ambassador';
    const safeAmbassadorName = escapeHtml(ambassador.name);
    const safeCity = escapeHtml(ambassador.city);
    const safeCountry = escapeHtml(ambassador.country);

    const eventsMarkup =
      events.length === 0
        ? '<p class="panel-empty">No upcoming events in this area yet.</p>'
        : `<ul class="panel-events-list">${events
            .map((eventItem) => {
              const safeUrl = toSafeExternalUrl(eventItem.url);
              const linkMarkup = safeUrl
                ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">Register now</a>`
                : '';

              return `
                <li class="panel-event-item">
                  <p class="panel-event-title">${escapeHtml(eventItem.title)}</p>
                  <p class="panel-event-meta">${escapeHtml(this.formatEventDate(eventItem.startsAt))}</p>
                  <p class="panel-event-meta">${escapeHtml(eventItem.venue)}</p>
                  ${linkMarkup}
                </li>
              `;
            })
            .join('')}</ul>`;

    this.contentEl.innerHTML = `
      <div class="panel-tabs" role="tablist" aria-label="Ambassador panel tabs">
        <button
          id="tab-ambassador"
          class="panel-tab is-active"
          type="button"
          role="tab"
          aria-selected="true"
          aria-controls="tab-panel-ambassador"
        >
          Ambassador
        </button>
        <button
          id="tab-events"
          class="panel-tab"
          type="button"
          role="tab"
          aria-selected="false"
          aria-controls="tab-panel-events"
        >
          Events
        </button>
      </div>

      <section
        id="tab-panel-ambassador"
        class="panel-tab-content"
        role="tabpanel"
        aria-labelledby="tab-ambassador"
        aria-hidden="false"
      >
        <h2 class="panel-title">${safeAmbassadorName}</h2>
        <p class="panel-location">Region: ${safeCity}, ${safeCountry}</p>
      </section>

      <section
        id="tab-panel-events"
        class="panel-tab-content is-hidden"
        role="tabpanel"
        aria-labelledby="tab-events"
        aria-hidden="true"
        hidden
        style="display: none;"
      >
        <p class="eyebrow">Upcoming Events</p>
        <p class="panel-location">${safeCity}, ${safeCountry}</p>
        ${eventsMarkup}
      </section>
    `;

    this.bindTabBehavior();
    this.panelEl.classList.add('is-open');
    this.panelEl.setAttribute('aria-hidden', 'false');
  }

  public hide(): void {
    this.panelEl.classList.remove('is-open');
    this.panelEl.setAttribute('aria-hidden', 'true');
  }

  private bindTabBehavior(): void {
    const ambassadorTab = this.contentEl.querySelector<HTMLButtonElement>('#tab-ambassador');
    const eventsTab = this.contentEl.querySelector<HTMLButtonElement>('#tab-events');
    const ambassadorPanel = this.contentEl.querySelector<HTMLElement>('#tab-panel-ambassador');
    const eventsPanel = this.contentEl.querySelector<HTMLElement>('#tab-panel-events');

    if (!ambassadorTab || !eventsTab || !ambassadorPanel || !eventsPanel) {
      return;
    }

    const setActiveTab = (nextTab: PanelTabId): void => {
      this.activeTab = nextTab;
      const isAmbassadorActive = this.activeTab === 'ambassador';

      ambassadorTab.setAttribute('aria-selected', String(isAmbassadorActive));
      ambassadorPanel.setAttribute('aria-hidden', String(!isAmbassadorActive));
      ambassadorPanel.toggleAttribute('hidden', !isAmbassadorActive);
      ambassadorPanel.style.display = isAmbassadorActive ? 'grid' : 'none';

      eventsTab.setAttribute('aria-selected', String(!isAmbassadorActive));
      eventsPanel.setAttribute('aria-hidden', String(isAmbassadorActive));
      eventsPanel.toggleAttribute('hidden', isAmbassadorActive);
      eventsPanel.style.display = isAmbassadorActive ? 'none' : 'grid';

      if (isAmbassadorActive) {
        ambassadorTab.classList.add('is-active');
        eventsTab.classList.remove('is-active');
        ambassadorPanel.classList.remove('is-hidden');
        eventsPanel.classList.add('is-hidden');
      } else {
        ambassadorTab.classList.remove('is-active');
        eventsTab.classList.add('is-active');
        ambassadorPanel.classList.add('is-hidden');
        eventsPanel.classList.remove('is-hidden');
      }
    };

    ambassadorTab.addEventListener('click', () => setActiveTab('ambassador'));
    eventsTab.addEventListener('click', () => setActiveTab('events'));
    setActiveTab('ambassador');
  }

  private formatEventDate(startsAt: string): string {
    return this.eventDateFormatter.format(new Date(startsAt));
  }
}
