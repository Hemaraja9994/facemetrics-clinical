/**
 * People credited in the app footer and on the About page, in display order.
 * `role` shows in the footer line and on the About page; `affiliation` only on the About page.
 */
export const TEAM: readonly { name: string; role?: string; affiliation?: string; initials: string; tone: string }[] = [
  { name: "Dr Drishti", initials: "D", tone: "icon-coral" },
  {
    name: "Dr Vishwas K Vijayadev",
    affiliation: "Consultant Facial Plastic and Reconstructive Surgeon, Trustwell Hospital, Bangalore; Adjunct Faculty, Department of ORL, Yenepoya Medical College",
    initials: "VV",
    tone: "icon-pink",
  },
  { name: "Dr. Vijayalakshmi Subramaniam", initials: "VS", tone: "icon-violet" },
  { name: "Mr. Hemaraja Nayaka", role: "Technical Support", initials: "HN", tone: "icon-blue" },
];

/** One line for footers, e.g. "Team: A · B · C (Role)". */
export const TEAM_LINE = "Team: " + TEAM.map((m) => (m.role ? `${m.name} (${m.role})` : m.name)).join(" · ");
