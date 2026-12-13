## Design

### Type

Body text and headings use Source Serif 4. Labels, tables, chart axes and source lines use IBM Plex Sans. Both are self-hosted WOFF2 files under `site/vendor/fonts/`, licensed under the SIL Open Font License 1.1. No font host is used.

The type, page furniture and base colors are the house kit shared with the other builds by the same author. They sit in the top part of `site/css/base.css`. Everything specific to this build sits in the "Migration Flow Tool" section at the end of that file.

### Base colors

Contrast uses the WCAG 2.1 relative luminance formula. The target is 4.5:1 for text and 3:1 for chart marks. Paper is #F6F1E7 in light mode and #16150F in dark mode.

| Token | Light | Contrast | Dark | Contrast | Use |
|---|---|---|---|---|---|
| ink | #1B1A17 | 15.46:1 | #ECE6D8 | 14.70:1 | Text, rules |
| muted | #5E5A52 | 6.10:1 | #A8A193 | 7.13:1 | Deks, source lines, axes |
| gain | #9C2F1F | 6.57:1 | #E07A62 | 6.21:1 | A county where more households arrive than leave |
| loss | #2F5D7C | 6.26:1 | #86AECB | 7.78:1 | A county where more households leave than arrive |
| na | #8A8478 | 3.30:1 | #7A7468 | 3.94:1 | Hatch for "not available". Never text |

All text colors pass AA. Gain and loss also pass 4.5:1, so they can label text.

### Classes

Both views (households and income) use the same five classes and the same colors. Brick is a gain, slate is a loss, with a pale neutral for about even. The tokens run `--loss-2` (Strong loss), `--loss-1` (Loss), `--even` (About even), `--gain-1` (Gain), `--gain-2` (Strong gain).

| Class | Label | Light | Contrast on paper | Dark | Contrast on paper |
|---|---|---|---|---|---|
| 0 | Strong loss | #2F5D7C | 6.26:1 | #86AECB | 7.78:1 |
| 1 | Loss | #8DB0C8 | 2.03:1 | #3F6681 | 2.99:1 |
| 2 | About even | #E3DACA | 1.23:1 | #3E3B33 | 1.64:1 |
| 3 | Gain | #D98E78 | 2.31:1 | #9A4A3A | 2.97:1 |
| 4 | Strong gain | #9C2F1F | 6.57:1 | #E07A62 | 6.21:1 |

The two end classes pass 3:1 against paper in both modes. The middle classes are fills with a thin county border, so a pale county is not lost against the page. The lightest class (about even) differs from paper by a CIEDE2000 difference of 5.6 in light mode and 12.2 in dark mode. Text printed on a class fill uses the ink color only on the three pale fills; the dark end fills carry no text.

"Not available" is a diagonal hatch drawn in the na color on paper. It is not a sixth fill, so it cannot be mistaken for a class. The hatch line differs from paper by a CIEDE2000 difference of 29.1 in light mode and 32.1 in dark mode, and from the about even fill by 24.4 in light mode and 20.4 in dark mode. Those figures hold within 0.4 under protan, deutan and tritan color vision.

### Telling classes apart

The measure is the CIEDE2000 color difference between neighboring classes, in normal vision and under protan, deutan and tritan color vision, simulated with the Machado (2009) matrices at full severity. The criterion is 10 or more for every pair. Figures are the four neighboring pairs in order, class 0 and 1 first. They come from a short script (WCAG contrast, CIEDE2000, Machado matrices) run on the token values above.

Neighboring pairs (class 0 and 1, 1 and 2, 2 and 3, 3 and 4):

| Mode | Normal | Protan | Deutan | Tritan |
|---|---|---|---|---|
| Light | 31.4 / 24.2 / 24.9 / 30.5 | 30.2 / 22.2 / 18.9 / 31.8 | 32.2 / 25.3 / 16.7 / 27.7 | 30.8 / 29.7 / 24.1 / 30.5 |
| Dark | 26.2 / 23.7 / 26.4 / 20.8 | 25.5 / 23.7 / 13.0 / 19.8 | 26.6 / 23.8 / 20.1 / 20.5 | 26.1 / 27.9 / 25.8 / 20.8 |

The two ends (class 0 and class 4):

| Mode | Normal | Protan | Deutan | Tritan |
|---|---|---|---|---|
| Light | 41.6 | 34.0 | 40.0 | 51.3 |
| Dark | 39.8 | 32.4 | 36.7 | 49.3 |

Every one of the ten class pairs is 10 or more in every vision type. The smallest is 16.7 in light mode (about even against gain, deutan) and 13.0 in dark mode (about even against gain, protan). The neutral is the lightest step in light mode (L* 38, 70, 87, 66, 36) and the darkest in dark mode (L* 69, 41, 25, 41, 62), so the strong classes always stand out most.

The five-class scale does not rely on color alone. The map legend names each class, the hover text states the class and the figure, and the lists carry the numbers.
