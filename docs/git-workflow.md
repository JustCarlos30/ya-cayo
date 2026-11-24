# Flujo Git

- Una rama `feature/*` y un PR por feature.
- Un commit final atómico por feature, con Conventional Commits.
- Prohibido `Co-Authored-By` (lo valida commitlint y el CI).
- Sin auto-merge: la integración requiere revisión y aprobación humana.
- Los checks y el executor no crean commits ni PR ni modifican HEAD.
- Sin secretos en el repositorio.
