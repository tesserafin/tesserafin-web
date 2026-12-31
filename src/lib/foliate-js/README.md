# foliate-js

The parts of [foliate-js](https://github.com/johnfactotum/foliate-js) that open and lay out books: EPUB,
Kindle (MOBI, AZW, AZW3) and FictionBook. By John Factotum, MIT (see `LICENSE`).

The files come from commit `78914aef4466eb960965702401634c2cb348e9b1`. The package of that name on npm is
not published by the author: do not install it. To update, copy the same files from a newer commit, make
the changes below again where they are still needed, change the commit here, and run
`tests/browser/readers`.

Changed here, each in one line or two:

- `mobi.js`: the files inside a book keep their type, and a book without optional headers opens;
- `fb2.js`: an encoding that the browser does not know no longer stops the book, and a link to nowhere is
  not a link;
- `epub.js`: the series of an EPUB 3 is kept, and so are several prefixes on one line;
- `paginator.js`: a chapter that does not load is passed over, and the page that is shown stays;
- `fixed-layout.js`: the size of the pages is found when the book writes it for all of them, or leaves the
  one of a page empty.

What the application adds is in `src/apps/modern/features/bookReader`: which reader opens a file, and what a book may
not do in the page. **A book is content from somebody else**: never give a section to the paginator
without `guardBook`.
