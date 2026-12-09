# Nothing builds this image. It exists only so Dependabot's docker ecosystem
# tracks the gitleaks version: a Dependabot PR that moves this tag is the
# gitleaks bump. Both jobs in .github/workflows/privacy.yml read the version
# from the FROM line below, then download that release's binary and check it
# against the release's checksums file.
FROM ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f

# Never run, but the images workflow's Trivy config scan reads every
# Dockerfile in the tree and refuses one without a non-root USER (DS-0002).
USER 65532:65532
