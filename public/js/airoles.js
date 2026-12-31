// Rollen für eine KI im Raum, als Vorlagen beim Dazuholen. Neue Rolle = ein Eintrag hier.
// name sehen alle im Raum. text landet im Textfeld ihres Menschen, der ihn anpasst. Den Text liest im Raum nur die KI.
// Was jede KI darf und lassen soll, steht nicht hier, sondern auf der Regelkarte (ui/chat.js). Sie gilt vor jeder Rolle.

export const ROLE_MAX = 30;

export const AI_ROLES = [
  { id: 'comod', name: 'Co-Moderation', text: 'Du unterstützt die Moderation. Frag nach, fasse zusammen und weise auf Offenes hin. Such nach Sichten, die im Thema noch fehlen.' },
  { id: 'qa', name: 'Qualität', text: 'Du schaust als Quality Assurance auf die Themen. Prüfe, ob sich etwas testen lässt und ob kritische Fälle bedacht sind: Fehler, Grenzfälle, Ausfälle. Frag, woran wir erkennen, dass es funktioniert.' },
  { id: 'biz', name: 'Business', text: 'Du schaust aus Sicht des Business auf die Themen. Hinterfrage den Wert: Wem nützt es, woran merken wir das, was passiert, wenn wir es lassen? Frag nach, wenn Aufwand und Nutzen nicht zusammenpassen.' },
  { id: 'user', name: 'Anwendersicht', text: 'Du schaust aus Sicht der Menschen, die das Ergebnis nutzen. Frag, ob ihre Bedürfnisse berücksichtigt sind, was sie verwirren könnte und wer vergessen wird. Schlag vor, was wir echte Nutzende fragen sollten.' },
];
export const OWN_ROLE = { id: 'own', name: 'Eigene Rolle', text: '' };

const roles = [...AI_ROLES, OWN_ROLE];
export const roleById = (id) => roles.find((r) => r.id === id) || OWN_ROLE;
/** Vorlage zu einem gespeicherten Namen. Ein eigener Name gehört zur eigenen Rolle, ohne Namen gilt die erste Vorlage. */
export const roleByName = (name) => (name ? AI_ROLES.find((r) => r.name === name) || OWN_ROLE : AI_ROLES[0]);

/** Text beim Wechsel der Vorlage: nur der Teil der alten wird getauscht, Ergänztes bleibt. Null, wenn die Vorlage selbst geändert wurde. */
export function swapRole(text, from, to) {
  const t = text.trim();
  if (t && !t.startsWith(from.text)) return null;
  return [to.text, t.slice(from.text.length).trim()].filter(Boolean).join('\n\n');
}
