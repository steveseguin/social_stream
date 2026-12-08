# Johnny Reborn Web

The player uses Gil's browser port of Johnny Reborn by Jeremie Guillaume. The Studio entry point supplies the canvas, sound playback and story storage. The Studio player extends its ocean surfaces and visiting sprites to the edges of wider sources. The player is licensed under the GNU General Public License, version 3. [Browser port at cfd6d1e](https://github.com/gil/jc-reborn-web/tree/cfd6d1e7878fe1fb22d2178e3ec63c17e90a30fc), [Johnny Reborn](https://github.com/jno6809/jc_reborn), [license](../../LICENSE).

[source.zip](source.zip) contains the corresponding source, including the Studio entry point and license. To rebuild `engine.js`, extract the archive and run this command in its directory with esbuild 0.28.1.

```sh
esbuild src/studio.ts --bundle --format=iife --global-name=JohnnyReborn --target=chrome80 --outfile=engine.js --banner:js="/*! Johnny Reborn Web, GPL-3.0. See NOTICE.md and source.zip in this directory. */"
```

Johnny Castaway was created by Dynamix and published by Sierra On-Line. The overlay reads the artwork, scene data and sounds from Sierra's downloadable edition. [Sierra's readme](https://johncast.xorp.hu/readme.html), [archived download](https://archive.org/details/johncast).

The JavaScript TSComp reader uses the PKWARE DCL code tables from Mark Adler's blast 1.3. The original notice follows.

/* blast.h -- interface for blast.c
  Copyright (C) 2003, 2012, 2013 Mark Adler
  version 1.3, 24 Aug 2013

  This software is provided 'as-is', without any express or implied
  warranty.  In no event will the author be held liable for any damages
  arising from the use of this software.

  Permission is granted to anyone to use this software for any purpose,
  including commercial applications, and to alter it and redistribute it
  freely, subject to the following restrictions:

  1. The origin of this software must not be misrepresented; you must not
     claim that you wrote the original software. If you use this software
     in a product, an acknowledgment in the product documentation would be
     appreciated but is not required.
  2. Altered source versions must be plainly marked as such, and must not be
     misrepresented as being the original software.
  3. This notice may not be removed or altered from any source distribution.

  Mark Adler    madler@alumni.caltech.edu
 */
