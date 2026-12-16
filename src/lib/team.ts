/** People credited in the app footer and on the About page. */
export const TEAM = [
  { name: "Dr Vijayalakshmi Subramaniam", role: "Professor", initials: "VS", tone: "icon-violet" },
  { name: "Dr. Drishti", role: "Primary clinical contact", initials: "D", tone: "icon-coral" },
  { name: "Mr. Hemaraja Nayaka S", role: "Technical support", initials: "HN", tone: "icon-blue" },
] as const;

/** One line for footers, e.g. "Team: A (Role) · B (Role)". */
export const TEAM_LINE = "Team: " + TEAM.map((m) => `${m.name} (${m.role})`).join(" · ");
