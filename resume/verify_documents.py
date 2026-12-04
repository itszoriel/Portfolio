"""Verify selectable text, black text, contact data, and links after regeneration."""

from __future__ import annotations

import re
from zipfile import ZipFile
from xml.etree import ElementTree as ET

from pypdf import PdfReader

from document_common import PROFILE, ROOT, assert_black_pdf


def main():
    for name, count in [("ATS-Resume", 1), ("PH-Resume", 1), ("CV", 3)]:
        path = ROOT / f"public/resumes/Paul-John-Antigo-{name}.pdf"
        assert_black_pdf(path)
        reader = PdfReader(path)
        assert len(reader.pages) == count, f"Unexpected page count: {path}"
        text = " ".join(page.extract_text() for page in reader.pages)
        normalized = re.sub(r"\s+", " ", text)
        assert "AWS Certified" not in normalized, f"Unearned certification listed in {path}"
        assert len(text.split()) >= 240, f"Missing selectable text: {path}"
        for value in [PROFILE["name"].upper(), PROFILE["email"], PROFILE["phone"], "July 2027", "20 days"]:
            assert value.casefold() in normalized.casefold(), f"Missing {value}: {path}"
        for credential in PROFILE["credentials"]:
            for value in [credential["title"], credential["issuer"], credential["date"]]:
                assert value in normalized, f"Missing {value}: {path}"
            assert (ROOT / "public" / credential["credentialUrl"].lstrip("/")).is_file()
        urls = [a.get_object().get("/A", {}).get("/URI") for page in reader.pages for a in page.get("/Annots", [])]
        assert PROFILE["portfolio"] in urls
        assert PROFILE["linkedin"] in urls
        assert PROFILE["github"] in urls
        print(f"PASS {path.name}: {count} pages; selectable black text; consistent facts; {len(urls)} links")

    canonical = ROOT / "public/resumes/Paul-John-Antigo-ATS-Resume.pdf"
    assert canonical.read_bytes() == (ROOT / "public/Paul-John-Antigo-Resume.pdf").read_bytes()
    print("PASS legacy resume alias is identical to the standard ATS resume")

    # Editable Word sources from resume/v2 (git-ignored; created by resume/v2/build.sh).
    w = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    for name, photo_allowed in [("ATS-Resume", False), ("PH-Resume", True), ("CV", False)]:
        word_path = ROOT / f"resume/Paul-John-Antigo-{name}-Editable.docx"
        if not word_path.exists():
            print(f"SKIP {word_path.name}: run resume/v2/build.sh to create it")
            continue
        with ZipFile(word_path) as archive:
            for part in archive.namelist():
                if part.startswith("word/") and part.endswith(".xml"):
                    for color in ET.fromstring(archive.read(part)).iter(w + "color"):
                        assert color.get(w + "val") in ("000000", "auto"), f"Colored DOCX text: {part}"
                        assert not color.get(w + "themeColor"), f"Themed DOCX color: {part}"
            doc = ET.fromstring(archive.read("word/document.xml"))
            text = " ".join(t.text or "" for t in doc.iter(w + "t"))
            for value in [PROFILE["name"], PROFILE["phone"], PROFILE["email"], "July 2027", "20 days"]:
                assert value in text, f"Missing Word fact in {name}: {value}"
            assert "AWS Certified" not in text
            if not photo_allowed:
                assert not list(doc.iter(w + "tbl")), f"{name} must be single-flow without tables"
                assert not list(doc.iter(w + "drawing")), f"{name} must have no photo"
            relationships = archive.read("word/_rels/document.xml.rels").decode()
            for url in [PROFILE["phoneHref"], "mailto:" + PROFILE["email"], PROFILE["portfolio"], PROFILE["linkedin"], PROFILE["github"]]:
                assert url in relationships, f"Missing Word link in {name}: {url}"
            for credential in PROFILE["credentials"]:
                assert credential["title"] in text and credential["date"] in text
                assert PROFILE["portfolio"].rstrip("/") + credential["credentialUrl"] in relationships
            print(f"PASS editable {name}: black text, verified facts and links")


if __name__ == "__main__":
    main()
