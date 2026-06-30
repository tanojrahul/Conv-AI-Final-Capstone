# Personalized AI-Driven Language Learning Platform

This repository contains the project specification and a small generator that produces a
`.docx` project document from an in-repo source. The project is an open-source platform
for Telugu ↔ English adaptive language learning using fine-tuned SLMs and an LLM-based
evaluation pipeline.

Quick start

Install dependencies:

```bash
npm install
```

Generate the project document (.docx):

```bash
npm run generate-doc
```

Files of interest

- `docs/PROJECT_DOCUMENT.md` — canonical Markdown project spec
- `create_project_doc.js` — Node script that generates `output/AI_Language_Learning_Platform_ProjectDoc.docx`
- `output/` — generated documents (ignored by git)

Next steps

- Decide on license (AGPL-3.0 vs Apache-2.0)
- Add CONTRIBUTING.md and CI skeleton (GitHub Actions)
- Start the monorepo scaffolding under `/apps` and `/services`
