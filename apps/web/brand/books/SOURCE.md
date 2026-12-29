# Book image sources

The two book images on the landing page (plan 017). Both sources are in this folder, which is not served; the served renders under public/books are cut from them by scripts/render-books.cjs.

## noli-cover-source.jpg

- What it shows: the cover of the Noli Me Tángere manuscript, about 1887, with the title lettered diagonally by hand and "J. Rizal" under it. A greyscale photograph, 282 x 450.
- Commons page: https://commons.wikimedia.org/wiki/File:Noli_Me_Tangere.jpg
- Original URL: https://upload.wikimedia.org/wikipedia/commons/f/f1/Noli_Me_Tangere.jpg
- License as recorded on Commons at download: Public domain. Author José Rizal, circa 1887. Commons gives the source as "Unknown source, likely scanned copy of the original book cover".
- Wikipedia captions it "The original front cover of the book manuscript". The app's caption says the same and no more: it does not say who drew it.
- Downloaded 2026-12-27, unaltered (md5 ef7a5d387a1b80d57503674d2bddb63e).

## fili-cover-source.jpg

- What it shows: a cover of El Filibusterismo with the title set on a slant, "por J. Rizal" under it, and drawings of an open book with a quill, a dagger, a cross among thorns and a plant. A colour picture, 402 x 590.
- Where it came from: supplied by the owner on 2026-12-27, who asked for it to be the Fili's image. No page, library or photographer came with it.
- Said plainly: this is not the cover of the 1891 first edition. The People's Graphic Design Archive describes a cover with the same drawings (pen, book, dagger, cross, thorns, plant) as that of a Philippine edition of 1975 published by R. Martinez (https://peoplesgdarchive.org/item/17057/el-filibusterismo-cover). That this picture is of that edition is likely, not confirmed. The app's caption says "A later edition's cover" and no more.
- License: not known. Its rights are not confirmed; it is not marked Public domain anywhere we found. The owner accepted it as it is. Tech debt row 58 tracks replacing or clearing it.
- Unaltered copy of the file supplied (md5 fc753e3d4a4c93471066d0f30bb33563).

## Looked at and not used

- Commons "El filibusterismo por José Rizal (JRNCC, 1961).djvu", page 11: the 1891 title page as the 1961 centennial edition reproduced it, public domain. It was the Fili's image until the owner supplied the cover above; it is the fallback if that cover has to come down (see docs/rollback.md, plan 017).
- Commons "El Filibusterismo facsimilie cover.jpg": a photograph of a modern facsimile edition's cover, taken from a shop listing. It is not the 1891 book, and its public domain tag is doubtful.
- Commons "El filibusterismo.pdf": the title page there is the Manila edition of 1900, not the first edition.
- Commons "Noli2ndedition.jpg": the 1899 Manila edition, and CC BY-SA, not public domain.
