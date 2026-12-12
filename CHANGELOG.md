# Changelog

## [0.8.0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/compare/v0.7.0...v0.8.0) (2026-12-12)


### Features

* add a screenshot scale choice with a best guess (0.9.0) ([3be037f](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/3be037f3c73ca924815fe8a84eb17d8d690aa4da))
* split a detected box at a clearly wide ink-free gap (0.10.0) ([50c68a4](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/50c68a41828ece18885dbb72b0796b8eab757bdf))
* split a detected box at a clearly wide ink-free gap (0.10.0) ([44c9984](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/44c99846864c326ed153b1aec348d9dec88b9dd0))


### Bug Fixes

* **deps:** move stylelint and stylelint-config-standard to 18.1.0 and 41.1.0 together ([bf0ad69](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/bf0ad69897973671bda546b312a14ec389ab7c6a))
* **deps:** resolve protobufjs, glob and minimatch security alerts ([7131297](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/7131297e12f3142133b01b3187293992bfa3c397))
* **deps:** resolve protobufjs, glob and minimatch security alerts ([f429db3](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/f429db3571cdb246c04a3c97d3ee0fc17025ceef))
* **deps:** stylelint 18.1.0 with stylelint-config-standard 41.1.0 ([eb3e6c6](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/eb3e6c6fcb80c34beb931a0a95932e14f01138f1))
* judge large text from glyph height and report the true ink colour (0.8.0) ([256ad84](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/256ad84790741c584696129f5a41181a85c0fa21))
* judge large text from letter height and report the true ink colour (0.8.0) ([f883eb0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/f883eb02f9ad47d4e8a7419f2c419bf2ab539c4f))
* judge text size in original image pixels (0.8.1) ([050bc84](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/050bc8498101a1c835870ccee38657d0fdbeb75d))
* measure text colour accurately (0.7.2) ([0b4f81f](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/0b4f81fa3d863987a80373d46eec9fa9aeea14b3))
* read text ink from its strongest pixels (0.7.2) ([77a3886](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/77a3886cb4cada3e9eb7b5620f6b81983f3f4e7d))
* read the solid ink colour, never lower than before ([52b68eb](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/52b68ebd84a42c5a15eefc31436f5ca01817f0a4))
* use the solid ink colour for display only ([ab7e5b6](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ab7e5b68792c99891f42179b80a2ad28b8e1a726))
* use the solid ink reading only where no verdict changes ([05b8bd4](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/05b8bd45e3e833151577970610f9e54bd2e531ab))

## [0.7.0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/compare/v0.6.0...v0.7.0) (2026-10-26)


### Features

* outline the header logo on dark and muted-dark themes ([c3e0428](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/c3e0428ad0945dfc14b9db0a7bcb76a32eea3785))
* show favicon mark beside the header title ([286cf54](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/286cf5467747e56a27b9340d8174961859af17f0))
* show favicon mark beside the header title ([1f883a3](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/1f883a35549ec9250e979fbdf9b9469dce502777))


### Bug Fixes

* drop a strip only when it is part of an uncorroborated thin bright line ([fe314cb](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/fe314cb75bb81e0255bc06e2bbd03f1b32520eae))
* ignore band readings that only show in the lowest band ([a43f58c](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/a43f58ccaa1adbb4fb917704524263ace7178054))
* ignore ribbon-line strips when picking the worst text pair in a wide OCR box ([ad7d0ac](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ad7d0ace335ecb97f2ead91d1939685251d17d49))
* ignore ribbon-line strips when picking the worst text pair in a wide OCR box ([7cebdf0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/7cebdf04d17df9eb79d430ec98602a2976dea3c6))
* read band ink from its strongest pixels so reduced-scale labels are not lowered ([f44cfa6](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/f44cfa69b63c63c7fa562828b35c23533e659673))
* report real text for a lone ribbon edge and for boxes that reach below a card ([5d14289](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/5d1428997ff1fc76e2977b0442e4ff786fe45ba1))
* report real text for a lone ribbon edge and for boxes that reach below a card ([3379693](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/3379693d9ca77e360749d59eefa5bc113f92f277))
* stop the band retry lowering real text and reading dark gap texture ([a074c20](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/a074c20597572e3a9c07fa628a6806e364f3e1d9))

## [0.6.0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/compare/v0.5.1...v0.6.0) (2026-10-25)


### Features

