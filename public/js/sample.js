// Beispiel-Export: acht erfundene Epics, aufgebaut wie eine CSV-Datei aus Jira („CSV, alle Felder“).
// Eine Quelle für zwei Wege: zum Herunterladen in der Vorbereitung (prep.js) und als Items im Proberaum „WSJF üben“ (practice.js).
// Spalten, die der Import nicht kennt (Labels, Verknüpfungen, Termine), gehören dazu: So sieht ein echter Export aus.
// Teams stehen mal im Titel, mal im Feld „Team“ oder als Label, mal gar nicht. Das ist Absicht: Jede Firma macht es anders.
// Pinnwandel liest daraus nichts ab, Titel bleiben, wie sie sind. „Inward (Blocks)“ heißt: wird blockiert von.

export const SAMPLE_NAME = 'beispiel-jira-export.csv';

const HEAD = ['Summary', 'Issue key', 'Issue id', 'Issue Type', 'Status', 'Project key', 'Project name', 'Priority', 'Created', 'Due date',
  'Labels', 'Labels', 'Description', 'Inward issue link (Blocks)', 'Outward issue link (Blocks)', 'Custom field (Team)', 'Custom field (Acceptance Criteria)'];

const EPICS = [
  { no: 101, title: '[Team A] Rechnung online bezahlen', prio: 'High', team: 'Team A', labels: ['portal', 'zuarbeit-team-b'], by: 104,
    desc: 'Kund:innen bezahlen offene Rechnungen direkt im Portal, per Karte oder Lastschrift.\n\nZuarbeit: Team B (einheitlicher Login).',
    ac: '* Offene Rechnungen sind im Portal sichtbar.\n* Nach der Zahlung ist die Rechnung sofort als bezahlt markiert.' },
  { no: 104, title: '[Team B] Einheitlicher Login', prio: 'Medium', team: 'Team B', blocks: 101,
    desc: 'Ein Zugang für Portal, Shop und Support. Für sich allein bringt er wenig, andere Epics bauen darauf auf.',
    ac: '* Ein Konto gilt überall.\n* Bestehende Konten ziehen um.' },
  { no: 108, title: 'Adresse selbst ändern', prio: 'Medium', labels: ['portal'],
    desc: 'Kund:innen ändern ihre Adresse im Portal, statt "kurz anzurufen".', ac: '* Die neue Adresse gilt ab der nächsten Rechnung.' },
  { no: 112, title: 'Zahlungserinnerung automatisch verschicken', prio: 'Medium', team: 'Team A',
    desc: 'Nach 14 Tagen geht eine freundliche Erinnerung per E-Mail raus.', ac: '* Wer bezahlt hat, bekommt keine Erinnerung.' },
  { no: 115, title: '[Team A, C] E-Rechnung einführen', prio: 'High', due: '30/Jun/27 12:00 AM',
    desc: 'Rechnungen an Firmen gehen als E-Rechnung raus. Im Beispiel gibt es dafür eine gesetzliche Frist.\n\nTeam C liefert saubere Stammdaten.',
    ac: '* Das Format besteht die Prüfung.\n* Alte Rechnungen bleiben abrufbar.' },
  { no: 119, title: 'Kundendaten zusammenführen (B + C)', prio: 'Medium', labels: ['team-b', 'team-c'],
    desc: 'Drei Bestände werden einer: Shop, Support, Buchhaltung.', ac: '* Jede Person gibt es genau einmal.' },
  { no: 123, title: 'Umsatzbericht pro Woche', prio: 'Low',
    desc: 'Ein kurzer Bericht jeden Montag, ohne Handarbeit.', ac: '* Der Bericht kommt montags bis 8 Uhr.' },
  { no: 127, title: 'Team C: Alte Kundensuche ablösen', prio: 'Low',
    desc: 'Die alte Suche läuft noch, wird aber nicht mehr gepflegt.', ac: '* Die neue Suche findet alles, was die alte fand.' },
];

const cell = (x) => { const s = String(x ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const key = (no) => (no ? `SHOP-${no}` : '');

/** Der Export als Text, mit Komma getrennt wie bei Jira. */
export const sampleCsv = () => [HEAD, ...EPICS.map((e) => [
  e.title, key(e.no), 10000 + e.no, 'Epic', 'To Do', 'SHOP', 'Kundenportal', e.prio, '02/Nov/26 9:00 AM', e.due,
  e.labels?.[0], e.labels?.[1], e.desc, key(e.by), key(e.blocks), e.team, e.ac,
])].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
