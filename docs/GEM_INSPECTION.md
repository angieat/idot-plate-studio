# GEM inspection architecture

Phase 2A adds a read-only Python command-line tool under `analysis/gem/`. The source of truth is an explicitly selected local SBML file, never an implicit remote model lookup. The file SHA-256 distinguishes model revisions even when internal IDs match. Raw SBML IDs retain their prefixes; COBRApy may normalize identifiers on import. Prefix-counted exchanges and COBRApy exchanges use different definitions and are reported separately.

The static checks address basic structural integrity, not full SBML conformance or biochemical validity. COBRApy loading is a separate check. Reference array integrity is a separate optional check; matching shapes do not prove scientific alignment or that archived simulations came from the selected model. Reports explicitly indicate that optimization and scientific validation have not been performed.

No existing application, workflow, build script or standalone distribution needs modification for this phase. Future interface integration can consume the versioned JSON report; a browser-side importer is not included yet. See `analysis/gem/README.md` for installation and verification commands.