* combined release (VADChecker links, swatch detection fix, dependency updates) ([1d6e2a9](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/1d6e2a9dbfc2b09abdc1763360fd482d40824f4b))
* pass pair colours to VADChecker links in report, PDF and Markdown ([f137e39](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/f137e3950a3c0e158920aadc1cb918dd03654764))


### Bug Fixes

* **a11y:** desaturate dark and light surfaces to satisfy VADChecker Vestibular Strain ([67f195d](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/67f195dcfc5f1e5cb889a05a2ea340ac211d3d02))
* **a11y:** lift dark and muted-dark info icon and queue stage text to WCAG AAA 7:1 ([d45718e](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/d45718ec5729a5cb9cd3270bf3500ba08c5a84e0))
* **a11y:** raise --neutral to 7:1 on every surface in Dark and Muted Light ([486f8c5](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/486f8c5536a8770bfaf31eb1ecd09ccabd94aeaf))
* **a11y:** raise status pill and group-label contrast to AAA 7:1 in all themes ([57ba211](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/57ba2113b411e2f943c6801ba922ac38ecd17495))
* **a11y:** restore the focus ring on the dropzone ([b4efbf2](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/b4efbf2de35cb45e0e5e2705cfec910920b2fa56))
* **a11y:** underline the check info links so they do not rely on colour alone ([1f09bfc](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/1f09bfc32f561dbf8670baf749c1dff4fd1a2698))
* **a11y:** use --accent-small for the check-group label on --neutral-bg ([1d2ff96](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/1d2ff96f121da4d5c3b3e15d66c7e8c6d1f2df70))
* **a11y:** use a softer navy fill for primary button and skip link in Light ([49349f5](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/49349f5659a956b61aa70b9de26544f2317aa7ab))
* **build:** fail the production build if dist/sw.js is missing or unfilled ([35166ff](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/35166ffeb1cb80d587e1cf5b5f69085fbd5606e5))
* **contrast:** reject a thin shallow ribbon edge line as text in strip selection ([0c004a5](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/0c004a508c3397b5d4c6a848918c25d03b7aa08f))
* **deps:** clear in-range audit advisories (brace-expansion, fast-uri, js-yaml, pbkdf2, qs) ([59b4600](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/59b46001be533c55576f60f0071468e7e0d0cdd0))
* ignore text-free strips when choosing the worst contrast strip ([b4f44a7](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/b4f44a7e860505d1023f80e5469faee9e9a9ddf5))
* make external checker links 44 px high touch targets ([cd7618b](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/cd7618b40b00e9f2083e104253b03c95ac75dd0b))
* **pdf:** raise PDF palette text pairs to WCAG AAA 7:1 ([ad22b20](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ad22b20c60246a40b54123cc20177b02810f1488))
* reject gradient ribbon strips in the text-likeness test ([37749f2](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/37749f215990c2f2c1625f445e26685e7e45f235))
* **runtime:** load ORT from a versioned path so a stale service worker cannot serve old files ([d1901a3](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/d1901a3c52aa01fa650478e3dbe68e8218a8df8b))

## [0.5.1](https://github.com/timdixon82/Image-Colour-Contrast-Checker/compare/v0.5.0...v0.5.1) (2026-07-18)


### Bug Fixes

* pin adm-zip to 0.6.0 in accessibility-tools scaffold ([33fc28b](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/33fc28b4d80fa4ba0eb9734b7e8e0fbe209500b9))
* resolve npm audit critical/high/moderate vulnerabilities ([7cd0b5a](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/7cd0b5ad61a02ae0477734c8dae376ce75cde151))

## [0.5.0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/compare/v0.4.0...v0.5.0) (2026-07-14)


### Features

