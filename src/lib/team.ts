/** People credited in the app footer and on the About page, in display order. */
export const TEAM: readonly { name: string; role?: string; initials: string; tone: string }[] = [
  { name: "Dr Drishti", initials: "D", tone: "icon-coral" },
  { name: "Dr. Vijayalakshmi Subramaniam", initials: "VS", tone: "icon-violet" },
  { name: "Mr. Hemaraja Nayaka", role: "Technical Support", initials: "HN", tone: "icon-blue" },
];

/** One line for footers, e.g. "Team: A · B · C (Role)". */
export const TEAM_LINE = "Team: " + TEAM.map((m) => (m.role ? `${m.name} (${m.role})` : m.name)).join(" · ");
