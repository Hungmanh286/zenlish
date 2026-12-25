# LC 2026 extraction pipeline

Rebuilds `src/data/lcBook.json` and `data-build/lc/*.jpg` from the source PDF
(`4.1. GT Submarine LC 2026 - Ngày 16.04.2026.pdf`).

Requires `poppler-utils` (`pdftohtml`) and Python 3.

```bash
cd tools/lc-extract
mkdir -p work/imgs
pdftohtml -xml -i -nodrm "../../4.1. GT Submarine LC 2026 - Ngày 16.04.2026.pdf" work/book.xml
pdftohtml -xml -c            "../../4.1. GT Submarine LC 2026 - Ngày 16.04.2026.pdf" work/imgs/doc.xml
python3 build.py
```

## How it works

The PDF carries no structural markup, so everything is recovered from geometry
and font weight:

- `lines.py` rebuilds logical lines from `pdftohtml -xml` fragments. Pages mix a
  two-column block (Part 1/2 answer keys) above a single-column block (Part 3/4
  transcripts), so the column split is decided **per horizontal band**: a band is
  full-width only if some fragment spans the corridor between the columns. The
  corridor's x position is detected per page (it varies: 446, 455, 477 …). Bold
  state is carried per fragment — that is what marks correct answers in the Part
  1/2 keys and answer-evidence inside transcripts.
- `parse.py` turns those lines into sections, items and transcripts. Section and
  "A. Part 1" dividers are matched by `(page, top)` position rather than reading
  order, because a right-column item can sit above a heading. Part 1 vs Part 2 is
  decided by option count (4 options + no stem vs 3 options + a stem), which
  survives the book's three different ways of numbering Part 1 items.
- `build.py` joins exercise-page question stems to answer-key transcripts, copies
  Part 1 photos and "Look at the graphic" charts, and writes the JSON.

`build.py` prints a `WARN:` line for anything it cannot resolve; a clean run
prints none.