* **014:** design system update — four themes and new brand palette ([010c450](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/010c4506fe60a745edf0711a9828a3dc626a41c5))
* **014:** design system update — four themes and new brand palette ([010c450](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/010c4506fe60a745edf0711a9828a3dc626a41c5))
* **014:** design system update — four themes, new brand palette ([ecad71b](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ecad71bc9e76cf267315ba980eec28f2223fffc6))
* **pdf-ua:** add addTable with PDF/UA-1 compliant inline links ([8108f5f](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/8108f5f80bc3664d89391fd446d79efe82747621))
* **pdf:** add check-info links to per-pair checks table ([2f8c133](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/2f8c1331150258d045cf8186b5062f8359d8cc5c))
* **pdf:** add working hyperlinks to PDF export ([c496ba8](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/c496ba8d267fef012c9d4a6b9bc5c28c2e82a6fd))
* **pdf:** PDF/UA-1 compliant export via PDFKit wrapper (ACC-ICCC-005) ([94ecc61](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/94ecc616d9eb3adfd3886901f3b744da101f8d24))
* **pdf:** PDF/UA-1 compliant export via PDFKit wrapper (ACC-ICCC-005) ([e9cd8ae](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/e9cd8ae94532042e49a0ad9f3104f9bad043a6f9))
* replace theme toggle buttons with a dropdown select ([0a4fc26](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/0a4fc26865766cccd58da7bd7bfa3560d20d1b43))


### Bug Fixes

