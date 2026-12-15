# Changelog

## [0.20.0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/compare/v0.7.0...v0.20.0) (2026-12-15)


### Features

* add a screenshot scale choice with a best guess (0.9.0) ([3be037f](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/3be037f3c73ca924815fe8a84eb17d8d690aa4da))
* add row order, row mark and size-reliance rules for the results screen ([e76eefa](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/e76eefa4deb18c43797d9f8510780429641d67d3))
* adopt design system 2026-12-14a (0.19.23) ([a88abe2](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/a88abe2839549a568fa75fed2c66b9676b77b1c9))
* adopt design system 2026-12-14a colours and theme script (0.19.23) ([76d9777](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/76d977775f0d15ad19845d737e606dc2e516d3d1))
* choose which checks to run (0.12.0) ([b4b59eb](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/b4b59eb327540e254cebf222c8696139c6320075))
* choose which checks to run, with a scope statement in every report (0.12.0) ([9c7b88f](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/9c7b88f0672563b554162ba78b070ba64ec60c6c))
* compact centred design with verdict cards and one row per colour pair (0.18.0) ([cedf618](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/cedf618a93c8f0046b37b6477476675fbafcac38))
* image scale read from the file, larger thumbnails, side-by-side check text (0.17.0) ([e933958](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/e933958a978983911ce3ff429a43d1f7c9b6fae4))
* make the PDF and Markdown reports match the results screen (0.15.0) ([d6412dc](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/d6412dc9c5376e403255db182f9a0cd374575405))
* mark colour pairs measured with less certainty (0.19.18) ([2128d01](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/2128d016f6ae3d809c892afb8823c15b880e1268))
* open the whole line or picture by selecting it (0.19.12) ([d6a3fc8](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/d6a3fc874634071b546a3070e035f1db52f72a0c))
* redesign the checker: results, steps and matching reports (0.17.1) ([6016e79](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/6016e7937856d0193ed6d87f2c1fe425b1819b4a))
* redesign the results screen tables, text size control and layout ([ad1426b](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ad1426b234f8bf841c8f905fa5af47ed2ad5326f))
* set text size per colour pair (0.11.0) ([ad0916e](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ad0916e9d9ab902c046c9e047d827e013defcf9c))
* set text size per colour pair, large or small (0.11.0) ([f63afed](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/f63afede57a7026b5764a23803a5afd89adcbcd1))
* split a detected box at a clearly wide ink-free gap (0.10.0) ([50c68a4](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/50c68a41828ece18885dbb72b0796b8eab757bdf))
* split a detected box at a clearly wide ink-free gap (0.10.0) ([44c9984](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/44c99846864c326ed153b1aec348d9dec88b9dd0))
* split the page into choose, settings and results steps (0.14.0) ([07d150c](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/07d150c1b8cd687ee0805f59d7b9ee7ea49be394))
* step buttons, hidden stale results, in-place check explanations (0.16.0) ([6f43d6d](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/6f43d6da14dfd0389880c83823a738365b4a3d72))


### Bug Fixes

