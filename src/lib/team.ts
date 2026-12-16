/**
 * People credited in the app footer and on the About page, in display order.
 * `role` shows in the footer line and on the About page; `affiliation` only on the About page.
 */
export const TEAM: readonly { name: string; role?: string; affiliation?: string; initials: string; tone: string }[] = [
  {
    name: "Dr. Vijayalakshmi Subramaniam",
    role: "Principal Investigator",
    affiliation: "Professor, Department of ENT, Yenepoya Medical College (YMC)",
    initials: "VS",
    tone: "icon-violet",
  },
  {
    name: "Dr Drishti Gulla",
    role: "Co-Principal Investigator",
    affiliation: "MBBS, MS(ENT), DNB. Fellow in Facial Plastic and Reconstructive Surgery, Department of ENT, Yenepoya Medical College, Yenepoya (Deemed to be University)",
    initials: "DG",
    tone: "icon-coral",
  },
  {
    name: "Dr Vishwas K Vijayadev",
    role: "Co-Principal Investigator",
    affiliation: "Adjunct Faculty, Department of Otorhinolaryngology, Yenepoya Medical College, Yenepoya (Deemed to be University); Senior Consultant, Facial Plastic & Reconstructive Surgery, Trustwell Hospital, Bangalore",
    initials: "VV",
    tone: "icon-pink",
  },
  {
    name: "Mr. Hemaraja Nayaka S",
    role: "Co-Principal Investigator and Technical Support",
    affiliation: "Associate Professor, Audiology and Speech-Language Pathology, Yenepoya Medical College (YMC)",
    initials: "HN",
    tone: "icon-blue",
  },
];

/** One line for footers, e.g. "Team: A · B · C (Role)". */
export const TEAM_LINE = "Team: " + TEAM.map((m) => (m.role ? `${m.name} (${m.role})` : m.name)).join(" · ");
