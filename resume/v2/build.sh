#!/usr/bin/env bash
# Builds the portfolio's ATS resume, PH resume (with photo) and CV from portfolio_docs.cjs.
# Needs Node with the `docx` package, LibreOffice (soffice) and Python with pypdf.
# Usage: bash resume/v2/build.sh   (run from the repository root)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
V2="$ROOT/resume/v2"; TMP="$(mktemp -d)"
SOFFICE="${SOFFICE:-soffice}"
node "$V2/portfolio_docs.cjs" "$TMP" "$ROOT/public/images/paul-john-antigo-professional-2x2.jpg"
(cd "$TMP" && for f in ./*.docx; do zip -d "$f" "*/" >/dev/null 2>&1 || true; done)
(cd "$TMP" && $SOFFICE --headless --convert-to pdf ./*.docx >/dev/null)
python3 "$V2/fix_tel.py" "$TMP"/*.pdf   # LibreOffice drops tel: links; restore them
for n in ATS-Resume PH-Resume CV; do
  cp "$TMP/Paul-John-Antigo-$n.pdf" "$ROOT/public/resumes/"
  cp "$TMP/Paul-John-Antigo-$n.docx" "$ROOT/resume/Paul-John-Antigo-$n-Editable.docx"
done
cp "$ROOT/public/resumes/Paul-John-Antigo-ATS-Resume.pdf" "$ROOT/public/Paul-John-Antigo-Resume.pdf"
python3 "$ROOT/resume/verify_documents.py"
