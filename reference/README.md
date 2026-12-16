# Reference knowledge base (v1)

A small, versioned, local knowledge base used while building and reviewing the app (a lightweight, file-based alternative to a vector RAG index). Every landmark name, formula and caution in the code should trace back to a file here.

| Folder / file | Content |
|---|---|
| `sources/app-brief.v1.txt` | Text of the App Brief (received 2026-12-16) |
| `sources/measurement-guide.v1.txt` | Text of the *Facial Surgical Measurement Guide for AI Developer* (7 pp.) |
| `knowledge/photography-standards.md` | Summary of photographic standardisation principles used for the quality gates |
| `knowledge/rhinoplasty-measures.md` | Rhinoplasty landmark and formula conventions, with what is pending surgeon approval |
| `knowledge/indian-norms.md` | Indian anthropometric sources found on PubMed and what was extracted |

Search it from the command line:

```bash
npm run ref -- "nasolabial angle"
```

Rules (from the Measurement Guide): store landmarks as coordinates; derive measurements; no millimetres without calibration; patient-side convention; flag low-confidence points; keep reference data separate from aesthetic goals.

When a source document changes, add it as a new version (`*.v2.txt`) instead of overwriting, and bump the relevant version constant in `src/lib`.
