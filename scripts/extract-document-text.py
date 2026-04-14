#!/usr/bin/env python3

import json
import sys
from pathlib import Path


def extract_text(path: Path) -> str:
    suffix = path.suffix.lower()

    if suffix in {".txt", ".md", ".csv", ".json"}:
        return path.read_text(encoding="utf-8", errors="ignore")

    if suffix == ".pdf":
        try:
            from pypdf import PdfReader
        except Exception:
            return ""

        reader = PdfReader(str(path))
        parts = []
        for page in reader.pages[:8]:
            parts.append(page.extract_text() or "")
        return "\n".join(parts)

    return ""


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage: extract-document-text.py <path>")

    path = Path(sys.argv[1])
    text = extract_text(path)
    print(json.dumps({"text": text[:8000]}))


if __name__ == "__main__":
    main()