* **014:** tighten muted-light and dark --fg-muted for --neutral-bg AAA ([7ebf110](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/7ebf11091fc522dc05f58c13a4c1db7ba9d95233))
* **014:** WCAG AAA colour fixes from Carol's review ([26d53df](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/26d53dfcdc1372a7824e6b184f4d7039c07b3aa8))
* **a11y:** close ACC-ICCC-001, ACC-ICCC-002, ACC-ICCC-003 — accessibility phase ([d723936](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/d7239367c5287e95b36034d26cac279f9b98897c))
* **a11y:** close ACC-ICCC-001, ACC-ICCC-002, ACC-ICCC-003 — accessibility phase ([d723936](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/d7239367c5287e95b36034d26cac279f9b98897c))
* **a11y:** close ACC-ICCC-001, ACC-ICCC-002, ACC-ICCC-003 — accessibility phase ([692cf51](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/692cf51026c2f8eed3b9d3c5af7a0f85c7db035a))
* **a11y:** resolve all merge-gate accessibility findings ([f29a791](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/f29a7913d640aa79bcb1b537533d2a9b6c41aec5))
* add dependabot cooldown block to satisfy semgrep dependabot-missing-cooldown rule ([#38](https://github.com/timdixon82/Image-Colour-Contrast-Checker/issues/38)) ([35ca5f5](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/35ca5f5118f892dbe7001896f966adb0a1fbd4c7))
* bump protobufjs to resolve CVE-2026-48712 ([#39](https://github.com/timdixon82/Image-Colour-Contrast-Checker/issues/39)) ([46e8e82](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/46e8e8296dcdb60e0d090562cf032560e89a5f6c))
* **ci:** correct veraPDF SHA-256 pin; add hash debug line ([ebaea4d](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ebaea4d0df2c90cef24fd8687f86100bf80c77f8))
* **ci:** install veraPDF on Ubuntu runner; make verapdf path configurable ([4c630f3](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/4c630f3ace16dd1bb5d22daddcf8cc55820176d8))
* **ci:** pin veraPDF installer to SHA-256 hash (supply-chain integrity) ([8bf1546](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/8bf15461330c52e0aa888f828334d4c4cf1f635d))
* **lint:** strict equality in pdf-ua index.js (eqeqeq) ([4356af4](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/4356af46cb46d1bd333b063087921aa784083096))
* **lint:** stylelint — modern rgb() notation, unquoted [@font-face](https://github.com/font-face), lowercase font-stack names ([a5763aa](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/a5763aa97ea283078d84798621be4b544945c989))
* **pdf:** add structParent:doc to table calls; remove link annotations ([77eb7b1](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/77eb7b1e36f95b27b946240868504a690cc1294e))
* **pdf:** browser-compatible font loading via public/fonts/ ([b06681d](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/b06681d67f191750241dbec7061679358f3d2264))
* **pdf:** constrain header and disclaimer blocks — prevent content bleed ([68276a7](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/68276a76c79bf3c498e1c28fa5839493791cba39))
* **pdf:** CVD grid cursor reset, addLink wrapper, clean up link workaround ([0747538](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/0747538f307411642f971f876a81cfe9f6a53f86))
* **pdf:** CVD grid overflow, cursor reset, addTable page breaks ([7a27da0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/7a27da040ccaf017e87f9b711669589e645b7024))
* **pdf:** fix image rendering (Uint8Array to Buffer) and remove non-functional table cell links ([840d58d](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/840d58d66c59cb3c38609f19dba3484eb950d90f))
* **pdf:** fix margins and browser text/image rendering in PDFKit wrapper ([4ddb81b](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/4ddb81b608e781b992e36fb8bbe897a3355e7c20))
* **pdf:** fix visual layout — header/disclaimer positioning, section margins, CVD grid, styled result line ([45f3737](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/45f3737514eacf4627043053468cfff73ffe37d9))
* **pdf:** inner padding, link structs, image fit, CVD 2-column grid ([7c3cbab](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/7c3cbabe6cf4981aefc202d01e77f9264f4aba55))
* **pdf:** keep table on one page unless taller than a full page ([9067f35](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/9067f358d404438d280bb95859fa48472bf7cffb))
* **pdf:** partial browser compatibility fixes for PDF export ([20d6039](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/20d6039a77de4fa829ba0824c16025b7e48bb45c))
* **pdf:** pass link:null to doc.image() inside markStructureContent to fix browser rendering ([643aa50](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/643aa5037c23b6f645fc75603d4eb435a532c3af))
* **pdf:** revert Sean's layout breakage; restore v0.4.3 base with safe spacing fixes ([0548838](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/054883895b0e1fe58c57264d34a67eb27269f4bf))
* **pdf:** use registered font name in table cells to survive pdfkit deepClone ([e54ff62](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/e54ff62518147cc2daefde02680f090b74ae4973))
* **pdf:** use struct.add(closure) not markStructureContent(tag, closure) ([73505c1](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/73505c1d0baf71eef4cbe89b6786577f3aaf0a92))
* theme picker label and mobile header layout ([#015](https://github.com/timdixon82/Image-Colour-Contrast-Checker/issues/015)) ([66271a1](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/66271a1107d8679f42e07ae1e7bfd1c7b4863465))
* use strict &lt; 640px breakpoint for theme picker wrap ([#015](https://github.com/timdixon82/Image-Colour-Contrast-Checker/issues/015)) ([9554458](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/95544584fe57c95bb8530b7429f9342f17c0f910))
* **vite:** exclude blob-stream and js-clipper from dep pre-bundling ([055fec8](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/055fec823c950ffb8a6d5ad981eaeceecc0b3f1e))

## [0.4.19](https://github.com/timdixon82/Image-Colour-Contrast-Checker/compare/v0.4.18...v0.4.19) (2026-06-08)


### Features

* **theme:** four-theme support — Light, Dark, Muted Light, Muted Dark — replaces two-way toggle ([feat/014-design-system-update](https://github.com/timdixon82/Image-Colour-Contrast-Checker/pull/30))
* **brand:** Tim Dixon Design System v1.0 — new brand palette, Roboto variable font self-hosted ([feat/014-design-system-update](https://github.com/timdixon82/Image-Colour-Contrast-Checker/pull/30))
* **ui:** theme-adaptive header; four-button theme picker with full keyboard and screen-reader support ([feat/014-design-system-update](https://github.com/timdixon82/Image-Colour-Contrast-Checker/pull/30))
* **pdf:** report colours updated to muted-light palette (print-safe, all-pass) ([feat/014-design-system-update](https://github.com/timdixon82/Image-Colour-Contrast-Checker/pull/30))


### Bug Fixes

* **a11y:** skip link added to privacy.html (WCAG 2.4.1) ([feat/014-design-system-update](https://github.com/timdixon82/Image-Colour-Contrast-Checker/pull/30))
* **a11y:** --fg-muted tokens corrected for AAA on --neutral-bg surfaces across all four themes ([feat/014-design-system-update](https://github.com/timdixon82/Image-Colour-Contrast-Checker/pull/30))


## [0.4.0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/compare/v0.3.0...v0.4.0) (2026-05-31)


### Features

* **markdown:** embed colour swatch inline in &lt;summary&gt; for at-a-glance colour preview ([ad82789](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ad827892722e54e7cfdf53db4b99b3769190b522))
* **markdown:** expand all colour-pair details blocks by default ([3483ed0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/3483ed002d71c78c695da39f69aeeae7b649934d))
* **report:** rename Check column to External Checkers, add layout alignment ([9db4bf1](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/9db4bf1e45cfff6f62c4d5b27c8a1f6bef68ac9d))
* **ui:** move 'What the checks mean' above drop zone, collapsed by default ([393c341](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/393c3416b61545fbca02605d51ef094d0b4a76fc))


### Bug Fixes

* **export:** correct section order, blank page, and wording in PDF and Markdown ([c561744](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/c561744c99522cda0943583d71154c9cc21fddd8))
* **markdown:** separate WCAG/Advanced summary lines; add markdownlint config ([256a1f9](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/256a1f99bb6bae15a8bf1f2a8021800276ebc3c2))
* **markdown:** use pure HTML inside &lt;summary&gt; — markdown not parsed there ([892351d](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/892351d1d2e9389f82013d59b2a2f07ec13ecb6e))
* **ui:** open ancestor &lt;details&gt; when navigating to a check via ⓘ link ([1f68fec](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/1f68fec658831cb63e95b549f86d8eb5f2f0db3d))

## [0.3.0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/compare/v0.2.12...v0.3.0) (2026-05-31)


### Features

* **copy:** reword tagline and meta description to name all six checks ([fcfc387](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/fcfc387371b11f2b19df8d1f8ba3ae8f954cc88d))
* **footer:** remove "What the checks mean" link from the footer ([93e3e13](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/93e3e139d31a798dfd4dbb7e7bf4f8de80c8aa96))
* **markdown:** bold-bracket pills, descriptive preview alt text, WebAIM arrow fix ([5445099](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/5445099ac1f544ee6370de72e916d453cd002154))
* **pdf:** solid-fill pills, unbreakable blocks, CVD sizing, AAA colour fixes ([9249661](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/9249661e36e75a292d45a02b143ec363c97bcd16))
* **report:** split contrast summary into WCAG and Advanced lines; add pair-check link ([d4da018](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/d4da018e9df4ded1831195d5c8c55c6952fa4202))
* **strings:** add Tas the Artist checker strings and mirror across web, PDF, Markdown ([dc99c62](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/dc99c629fbf78293077bbb52655e5efa3b60ffe2))
* **styles:** align report layout with page visual language ([b088ea8](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/b088ea818484ff89bdfd77be80aa6006da7474ea))
* vestibular threshold provenance, softened cognitive message, HARSH fix ([d7817e9](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/d7817e9165907d27a55d37eb5bcf7d4c3fe18a08))


### Bug Fixes

* **a11y:** dark-mode AAA contrast for six orange-on-card-bg selectors (findings 1-6) ([cea75ec](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/cea75eca3373632c6f2ceb9e64070685ea8c992a))
* **a11y:** replace invalid canvas alt attribute with role=img and aria-label (finding 7) ([c4c9bd9](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/c4c9bd9965fec09e0dd833328398d4eca1607451))
* **a11y:** set preloader-header tagline colour for AA in light mode (ACC-ICCC-004) ([c022dee](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/c022deec0f972d811422074f7cc37cc2b171d7e9))
* **a11y:** split dark-mode override into two valid blocks (Carol NF-01) ([70d36a2](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/70d36a21ad5d9d8ecf5d9dadf2b863e459b22223))
* **a11y:** WebAIM arrow narration, Markdown button tooltip, privacy link tab (findings 8-10) ([075ac78](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/075ac786194876d083e682dce9c654f70e2c62f3))
* **build:** handle Latin-1 byte in js-clipper/clipper.js for Vite 8 / Rolldown ([79d9d82](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/79d9d8225e2e885fd721b0b03a77901e675f18f1))
* **csp:** allow wasm-unsafe-eval and unsafe-eval for ONNX Runtime Web (Q67B) ([5db8941](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/5db89414306efeaf873a23b929c38e1507e6a0bd))
* **css:** replace deprecated clip with clip-path in .sr-only pattern ([4d88a7b](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/4d88a7b9e24402757b05113cc0b34c19e7e4fcb5))
* **merge:** restore globals ^17.6.0 after conflict resolution with main ([2a1e699](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/2a1e699f3cabf4b0975cbadc05c0d4bf83bbbf7b))
* resolve post-merge linter errors (Stylelint duplicate selector, ESLint unused vars, vendored apca.js ignore) ([debf902](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/debf9021e5121ebacb29bdff0622a3ac85e2a6c7))
* **security:** suppress false-positive Semgrep unsafe-formatstring finding in main.js ([c41958a](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/c41958a367d4341bc4b1509f9d1b26735543e85f))
* **security:** suppress false-positive Semgrep unsafe-formatstring finding in main.js ([8f5a883](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/8f5a88344029824bc0700f89c961a309513250b1))
