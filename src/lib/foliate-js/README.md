# foliate-js

The parts of [foliate-js](https://github.com/johnfactotum/foliate-js) that open and lay out books: EPUB,
Kindle (MOBI, AZW, AZW3) and FictionBook. By John Factotum, MIT (see `LICENSE`).

The files are copied unchanged from commit `78914aef4466eb960965702401634c2cb348e9b1`. The package of
that name on npm is not published by the author: do not install it. To update, copy the same files from a
newer commit, change the commit here, and run `tests/browser/readers`.

What the application adds is in `src/apps/modern/features/bookReader`: which reader opens a file, and what a book may
not do in the page. **A book is content from somebody else**: never give a section to the paginator
without `guardBook`.
