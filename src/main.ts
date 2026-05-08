import './styles.css';
import { loadAmbassadors } from './data/loadAmbassadors';
import { loadEvents } from './data/loadEvents';
import { getUpcomingEventsForArea } from './data/getUpcomingEventsForArea';
import { GlobeApp } from './globe/GlobeApp';
import { InfoPanel } from './ui/InfoPanel';

const canvas = document.querySelector<HTMLCanvasElement>('#globe-canvas');
const panelEl = document.querySelector<HTMLElement>('#info-panel');

if (!canvas || !panelEl) {
  throw new Error('Expected globe canvas and panel container.');
}

const ambassadors = loadAmbassadors();
const events = loadEvents();
const styleParam = new URLSearchParams(window.location.search).get('style');
const visualPreset = styleParam === 'initial' ? 'initial' : 'cartoon';
let globeApp: GlobeApp;

const infoPanel = new InfoPanel(panelEl, () => {
  globeApp.clearSelection();
});

globeApp = new GlobeApp(canvas, ambassadors, {
  visualPreset,
  onSelect: (ambassador) => {
    const areaEvents = getUpcomingEventsForArea(events, ambassador.city, ambassador.country);
    infoPanel.show(ambassador, areaEvents);
  },
  onClearSelection: () => {
    infoPanel.hide();
  },
});

window.addEventListener('beforeunload', () => {
  globeApp.dispose();
});
