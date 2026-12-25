/**
 * People credited in the app footer and on the About page, in display order.
 * `role` shows in the footer line and on the About page; `affiliation` only on the About page.
 * Institutional affiliations are omitted so clinics can white-label the product.
 */
export const TEAM: readonly { name: string; role?: string; affiliation?: string; initials: string; tone: string }[] = [
  {
    name: "Dr. Vijayalakshmi Subramaniam",
    role: "Principal Investigator",
    affiliation: "Professor, Department of ENT",
    initials: "VS",
    tone: "icon-violet",
  },
  {
    name: "Dr Drishti Gulla",
    role: "Co-Investigator",
    affiliation: "MBBS, MS(ENT), DNB. Fellow in Facial Plastic and Reconstructive Surgery",
    initials: "DG",
    tone: "icon-coral",
  },
  {
    name: "Dr Vishwas Vijaydev",
    role: "Co-Investigator",
    affiliation: "Senior Consultant, Facial Plastic & Reconstructive Surgery, Trustwell Hospital, Bangalore",
    initials: "VV",
    tone: "icon-pink",
  },
  {
    name: "Mr. Hemaraja Nayaka S",
    role: "Co-Investigator and Technical Support",
    affiliation: "Audiology and Speech-Language Pathology",
    initials: "HN",
    tone: "icon-blue",
  },
];

/** One line for footers, e.g. "Team: A · B · C (Role)". */
export const TEAM_LINE = "Team: " + TEAM.map((m) => (m.role ? `${m.name} (${m.role})` : m.name)).join(" · ");