* a pass names only the checks that passed and flags the rest for review; singular grammar; no dynamic RegExp in tests (0.12.4) ([8a837f5](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/8a837f59ffcae4a1e3b49c5a28f2db727acf380c))
* announce Advanced results beside the WCAG verdict and name no passed check in a failure sentence ([626d6da](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/626d6da4703861270e6b32563fd141201802be1a))
* any failing check that is on fails the pair; partial-run badges say checks run only (0.12.1) ([9c1c546](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/9c1c54688f967943c56fce382381f3ed83cfd75b))
* checks button spans the full width with its label on the left (0.19.9) ([31a8326](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/31a8326090157e435843dd0c37c748c8320f51e2))
* **deps:** move stylelint and stylelint-config-standard to 18.1.0 and 41.1.0 together ([bf0ad69](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/bf0ad69897973671bda546b312a14ec389ab7c6a))
* **deps:** resolve protobufjs, glob and minimatch security alerts ([7131297](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/7131297e12f3142133b01b3187293992bfa3c397))
* **deps:** resolve protobufjs, glob and minimatch security alerts ([f429db3](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/f429db3571cdb246c04a3c97d3ee0fc17025ceef))
* **deps:** stylelint 18.1.0 with stylelint-config-standard 41.1.0 ([eb3e6c6](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/eb3e6c6fcb80c34beb931a0a95932e14f01138f1))
* empty heading that failed CI, and seven review items on the step design (0.17.1) ([43ce251](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/43ce251b1656ef472fccb02a3034a293f66ccc17))
* give every step the width of the step bar and left-align the checks button (0.19.7) ([9d64003](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/9d64003a41c73f4ffba26e18d0caaffb2bba7b89))
* give picture buttons one width and drop the three dots (0.19.17) ([5104c2e](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/5104c2e51bdf88e86798bae95d10b7b35b110932))
* guess 3x for large paper shaped images with no density (0.15.2) ([54a3c81](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/54a3c815f924979b237a6da996f50e7fcb0b6172))
* hide the empty failed-images box after reset (0.12.7) ([95ec3fa](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/95ec3faaa14c9767993425de1d39fba9875adce2))
* join the step buttons into one full-width bar and hide step headings on screen (0.19.5) ([cf5e131](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/cf5e131d6a2712bfd61de3fd7043f6ad6fb1e8a5))
* judge large text from glyph height and report the true ink colour (0.8.0) ([256ad84](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/256ad84790741c584696129f5a41181a85c0fa21))
* judge large text from letter height and report the true ink colour (0.8.0) ([f883eb0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/f883eb02f9ad47d4e8a7419f2c419bf2ab539c4f))
* judge text size in original image pixels (0.8.1) ([050bc84](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/050bc8498101a1c835870ccee38657d0fdbeb75d))
* keep each pair's picture, summary and details together and show long lines legibly (0.19.14) ([cc5ebb0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/cc5ebb0f2a6db256357dc3beecd0681a4c18f217))
* keep skip link text readable on hover ([1587881](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/1587881a0f5b30f3ce95cb3e3a49cfe4f0bb6a23))
* line up result columns, match the reports to the screen and name unchecked areas (0.19.11) ([7df8390](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/7df8390ef675f712a8e075cc82aa8c0cdc77fa9d))
* manual text size changes only the WCAG thresholds (0.11.1) ([6d8640e](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/6d8640ee793ae6d89c2423ab76336239b105a708))
* manual text size recalculates every size-dependent result (0.11.2) ([accebae](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/accebae3c5b43de58064ec47358734abeeace500))
* measure text colour accurately (0.7.2) ([0b4f81f](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/0b4f81fa3d863987a80373d46eec9fa9aeea14b3))
* move checks help and colour-blindness views up, say what a pass covers (0.19.4) ([66c7d60](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/66c7d607e9510853b7238fd1f952c842f49bfd44))
* name the checks behind every pass on a reduced run; drop the partial wording (0.12.3) ([ec83d1f](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ec83d1fed68fc07838ef44c1d67fc77cecacb2a3))
* never drop a detected text box from the verdict (0.19.3) ([66fb940](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/66fb940f17d33f1c158beadce59190035baffc80))
* never state a pass without the estimate note, and mark more uncertain passes (0.19.19) ([33f2cfa](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/33f2cfa1463f73b905d839bff59b6117da3d8478))
* partial-run badges and result sentence never overclaim a pass (0.12.2) ([547a242](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/547a242c0527bf2d97e592f03c21b4843f29240b))
* pass black labels beside card edges and stop very pale words passing beside dark text (0.19.16) ([ee5c176](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ee5c17691cdf6b9b48a9dac93396a099cb71efb5))
* privacy page contact link goes to the contact page (0.19.21) ([6486177](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/6486177beb4de419921e7cf362e944aba506b8b2))
* privacy page contact link goes to the contact page (0.19.21) ([8ccc055](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/8ccc055b5835b6100a958e7a822d4f8230556c95))
* privacy page theme buttons meet AAA contrast (0.19.20) ([fd233c0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/fd233c0d3ecbc21d86ab1f8b6d86d44ea22d572a))
* put the About button under the check name so its explanation opens on screen (0.17.2) ([3ac668a](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/3ac668a70d27d9ecb22820f6282f35608a492b8a))
* read blurred labels from their stroke centres and read vertical text (0.19.15) ([d7c66d0](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/d7c66d008a6e07cff7c785a0dac49df9ab3afb70))
* read text ink from its strongest pixels (0.7.2) ([77a3886](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/77a3886cb4cada3e9eb7b5620f6b81983f3f4e7d))
* read the solid ink colour, never lower than before ([52b68eb](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/52b68ebd84a42c5a15eefc31436f5ca01817f0a4))
* readable row crops and say why a card is incomplete (0.18.2) ([aa07d62](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/aa07d628ddf8e590e7d9b7e9571226a192c8568a))
* remove chosen files, show the drop message, and carry text size warnings (0.15.1) ([bcf77de](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/bcf77deb139915903729c27aa226dc28185bb6e7))
* replace the bright oranges with a softer tan orange (0.19.22) ([7e19104](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/7e19104b2664bf74c37de2471e58a61435efc096))
* restore the pictures of text in the Markdown report (0.19.13) ([b83eaa3](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/b83eaa3616a3c96a2111139bde2484db93c47c1d))
* say which checks were included and show results only for those (0.19.8) ([fee6737](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/fee6737e6b1f1595c7fcf31a9c58c26661f822ba))
* show failed images, keep focus, announce the verdict and say Fail for AAA failures (0.12.5) ([aa1adb9](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/aa1adb930e88fdade7443695d02ac31c492a511f))
* show PDF progress on its button and a focus marker on the current step (0.19.6) ([3322da6](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/3322da68cd3498086de38fb346962024f4a17029))
* show separate WCAG AA, AAA and Advanced results in PDF and Markdown (0.12.6) ([c6bf78d](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/c6bf78dbed0db3f3eaa092c34accce66dacb0970))
* soften the Muted Dark small accent colour so it passes the vestibular check ([90a1809](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/90a1809d659a8c1c5198c6161450960fe6a7fc44))
* split boxes where the background changes; read small dark text at its true colour (0.19.0) ([8af56b7](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/8af56b7c683db0ff035d7cfef2f14fb9d166a85b))
* stop dark lines and background splits hiding failing text (0.19.1) ([955095a](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/955095a9ff7e0a72dd148e006e4e8c72752734fe))
* stop the text reader joining separate areas into one colour pair (0.19.2) ([202318a](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/202318a3da189aebf3b5cab9455d04e584fdaee5))
* style the privacy page theme buttons to AAA contrast (0.19.20) ([8e5882e](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/8e5882e70c4f5328a10d5f3ef99dd4570350df8c))
* summary cards fill the width when fewer than three are shown (0.19.10) ([afe2fa2](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/afe2fa2cbba2524ac6fe558dced2461cee582810))
* use design system colours for Muted Dark small accent text ([682418f](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/682418f580a1b73b2e93773b6b6023ead8022233))
* use the solid ink colour for display only ([ab7e5b6](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/ab7e5b68792c99891f42179b80a2ad28b8e1a726))
* use the solid ink reading only where no verdict changes ([05b8bd4](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/05b8bd45e3e833151577970610f9e54bd2e531ab))
* whole text in row crops, quiet end-of-batch message, APCA not a WCAG rule (0.18.1) ([4687d17](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/4687d172517ebea700574492cc886b466f19a8f8))


### Miscellaneous Chores

* set version to 0.20.0 for the next release ([8aa20c3](https://github.com/timdixon82/Image-Colour-Contrast-Checker/commit/8aa20c3e731561e2900ef74712d1a7a2e1c828df))

## 0.19.23 (2026-12-15)

### Changes

* adopt the Tim Dixon Design System, ds-version 2026-12-14a, in all four themes, with much stronger borders
* use the design system orange #EB9C52 in place of the softer tan
* keep orange and sky off small text in the Light and Dark themes
* move the theme bootstrap to theme.js, the first script on both pages
* use the Muted Light colours in the PDF report, and the brand navy and orange in the logo and favicon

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
