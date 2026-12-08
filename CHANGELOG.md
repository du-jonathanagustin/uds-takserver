# Changelog

## [2.0.0](https://github.com/du-jonathanagustin/uds-takserver/compare/v1.10.0...v2.0.0) (2026-12-08)


### ⚠ BREAKING CHANGES

* rename TakClient CRD API group to tak.uds.dev ([#752](https://github.com/du-jonathanagustin/uds-takserver/issues/752))

### Features

* add opt-in historical UI scene review exports ([#461](https://github.com/du-jonathanagustin/uds-takserver/issues/461)) ([5fe59be](https://github.com/du-jonathanagustin/uds-takserver/commit/5fe59bed8d64ebcc409a7029af22e7195e08a0fc))
* **bench:** prepare a counterbalanced PostgreSQL comparison ([#669](https://github.com/du-jonathanagustin/uds-takserver/issues/669)) ([9ee9d65](https://github.com/du-jonathanagustin/uds-takserver/commit/9ee9d65ba996d5eed52b2b291b54259fa99f6675))
* **bench:** validate bounded native startup repeat series ([#695](https://github.com/du-jonathanagustin/uds-takserver/issues/695)) ([b412dfd](https://github.com/du-jonathanagustin/uds-takserver/commit/b412dfde4d2cebbd1d4b0c9691e90cdb5f9a2b99))
* **branding:** apply the Connected stack identity ([19065a4](https://github.com/du-jonathanagustin/uds-takserver/commit/19065a4011681d5d3958f9eb1b359654818ec2cf))
* build public vehicle CoT metadata library ([#586](https://github.com/du-jonathanagustin/uds-takserver/issues/586)) ([9a57499](https://github.com/du-jonathanagustin/uds-takserver/commit/9a574990c5b5f742f255284503e583a072315785))
* **chart:** set extra web connectors, certificate login and TLS from values ([#1013](https://github.com/du-jonathanagustin/uds-takserver/issues/1013)) ([48fb56e](https://github.com/du-jonathanagustin/uds-takserver/commit/48fb56e79cf53347e41633f75fda4f2355ada074))
* **ci:** add --scenario-set CLI mode to install-reuse-shadow ([#876](https://github.com/du-jonathanagustin/uds-takserver/issues/876)) ([68ee8a4](https://github.com/du-jonathanagustin/uds-takserver/commit/68ee8a48ba610aee71649e325b96a3f11bdecc97))
* **ci:** add cross-scenario shadow set evaluator to install-reuse-shadow ([#874](https://github.com/du-jonathanagustin/uds-takserver/issues/874)) ([0f3077e](https://github.com/du-jonathanagustin/uds-takserver/commit/0f3077e377ae12a27d928f9b2038a7f8e685739b))
* **ci:** add execution-class shadow comparison to install-reuse-shadow ([#872](https://github.com/du-jonathanagustin/uds-takserver/issues/872)) ([e57e48a](https://github.com/du-jonathanagustin/uds-takserver/commit/e57e48a53ea083c08061446b61e7a79590e23a03))
* **ci:** expand install-reuse-shadow policy closure to acquisition and airgap helpers ([#887](https://github.com/du-jonathanagustin/uds-takserver/issues/887)) ([4afaa15](https://github.com/du-jonathanagustin/uds-takserver/commit/4afaa157200efe480d57388a3961c88520f26a42))
* **ci:** expand install-reuse-shadow policy closure to task and bundle definitions ([#900](https://github.com/du-jonathanagustin/uds-takserver/issues/900)) ([73d78b5](https://github.com/du-jonathanagustin/uds-takserver/commit/73d78b543a4f2ba7479b2170b109e9dbf1b64d29)), closes [#419](https://github.com/du-jonathanagustin/uds-takserver/issues/419)
* **ci:** qualify opt-in GEOS registry roundtrips ([#744](https://github.com/du-jonathanagustin/uds-takserver/issues/744)) ([d10aaae](https://github.com/du-jonathanagustin/uds-takserver/commit/d10aaae3974fb4934f16e8f157548bd0ad528132))
* **ci:** require fresh upgrades and explicit evidence links for install reuse ([#837](https://github.com/du-jonathanagustin/uds-takserver/issues/837)) ([a5fbd14](https://github.com/du-jonathanagustin/uds-takserver/commit/a5fbd14de6720c71dd340a084bf5f33cfcf45eed))
* **cloudtak:** add an optional Garage file store ([#990](https://github.com/du-jonathanagustin/uds-takserver/issues/990)) ([42a451e](https://github.com/du-jonathanagustin/uds-takserver/commit/42a451e80dd00e9b8f61dc0c08f102976d9be474))
* **cloudtak:** render nginx.conf with pure Node helper instead of sed/awk ([#862](https://github.com/du-jonathanagustin/uds-takserver/issues/862)) ([763f8d5](https://github.com/du-jonathanagustin/uds-takserver/commit/763f8d5524bdd1a21e5ad2e9df0922404fbbb6bd))
* **cloudtak:** replace shell merge-trust and wget probe with Node helpers ([#861](https://github.com/du-jonathanagustin/uds-takserver/issues/861)) ([6bd7878](https://github.com/du-jonathanagustin/uds-takserver/commit/6bd7878cb791032dba7ac80373233e69f05db6f6))
* **config:** add TLS streaming inputs from values, opened only to named peers ([#1012](https://github.com/du-jonathanagustin/uds-takserver/issues/1012)) ([6e9a841](https://github.com/du-jonathanagustin/uds-takserver/commit/6e9a84142202bd9c170026894d7ffa97ca112f90))
* **config:** set TAK Server CoreConfig settings from chart values ([#1009](https://github.com/du-jonathanagustin/uds-takserver/issues/1009)) ([0832f0d](https://github.com/du-jonathanagustin/uds-takserver/commit/0832f0dd23b796aa393d3e9f07d24f5104c5f904))
* **demo:** add civilian hero trailer publisher ([#755](https://github.com/du-jonathanagustin/uds-takserver/issues/755)) ([57a0e6f](https://github.com/du-jonathanagustin/uds-takserver/commit/57a0e6f151c3e1e8bdebe905a549967881f216f5))
* **demo:** apply tactical obsidian and fieldmark styling to video pipelines ([#768](https://github.com/du-jonathanagustin/uds-takserver/issues/768)) ([ac71991](https://github.com/du-jonathanagustin/uds-takserver/commit/ac71991faa72e91ab4a7de3d31fe842c437ea5d2))
* **demo:** mix Pulse of Hope soundtrack into civilian hero trailer ([#765](https://github.com/du-jonathanagustin/uds-takserver/issues/765)) ([b8ccc1e](https://github.com/du-jonathanagustin/uds-takserver/commit/b8ccc1e8ff664cd2e8170f7f2a602e3827108a96))
* **dev:** provide a containerized shell and Helm check toolchain ([#700](https://github.com/du-jonathanagustin/uds-takserver/issues/700)) ([743ca35](https://github.com/du-jonathanagustin/uds-takserver/commit/743ca35750cdc5bfbaad3f7246458b56ecb558dc))
* **fedhub:** add a UDS chart for the Federation Hub, not yet packaged ([#1011](https://github.com/du-jonathanagustin/uds-takserver/issues/1011)) ([9064fc3](https://github.com/du-jonathanagustin/uds-takserver/commit/9064fc3bc30dd85002f266201bed586c6c2af0f9))
* **fedhub:** package the Federation Hub chart and image with Zarf ([#1043](https://github.com/du-jonathanagustin/uds-takserver/issues/1043)) ([58d382f](https://github.com/du-jonathanagustin/uds-takserver/commit/58d382f70e5ca43507de8bd96a4d961019fc34c6))
* **fedhub:** publish the Federation Hub image with a complete third-party notice ([#1019](https://github.com/du-jonathanagustin/uds-takserver/issues/1019)) ([ac2d01d](https://github.com/du-jonathanagustin/uds-takserver/commit/ac2d01db7aacac23f9bd78bbb562ac0e9067dceb))
* **gateway:** publish the API on the streaming host's 8443 as a tested option ([#1047](https://github.com/du-jonathanagustin/uds-takserver/issues/1047)) ([1b63b6f](https://github.com/du-jonathanagustin/uds-takserver/commit/1b63b6f6ed49545d490f59974818e238cb6e1a7d))
* **image:** run five of the six TAK images on a base with no shell or package manager ([#1059](https://github.com/du-jonathanagustin/uds-takserver/issues/1059)) ([be9db99](https://github.com/du-jonathanagustin/uds-takserver/commit/be9db99872d39444177a0c62cc96020661216245))
* **pepr:** add Zero Trust and security validating policies ([#904](https://github.com/du-jonathanagustin/uds-takserver/issues/904)) ([a1d9a8d](https://github.com/du-jonathanagustin/uds-takserver/commit/a1d9a8d447dc5b88c4b0927128a7df062f38d465)), closes [#903](https://github.com/du-jonathanagustin/uds-takserver/issues/903)
* **pepr:** set node selector, tolerations and other scheduling for the TAK pods ([#1015](https://github.com/du-jonathanagustin/uds-takserver/issues/1015)) ([d552c9b](https://github.com/du-jonathanagustin/uds-takserver/commit/d552c9b06b7d40407e14c78100575c514d961db2))
* **portal:** give the TAK Server and ATAK viewer tiles an icon ([#989](https://github.com/du-jonathanagustin/uds-takserver/issues/989)) ([f25cc1f](https://github.com/du-jonathanagustin/uds-takserver/commit/f25cc1f33f6c260320f1b92c1b6f8e1ecb596a6d))
* publish reviewed UI scenes as immutable prereleases ([f3c09ad](https://github.com/du-jonathanagustin/uds-takserver/commit/f3c09ad192da7ffb62951ccbb98c24cbee6b20f2))
* qualify signed Core source candidates on native ARM runners ([#623](https://github.com/du-jonathanagustin/uds-takserver/issues/623)) ([36266a9](https://github.com/du-jonathanagustin/uds-takserver/commit/36266a94e9a9c01dfbc7b1d62e29337a34ad2b14))
* **release:** attach source archives to each release ([#1000](https://github.com/du-jonathanagustin/uds-takserver/issues/1000)) ([fbdf921](https://github.com/du-jonathanagustin/uds-takserver/commit/fbdf921353b1c179533f7711965ea4f2944fad66))
* rename TakClient CRD API group to tak.uds.dev ([#752](https://github.com/du-jonathanagustin/uds-takserver/issues/752)) ([b0b4eda](https://github.com/du-jonathanagustin/uds-takserver/commit/b0b4eda2be416936a86264c798a0e9afd8c36604))
* reuse verified Draco components in read-only PR builds ([#621](https://github.com/du-jonathanagustin/uds-takserver/issues/621)) ([d934830](https://github.com/du-jonathanagustin/uds-takserver/commit/d9348304397a810b162c0da2a3ecd27bfa561f40))
* stage elevation contours and owned native feature layers ([#589](https://github.com/du-jonathanagustin/uds-takserver/issues/589)) ([18fc32b](https://github.com/du-jonathanagustin/uds-takserver/commit/18fc32b61a264713f020555f296137b7994d9328))
* stage experimental public Kernel texture fill ([#498](https://github.com/du-jonathanagustin/uds-takserver/issues/498)) ([085662e](https://github.com/du-jonathanagustin/uds-takserver/commit/085662ee43130958ef52580c8a966a02a7aedd7a))
* stage experimental render context ownership ([#499](https://github.com/du-jonathanagustin/uds-takserver/issues/499)) ([634f685](https://github.com/du-jonathanagustin/uds-takserver/commit/634f68567f3cf5316679cfde5506ff734f1a6c76))
* **takx:** add hosted Mesa llvmpipe and Xvfb GLES3 qualification harness ([#785](https://github.com/du-jonathanagustin/uds-takserver/issues/785)) ([6a7b1f1](https://github.com/du-jonathanagustin/uds-takserver/commit/6a7b1f18087dc0819e7894cdebadaada76d8c294))
* **takx:** add LASzip 3.4.3 and Assimp 4.0.1 static PIC OCI caches ([#794](https://github.com/du-jonathanagustin/uds-takserver/issues/794)) ([e44093d](https://github.com/du-jonathanagustin/uds-takserver/commit/e44093df0c5217d37200ea69aedf746f3e905e46))
* **takx:** add Layer-1 curl 8.23.0 and sqlcipher 4.5.7 OCI caches ([#793](https://github.com/du-jonathanagustin/uds-takserver/issues/793)) ([23e9aad](https://github.com/du-jonathanagustin/uds-takserver/commit/23e9aad9ee4f7c42402637ee1f71f1a97feca16c))
* **takx:** add prebuilt cesium 0.40.1 Layer-2 OCI cache ([#881](https://github.com/du-jonathanagustin/uds-takserver/issues/881)) ([807c8d1](https://github.com/du-jonathanagustin/uds-takserver/commit/807c8d1363dc8c35895062454df4ebe024c1d467))
* **takx:** add prebuilt commoncommo 1.17.2 Layer-2 OCI cache ([#842](https://github.com/du-jonathanagustin/uds-takserver/issues/842)) ([ec6a84d](https://github.com/du-jonathanagustin/uds-takserver/commit/ec6a84d31f666f589ccb4f4e4e1adb4ba564b47b))
* **takx:** add prebuilt draco 1.5.7 Layer-0 OCI cache ([#811](https://github.com/du-jonathanagustin/uds-takserver/issues/811)) ([655ad88](https://github.com/du-jonathanagustin/uds-takserver/commit/655ad887a92f8908d7369e6337975afc83158818))
* **takx:** add prebuilt fmt 10.2.1 Layer-0 OCI cache ([#804](https://github.com/du-jonathanagustin/uds-takserver/issues/804)) ([da7952e](https://github.com/du-jonathanagustin/uds-takserver/commit/da7952e00cbef44e97e7ede186ba60af9dcdec2b))
* **takx:** add prebuilt gdal 2.4.4 Layer-2 OCI cache ([#845](https://github.com/du-jonathanagustin/uds-takserver/issues/845)) ([e1e3809](https://github.com/du-jonathanagustin/uds-takserver/commit/e1e3809425ff0cfa175c119fe4d1ccd8da9226c0))
* **takx:** add prebuilt ktx 4.3.1 Layer-1 OCI cache with zstd ([#814](https://github.com/du-jonathanagustin/uds-takserver/issues/814)) ([fabf2cf](https://github.com/du-jonathanagustin/uds-takserver/commit/fabf2cfa416f56a6643e6da17b46107a3202ae89))
* **takx:** add prebuilt libglvnd 1.7.0 OCI cache and GHCR publish workflow ([#790](https://github.com/du-jonathanagustin/uds-takserver/issues/790)) ([52b333b](https://github.com/du-jonathanagustin/uds-takserver/commit/52b333b42035e486243359d7e5a904410d8b4975))
* **takx:** add prebuilt libiconv 1.15 Layer-0 OCI cache ([#817](https://github.com/du-jonathanagustin/uds-takserver/issues/817)) ([fdc2589](https://github.com/du-jonathanagustin/uds-takserver/commit/fdc2589f9a0bd0766509542daed25b7ba5d89b55))
* **takx:** add prebuilt libkml 1.3.0 Layer-1 OCI cache ([#829](https://github.com/du-jonathanagustin/uds-takserver/issues/829)) ([bafab7e](https://github.com/du-jonathanagustin/uds-takserver/commit/bafab7e1878f21c13c06e349db63e889ee87a701))
* **takx:** add prebuilt liblas 1.8.2 Layer-2 OCI cache ([#840](https://github.com/du-jonathanagustin/uds-takserver/issues/840)) ([c0d19be](https://github.com/du-jonathanagustin/uds-takserver/commit/c0d19be044c32b3ca0224848fc72c25fad00318d))
* **takx:** add prebuilt libwebp 1.4.0 Layer-0 OCI cache ([#810](https://github.com/du-jonathanagustin/uds-takserver/issues/810)) ([2367c64](https://github.com/du-jonathanagustin/uds-takserver/commit/2367c64449a8d862ecfa3acddc01b858a5ab8db7))
* **takx:** add prebuilt libxml2 2.13.3 Layer-1 OCI cache with libiconv ([#819](https://github.com/du-jonathanagustin/uds-takserver/issues/819)) ([e32011a](https://github.com/du-jonathanagustin/uds-takserver/commit/e32011a59ecd850315851c6215551129abf5e371))
* **takx:** add prebuilt mdbtools 1.0.0 Layer-0 OCI cache ([#823](https://github.com/du-jonathanagustin/uds-takserver/issues/823)) ([445f6a1](https://github.com/du-jonathanagustin/uds-takserver/commit/445f6a1eb46e5957c04e24bad3e2adde70dcb1c5))
* **takx:** add prebuilt MDBTools 1.0.0 static PIC OCI cache and GHCR publish workflow ([#791](https://github.com/du-jonathanagustin/uds-takserver/issues/791)) ([098b0ab](https://github.com/du-jonathanagustin/uds-takserver/commit/098b0ab8cb2f83782254ed2c3666ae89e63519db))
* **takx:** add prebuilt Mesa/Xvfb/JDK17 GL runner image and GHCR publish workflow ([#786](https://github.com/du-jonathanagustin/uds-takserver/issues/786)) ([60fe3ca](https://github.com/du-jonathanagustin/uds-takserver/commit/60fe3caadd6b434ca6fddc0a21f67a4cd7c7a39e))
* **takx:** add prebuilt meshoptimizer 0.20 and asyncplusplus 1.1 OCI caches ([#806](https://github.com/du-jonathanagustin/uds-takserver/issues/806)) ([3756e74](https://github.com/du-jonathanagustin/uds-takserver/commit/3756e746c1a8b7c83f8a4e4a408b613a03801d34))
* **takx:** add prebuilt modp-base64 2020-09-26 and abseil 20240116.2 OCI caches ([#813](https://github.com/du-jonathanagustin/uds-takserver/issues/813)) ([2201543](https://github.com/du-jonathanagustin/uds-takserver/commit/220154314ab44201eb58fc6146327c2dec28ee3e))
* **takx:** add prebuilt nghttp2 1.62.1 and libmicrohttpd 1.0.1 OCI caches ([#800](https://github.com/du-jonathanagustin/uds-takserver/issues/800)) ([45a1d98](https://github.com/du-jonathanagustin/uds-takserver/commit/45a1d984aa4fb8361cc9fe5a9763a666d73ea5f0))
* **takx:** add prebuilt ngtcp2 1.6.0 Layer-1 OCI cache with quictls ([#801](https://github.com/du-jonathanagustin/uds-takserver/issues/801)) ([2ccb91b](https://github.com/du-jonathanagustin/uds-takserver/commit/2ccb91ba86eb2b2850e0f97bd8d8e7f308ae9054))
* **takx:** add prebuilt proj 4.9.1 and geos 3.4.3 Layer-0 OCI caches ([#822](https://github.com/du-jonathanagustin/uds-takserver/issues/822)) ([850abdb](https://github.com/du-jonathanagustin/uds-takserver/commit/850abdb90bbc6209e9261b7429e4d56bd10a7a93))
* **takx:** add prebuilt PROJ 4.9.1 static PIC OCI cache and GHCR publish workflow ([#789](https://github.com/du-jonathanagustin/uds-takserver/issues/789)) ([bc423b3](https://github.com/du-jonathanagustin/uds-takserver/commit/bc423b33bb847184d3828d836457f7948ae3fdf4))
* **takx:** add prebuilt protobuf 3.21.0 OCI cache (protoc + libprotobuf-lite) ([#802](https://github.com/du-jonathanagustin/uds-takserver/issues/802)) ([01d0d9d](https://github.com/du-jonathanagustin/uds-takserver/commit/01d0d9dd0e9032f59b1373a9ebadfe4b6962a32c))
* **takx:** add prebuilt s2geometry 0.11.1 Layer-1 OCI cache with abseil and openssl ([#818](https://github.com/du-jonathanagustin/uds-takserver/issues/818)) ([74ab3ca](https://github.com/du-jonathanagustin/uds-takserver/commit/74ab3caffd18bfd97b69ceabe56b8d9e5c0ee914))
* **takx:** add prebuilt spatialite 4.3.0a Layer-2 OCI cache ([#848](https://github.com/du-jonathanagustin/uds-takserver/issues/848)) ([7a94e5e](https://github.com/du-jonathanagustin/uds-takserver/commit/7a94e5ec5a878cde46f4cb2d2cc301a027d3723c))
* **takx:** add prebuilt spdlog 1.14.1 Layer-1 OCI cache with fmt ([#808](https://github.com/du-jonathanagustin/uds-takserver/issues/808)) ([88d528c](https://github.com/du-jonathanagustin/uds-takserver/commit/88d528c48372ae9526ff14eeab73a1ef1624c576))
* **takx:** add prebuilt sqlite3 3.46.0 Layer-0 OCI cache ([#816](https://github.com/du-jonathanagustin/uds-takserver/issues/816)) ([bc3e98b](https://github.com/du-jonathanagustin/uds-takserver/commit/bc3e98bb17a6d9ed3bf02de5bdc66960dc7b0027))
* **takx:** add prebuilt tinyxml2 10.0.0 and libjpeg-turbo 3.0.3 OCI caches ([#807](https://github.com/du-jonathanagustin/uds-takserver/issues/807)) ([15f3ebe](https://github.com/du-jonathanagustin/uds-takserver/commit/15f3ebe87cca1498f1502ba8fe28123f4cbf5828))
* **takx:** add prebuilt uriparser 0.9.8 Layer-0 OCI cache ([#803](https://github.com/du-jonathanagustin/uds-takserver/issues/803)) ([4de9632](https://github.com/du-jonathanagustin/uds-takserver/commit/4de9632b78cffb03f008942c520d65ee68e96d51))
* **takx:** add prebuilt zlib-ng 2.1.5 Layer-0 OCI cache ([#812](https://github.com/du-jonathanagustin/uds-takserver/issues/812)) ([c90dcee](https://github.com/du-jonathanagustin/uds-takserver/commit/c90dceee13561b3767925997fd668ac455407a1d))
* **takx:** add prebuilt zstd 1.5.6 Layer-0 OCI cache ([#805](https://github.com/du-jonathanagustin/uds-takserver/issues/805)) ([7816318](https://github.com/du-jonathanagustin/uds-takserver/commit/78163184edab19be99a44ad4e99942d02cc2db6f))
* **takx:** add strict -Xcheck:jni GLES3 bridge control and use prebuilt GHCR runner ([#788](https://github.com/du-jonathanagustin/uds-takserver/issues/788)) ([b23d876](https://github.com/du-jonathanagustin/uds-takserver/commit/b23d87682996392d24fbd8d192253f2865063ee3))
* **takx:** add the opt-in desktop prototype ([#978](https://github.com/du-jonathanagustin/uds-takserver/issues/978)) ([8864fb5](https://github.com/du-jonathanagustin/uds-takserver/commit/8864fb500d08f98d473fe3d6652c5c8c84ea20f9))
* **takx:** add unified Layer-0 native OCI caches (zlib, expat, quictls, openssl) ([#792](https://github.com/du-jonathanagustin/uds-takserver/issues/792)) ([c1b649c](https://github.com/du-jonathanagustin/uds-takserver/commit/c1b649c8e3230f06fbf7789f4248c79eccac42a8))
* **takx:** build NASA WorldWind v2.2.1 standard and interop JARs live on Linux JDK 17 ([#878](https://github.com/du-jonathanagustin/uds-takserver/issues/878)) ([4a07c22](https://github.com/du-jonathanagustin/uds-takserver/commit/4a07c2257ee855c3f1967f3406d17357697e9b23))
* **takx:** build vehicle-metadata.jar and run 34 CoT controls live on Linux JDK 17 ([#888](https://github.com/du-jonathanagustin/uds-takserver/issues/888)) ([702ef6f](https://github.com/du-jonathanagustin/uds-takserver/commit/702ef6f76794c65f92ba1d1ab9c03481458af84e))
* **takx:** package the public Kernel resource component ([#488](https://github.com/du-jonathanagustin/uds-takserver/issues/488)) ([a57062f](https://github.com/du-jonathanagustin/uds-takserver/commit/a57062f0582cc5807ae007d9fd275ac1f25939cc))
* **takx:** qualify font-jni-control preparation and FontJniProbe live in CI ([#899](https://github.com/du-jonathanagustin/uds-takserver/issues/899)) ([8d26509](https://github.com/du-jonathanagustin/uds-takserver/commit/8d265094c2b6940ced5478d5c83be9ecabd64ed9))
* **takx:** qualify Kernel 8.30.5 client-interop overlay and HeadlessControls live in CI ([#891](https://github.com/du-jonathanagustin/uds-takserver/issues/891)) ([745388f](https://github.com/du-jonathanagustin/uds-takserver/commit/745388f25b9818c09aef0eae5ce9ae5624476456))
* **takx:** qualify Kernel 8.30.5 elevation contours live in CI ([#894](https://github.com/du-jonathanagustin/uds-takserver/issues/894)) ([4fd1873](https://github.com/du-jonathanagustin/uds-takserver/commit/4fd1873640fd5f183b4708dc6d87305c2e142460))
* **takx:** qualify Kernel 8.30.5 elevation JNI boundary controls live in CI ([#893](https://github.com/du-jonathanagustin/uds-takserver/issues/893)) ([a12276d](https://github.com/du-jonathanagustin/uds-takserver/commit/a12276de5f7e08b17a0edf5687c747b415508d4b))
* **takx:** qualify Kernel 8.30.5 feature JNI callback controls live in CI ([#896](https://github.com/du-jonathanagustin/uds-takserver/issues/896)) ([42e2bed](https://github.com/du-jonathanagustin/uds-takserver/commit/42e2bedbc2f5c50827b732aae4aa48d7b7ad3f28))
* **takx:** qualify Kernel 8.30.5 format regressions live in CI ([#886](https://github.com/du-jonathanagustin/uds-takserver/issues/886)) ([8b9ffe0](https://github.com/du-jonathanagustin/uds-takserver/commit/8b9ffe04e8cd263a83f5da688ab2d8a0064db564))
* **takx:** qualify Kernel 8.30.5 render-context and scene JNI controls live in CI ([#898](https://github.com/du-jonathanagustin/uds-takserver/issues/898)) ([acb0458](https://github.com/du-jonathanagustin/uds-takserver/commit/acb0458244af211906641f1e16b595e5211f060a))
* **takx:** qualify Kernel 8.30.5 SDK and CommonCommo 1.17.2 coexistence live in CI ([#889](https://github.com/du-jonathanagustin/uds-takserver/issues/889)) ([68e68df](https://github.com/du-jonathanagustin/uds-takserver/commit/68e68df7b53f54b3030d39faa441f606e141088c))
* **takx:** qualify Kernel 8.30.5 SDK package and stock loader live in CI ([#885](https://github.com/du-jonathanagustin/uds-takserver/issues/885)) ([523e7c9](https://github.com/du-jonathanagustin/uds-takserver/commit/523e7c9801f19e392defe1d62f45eee30dca5002))
* **takx:** qualify TAKX 5.7 and 5.8 WorldWind consumer staging live on Linux ([#882](https://github.com/du-jonathanagustin/uds-takserver/issues/882)) ([93976a3](https://github.com/du-jonathanagustin/uds-takserver/commit/93976a3c013038a463da25615ec85d4b45c066f2))
* **takx:** qualify TAKX 5.8 elevation-download-compat controls live in CI ([#895](https://github.com/du-jonathanagustin/uds-takserver/issues/895)) ([d95b5b6](https://github.com/du-jonathanagustin/uds-takserver/commit/d95b5b6a2a7bbafc253e84c04b6d6c9f0c014093))
* **takx:** reuse verified GEOS components in read-only PR builds ([#758](https://github.com/du-jonathanagustin/uds-takserver/issues/758)) ([1f2dc93](https://github.com/du-jonathanagustin/uds-takserver/commit/1f2dc939ca4d24681cdc1e52914122bde91964d1))
* **takx:** run all seven compat Java suites live on Linux JDK 17 in hosted CI ([#831](https://github.com/du-jonathanagustin/uds-takserver/issues/831)) ([566114b](https://github.com/du-jonathanagustin/uds-takserver/commit/566114b96d142bc566d59de76d2266b7b36dbf47))
* **takx:** run CommonCommo JNI smokes and CoT protocol conformance live on Linux JDK 17 ([#843](https://github.com/du-jonathanagustin/uds-takserver/issues/843)) ([7ce92e2](https://github.com/du-jonathanagustin/uds-takserver/commit/7ce92e2a58844f235b291b647abeefadad9fa853))
* **takx:** run contour-grid 1,258 controls live on Linux JDK 17 in hosted CI ([#825](https://github.com/du-jonathanagustin/uds-takserver/issues/825)) ([ceb16cd](https://github.com/du-jonathanagustin/uds-takserver/commit/ceb16cd81d3359a2be30ff38acb00ae21c5dc4cf))
* **takx:** run contour-style 311 model and 23 pinned TAKX caller controls live on Linux JDK 17 ([#827](https://github.com/du-jonathanagustin/uds-takserver/issues/827)) ([74b76f7](https://github.com/du-jonathanagustin/uds-takserver/commit/74b76f7035e89c1ab7b82bbc23a4565ddd112905))
* **takx:** run deterministic GDAL data JAR build and 93 JDK 17 resource lookups live in CI ([#851](https://github.com/du-jonathanagustin/uds-takserver/issues/851)) ([845e56d](https://github.com/du-jonathanagustin/uds-takserver/commit/845e56d8a3385b0825caf70bbc3993369a15f547))
* **takx:** run GDAL 2.4.4 JNI and exception controls live under -Xcheck:jni ([#877](https://github.com/du-jonathanagustin/uds-takserver/issues/877)) ([327f6aa](https://github.com/du-jonathanagustin/uds-takserver/commit/327f6aaf36d4de34c13a1648be68d7e3c73b5434))
* **takx:** run GDAL and Assimp GIS Java SWIG 4.3.0 build live in CI ([#875](https://github.com/du-jonathanagustin/uds-takserver/issues/875)) ([d9d0980](https://github.com/du-jonathanagustin/uds-takserver/commit/d9d09806eadbe9c66d1cd7054bb837bfcebaf14a))
* **takx:** run joined Kernel spatial database controls live on Linux GCC 14 ([#857](https://github.com/du-jonathanagustin/uds-takserver/issues/857)) ([51ccb65](https://github.com/du-jonathanagustin/uds-takserver/commit/51ccb6503396fee83c22cabc246794c8f8aacea3))
* **takx:** run Kernel 8.30.5 ASSIMPSceneSpi controls live on Linux GCC 14 ([#859](https://github.com/du-jonathanagustin/uds-takserver/issues/859)) ([06f65f5](https://github.com/du-jonathanagustin/uds-takserver/commit/06f65f5bb70132e52b4ace9e5bf94482400bf253))
* **takx:** run Kernel 8.30.5 engine-shared Java and JNI header build live in CI ([#879](https://github.com/du-jonathanagustin/uds-takserver/issues/879)) ([ab3ba26](https://github.com/du-jonathanagustin/uds-takserver/commit/ab3ba26715162e466c58b78f2ce521dd4f762c3d))
* **takx:** run Kernel 8.30.5 native build and -Xcheck:jni controls live in CI ([#884](https://github.com/du-jonathanagustin/uds-takserver/issues/884)) ([0b08cfe](https://github.com/du-jonathanagustin/uds-takserver/commit/0b08cfe7cf3ed2b01629b04d662414ef6a1b45b4))
* **takx:** run kernel-render-context BindingStateTest and RetirableWorker live in hosted CI ([#824](https://github.com/du-jonathanagustin/uds-takserver/issues/824)) ([dee0524](https://github.com/du-jonathanagustin/uds-takserver/commit/dee0524f00d0ab45d4edf012ff4eb88e71707c76))
* **takx:** run kernel-texture uv-test and pixel-test live in hosted GL CI ([#821](https://github.com/du-jonathanagustin/uds-takserver/issues/821)) ([611f7c2](https://github.com/du-jonathanagustin/uds-takserver/commit/611f7c2d97a462f1828fdc5638b4bc0de3df2223))
* **takx:** run libLAS decoder, seek, and ASAN/UBSAN controls live on Linux GCC 14 ([#860](https://github.com/du-jonathanagustin/uds-takserver/issues/860)) ([f841fcd](https://github.com/du-jonathanagustin/uds-takserver/commit/f841fcd059fff29e2523ae74adce4f44b6e49d03))
* **takx:** run mission-package conformance and admission controls live on Linux JDK 17 ([#841](https://github.com/du-jonathanagustin/uds-takserver/issues/841)) ([12a980d](https://github.com/du-jonathanagustin/uds-takserver/commit/12a980d76217bdf5794ffd2608741da8960e239c))
* **takx:** run SQLite JDBC and SQLCipher load-order controls live in CI ([#873](https://github.com/du-jonathanagustin/uds-takserver/issues/873)) ([c3a681f](https://github.com/du-jonathanagustin/uds-takserver/commit/c3a681fc5a797a69ec408ac126d28f6f1423c5ee))
* **takx:** run ui-java 5 locked artifacts live on Linux JDK 17 in hosted CI ([#836](https://github.com/du-jonathanagustin/uds-takserver/issues/836)) ([fed3f64](https://github.com/du-jonathanagustin/uds-takserver/commit/fed3f642b77ddcf189b5429fbcb6c9db12f2eba7))
* **takx:** stage elevation download compatibility for 5.8 ([e69fc2c](https://github.com/du-jonathanagustin/uds-takserver/commit/e69fc2c8c3801104a9235459f1967fa23766d172))
* **vr:** add a browser VR view of TAK Server ([#1048](https://github.com/du-jonathanagustin/uds-takserver/issues/1048)) ([1b3d699](https://github.com/du-jonathanagustin/uds-takserver/commit/1b3d6990be2f2a1bfafdaed251bd05ff94a74a22))
* **zarf:** expose backup and storage package values across all ten root inputs ([#826](https://github.com/du-jonathanagustin/uds-takserver/issues/826)) ([c335afd](https://github.com/du-jonathanagustin/uds-takserver/commit/c335afdef314496591c1be1712c842976cf24558))
* **zarf:** propagate tak.imageTag package value to cert, health, and backup workloads ([#834](https://github.com/du-jonathanagustin/uds-takserver/issues/834)) ([83afe5b](https://github.com/du-jonathanagustin/uds-takserver/commit/83afe5b6b5ec332fd75a308a1433b6878809af61))
* **zarf:** protect upstream chart images and ingress via excludePaths ([#897](https://github.com/du-jonathanagustin/uds-takserver/issues/897)) ([070a743](https://github.com/du-jonathanagustin/uds-takserver/commit/070a7433af11040707cef7e09da8578d402b63ef))
* **zarf:** support v1beta1 manifests in bench and contract test readers ([#865](https://github.com/du-jonathanagustin/uds-takserver/issues/865)) ([4514cdd](https://github.com/du-jonathanagustin/uds-takserver/commit/4514cdd4d2b01ceebcfd5370a1c47b8f2eed0b5b))
* **zarf:** support v1beta1 manifests in image pinning and policy test readers ([#864](https://github.com/du-jonathanagustin/uds-takserver/issues/864)) ([2853dec](https://github.com/du-jonathanagustin/uds-takserver/commit/2853dec631918f8499fc0a7af95ed212662a7783))
* **zarf:** support v1beta1 manifests in scan inventory and backup checks ([#863](https://github.com/du-jonathanagustin/uds-takserver/issues/863)) ([ec377b3](https://github.com/du-jonathanagustin/uds-takserver/commit/ec377b3e05ea8aba49c4dbb5f151aea5b318c05f))


### Bug Fixes

* allow TAK workloads to start when sso.enabled is false ([#751](https://github.com/du-jonathanagustin/uds-takserver/issues/751)) ([b46808c](https://github.com/du-jonathanagustin/uds-takserver/commit/b46808c115897c44026298174bdb5a3e48e11ef9))
* **atak:** pin the certificate the streaming port serves ([#1060](https://github.com/du-jonathanagustin/uds-takserver/issues/1060)) ([c543c9a](https://github.com/du-jonathanagustin/uds-takserver/commit/c543c9a65fc145dc8dc90aaaca3a348427a382f3))
* **atak:** publish the device package without the removed --confirm flag ([#908](https://github.com/du-jonathanagustin/uds-takserver/issues/908)) ([4f37efe](https://github.com/du-jonathanagustin/uds-takserver/commit/4f37efefcf01e265d8a756c2ebda8f0cb7d2b5d4))
* **atak:** retry malformed UI dumps during selector polling ([#1010](https://github.com/du-jonathanagustin/uds-takserver/issues/1010)) ([c9c2e72](https://github.com/du-jonathanagustin/uds-takserver/commit/c9c2e7256f7522921ff695a280eb51ab0711d417))
* **bench:** bind absent optional ConfigMaps in startup snapshots ([4d1af8c](https://github.com/du-jonathanagustin/uds-takserver/commit/4d1af8cfdf0783fd714043a368e1aee794303084))
* **bench:** classify failed startup observer commands ([94b3fe6](https://github.com/du-jonathanagustin/uds-takserver/commit/94b3fe6b10be45f79d0ec2e25cbbf9584f0da956))
* **bench:** identify rejected startup collector callsites ([f3e9777](https://github.com/du-jonathanagustin/uds-takserver/commit/f3e9777c3d3b47e61bd65d9df0f8bf913ed993ba))
* **bench:** identify the rejected JVM observer guard ([feb728a](https://github.com/du-jonathanagustin/uds-takserver/commit/feb728ac6d50b283b05887ce058ebba025b6d688))
* **bench:** refresh the Protobuf runtime and bindings ([#967](https://github.com/du-jonathanagustin/uds-takserver/issues/967)) ([c0ff16c](https://github.com/du-jonathanagustin/uds-takserver/commit/c0ff16c570469cb90c442241bca87dc2aa1e2711))
* **bench:** retain bound JVM metrics when timing joins fail ([c47a1af](https://github.com/du-jonathanagustin/uds-takserver/commit/c47a1af5132ac82126383906bc8f2ad1c46f4b49))
* **bench:** retain startup phase rejection reasons ([#570](https://github.com/du-jonathanagustin/uds-takserver/issues/570)) ([76750bb](https://github.com/du-jonathanagustin/uds-takserver/commit/76750bb7ad32ea74e10949af4b4e191c3f6bc72a))
* bind cleanup ConfigMaps to their source authorities ([#610](https://github.com/du-jonathanagustin/uds-takserver/issues/610)) ([38b7fd2](https://github.com/du-jonathanagustin/uds-takserver/commit/38b7fd2d667b0ff2ab6a8d62918b5a8b2b1529a4))
* bind identity renders to the deployed Zarf domain ([#525](https://github.com/du-jonathanagustin/uds-takserver/issues/525)) ([267c875](https://github.com/du-jonathanagustin/uds-takserver/commit/267c875a90aca4fc026d18491acfb250263ab6e0))
* bind released application source in provenance ([f4f9073](https://github.com/du-jonathanagustin/uds-takserver/commit/f4f9073073c6ffced396b89f4e701f0c7a3b80af))
* bind shared ambient egress lifecycle in identity trials ([#580](https://github.com/du-jonathanagustin/uds-takserver/issues/580)) ([255e7c1](https://github.com/du-jonathanagustin/uds-takserver/commit/255e7c16e704b966d6b5910df39ef6b0abd45493))
* bind Zarf-rewritten config images to registry authority ([#611](https://github.com/du-jonathanagustin/uds-takserver/issues/611)) ([57873f4](https://github.com/du-jonathanagustin/uds-takserver/commit/57873f45a2d042d7bfda98138fe7c5dfc94319a8))
* bound agent diagnostics and qualify snapshot identities ([#691](https://github.com/du-jonathanagustin/uds-takserver/issues/691)) ([c1a8209](https://github.com/du-jonathanagustin/uds-takserver/commit/c1a8209afc4192da1e4e6397450cb2946046fbe8))
* bound full identity journals separately from phase proofs ([#624](https://github.com/du-jonathanagustin/uds-takserver/issues/624)) ([3c5d656](https://github.com/du-jonathanagustin/uds-takserver/commit/3c5d656251bd910c00b74f6ac47c780aa2767f01))
* bound gateway certificate fetch during trust initialization ([#603](https://github.com/du-jonathanagustin/uds-takserver/issues/603)) ([d044a34](https://github.com/du-jonathanagustin/uds-takserver/commit/d044a34b3278f388014e599f88253d0097c83633))
* bound public release-binding serialization and staging ([#702](https://github.com/du-jonathanagustin/uds-takserver/issues/702)) ([d2a1719](https://github.com/du-jonathanagustin/uds-takserver/commit/d2a1719fd30f5c699aff6f1376d02709bc21b9e6))
* **build:** fetch pinned PostGIS packages from the PGDG archive ([#956](https://github.com/du-jonathanagustin/uds-takserver/issues/956)) ([7d7f89c](https://github.com/du-jonathanagustin/uds-takserver/commit/7d7f89c8aa8e6cd7eafee7aa92ade6388220b73f))
* **build:** pin TAKX cache build images by digest ([#964](https://github.com/du-jonathanagustin/uds-takserver/issues/964)) ([13351be](https://github.com/du-jonathanagustin/uds-takserver/commit/13351bea4f10ac41a1c4232faa55f3f836f1ba3e))
* capture encrypted package migration failure evidence ([791ebf0](https://github.com/du-jonathanagustin/uds-takserver/commit/791ebf0117e758448e64c71fdb695eae8cfcd3ee))
* check elevation JNI construction and callback boundaries ([#591](https://github.com/du-jonathanagustin/uds-takserver/issues/591)) ([1759ccd](https://github.com/du-jonathanagustin/uds-takserver/commit/1759ccd18e4e8372c4276e231000d6395c46698d))
* check feature-renderer JNI callbacks and pointer ownership ([#595](https://github.com/du-jonathanagustin/uds-takserver/issues/595)) ([e2a6069](https://github.com/du-jonathanagustin/uds-takserver/commit/e2a60690d09950e3623be0779bd0cf224681e221))
* **ci:** accept final shared identity application checks ([83d19ae](https://github.com/du-jonathanagustin/uds-takserver/commit/83d19aef3c03186714bb945a6beb03f7b58bbdca))
* **ci:** accept the verified Docker S3 distribution host ([#741](https://github.com/du-jonathanagustin/uds-takserver/issues/741)) ([bbf3ec7](https://github.com/du-jonathanagustin/uds-takserver/commit/bbf3ec74cfa80d78b2dadfe520b7935b8fc43c54))
* **ci:** align signed Core restore trials with the package CLI ([#962](https://github.com/du-jonathanagustin/uds-takserver/issues/962)) ([2e35d2a](https://github.com/du-jonathanagustin/uds-takserver/commit/2e35d2a589be2c80c34ee5bc9e4108946dfc5734))
* **ci:** classify encrypted identity input rejection ([#575](https://github.com/du-jonathanagustin/uds-takserver/issues/575)) ([291d6fd](https://github.com/du-jonathanagustin/uds-takserver/commit/291d6fdfc453d9e79596197f1d85198fa7b8bc99))
* **ci:** compare complete image inventories with authenticated releases ([#715](https://github.com/du-jonathanagustin/uds-takserver/issues/715)) ([b762a33](https://github.com/du-jonathanagustin/uds-takserver/commit/b762a339e9bb9af510f63a562ce220a74cca317c))
* **ci:** diagnose unclean staged backup completion ([a368243](https://github.com/du-jonathanagustin/uds-takserver/commit/a3682430788b75011ba8b6bcc6785a1a72c21697))
* **ci:** finish benchmark setup failures before artifact uploads ([#729](https://github.com/du-jonathanagustin/uds-takserver/issues/729)) ([3f2c42e](https://github.com/du-jonathanagustin/uds-takserver/commit/3f2c42e7252e28df9e2aeed890d10e5101b71c51))
* **ci:** finish startup setup failures without uploads ([#745](https://github.com/du-jonathanagustin/uds-takserver/issues/745)) ([0a2479e](https://github.com/du-jonathanagustin/uds-takserver/commit/0a2479e472cf138a1efbbd750e957b37725ea806))
* **ci:** give the contour experiment a distinct Java class name ([#968](https://github.com/du-jonathanagustin/uds-takserver/issues/968)) ([b319261](https://github.com/du-jonathanagustin/uds-takserver/commit/b31926168672cf6e1d30b8282aaa22dd439b2131))
* **ci:** handle submodule metadata in Lula ([#1024](https://github.com/du-jonathanagustin/uds-takserver/issues/1024)) ([8b364fe](https://github.com/du-jonathanagustin/uds-takserver/commit/8b364fee79f1d924565e87603499ebcb49b49934))
* **ci:** let the upgrade bootstrap select the Core 1.16.1 checkpoint for v1.9.0 ([#1081](https://github.com/du-jonathanagustin/uds-takserver/issues/1081)) ([84cd6fd](https://github.com/du-jonathanagustin/uds-takserver/commit/84cd6fd3e8c2954bf4fc7898c129a57fa13250d0))
* **ci:** move UDS Core to 1.16.1, whose gateway certificates have not expired ([#1077](https://github.com/du-jonathanagustin/uds-takserver/issues/1077)) ([a6ea78e](https://github.com/du-jonathanagustin/uds-takserver/commit/a6ea78ef1a7024a2ea30acb90d9cef665876b8dc)), closes [#1075](https://github.com/du-jonathanagustin/uds-takserver/issues/1075)
* **ci:** pin the CLI used for Core restore provider qualification ([#960](https://github.com/du-jonathanagustin/uds-takserver/issues/960)) ([8ce6142](https://github.com/du-jonathanagustin/uds-takserver/commit/8ce6142697edb1c32d40742fb34196ba4f272ca2))
* **ci:** point upgrade pull errors to the current attempt ([#747](https://github.com/du-jonathanagustin/uds-takserver/issues/747)) ([9007c4e](https://github.com/du-jonathanagustin/uds-takserver/commit/9007c4e7a7462d9471e8033c412a663315a6fb3a))
* **ci:** preserve baseline pull failures without republish advice ([#716](https://github.com/du-jonathanagustin/uds-takserver/issues/716)) ([e890dbe](https://github.com/du-jonathanagustin/uds-takserver/commit/e890dbec5db8a4782e03f748abbfe3bcaff6d1be))
* **ci:** provide retained diagnostic validator dependencies ([#579](https://github.com/du-jonathanagustin/uds-takserver/issues/579)) ([c115116](https://github.com/du-jonathanagustin/uds-takserver/commit/c115116e1e03952252a50b39225401db50914a0d))
* **ci:** read Maven Central through Google's mirror first in the image builds ([#1018](https://github.com/du-jonathanagustin/uds-takserver/issues/1018)) ([ccf0f65](https://github.com/du-jonathanagustin/uds-takserver/commit/ccf0f65589c9f97e110a6af1ee4228efc0e95c94))
* **ci:** recheck receipt run history after artifact download ([#651](https://github.com/du-jonathanagustin/uds-takserver/issues/651)) ([73b8e34](https://github.com/du-jonathanagustin/uds-takserver/commit/73b8e34ed8f2165609b986c2fed97969b7f7ef45))
* **ci:** reject changed archives during install receipt collection ([#742](https://github.com/du-jonathanagustin/uds-takserver/issues/742)) ([19ee469](https://github.com/du-jonathanagustin/uds-takserver/commit/19ee469d9feed28416b48a9bed890a1e8b913703))
* **ci:** remove package flags unsupported by Zarf 1.x ([#711](https://github.com/du-jonathanagustin/uds-takserver/issues/711)) ([9dd188e](https://github.com/du-jonathanagustin/uds-takserver/commit/9dd188edcff8258a24eeff909a7ab8def1f77238))
* **ci:** retain bounded identity application check failures ([743c76b](https://github.com/du-jonathanagustin/uds-takserver/commit/743c76b11281e71b9e17918101025be3b3cf9a0b))
* **ci:** retain failed identity diagnostic callsites ([#572](https://github.com/du-jonathanagustin/uds-takserver/issues/572)) ([88f08a2](https://github.com/du-jonathanagustin/uds-takserver/commit/88f08a2e733f7cac28dfadf1011aa1efd9480d4f))
* **ci:** retain redacted Velero diagnostic command errors ([#569](https://github.com/du-jonathanagustin/uds-takserver/issues/569)) ([40231d1](https://github.com/du-jonathanagustin/uds-takserver/commit/40231d1e174ac1f5d3a2130fe2d40236a5e69fc2))
* **ci:** retry transient GHCR blob errors ([#1023](https://github.com/du-jonathanagustin/uds-takserver/issues/1023)) ([25abd19](https://github.com/du-jonathanagustin/uds-takserver/commit/25abd19266a679e19b124411831de6a4b34d496b))
* **ci:** stage the release predicate directly ([#966](https://github.com/du-jonathanagustin/uds-takserver/issues/966)) ([f5d9d8d](https://github.com/du-jonathanagustin/uds-takserver/commit/f5d9d8d557bad9a4e29dd4803f5e0682b99b9782))
* **ci:** update dompurify and minimatch and keep a test certificate valid past its fixed date ([#1074](https://github.com/du-jonathanagustin/uds-takserver/issues/1074)) ([9e4d6c8](https://github.com/du-jonathanagustin/uds-takserver/commit/9e4d6c8854a899c45ecd41f8bbb23ef3db9ccea0))
* **ci:** use fork package cache and upstream upgrade baseline ([#945](https://github.com/du-jonathanagustin/uds-takserver/issues/945)) ([81e5b37](https://github.com/du-jonathanagustin/uds-takserver/commit/81e5b37b53191390aad0012725f645b66635bc4f))
* **ci:** validate candidate registry override sources ([#974](https://github.com/du-jonathanagustin/uds-takserver/issues/974)) ([5575b56](https://github.com/du-jonathanagustin/uds-takserver/commit/5575b561389732239fcc18a83a0748b5649e466c))
* **ci:** validate fork images through verified native candidates ([#696](https://github.com/du-jonathanagustin/uds-takserver/issues/696)) ([4116cde](https://github.com/du-jonathanagustin/uds-takserver/commit/4116cde3202c7927bc0dd126d8c2d07ad5b163be))
* **ci:** verify and retry UDS CLI downloads ([#952](https://github.com/du-jonathanagustin/uds-takserver/issues/952)) ([dd4d212](https://github.com/du-jonathanagustin/uds-takserver/commit/dd4d212159a35312bae6eb185bdc61649540a4bc))
* **ci:** verify fork image configs and preserve nested task authentication ([#912](https://github.com/du-jonathanagustin/uds-takserver/issues/912)) ([dce2bdd](https://github.com/du-jonathanagustin/uds-takserver/commit/dce2bdd86caafb1ab2e027813a728baa7854caa2))
* **ci:** verify Python wheel hashes ([#963](https://github.com/du-jonathanagustin/uds-takserver/issues/963)) ([9dba59f](https://github.com/du-jonathanagustin/uds-takserver/commit/9dba59f3a4c6f1064f1242542d5cc25a1fff8279))
* **ci:** wait for matching main image builds ([#1026](https://github.com/du-jonathanagustin/uds-takserver/issues/1026)) ([5ae30c4](https://github.com/du-jonathanagustin/uds-takserver/commit/5ae30c4135c33829ba951f7a9109c88a3c9be62c))
* **ci:** wait for release baseline provenance workflow ([#1031](https://github.com/du-jonathanagustin/uds-takserver/issues/1031)) ([e7ce491](https://github.com/du-jonathanagustin/uds-takserver/commit/e7ce49196f93edd1220ebb3060f719197a339a6f))
* **cloudtak:** keep bake arguments nonempty on Bash 3.2 ([#709](https://github.com/du-jonathanagustin/uds-takserver/issues/709)) ([490d3c2](https://github.com/du-jonathanagustin/uds-takserver/commit/490d3c2010004a63c3685f23dc0cf18d4293d8a3))
* **cloudtak:** raise five npm libraries that have published security fixes ([#1052](https://github.com/du-jonathanagustin/uds-takserver/issues/1052)) ([9194632](https://github.com/du-jonathanagustin/uds-takserver/commit/9194632e15847c002d82d3a4a27e59c05199d574))
* **cloudtak:** raise the node-forge override to 1.4.4 ([#1067](https://github.com/du-jonathanagustin/uds-takserver/issues/1067)) ([bdf9536](https://github.com/du-jonathanagustin/uds-takserver/commit/bdf95361a3967b94bde48af2ec582269939fa2e2))
* **cloudtak:** replace the merged trust file when the init container reruns ([#938](https://github.com/du-jonathanagustin/uds-takserver/issues/938)) ([ffd86e1](https://github.com/du-jonathanagustin/uds-takserver/commit/ffd86e115ab0084a4258fa6c389203008e79a9e1))
* create private Core signing identity file with supported API ([#615](https://github.com/du-jonathanagustin/uds-takserver/issues/615)) ([f6df6ec](https://github.com/du-jonathanagustin/uds-takserver/commit/f6df6ec2d92bbd3332293ea1b64fbc287bb65cf8))
* **demo:** add dark translucent backdrop to trailer opening title ([#795](https://github.com/du-jonathanagustin/uds-takserver/issues/795)) ([e911e8e](https://github.com/du-jonathanagustin/uds-takserver/commit/e911e8e19c4f2362752147edfc8f5b821160e91b))
* **demo:** align trailer captions with recorded evidence ([#762](https://github.com/du-jonathanagustin/uds-takserver/issues/762)) ([ded2ebc](https://github.com/du-jonathanagustin/uds-takserver/commit/ded2ebce86422c68050bd643979ad830ae865e84))
* **demo:** isolate publisher controls and retain scene review ([#690](https://github.com/du-jonathanagustin/uds-takserver/issues/690)) ([f626fa7](https://github.com/du-jonathanagustin/uds-takserver/commit/f626fa75e5b9ddf682446a03349daa3f9da5987d))
* **demo:** keep the Pepr build out of the deployment recording ([#991](https://github.com/du-jonathanagustin/uds-takserver/issues/991)) ([690a8e1](https://github.com/du-jonathanagustin/uds-takserver/commit/690a8e1e7685d7de19b70a0a0ba01262d29f15b9))
* **demo:** publish signed recordings without overwriting history ([#501](https://github.com/du-jonathanagustin/uds-takserver/issues/501)) ([cef6b8a](https://github.com/du-jonathanagustin/uds-takserver/commit/cef6b8a4610fd1bc52f1a1f933175016452a48c3))
* **demo:** render branded title card on frame 0 for inline video thumbnails ([#797](https://github.com/du-jonathanagustin/uds-takserver/issues/797)) ([2199962](https://github.com/du-jonathanagustin/uds-takserver/commit/2199962ce14c43f463e4789e006a7877c98420a3))
* **demo:** report safe static refusal stage in publication.py ([#780](https://github.com/du-jonathanagustin/uds-takserver/issues/780)) ([30e1cb7](https://github.com/du-jonathanagustin/uds-takserver/commit/30e1cb7193577f81f2168d5745303b04efa8a839))
* **deps:** move pyopenssl with cryptography 51 and group the two ([#1090](https://github.com/du-jonathanagustin/uds-takserver/issues/1090)) ([3fa4b37](https://github.com/du-jonathanagustin/uds-takserver/commit/3fa4b3769159cbdf6850354c459a751399bf29d8))
* **deps:** override minimatch to 11.0.8 ([#561](https://github.com/du-jonathanagustin/uds-takserver/issues/561)) ([4419dc1](https://github.com/du-jonathanagustin/uds-takserver/commit/4419dc1fab77d75b33b7d4731bc0a4c97860029c))
* **deps:** raise cross-spawn to 7.1.2 in the Pepr lockfiles ([#1058](https://github.com/du-jonathanagustin/uds-takserver/issues/1058)) ([f9c0930](https://github.com/du-jonathanagustin/uds-takserver/commit/f9c09305616659556f576847d397eed25db1a02d))
* **deps:** raise ws and node-forge in the viewer and Pepr lockfiles for published advisories ([#1066](https://github.com/du-jonathanagustin/uds-takserver/issues/1066)) ([0a648a6](https://github.com/du-jonathanagustin/uds-takserver/commit/0a648a698823b7c6a6f0cdf9c5cc0bd2d127b5c8))
* **deps:** respect dateutil runtime constraints ([#1029](https://github.com/du-jonathanagustin/uds-takserver/issues/1029)) ([ada3ca3](https://github.com/du-jonathanagustin/uds-takserver/commit/ada3ca36f24c0c95726841423b48ad9334b9699e))
* **deps:** update minimatch override to 11.0.9 ([#717](https://github.com/du-jonathanagustin/uds-takserver/issues/717)) ([787ed2f](https://github.com/du-jonathanagustin/uds-takserver/commit/787ed2fadf567e6db36b77f627da85807ee96416))
* **deps:** update NATS to 2.15.3 and test the packaged version ([#714](https://github.com/du-jonathanagustin/uds-takserver/issues/714)) ([8b48d1d](https://github.com/du-jonathanagustin/uds-takserver/commit/8b48d1dad4459bb6435dcfc0388656ed2c1b75ba))
* **deps:** update weekly dependency updates ([#902](https://github.com/du-jonathanagustin/uds-takserver/issues/902)) ([48fe3bc](https://github.com/du-jonathanagustin/uds-takserver/commit/48fe3bc7f84d8643290fab3f0e56595a8091f173))
* **docs:** update Astro for image endpoint security advisory ([#541](https://github.com/du-jonathanagustin/uds-takserver/issues/541)) ([a475725](https://github.com/du-jonathanagustin/uds-takserver/commit/a475725cadde54dcd5397a9aa943d2df43dbd5d9))
* enable guarded Lula comment analysis ([f34f772](https://github.com/du-jonathanagustin/uds-takserver/commit/f34f77228dbe7d8d25be1a59af90b61927af4f30))
* encode unsigned CRL integers, complete CoreDNS rollouts, and pin db-dump image ([#750](https://github.com/du-jonathanagustin/uds-takserver/issues/750)) ([cf4e269](https://github.com/du-jonathanagustin/uds-takserver/commit/cf4e269170418621f7b8af7fc88b946368674dbf))
* expose typed phase failures and limit staged-helper CI ([#529](https://github.com/du-jonathanagustin/uds-takserver/issues/529)) ([c67fc61](https://github.com/du-jonathanagustin/uds-takserver/commit/c67fc61200158a1c33a8b18dca0931da0d877525))
* **fedhub:** apply the transitive library floors to the hub build ([#1069](https://github.com/du-jonathanagustin/uds-takserver/issues/1069)) ([a8eceb2](https://github.com/du-jonathanagustin/uds-takserver/commit/a8eceb23b0514957362a3a4785139b6f047c7c2f))
* **fedhub:** build the Federation Hub with the same raised library versions ([#1055](https://github.com/du-jonathanagustin/uds-takserver/issues/1055)) ([9859e58](https://github.com/du-jonathanagustin/uds-takserver/commit/9859e5887f98a5d161e884e7a859aa0799c7bc21))
* **health:** report the expiry of the certificates the connectors serve ([#1070](https://github.com/du-jonathanagustin/uds-takserver/issues/1070)) ([6dbceea](https://github.com/du-jonathanagustin/uds-takserver/commit/6dbceea1ecdfba07ea3ddcd24c4aa7cd201f8e21))
* **image:** give three mission routes the paths their handlers were written for ([#1016](https://github.com/du-jonathanagustin/uds-takserver/issues/1016)) ([4c07574](https://github.com/du-jonathanagustin/uds-takserver/commit/4c075741dd016ab6d1bf256f8e141bf31b36f75e))
* **image:** make OS patching visible to scanners, and fail when it is not ([#1053](https://github.com/du-jonathanagustin/uds-takserver/issues/1053)) ([37e1ec4](https://github.com/du-jonathanagustin/uds-takserver/commit/37e1ec4b70dea902ece89324b53322453e6a2f63))
* **image:** raise Netty to 4.1.137 and Logback to 1.5.34, with the source changes they need ([#1057](https://github.com/du-jonathanagustin/uds-takserver/issues/1057)) ([30f8297](https://github.com/du-jonathanagustin/uds-takserver/commit/30f8297b6847343c1579e87b928c7865f9d30759))
* **image:** raise seven more libraries that have published security fixes ([#1062](https://github.com/du-jonathanagustin/uds-takserver/issues/1062)) ([69bcf27](https://github.com/du-jonathanagustin/uds-takserver/commit/69bcf27fa44ef7e21bd56e4d13346cb74371e013))
* **image:** raise twelve library versions that have published security fixes ([#1050](https://github.com/du-jonathanagustin/uds-takserver/issues/1050)) ([e013921](https://github.com/du-jonathanagustin/uds-takserver/commit/e013921e49485c0fea15831e20635cd11b4b42e4))
* journal PostgreSQL upgrades and recover interrupted preparation ([#707](https://github.com/du-jonathanagustin/uds-takserver/issues/707)) ([753bd3e](https://github.com/du-jonathanagustin/uds-takserver/commit/753bd3eba709710aaeae4bc22085ac055e2f0d2f))
* keep preview links on the docs home page ([#524](https://github.com/du-jonathanagustin/uds-takserver/issues/524)) ([7268d25](https://github.com/du-jonathanagustin/uds-takserver/commit/7268d2534288c968fcb59697419feb975e87dae2))
* keep TAK API readiness across daily log rotation ([#776](https://github.com/du-jonathanagustin/uds-takserver/issues/776)) ([83c1262](https://github.com/du-jonathanagustin/uds-takserver/commit/83c1262b9059de6fa512f357eff87d16f9adf93d))
* make registry, caption and TLS fixture contracts explicit ([#704](https://github.com/du-jonathanagustin/uds-takserver/issues/704)) ([41ccc6c](https://github.com/du-jonathanagustin/uds-takserver/commit/41ccc6c7b6e3f759a0c9ca9a173c937028470dbb))
* match the pinned Istio waypoint Gateway owner reference ([#582](https://github.com/du-jonathanagustin/uds-takserver/issues/582)) ([791ee51](https://github.com/du-jonathanagustin/uds-takserver/commit/791ee517133087146616db28e612aa1853385461))
* **pepr:** exclude Ignite ports from pod ephemeral port range ([#809](https://github.com/du-jonathanagustin/uds-takserver/issues/809)) ([8868045](https://github.com/du-jonathanagustin/uds-takserver/commit/8868045c7d1851e924c3b01d6dfc7fc0e1b95a19))
* **pepr:** seed onMessaging test cert relative to live wall clock ([#890](https://github.com/du-jonathanagustin/uds-takserver/issues/890)) ([34fb8b2](https://github.com/du-jonathanagustin/uds-takserver/commit/34fb8b243636d5b2a30e81d0c5eaa6772d811746))
* preserve Core CRD schema during fresh Velero chart installation ([#620](https://github.com/du-jonathanagustin/uds-takserver/issues/620)) ([910563c](https://github.com/du-jonathanagustin/uds-takserver/commit/910563cfc367436c6593a136841ec9602a5b7488))
* preserve identities and chart values during package upgrades ([a060478](https://github.com/du-jonathanagustin/uds-takserver/commit/a0604781dd408b50be6a8cdfcb1cf6bae0298982))
* preserve load tester output after timeout ([#722](https://github.com/du-jonathanagustin/uds-takserver/issues/722)) ([394165e](https://github.com/du-jonathanagustin/uds-takserver/commit/394165e54d66793e0e0ae347cddd4ea74d7be60f))
* preserve package keys across Bash versions and hash failures ([#628](https://github.com/du-jonathanagustin/uds-takserver/issues/628)) ([fa5236a](https://github.com/du-jonathanagustin/uds-takserver/commit/fa5236a6f40dea927f52a5cc619a23ab7213777d))
* preserve protocol probe results across kubectl exec ([#528](https://github.com/du-jonathanagustin/uds-takserver/issues/528)) ([379bb8f](https://github.com/du-jonathanagustin/uds-takserver/commit/379bb8f701902ab34a471c660d3a3f501ced59a6))
* preserve upgrade diagnostics on macOS ([#943](https://github.com/du-jonathanagustin/uds-takserver/issues/943)) ([526cbfc](https://github.com/du-jonathanagustin/uds-takserver/commit/526cbfc263980720f3b60d3ddfdb9d63ee4862ff))
* reconcile baseline Core CRD metadata through its signed package ([#618](https://github.com/du-jonathanagustin/uds-takserver/issues/618)) ([7768eb6](https://github.com/du-jonathanagustin/uds-takserver/commit/7768eb65b665e9f02997110b8ef3a274b4865c94))
* reconcile persisted CloudTAK connection settings and credentials ([#705](https://github.com/du-jonathanagustin/uds-takserver/issues/705)) ([c3e6acf](https://github.com/du-jonathanagustin/uds-takserver/commit/c3e6acfd24d232ea39e9ed931c81b032101adc96))
* reconcile Velero package labels and config on handoff ([#775](https://github.com/du-jonathanagustin/uds-takserver/issues/775)) ([46ecc1b](https://github.com/du-jonathanagustin/uds-takserver/commit/46ecc1bca01b5493fce8660269398a35867dc4d7))
* refresh extracted admin certificates after reinstall ([#614](https://github.com/du-jonathanagustin/uds-takserver/issues/614)) ([1484964](https://github.com/du-jonathanagustin/uds-takserver/commit/1484964bb3e2dfe53d4de45d614e17bd51baf0e9))
* release scoped Velero fields during candidate handoff ([#773](https://github.com/du-jonathanagustin/uds-takserver/issues/773)) ([93a4988](https://github.com/du-jonathanagustin/uds-takserver/commit/93a4988bc9c6e505444cf457e6678b7698f7cc6c))
* **release:** verify package provenance from OCI ([#693](https://github.com/du-jonathanagustin/uds-takserver/issues/693)) ([1c2d2a5](https://github.com/du-jonathanagustin/uds-takserver/commit/1c2d2a57e4766ba862c0e4e104845929b8f37402))
* remove owned CoreDNS rewrites when disabled ([#708](https://github.com/du-jonathanagustin/uds-takserver/issues/708)) ([ca0a9f8](https://github.com/du-jonathanagustin/uds-takserver/commit/ca0a9f8b66da2e274202debb0fc06b9fc953b001))
* renew invalid web certificates and reload the TAK API ([#706](https://github.com/du-jonathanagustin/uds-takserver/issues/706)) ([335fade](https://github.com/du-jonathanagustin/uds-takserver/commit/335fade42943e328769c61d1aef2fc4b481e0abe))
* retain actionable identity trial failure evidence ([#523](https://github.com/du-jonathanagustin/uds-takserver/issues/523)) ([6d308ca](https://github.com/du-jonathanagustin/uds-takserver/commit/6d308cac71f6aa84ce1d974d240792be3b686e3a))
* retain encrypted application cleanup consumer evidence ([#584](https://github.com/du-jonathanagustin/uds-takserver/issues/584)) ([e2ebbb6](https://github.com/du-jonathanagustin/uds-takserver/commit/e2ebbb6ed3dafb427d236c80d4e0c892cfd443df))
* retain server revisions in identity policy evidence ([#531](https://github.com/du-jonathanagustin/uds-takserver/issues/531)) ([b00364b](https://github.com/du-jonathanagustin/uds-takserver/commit/b00364bb24e8b9a50a82005aab19d4d48f277590))
* retire the retained database setup hook during fresh-strict cleanup ([#587](https://github.com/du-jonathanagustin/uds-takserver/issues/587)) ([41aa17d](https://github.com/du-jonathanagustin/uds-takserver/commit/41aa17dc2325b393ffa65697e12643fa149b6c39))
* scope QUIC test sockets to their resolved peer ([#699](https://github.com/du-jonathanagustin/uds-takserver/issues/699)) ([41b76f1](https://github.com/du-jonathanagustin/uds-takserver/commit/41b76f1a0b290224ff029edbb2e8590d0ba4c4a4))
* scope retained PVC checks to their application namespace ([#527](https://github.com/du-jonathanagustin/uds-takserver/issues/527)) ([f3f0169](https://github.com/du-jonathanagustin/uds-takserver/commit/f3f0169ef78cd67b3e4249097c6158610134159d))
* **sdk:** preserve default database read-only requests ([#508](https://github.com/du-jonathanagustin/uds-takserver/issues/508)) ([9a10729](https://github.com/du-jonathanagustin/uds-takserver/commit/9a10729fa96a3bbe9de8e920d0519fd4d5160ee0))
* **startup:** start the API after messaging ([#1056](https://github.com/du-jonathanagustin/uds-takserver/issues/1056)) ([0727712](https://github.com/du-jonathanagustin/uds-takserver/commit/0727712bda714e08c1a6c84441baba00e898a03e))
* **takclient:** publish credentials for long resource names ([#698](https://github.com/du-jonathanagustin/uds-takserver/issues/698)) ([5d5fae2](https://github.com/du-jonathanagustin/uds-takserver/commit/5d5fae20adab6822d90c8cd835cadea299270b80))
* **takserver:** name the streaming gateway in its certificate ([#972](https://github.com/du-jonathanagustin/uds-takserver/issues/972)) ([583eb59](https://github.com/du-jonathanagustin/uds-takserver/commit/583eb5995c2032866b7194a5ecf9495ae1b14b8a))
* **takx:** add Google Maven Central mirror fallback for ui-java and mission-package hosted runs ([#846](https://github.com/du-jonathanagustin/uds-takserver/issues/846)) ([421dab8](https://github.com/du-jonathanagustin/uds-takserver/commit/421dab8f17c18743b13c3d94a8cd546102ad411f))
* **takx:** avoid heap pins when uploading shader sources ([130f2ca](https://github.com/du-jonathanagustin/uds-takserver/commit/130f2ca60dd0febb86c4769441020223a85671ab))
* **takx:** collect notices from fresh Cesium producers ([c78e734](https://github.com/du-jonathanagustin/uds-takserver/commit/c78e73448277d731f88dceb4bfd8148f50bb05eb))
* **takx:** consume fresh native dependency proofs ([ff09728](https://github.com/du-jonathanagustin/uds-takserver/commit/ff097282b5e10fa45d27050a4bf4a52e85ad282e))
* **takx:** fetch pinned libxml2 from its raw Git endpoint ([03ece83](https://github.com/du-jonathanagustin/uds-takserver/commit/03ece83b26e041ff4be7c411d8e558ee417e9e13))
* **takx:** package official Kernel runtime resources ([#504](https://github.com/du-jonathanagustin/uds-takserver/issues/504)) ([23ac099](https://github.com/du-jonathanagustin/uds-takserver/commit/23ac099983930857769bee0066b3ea6a951fee38))
* **takx:** preserve GDAL JNI exceptions and support KML ([3a36d6e](https://github.com/du-jonathanagustin/uds-takserver/commit/3a36d6e45bacba76673dd7d1e787eb05cd638648))
* **takx:** preserve source-aware Cesium port patch lines ([446cea7](https://github.com/du-jonathanagustin/uds-takserver/commit/446cea7ac70933d51e49a83724ae3ae0f059a63e))
* **takx:** re-record the ci client locks; keep the computed lock as an artifact ([#1084](https://github.com/du-jonathanagustin/uds-takserver/issues/1084)) ([1f7b342](https://github.com/du-jonathanagustin/uds-takserver/commit/1f7b3426262b8822300fe33e683a7fef5f9c7732))
* **takx:** restart the TakClient operator watcher on resume when a client is not Issued ([#1078](https://github.com/du-jonathanagustin/uds-takserver/issues/1078)) ([6a0bf36](https://github.com/du-jonathanagustin/uds-takserver/commit/6a0bf3645d34913992eed6dc8e21604c86a9385c))
* **takx:** retry Maven Central downloads in hosted qualification jobs ([#832](https://github.com/du-jonathanagustin/uds-takserver/issues/832)) ([5e552fa](https://github.com/du-jonathanagustin/uds-takserver/commit/5e552fa39d45ad2727cdc23be2780cf7b5144560))
* **takx:** validate mission packages before import ([#507](https://github.com/du-jonathanagustin/uds-takserver/issues/507)) ([c80744a](https://github.com/du-jonathanagustin/uds-takserver/commit/c80744a3dda94a957194051acecca6a23b7a374c))
* **takx:** verify fresh Cesium provider ancestry ([c66ccd6](https://github.com/du-jonathanagustin/uds-takserver/commit/c66ccd6937515acc573dcc502675d407638fb985))
* **takx:** verify fresh CommonCommo proofs for CoT controls ([#576](https://github.com/du-jonathanagustin/uds-takserver/issues/576)) ([9b6a75f](https://github.com/du-jonathanagustin/uds-takserver/commit/9b6a75fe554f9dbcb9de8b31e60abe42b7429311))
* tolerate disappearing GEOS build directories during monitoring ([#737](https://github.com/du-jonathanagustin/uds-takserver/issues/737)) ([2431356](https://github.com/du-jonathanagustin/uds-takserver/commit/24313568dd700d23963fcb52264a2eb49f582d1c))
* use documented Zarf variables in staged identity trials ([#521](https://github.com/du-jonathanagustin/uds-takserver/issues/521)) ([2e4153d](https://github.com/du-jonathanagustin/uds-takserver/commit/2e4153d073f096db1ba3d132854e4c38062ae9e3))
* validate identity policy ports before disjoint filtering ([#530](https://github.com/du-jonathanagustin/uds-takserver/issues/530)) ([d098922](https://github.com/du-jonathanagustin/uds-takserver/commit/d09892280316b1c90c6f045e439b17a13aed740d))
* validate staged workload identity migrations through Zarf ([6e6871c](https://github.com/du-jonathanagustin/uds-takserver/commit/6e6871c6857c0c91553fc0136f9e6c6d2ba9b485))
* verify regenerated controller resources during restore ([#597](https://github.com/du-jonathanagustin/uds-takserver/issues/597)) ([b897c6f](https://github.com/du-jonathanagustin/uds-takserver/commit/b897c6ff4c61db4e6870ec35b12d244192dc5145))


### Miscellaneous

* **deps:** bump pinned UDS CLI from 0.41.0 to 0.42.0 (Zarf 1.0.1) ([#820](https://github.com/du-jonathanagustin/uds-takserver/issues/820)) ([fe6d8e8](https://github.com/du-jonathanagustin/uds-takserver/commit/fe6d8e8b006fbb01dd55b596caf32a74c27b8b2c))
* **deps:** replace dependency actions/attest-build-provenance with actions/attest ([#901](https://github.com/du-jonathanagustin/uds-takserver/issues/901)) ([4085b2b](https://github.com/du-jonathanagustin/uds-takserver/commit/4085b2b2b69fc8bc8049ae142a874b3eb2859561))
* **deps:** update org.junit.jupiter:junit-jupiter to v6 ([#1021](https://github.com/du-jonathanagustin/uds-takserver/issues/1021)) ([5cd7f68](https://github.com/du-jonathanagustin/uds-takserver/commit/5cd7f68f0e98a7cb5262d337b6d2067bd7caa8a3))
* **deps:** update protobuf to v7 ([#1027](https://github.com/du-jonathanagustin/uds-takserver/issues/1027)) ([ff4ac33](https://github.com/du-jonathanagustin/uds-takserver/commit/ff4ac33508fbbf67536dad19871d208a3e57a68b))
* **main:** release 0.13.0 ([#462](https://github.com/du-jonathanagustin/uds-takserver/issues/462)) ([8a4566a](https://github.com/du-jonathanagustin/uds-takserver/commit/8a4566ab242da1d87e131381635bf1a4fb37cb8e))
* **main:** release 0.14.0 ([3b850e1](https://github.com/du-jonathanagustin/uds-takserver/commit/3b850e187f1afcc7686ffa124d2cdcde67fa0090))
* **main:** release 0.14.1 ([8ea3877](https://github.com/du-jonathanagustin/uds-takserver/commit/8ea38776d0c115fa73ca054a046a54587850c621))
* **main:** release 0.14.2 ([#502](https://github.com/du-jonathanagustin/uds-takserver/issues/502)) ([346d3b1](https://github.com/du-jonathanagustin/uds-takserver/commit/346d3b14c37fe51c08a2ce1ec508894884e0b549))
* **main:** release 0.14.3 ([#513](https://github.com/du-jonathanagustin/uds-takserver/issues/513)) ([2aa2c15](https://github.com/du-jonathanagustin/uds-takserver/commit/2aa2c155d5ebf2a2f71ff2169455b5db374dbc87))
* **main:** release 0.15.0 ([efe89b8](https://github.com/du-jonathanagustin/uds-takserver/commit/efe89b8808abbc79797e481ff791c6859d1e6599))
* **main:** release 0.16.0 ([263b1a8](https://github.com/du-jonathanagustin/uds-takserver/commit/263b1a87f8330756e14e394e5248264fad61d52d))
* **main:** release 0.16.1 ([049f796](https://github.com/du-jonathanagustin/uds-takserver/commit/049f79687dfc02627b7496abac826650c38f160d))
* **main:** release 0.16.2 ([#571](https://github.com/du-jonathanagustin/uds-takserver/issues/571)) ([100e3c1](https://github.com/du-jonathanagustin/uds-takserver/commit/100e3c16eb2841c553d1d07cebf302240dcee6f6))
* **main:** release 0.16.3 ([#577](https://github.com/du-jonathanagustin/uds-takserver/issues/577)) ([fe7e478](https://github.com/du-jonathanagustin/uds-takserver/commit/fe7e478bbe24c3844d56fcf6dce3ef6a8f62fe13))
* **main:** release 0.16.4 ([#581](https://github.com/du-jonathanagustin/uds-takserver/issues/581)) ([5e4bb9c](https://github.com/du-jonathanagustin/uds-takserver/commit/5e4bb9c48ff0d18a607c4f3b6496048d18c9a93d))
* **main:** release 0.16.5 ([#583](https://github.com/du-jonathanagustin/uds-takserver/issues/583)) ([5f5961a](https://github.com/du-jonathanagustin/uds-takserver/commit/5f5961a7c9dd9b349b2da7c5bbfedca24dd62d75))
* **main:** release 0.16.6 ([#585](https://github.com/du-jonathanagustin/uds-takserver/issues/585)) ([6aa4418](https://github.com/du-jonathanagustin/uds-takserver/commit/6aa4418c8e76caf1429a139c80ee20ad3fa590df))
* **main:** release 0.16.7 ([#588](https://github.com/du-jonathanagustin/uds-takserver/issues/588)) ([e2da147](https://github.com/du-jonathanagustin/uds-takserver/commit/e2da14735d31a4f45098777af319c729960fe467))
* **main:** release 0.17.0 ([#609](https://github.com/du-jonathanagustin/uds-takserver/issues/609)) ([ea22fc4](https://github.com/du-jonathanagustin/uds-takserver/commit/ea22fc4a110c92c8b95be5e9262e1f63f9f42bdc))
* **main:** release 0.18.0 ([#689](https://github.com/du-jonathanagustin/uds-takserver/issues/689)) ([fa1f45c](https://github.com/du-jonathanagustin/uds-takserver/commit/fa1f45c4241caadb8b8b3f18f55ce46265268340))
* **main:** release 0.18.1 ([#730](https://github.com/du-jonathanagustin/uds-takserver/issues/730)) ([b079da6](https://github.com/du-jonathanagustin/uds-takserver/commit/b079da6a39edf68b867291344447abc80e4e0e85))
* **main:** release 0.18.2 ([#739](https://github.com/du-jonathanagustin/uds-takserver/issues/739)) ([5cae6ea](https://github.com/du-jonathanagustin/uds-takserver/commit/5cae6ea13bb88a4c34ecef3677a48447eeb9cf62))
* **main:** release 0.19.0 ([#746](https://github.com/du-jonathanagustin/uds-takserver/issues/746)) ([6d0dea0](https://github.com/du-jonathanagustin/uds-takserver/commit/6d0dea0580e13765cdb885d81c7fc0b639c80713))
* **main:** release 0.20.0 ([#759](https://github.com/du-jonathanagustin/uds-takserver/issues/759)) ([1cf4a53](https://github.com/du-jonathanagustin/uds-takserver/commit/1cf4a5364012354b72c554a5faa8c38984f67370))
* **main:** release 1.0.0 ([#760](https://github.com/du-jonathanagustin/uds-takserver/issues/760)) ([6ff70c8](https://github.com/du-jonathanagustin/uds-takserver/commit/6ff70c8d7bf094522c658c76e329429e04ffe382))
* **main:** release 1.1.0 ([#763](https://github.com/du-jonathanagustin/uds-takserver/issues/763)) ([cd420b9](https://github.com/du-jonathanagustin/uds-takserver/commit/cd420b958cd7cc1730f66365fcd732149d2e59c9))
* **main:** release 1.10.0 ([#1082](https://github.com/du-jonathanagustin/uds-takserver/issues/1082)) ([0686889](https://github.com/du-jonathanagustin/uds-takserver/commit/0686889cdc929625006a5c9b11a90af5ed39044d))
* **main:** release 1.2.0 ([#769](https://github.com/du-jonathanagustin/uds-takserver/issues/769)) ([753d51f](https://github.com/du-jonathanagustin/uds-takserver/commit/753d51fe797639d6ed22bf9f2a29bfb5f7eda40a))
* **main:** release 1.2.1 ([#774](https://github.com/du-jonathanagustin/uds-takserver/issues/774)) ([9f2aebe](https://github.com/du-jonathanagustin/uds-takserver/commit/9f2aebe4f5c4902d0b7548f91b2b392aa905ab35))
* **main:** release 1.2.2 ([#777](https://github.com/du-jonathanagustin/uds-takserver/issues/777)) ([eb19ef1](https://github.com/du-jonathanagustin/uds-takserver/commit/eb19ef18641ad13a9ffd34e7a4f1f388b8bab124))
* **main:** release 1.2.3 ([#781](https://github.com/du-jonathanagustin/uds-takserver/issues/781)) ([9460db7](https://github.com/du-jonathanagustin/uds-takserver/commit/9460db70a2d405a249bec15472d38ee2e0f1ff6e))
* **main:** release 1.3.0 ([#787](https://github.com/du-jonathanagustin/uds-takserver/issues/787)) ([877e3c0](https://github.com/du-jonathanagustin/uds-takserver/commit/877e3c02e240b39a7ef65eade66f03c8eed5bd60))
* **main:** release 1.4.0 ([#883](https://github.com/du-jonathanagustin/uds-takserver/issues/883)) ([dacfa8a](https://github.com/du-jonathanagustin/uds-takserver/commit/dacfa8a70dadc02887f67f1a7e364fff4180ab38))
* **main:** release 1.4.1 ([#941](https://github.com/du-jonathanagustin/uds-takserver/issues/941)) ([c1843ba](https://github.com/du-jonathanagustin/uds-takserver/commit/c1843ba4d0ed5b3767d5defa50d249714de93583))
* **main:** release 1.4.2 ([#946](https://github.com/du-jonathanagustin/uds-takserver/issues/946)) ([6154926](https://github.com/du-jonathanagustin/uds-takserver/commit/6154926b32232d2db22ccce1f0d2c341b0a69b0e))
* **main:** release 1.4.3 ([#954](https://github.com/du-jonathanagustin/uds-takserver/issues/954)) ([2841f2c](https://github.com/du-jonathanagustin/uds-takserver/commit/2841f2c7b5b5181cb928725bc1404526229d2b15))
* **main:** release 1.4.4 ([#957](https://github.com/du-jonathanagustin/uds-takserver/issues/957)) ([57930f9](https://github.com/du-jonathanagustin/uds-takserver/commit/57930f91d68b09bc30ff51d63fa8c11b061c79d2))
* **main:** release 1.4.5 ([#958](https://github.com/du-jonathanagustin/uds-takserver/issues/958)) ([3901212](https://github.com/du-jonathanagustin/uds-takserver/commit/3901212ae0f618c75d85536fe4cf9c902a92dd6e))
* **main:** release 1.4.6 ([#961](https://github.com/du-jonathanagustin/uds-takserver/issues/961)) ([a8f1a05](https://github.com/du-jonathanagustin/uds-takserver/commit/a8f1a056b24c0f46b7bf1e8dda2f8a99080af19e))
* **main:** release 1.4.7 ([#993](https://github.com/du-jonathanagustin/uds-takserver/issues/993)) ([6747c69](https://github.com/du-jonathanagustin/uds-takserver/commit/6747c697bef1c22218b408214f7a0dd88696bf69))
* **main:** release 1.5.0 ([#996](https://github.com/du-jonathanagustin/uds-takserver/issues/996)) ([2aa3f7e](https://github.com/du-jonathanagustin/uds-takserver/commit/2aa3f7efda1f9d6ddd5cfae6e80a057dff4334b4))
* **main:** release 1.6.0 ([#1003](https://github.com/du-jonathanagustin/uds-takserver/issues/1003)) ([1c8469d](https://github.com/du-jonathanagustin/uds-takserver/commit/1c8469dac59d0880f42f651477ed9ae606acde59))
* **main:** release 1.7.0 ([#1006](https://github.com/du-jonathanagustin/uds-takserver/issues/1006)) ([c0dfc14](https://github.com/du-jonathanagustin/uds-takserver/commit/c0dfc14b481585262175c4bf3eb2b1fb7b16d203))
* **main:** release 1.8.0 ([#1032](https://github.com/du-jonathanagustin/uds-takserver/issues/1032)) ([7625091](https://github.com/du-jonathanagustin/uds-takserver/commit/7625091533f5cca15c5eef708cf5777cf3b65091))
* **main:** release 1.8.1 ([#1040](https://github.com/du-jonathanagustin/uds-takserver/issues/1040)) ([e65974f](https://github.com/du-jonathanagustin/uds-takserver/commit/e65974f2a34a3a6dc70e90d12c79e60e065090ab))
* **main:** release 1.9.0 ([#1051](https://github.com/du-jonathanagustin/uds-takserver/issues/1051)) ([cec75d4](https://github.com/du-jonathanagustin/uds-takserver/commit/cec75d450ef59d30a510f1ba48c77ba60aced778))
* record temporary dependency review ([#724](https://github.com/du-jonathanagustin/uds-takserver/issues/724)) ([094e38a](https://github.com/du-jonathanagustin/uds-takserver/commit/094e38a261b9e35c06e47ca2acedf1531c301868))
* remove withdrawn GHSA-fc5q-39xc-vjpf exceptions ([#748](https://github.com/du-jonathanagustin/uds-takserver/issues/748)) ([e717375](https://github.com/du-jonathanagustin/uds-takserver/commit/e7173756e55377b3abe46f7a42df63e5187e2df7))

## [1.10.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.9.0...v1.10.0) (2026-12-08)


### Features

* **cloudtak:** add an optional Garage file store ([#990](https://github.com/jonathanagustin/uds-takserver/issues/990)) ([42a451e](https://github.com/jonathanagustin/uds-takserver/commit/42a451e80dd00e9b8f61dc0c08f102976d9be474))


### Bug Fixes

* **ci:** let the upgrade bootstrap select the Core 1.16.1 checkpoint for v1.9.0 ([#1081](https://github.com/jonathanagustin/uds-takserver/issues/1081)) ([84cd6fd](https://github.com/jonathanagustin/uds-takserver/commit/84cd6fd3e8c2954bf4fc7898c129a57fa13250d0))
* **deps:** move pyopenssl with cryptography 51 and group the two ([#1090](https://github.com/jonathanagustin/uds-takserver/issues/1090)) ([3fa4b37](https://github.com/jonathanagustin/uds-takserver/commit/3fa4b3769159cbdf6850354c459a751399bf29d8))
* **takx:** re-record the ci client locks; keep the computed lock as an artifact ([#1084](https://github.com/jonathanagustin/uds-takserver/issues/1084)) ([1f7b342](https://github.com/jonathanagustin/uds-takserver/commit/1f7b3426262b8822300fe33e683a7fef5f9c7732))

## [1.9.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.8.1...v1.9.0) (2026-12-06)


### Features

* **fedhub:** package the Federation Hub chart and image with Zarf ([#1043](https://github.com/jonathanagustin/uds-takserver/issues/1043)) ([58d382f](https://github.com/jonathanagustin/uds-takserver/commit/58d382f70e5ca43507de8bd96a4d961019fc34c6))
* **gateway:** publish the API on the streaming host's 8443 as a tested option ([#1047](https://github.com/jonathanagustin/uds-takserver/issues/1047)) ([1b63b6f](https://github.com/jonathanagustin/uds-takserver/commit/1b63b6f6ed49545d490f59974818e238cb6e1a7d))
* **image:** run five of the six TAK images on a base with no shell or package manager ([#1059](https://github.com/jonathanagustin/uds-takserver/issues/1059)) ([be9db99](https://github.com/jonathanagustin/uds-takserver/commit/be9db99872d39444177a0c62cc96020661216245))
* **takx:** add the opt-in desktop prototype ([#978](https://github.com/jonathanagustin/uds-takserver/issues/978)) ([8864fb5](https://github.com/jonathanagustin/uds-takserver/commit/8864fb500d08f98d473fe3d6652c5c8c84ea20f9))
* **vr:** add a browser VR view of TAK Server ([#1048](https://github.com/jonathanagustin/uds-takserver/issues/1048)) ([1b3d699](https://github.com/jonathanagustin/uds-takserver/commit/1b3d6990be2f2a1bfafdaed251bd05ff94a74a22))


### Bug Fixes

* **atak:** pin the certificate the streaming port serves ([#1060](https://github.com/jonathanagustin/uds-takserver/issues/1060)) ([c543c9a](https://github.com/jonathanagustin/uds-takserver/commit/c543c9a65fc145dc8dc90aaaca3a348427a382f3))
* **ci:** move UDS Core to 1.16.1, whose gateway certificates have not expired ([#1077](https://github.com/jonathanagustin/uds-takserver/issues/1077)) ([a6ea78e](https://github.com/jonathanagustin/uds-takserver/commit/a6ea78ef1a7024a2ea30acb90d9cef665876b8dc)), closes [#1075](https://github.com/jonathanagustin/uds-takserver/issues/1075)
* **ci:** update dompurify and minimatch and keep a test certificate valid past its fixed date ([#1074](https://github.com/jonathanagustin/uds-takserver/issues/1074)) ([9e4d6c8](https://github.com/jonathanagustin/uds-takserver/commit/9e4d6c8854a899c45ecd41f8bbb23ef3db9ccea0))
* **ci:** use fork package cache and upstream upgrade baseline ([#945](https://github.com/jonathanagustin/uds-takserver/issues/945)) ([81e5b37](https://github.com/jonathanagustin/uds-takserver/commit/81e5b37b53191390aad0012725f645b66635bc4f))
* **ci:** wait for matching main image builds ([#1026](https://github.com/jonathanagustin/uds-takserver/issues/1026)) ([5ae30c4](https://github.com/jonathanagustin/uds-takserver/commit/5ae30c4135c33829ba951f7a9109c88a3c9be62c))
* **cloudtak:** raise five npm libraries that have published security fixes ([#1052](https://github.com/jonathanagustin/uds-takserver/issues/1052)) ([9194632](https://github.com/jonathanagustin/uds-takserver/commit/9194632e15847c002d82d3a4a27e59c05199d574))
* **cloudtak:** raise the node-forge override to 1.4.4 ([#1067](https://github.com/jonathanagustin/uds-takserver/issues/1067)) ([bdf9536](https://github.com/jonathanagustin/uds-takserver/commit/bdf95361a3967b94bde48af2ec582269939fa2e2))
* **deps:** raise cross-spawn to 7.1.2 in the Pepr lockfiles ([#1058](https://github.com/jonathanagustin/uds-takserver/issues/1058)) ([f9c0930](https://github.com/jonathanagustin/uds-takserver/commit/f9c09305616659556f576847d397eed25db1a02d))
* **deps:** raise ws and node-forge in the viewer and Pepr lockfiles for published advisories ([#1066](https://github.com/jonathanagustin/uds-takserver/issues/1066)) ([0a648a6](https://github.com/jonathanagustin/uds-takserver/commit/0a648a698823b7c6a6f0cdf9c5cc0bd2d127b5c8))
* **fedhub:** apply the transitive library floors to the hub build ([#1069](https://github.com/jonathanagustin/uds-takserver/issues/1069)) ([a8eceb2](https://github.com/jonathanagustin/uds-takserver/commit/a8eceb23b0514957362a3a4785139b6f047c7c2f))
* **fedhub:** build the Federation Hub with the same raised library versions ([#1055](https://github.com/jonathanagustin/uds-takserver/issues/1055)) ([9859e58](https://github.com/jonathanagustin/uds-takserver/commit/9859e5887f98a5d161e884e7a859aa0799c7bc21))
* **health:** report the expiry of the certificates the connectors serve ([#1070](https://github.com/jonathanagustin/uds-takserver/issues/1070)) ([6dbceea](https://github.com/jonathanagustin/uds-takserver/commit/6dbceea1ecdfba07ea3ddcd24c4aa7cd201f8e21))
* **image:** make OS patching visible to scanners, and fail when it is not ([#1053](https://github.com/jonathanagustin/uds-takserver/issues/1053)) ([37e1ec4](https://github.com/jonathanagustin/uds-takserver/commit/37e1ec4b70dea902ece89324b53322453e6a2f63))
* **image:** raise Netty to 4.1.137 and Logback to 1.5.34, with the source changes they need ([#1057](https://github.com/jonathanagustin/uds-takserver/issues/1057)) ([30f8297](https://github.com/jonathanagustin/uds-takserver/commit/30f8297b6847343c1579e87b928c7865f9d30759))
* **image:** raise seven more libraries that have published security fixes ([#1062](https://github.com/jonathanagustin/uds-takserver/issues/1062)) ([69bcf27](https://github.com/jonathanagustin/uds-takserver/commit/69bcf27fa44ef7e21bd56e4d13346cb74371e013))
* **image:** raise twelve library versions that have published security fixes ([#1050](https://github.com/jonathanagustin/uds-takserver/issues/1050)) ([e013921](https://github.com/jonathanagustin/uds-takserver/commit/e013921e49485c0fea15831e20635cd11b4b42e4))
* **startup:** start the API after messaging ([#1056](https://github.com/jonathanagustin/uds-takserver/issues/1056)) ([0727712](https://github.com/jonathanagustin/uds-takserver/commit/0727712bda714e08c1a6c84441baba00e898a03e))
* **takx:** restart the TakClient operator watcher on resume when a client is not Issued ([#1078](https://github.com/jonathanagustin/uds-takserver/issues/1078)) ([6a0bf36](https://github.com/jonathanagustin/uds-takserver/commit/6a0bf3645d34913992eed6dc8e21604c86a9385c))

## [1.8.1](https://github.com/jonathanagustin/uds-takserver/compare/v1.8.0...v1.8.1) (2026-11-30)


### Miscellaneous

* **deps:** update org.junit.jupiter:junit-jupiter to v6 ([#1021](https://github.com/jonathanagustin/uds-takserver/issues/1021)) ([5cd7f68](https://github.com/jonathanagustin/uds-takserver/commit/5cd7f68f0e98a7cb5262d337b6d2067bd7caa8a3))

## [1.8.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.7.0...v1.8.0) (2026-11-30)


### Features

* **fedhub:** add a UDS chart for the Federation Hub, not yet packaged ([#1011](https://github.com/jonathanagustin/uds-takserver/issues/1011)) ([9064fc3](https://github.com/jonathanagustin/uds-takserver/commit/9064fc3bc30dd85002f266201bed586c6c2af0f9))


### Bug Fixes

* **ci:** retry transient GHCR blob errors ([#1023](https://github.com/jonathanagustin/uds-takserver/issues/1023)) ([25abd19](https://github.com/jonathanagustin/uds-takserver/commit/25abd19266a679e19b124411831de6a4b34d496b))
* **ci:** wait for release baseline provenance workflow ([#1031](https://github.com/jonathanagustin/uds-takserver/issues/1031)) ([e7ce491](https://github.com/jonathanagustin/uds-takserver/commit/e7ce49196f93edd1220ebb3060f719197a339a6f))
* **takserver:** name the streaming gateway in its certificate ([#972](https://github.com/jonathanagustin/uds-takserver/issues/972)) ([583eb59](https://github.com/jonathanagustin/uds-takserver/commit/583eb5995c2032866b7194a5ecf9495ae1b14b8a))

## [1.7.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.6.0...v1.7.0) (2026-11-30)


### Features

* **chart:** set extra web connectors, certificate login and TLS from values ([#1013](https://github.com/jonathanagustin/uds-takserver/issues/1013)) ([48fb56e](https://github.com/jonathanagustin/uds-takserver/commit/48fb56e79cf53347e41633f75fda4f2355ada074))
* **config:** add TLS streaming inputs from values, opened only to named peers ([#1012](https://github.com/jonathanagustin/uds-takserver/issues/1012)) ([6e9a841](https://github.com/jonathanagustin/uds-takserver/commit/6e9a84142202bd9c170026894d7ffa97ca112f90))
* **config:** set TAK Server CoreConfig settings from chart values ([#1009](https://github.com/jonathanagustin/uds-takserver/issues/1009)) ([0832f0d](https://github.com/jonathanagustin/uds-takserver/commit/0832f0dd23b796aa393d3e9f07d24f5104c5f904))
* **fedhub:** publish the Federation Hub image with a complete third-party notice ([#1019](https://github.com/jonathanagustin/uds-takserver/issues/1019)) ([ac2d01d](https://github.com/jonathanagustin/uds-takserver/commit/ac2d01db7aacac23f9bd78bbb562ac0e9067dceb))
* **pepr:** set node selector, tolerations and other scheduling for the TAK pods ([#1015](https://github.com/jonathanagustin/uds-takserver/issues/1015)) ([d552c9b](https://github.com/jonathanagustin/uds-takserver/commit/d552c9b06b7d40407e14c78100575c514d961db2))


### Bug Fixes

* **atak:** retry malformed UI dumps during selector polling ([#1010](https://github.com/jonathanagustin/uds-takserver/issues/1010)) ([c9c2e72](https://github.com/jonathanagustin/uds-takserver/commit/c9c2e7256f7522921ff695a280eb51ab0711d417))
* **ci:** handle submodule metadata in Lula ([#1024](https://github.com/jonathanagustin/uds-takserver/issues/1024)) ([8b364fe](https://github.com/jonathanagustin/uds-takserver/commit/8b364fee79f1d924565e87603499ebcb49b49934))
* **ci:** read Maven Central through Google's mirror first in the image builds ([#1018](https://github.com/jonathanagustin/uds-takserver/issues/1018)) ([ccf0f65](https://github.com/jonathanagustin/uds-takserver/commit/ccf0f65589c9f97e110a6af1ee4228efc0e95c94))
* **ci:** validate candidate registry override sources ([#974](https://github.com/jonathanagustin/uds-takserver/issues/974)) ([5575b56](https://github.com/jonathanagustin/uds-takserver/commit/5575b561389732239fcc18a83a0748b5649e466c))
* **deps:** respect dateutil runtime constraints ([#1029](https://github.com/jonathanagustin/uds-takserver/issues/1029)) ([ada3ca3](https://github.com/jonathanagustin/uds-takserver/commit/ada3ca36f24c0c95726841423b48ad9334b9699e))
* **image:** give three mission routes the paths their handlers were written for ([#1016](https://github.com/jonathanagustin/uds-takserver/issues/1016)) ([4c07574](https://github.com/jonathanagustin/uds-takserver/commit/4c075741dd016ab6d1bf256f8e141bf31b36f75e))


### Miscellaneous

* **deps:** update protobuf to v7 ([#1027](https://github.com/jonathanagustin/uds-takserver/issues/1027)) ([ff4ac33](https://github.com/jonathanagustin/uds-takserver/commit/ff4ac33508fbbf67536dad19871d208a3e57a68b))

## [1.6.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.5.0...v1.6.0) (2026-11-30)


### Features

* **release:** attach source archives to each release ([#1000](https://github.com/jonathanagustin/uds-takserver/issues/1000)) ([fbdf921](https://github.com/jonathanagustin/uds-takserver/commit/fbdf921353b1c179533f7711965ea4f2944fad66))

## [1.5.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.4.7...v1.5.0) (2026-11-30)


### Features

* **portal:** give the TAK Server and ATAK viewer tiles an icon ([#989](https://github.com/jonathanagustin/uds-takserver/issues/989)) ([f25cc1f](https://github.com/jonathanagustin/uds-takserver/commit/f25cc1f33f6c260320f1b92c1b6f8e1ecb596a6d))

## [1.4.7](https://github.com/jonathanagustin/uds-takserver/compare/v1.4.6...v1.4.7) (2026-11-30)


### Bug Fixes

* **demo:** keep the Pepr build out of the deployment recording ([#991](https://github.com/jonathanagustin/uds-takserver/issues/991)) ([690a8e1](https://github.com/jonathanagustin/uds-takserver/commit/690a8e1e7685d7de19b70a0a0ba01262d29f15b9))

## [1.4.6](https://github.com/jonathanagustin/uds-takserver/compare/v1.4.5...v1.4.6) (2026-11-30)


### Bug Fixes

* **bench:** refresh the Protobuf runtime and bindings ([#967](https://github.com/jonathanagustin/uds-takserver/issues/967)) ([c0ff16c](https://github.com/jonathanagustin/uds-takserver/commit/c0ff16c570469cb90c442241bca87dc2aa1e2711))
* **build:** pin TAKX cache build images by digest ([#964](https://github.com/jonathanagustin/uds-takserver/issues/964)) ([13351be](https://github.com/jonathanagustin/uds-takserver/commit/13351bea4f10ac41a1c4232faa55f3f836f1ba3e))
* **ci:** align signed Core restore trials with the package CLI ([#962](https://github.com/jonathanagustin/uds-takserver/issues/962)) ([2e35d2a](https://github.com/jonathanagustin/uds-takserver/commit/2e35d2a589be2c80c34ee5bc9e4108946dfc5734))
* **ci:** give the contour experiment a distinct Java class name ([#968](https://github.com/jonathanagustin/uds-takserver/issues/968)) ([b319261](https://github.com/jonathanagustin/uds-takserver/commit/b31926168672cf6e1d30b8282aaa22dd439b2131))
* **ci:** pin the CLI used for Core restore provider qualification ([#960](https://github.com/jonathanagustin/uds-takserver/issues/960)) ([8ce6142](https://github.com/jonathanagustin/uds-takserver/commit/8ce6142697edb1c32d40742fb34196ba4f272ca2))
* **ci:** stage the release predicate directly ([#966](https://github.com/jonathanagustin/uds-takserver/issues/966)) ([f5d9d8d](https://github.com/jonathanagustin/uds-takserver/commit/f5d9d8d557bad9a4e29dd4803f5e0682b99b9782))
* **ci:** verify Python wheel hashes ([#963](https://github.com/jonathanagustin/uds-takserver/issues/963)) ([9dba59f](https://github.com/jonathanagustin/uds-takserver/commit/9dba59f3a4c6f1064f1242542d5cc25a1fff8279))
* verify regenerated controller resources during restore ([#597](https://github.com/jonathanagustin/uds-takserver/issues/597)) ([b897c6f](https://github.com/jonathanagustin/uds-takserver/commit/b897c6ff4c61db4e6870ec35b12d244192dc5145))

## [1.4.5](https://github.com/jonathanagustin/uds-takserver/compare/v1.4.4...v1.4.5) (2026-11-29)


### Bug Fixes

* **ci:** verify fork image configs and preserve nested task authentication ([#912](https://github.com/jonathanagustin/uds-takserver/issues/912)) ([dce2bdd](https://github.com/jonathanagustin/uds-takserver/commit/dce2bdd86caafb1ab2e027813a728baa7854caa2))

## [1.4.4](https://github.com/jonathanagustin/uds-takserver/compare/v1.4.3...v1.4.4) (2026-11-29)


### Bug Fixes

* **build:** fetch pinned PostGIS packages from the PGDG archive ([#956](https://github.com/jonathanagustin/uds-takserver/issues/956)) ([7d7f89c](https://github.com/jonathanagustin/uds-takserver/commit/7d7f89c8aa8e6cd7eafee7aa92ade6388220b73f))

## [1.4.3](https://github.com/jonathanagustin/uds-takserver/compare/v1.4.2...v1.4.3) (2026-11-29)


### Bug Fixes

* **ci:** verify and retry UDS CLI downloads ([#952](https://github.com/jonathanagustin/uds-takserver/issues/952)) ([dd4d212](https://github.com/jonathanagustin/uds-takserver/commit/dd4d212159a35312bae6eb185bdc61649540a4bc))

## [1.4.2](https://github.com/jonathanagustin/uds-takserver/compare/v1.4.1...v1.4.2) (2026-11-28)


### Bug Fixes

* preserve upgrade diagnostics on macOS ([#943](https://github.com/jonathanagustin/uds-takserver/issues/943)) ([526cbfc](https://github.com/jonathanagustin/uds-takserver/commit/526cbfc263980720f3b60d3ddfdb9d63ee4862ff))

## [1.4.1](https://github.com/jonathanagustin/uds-takserver/compare/v1.4.0...v1.4.1) (2026-11-26)


### Bug Fixes

* **cloudtak:** replace the merged trust file when the init container reruns ([#938](https://github.com/jonathanagustin/uds-takserver/issues/938)) ([ffd86e1](https://github.com/jonathanagustin/uds-takserver/commit/ffd86e115ab0084a4258fa6c389203008e79a9e1))

## [1.4.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.3.0...v1.4.0) (2026-11-24)


### Features

* **ci:** expand install-reuse-shadow policy closure to acquisition and airgap helpers ([#887](https://github.com/jonathanagustin/uds-takserver/issues/887)) ([4afaa15](https://github.com/jonathanagustin/uds-takserver/commit/4afaa157200efe480d57388a3961c88520f26a42))
* **ci:** expand install-reuse-shadow policy closure to task and bundle definitions ([#900](https://github.com/jonathanagustin/uds-takserver/issues/900)) ([73d78b5](https://github.com/jonathanagustin/uds-takserver/commit/73d78b543a4f2ba7479b2170b109e9dbf1b64d29)), closes [#419](https://github.com/jonathanagustin/uds-takserver/issues/419)
* **pepr:** add Zero Trust and security validating policies ([#904](https://github.com/jonathanagustin/uds-takserver/issues/904)) ([a1d9a8d](https://github.com/jonathanagustin/uds-takserver/commit/a1d9a8d447dc5b88c4b0927128a7df062f38d465)), closes [#903](https://github.com/jonathanagustin/uds-takserver/issues/903)
* **takx:** add prebuilt cesium 0.40.1 Layer-2 OCI cache ([#881](https://github.com/jonathanagustin/uds-takserver/issues/881)) ([807c8d1](https://github.com/jonathanagustin/uds-takserver/commit/807c8d1363dc8c35895062454df4ebe024c1d467))
* **takx:** build vehicle-metadata.jar and run 34 CoT controls live on Linux JDK 17 ([#888](https://github.com/jonathanagustin/uds-takserver/issues/888)) ([702ef6f](https://github.com/jonathanagustin/uds-takserver/commit/702ef6f76794c65f92ba1d1ab9c03481458af84e))
* **takx:** qualify font-jni-control preparation and FontJniProbe live in CI ([#899](https://github.com/jonathanagustin/uds-takserver/issues/899)) ([8d26509](https://github.com/jonathanagustin/uds-takserver/commit/8d265094c2b6940ced5478d5c83be9ecabd64ed9))
* **takx:** qualify Kernel 8.30.5 client-interop overlay and HeadlessControls live in CI ([#891](https://github.com/jonathanagustin/uds-takserver/issues/891)) ([745388f](https://github.com/jonathanagustin/uds-takserver/commit/745388f25b9818c09aef0eae5ce9ae5624476456))
* **takx:** qualify Kernel 8.30.5 elevation contours live in CI ([#894](https://github.com/jonathanagustin/uds-takserver/issues/894)) ([4fd1873](https://github.com/jonathanagustin/uds-takserver/commit/4fd1873640fd5f183b4708dc6d87305c2e142460))
* **takx:** qualify Kernel 8.30.5 elevation JNI boundary controls live in CI ([#893](https://github.com/jonathanagustin/uds-takserver/issues/893)) ([a12276d](https://github.com/jonathanagustin/uds-takserver/commit/a12276de5f7e08b17a0edf5687c747b415508d4b))
* **takx:** qualify Kernel 8.30.5 feature JNI callback controls live in CI ([#896](https://github.com/jonathanagustin/uds-takserver/issues/896)) ([42e2bed](https://github.com/jonathanagustin/uds-takserver/commit/42e2bedbc2f5c50827b732aae4aa48d7b7ad3f28))
* **takx:** qualify Kernel 8.30.5 format regressions live in CI ([#886](https://github.com/jonathanagustin/uds-takserver/issues/886)) ([8b9ffe0](https://github.com/jonathanagustin/uds-takserver/commit/8b9ffe04e8cd263a83f5da688ab2d8a0064db564))
* **takx:** qualify Kernel 8.30.5 render-context and scene JNI controls live in CI ([#898](https://github.com/jonathanagustin/uds-takserver/issues/898)) ([acb0458](https://github.com/jonathanagustin/uds-takserver/commit/acb0458244af211906641f1e16b595e5211f060a))
* **takx:** qualify Kernel 8.30.5 SDK and CommonCommo 1.17.2 coexistence live in CI ([#889](https://github.com/jonathanagustin/uds-takserver/issues/889)) ([68e68df](https://github.com/jonathanagustin/uds-takserver/commit/68e68df7b53f54b3030d39faa441f606e141088c))
* **takx:** qualify Kernel 8.30.5 SDK package and stock loader live in CI ([#885](https://github.com/jonathanagustin/uds-takserver/issues/885)) ([523e7c9](https://github.com/jonathanagustin/uds-takserver/commit/523e7c9801f19e392defe1d62f45eee30dca5002))
* **takx:** qualify TAKX 5.7 and 5.8 WorldWind consumer staging live on Linux ([#882](https://github.com/jonathanagustin/uds-takserver/issues/882)) ([93976a3](https://github.com/jonathanagustin/uds-takserver/commit/93976a3c013038a463da25615ec85d4b45c066f2))
* **takx:** qualify TAKX 5.8 elevation-download-compat controls live in CI ([#895](https://github.com/jonathanagustin/uds-takserver/issues/895)) ([d95b5b6](https://github.com/jonathanagustin/uds-takserver/commit/d95b5b6a2a7bbafc253e84c04b6d6c9f0c014093))
* **takx:** run Kernel 8.30.5 native build and -Xcheck:jni controls live in CI ([#884](https://github.com/jonathanagustin/uds-takserver/issues/884)) ([0b08cfe](https://github.com/jonathanagustin/uds-takserver/commit/0b08cfe7cf3ed2b01629b04d662414ef6a1b45b4))
* **zarf:** protect upstream chart images and ingress via excludePaths ([#897](https://github.com/jonathanagustin/uds-takserver/issues/897)) ([070a743](https://github.com/jonathanagustin/uds-takserver/commit/070a7433af11040707cef7e09da8578d402b63ef))


### Bug Fixes

* **atak:** publish the device package without the removed --confirm flag ([#908](https://github.com/jonathanagustin/uds-takserver/issues/908)) ([4f37efe](https://github.com/jonathanagustin/uds-takserver/commit/4f37efefcf01e265d8a756c2ebda8f0cb7d2b5d4))
* **deps:** update weekly dependency updates ([#902](https://github.com/jonathanagustin/uds-takserver/issues/902)) ([48fe3bc](https://github.com/jonathanagustin/uds-takserver/commit/48fe3bc7f84d8643290fab3f0e56595a8091f173))
* **pepr:** seed onMessaging test cert relative to live wall clock ([#890](https://github.com/jonathanagustin/uds-takserver/issues/890)) ([34fb8b2](https://github.com/jonathanagustin/uds-takserver/commit/34fb8b243636d5b2a30e81d0c5eaa6772d811746))


### Miscellaneous

* **deps:** replace dependency actions/attest-build-provenance with actions/attest ([#901](https://github.com/jonathanagustin/uds-takserver/issues/901)) ([4085b2b](https://github.com/jonathanagustin/uds-takserver/commit/4085b2b2b69fc8bc8049ae142a874b3eb2859561))

## [1.3.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.2.3...v1.3.0) (2026-11-23)


### Features

* **ci:** add --scenario-set CLI mode to install-reuse-shadow ([#876](https://github.com/jonathanagustin/uds-takserver/issues/876)) ([68ee8a4](https://github.com/jonathanagustin/uds-takserver/commit/68ee8a48ba610aee71649e325b96a3f11bdecc97))
* **ci:** add cross-scenario shadow set evaluator to install-reuse-shadow ([#874](https://github.com/jonathanagustin/uds-takserver/issues/874)) ([0f3077e](https://github.com/jonathanagustin/uds-takserver/commit/0f3077e377ae12a27d928f9b2038a7f8e685739b))
* **ci:** add execution-class shadow comparison to install-reuse-shadow ([#872](https://github.com/jonathanagustin/uds-takserver/issues/872)) ([e57e48a](https://github.com/jonathanagustin/uds-takserver/commit/e57e48a53ea083c08061446b61e7a79590e23a03))
* **ci:** require fresh upgrades and explicit evidence links for install reuse ([#837](https://github.com/jonathanagustin/uds-takserver/issues/837)) ([a5fbd14](https://github.com/jonathanagustin/uds-takserver/commit/a5fbd14de6720c71dd340a084bf5f33cfcf45eed))
* **cloudtak:** render nginx.conf with pure Node helper instead of sed/awk ([#862](https://github.com/jonathanagustin/uds-takserver/issues/862)) ([763f8d5](https://github.com/jonathanagustin/uds-takserver/commit/763f8d5524bdd1a21e5ad2e9df0922404fbbb6bd))
* **cloudtak:** replace shell merge-trust and wget probe with Node helpers ([#861](https://github.com/jonathanagustin/uds-takserver/issues/861)) ([6bd7878](https://github.com/jonathanagustin/uds-takserver/commit/6bd7878cb791032dba7ac80373233e69f05db6f6))
* stage elevation contours and owned native feature layers ([#589](https://github.com/jonathanagustin/uds-takserver/issues/589)) ([18fc32b](https://github.com/jonathanagustin/uds-takserver/commit/18fc32b61a264713f020555f296137b7994d9328))
* stage experimental public Kernel texture fill ([#498](https://github.com/jonathanagustin/uds-takserver/issues/498)) ([085662e](https://github.com/jonathanagustin/uds-takserver/commit/085662ee43130958ef52580c8a966a02a7aedd7a))
* stage experimental render context ownership ([#499](https://github.com/jonathanagustin/uds-takserver/issues/499)) ([634f685](https://github.com/jonathanagustin/uds-takserver/commit/634f68567f3cf5316679cfde5506ff734f1a6c76))
* **takx:** add hosted Mesa llvmpipe and Xvfb GLES3 qualification harness ([#785](https://github.com/jonathanagustin/uds-takserver/issues/785)) ([6a7b1f1](https://github.com/jonathanagustin/uds-takserver/commit/6a7b1f18087dc0819e7894cdebadaada76d8c294))
* **takx:** add LASzip 3.4.3 and Assimp 4.0.1 static PIC OCI caches ([#794](https://github.com/jonathanagustin/uds-takserver/issues/794)) ([e44093d](https://github.com/jonathanagustin/uds-takserver/commit/e44093df0c5217d37200ea69aedf746f3e905e46))
* **takx:** add Layer-1 curl 8.23.0 and sqlcipher 4.5.7 OCI caches ([#793](https://github.com/jonathanagustin/uds-takserver/issues/793)) ([23e9aad](https://github.com/jonathanagustin/uds-takserver/commit/23e9aad9ee4f7c42402637ee1f71f1a97feca16c))
* **takx:** add prebuilt commoncommo 1.17.2 Layer-2 OCI cache ([#842](https://github.com/jonathanagustin/uds-takserver/issues/842)) ([ec6a84d](https://github.com/jonathanagustin/uds-takserver/commit/ec6a84d31f666f589ccb4f4e4e1adb4ba564b47b))
* **takx:** add prebuilt draco 1.5.7 Layer-0 OCI cache ([#811](https://github.com/jonathanagustin/uds-takserver/issues/811)) ([655ad88](https://github.com/jonathanagustin/uds-takserver/commit/655ad887a92f8908d7369e6337975afc83158818))
* **takx:** add prebuilt fmt 10.2.1 Layer-0 OCI cache ([#804](https://github.com/jonathanagustin/uds-takserver/issues/804)) ([da7952e](https://github.com/jonathanagustin/uds-takserver/commit/da7952e00cbef44e97e7ede186ba60af9dcdec2b))
* **takx:** add prebuilt gdal 2.4.4 Layer-2 OCI cache ([#845](https://github.com/jonathanagustin/uds-takserver/issues/845)) ([e1e3809](https://github.com/jonathanagustin/uds-takserver/commit/e1e3809425ff0cfa175c119fe4d1ccd8da9226c0))
* **takx:** add prebuilt ktx 4.3.1 Layer-1 OCI cache with zstd ([#814](https://github.com/jonathanagustin/uds-takserver/issues/814)) ([fabf2cf](https://github.com/jonathanagustin/uds-takserver/commit/fabf2cfa416f56a6643e6da17b46107a3202ae89))
* **takx:** add prebuilt libglvnd 1.7.0 OCI cache and GHCR publish workflow ([#790](https://github.com/jonathanagustin/uds-takserver/issues/790)) ([52b333b](https://github.com/jonathanagustin/uds-takserver/commit/52b333b42035e486243359d7e5a904410d8b4975))
* **takx:** add prebuilt libiconv 1.15 Layer-0 OCI cache ([#817](https://github.com/jonathanagustin/uds-takserver/issues/817)) ([fdc2589](https://github.com/jonathanagustin/uds-takserver/commit/fdc2589f9a0bd0766509542daed25b7ba5d89b55))
* **takx:** add prebuilt libkml 1.3.0 Layer-1 OCI cache ([#829](https://github.com/jonathanagustin/uds-takserver/issues/829)) ([bafab7e](https://github.com/jonathanagustin/uds-takserver/commit/bafab7e1878f21c13c06e349db63e889ee87a701))
* **takx:** add prebuilt liblas 1.8.2 Layer-2 OCI cache ([#840](https://github.com/jonathanagustin/uds-takserver/issues/840)) ([c0d19be](https://github.com/jonathanagustin/uds-takserver/commit/c0d19be044c32b3ca0224848fc72c25fad00318d))
* **takx:** add prebuilt libwebp 1.4.0 Layer-0 OCI cache ([#810](https://github.com/jonathanagustin/uds-takserver/issues/810)) ([2367c64](https://github.com/jonathanagustin/uds-takserver/commit/2367c64449a8d862ecfa3acddc01b858a5ab8db7))
* **takx:** add prebuilt libxml2 2.13.3 Layer-1 OCI cache with libiconv ([#819](https://github.com/jonathanagustin/uds-takserver/issues/819)) ([e32011a](https://github.com/jonathanagustin/uds-takserver/commit/e32011a59ecd850315851c6215551129abf5e371))
* **takx:** add prebuilt mdbtools 1.0.0 Layer-0 OCI cache ([#823](https://github.com/jonathanagustin/uds-takserver/issues/823)) ([445f6a1](https://github.com/jonathanagustin/uds-takserver/commit/445f6a1eb46e5957c04e24bad3e2adde70dcb1c5))
* **takx:** add prebuilt MDBTools 1.0.0 static PIC OCI cache and GHCR publish workflow ([#791](https://github.com/jonathanagustin/uds-takserver/issues/791)) ([098b0ab](https://github.com/jonathanagustin/uds-takserver/commit/098b0ab8cb2f83782254ed2c3666ae89e63519db))
* **takx:** add prebuilt Mesa/Xvfb/JDK17 GL runner image and GHCR publish workflow ([#786](https://github.com/jonathanagustin/uds-takserver/issues/786)) ([60fe3ca](https://github.com/jonathanagustin/uds-takserver/commit/60fe3caadd6b434ca6fddc0a21f67a4cd7c7a39e))
* **takx:** add prebuilt meshoptimizer 0.20 and asyncplusplus 1.1 OCI caches ([#806](https://github.com/jonathanagustin/uds-takserver/issues/806)) ([3756e74](https://github.com/jonathanagustin/uds-takserver/commit/3756e746c1a8b7c83f8a4e4a408b613a03801d34))
* **takx:** add prebuilt modp-base64 2020-09-26 and abseil 20240116.2 OCI caches ([#813](https://github.com/jonathanagustin/uds-takserver/issues/813)) ([2201543](https://github.com/jonathanagustin/uds-takserver/commit/220154314ab44201eb58fc6146327c2dec28ee3e))
* **takx:** add prebuilt nghttp2 1.62.1 and libmicrohttpd 1.0.1 OCI caches ([#800](https://github.com/jonathanagustin/uds-takserver/issues/800)) ([45a1d98](https://github.com/jonathanagustin/uds-takserver/commit/45a1d984aa4fb8361cc9fe5a9763a666d73ea5f0))
* **takx:** add prebuilt ngtcp2 1.6.0 Layer-1 OCI cache with quictls ([#801](https://github.com/jonathanagustin/uds-takserver/issues/801)) ([2ccb91b](https://github.com/jonathanagustin/uds-takserver/commit/2ccb91ba86eb2b2850e0f97bd8d8e7f308ae9054))
* **takx:** add prebuilt proj 4.9.1 and geos 3.4.3 Layer-0 OCI caches ([#822](https://github.com/jonathanagustin/uds-takserver/issues/822)) ([850abdb](https://github.com/jonathanagustin/uds-takserver/commit/850abdb90bbc6209e9261b7429e4d56bd10a7a93))
* **takx:** add prebuilt PROJ 4.9.1 static PIC OCI cache and GHCR publish workflow ([#789](https://github.com/jonathanagustin/uds-takserver/issues/789)) ([bc423b3](https://github.com/jonathanagustin/uds-takserver/commit/bc423b33bb847184d3828d836457f7948ae3fdf4))
* **takx:** add prebuilt protobuf 3.21.0 OCI cache (protoc + libprotobuf-lite) ([#802](https://github.com/jonathanagustin/uds-takserver/issues/802)) ([01d0d9d](https://github.com/jonathanagustin/uds-takserver/commit/01d0d9dd0e9032f59b1373a9ebadfe4b6962a32c))
* **takx:** add prebuilt s2geometry 0.11.1 Layer-1 OCI cache with abseil and openssl ([#818](https://github.com/jonathanagustin/uds-takserver/issues/818)) ([74ab3ca](https://github.com/jonathanagustin/uds-takserver/commit/74ab3caffd18bfd97b69ceabe56b8d9e5c0ee914))
* **takx:** add prebuilt spatialite 4.3.0a Layer-2 OCI cache ([#848](https://github.com/jonathanagustin/uds-takserver/issues/848)) ([7a94e5e](https://github.com/jonathanagustin/uds-takserver/commit/7a94e5ec5a878cde46f4cb2d2cc301a027d3723c))
* **takx:** add prebuilt spdlog 1.14.1 Layer-1 OCI cache with fmt ([#808](https://github.com/jonathanagustin/uds-takserver/issues/808)) ([88d528c](https://github.com/jonathanagustin/uds-takserver/commit/88d528c48372ae9526ff14eeab73a1ef1624c576))
* **takx:** add prebuilt sqlite3 3.46.0 Layer-0 OCI cache ([#816](https://github.com/jonathanagustin/uds-takserver/issues/816)) ([bc3e98b](https://github.com/jonathanagustin/uds-takserver/commit/bc3e98bb17a6d9ed3bf02de5bdc66960dc7b0027))
* **takx:** add prebuilt tinyxml2 10.0.0 and libjpeg-turbo 3.0.3 OCI caches ([#807](https://github.com/jonathanagustin/uds-takserver/issues/807)) ([15f3ebe](https://github.com/jonathanagustin/uds-takserver/commit/15f3ebe87cca1498f1502ba8fe28123f4cbf5828))
* **takx:** add prebuilt uriparser 0.9.8 Layer-0 OCI cache ([#803](https://github.com/jonathanagustin/uds-takserver/issues/803)) ([4de9632](https://github.com/jonathanagustin/uds-takserver/commit/4de9632b78cffb03f008942c520d65ee68e96d51))
* **takx:** add prebuilt zlib-ng 2.1.5 Layer-0 OCI cache ([#812](https://github.com/jonathanagustin/uds-takserver/issues/812)) ([c90dcee](https://github.com/jonathanagustin/uds-takserver/commit/c90dceee13561b3767925997fd668ac455407a1d))
* **takx:** add prebuilt zstd 1.5.6 Layer-0 OCI cache ([#805](https://github.com/jonathanagustin/uds-takserver/issues/805)) ([7816318](https://github.com/jonathanagustin/uds-takserver/commit/78163184edab19be99a44ad4e99942d02cc2db6f))
* **takx:** add strict -Xcheck:jni GLES3 bridge control and use prebuilt GHCR runner ([#788](https://github.com/jonathanagustin/uds-takserver/issues/788)) ([b23d876](https://github.com/jonathanagustin/uds-takserver/commit/b23d87682996392d24fbd8d192253f2865063ee3))
* **takx:** add unified Layer-0 native OCI caches (zlib, expat, quictls, openssl) ([#792](https://github.com/jonathanagustin/uds-takserver/issues/792)) ([c1b649c](https://github.com/jonathanagustin/uds-takserver/commit/c1b649c8e3230f06fbf7789f4248c79eccac42a8))
* **takx:** build NASA WorldWind v2.2.1 standard and interop JARs live on Linux JDK 17 ([#878](https://github.com/jonathanagustin/uds-takserver/issues/878)) ([4a07c22](https://github.com/jonathanagustin/uds-takserver/commit/4a07c2257ee855c3f1967f3406d17357697e9b23))
* **takx:** run all seven compat Java suites live on Linux JDK 17 in hosted CI ([#831](https://github.com/jonathanagustin/uds-takserver/issues/831)) ([566114b](https://github.com/jonathanagustin/uds-takserver/commit/566114b96d142bc566d59de76d2266b7b36dbf47))
* **takx:** run CommonCommo JNI smokes and CoT protocol conformance live on Linux JDK 17 ([#843](https://github.com/jonathanagustin/uds-takserver/issues/843)) ([7ce92e2](https://github.com/jonathanagustin/uds-takserver/commit/7ce92e2a58844f235b291b647abeefadad9fa853))
* **takx:** run contour-grid 1,258 controls live on Linux JDK 17 in hosted CI ([#825](https://github.com/jonathanagustin/uds-takserver/issues/825)) ([ceb16cd](https://github.com/jonathanagustin/uds-takserver/commit/ceb16cd81d3359a2be30ff38acb00ae21c5dc4cf))
* **takx:** run contour-style 311 model and 23 pinned TAKX caller controls live on Linux JDK 17 ([#827](https://github.com/jonathanagustin/uds-takserver/issues/827)) ([74b76f7](https://github.com/jonathanagustin/uds-takserver/commit/74b76f7035e89c1ab7b82bbc23a4565ddd112905))
* **takx:** run deterministic GDAL data JAR build and 93 JDK 17 resource lookups live in CI ([#851](https://github.com/jonathanagustin/uds-takserver/issues/851)) ([845e56d](https://github.com/jonathanagustin/uds-takserver/commit/845e56d8a3385b0825caf70bbc3993369a15f547))
* **takx:** run GDAL 2.4.4 JNI and exception controls live under -Xcheck:jni ([#877](https://github.com/jonathanagustin/uds-takserver/issues/877)) ([327f6aa](https://github.com/jonathanagustin/uds-takserver/commit/327f6aaf36d4de34c13a1648be68d7e3c73b5434))
* **takx:** run GDAL and Assimp GIS Java SWIG 4.3.0 build live in CI ([#875](https://github.com/jonathanagustin/uds-takserver/issues/875)) ([d9d0980](https://github.com/jonathanagustin/uds-takserver/commit/d9d09806eadbe9c66d1cd7054bb837bfcebaf14a))
* **takx:** run joined Kernel spatial database controls live on Linux GCC 14 ([#857](https://github.com/jonathanagustin/uds-takserver/issues/857)) ([51ccb65](https://github.com/jonathanagustin/uds-takserver/commit/51ccb6503396fee83c22cabc246794c8f8aacea3))
* **takx:** run Kernel 8.30.5 ASSIMPSceneSpi controls live on Linux GCC 14 ([#859](https://github.com/jonathanagustin/uds-takserver/issues/859)) ([06f65f5](https://github.com/jonathanagustin/uds-takserver/commit/06f65f5bb70132e52b4ace9e5bf94482400bf253))
* **takx:** run Kernel 8.30.5 engine-shared Java and JNI header build live in CI ([#879](https://github.com/jonathanagustin/uds-takserver/issues/879)) ([ab3ba26](https://github.com/jonathanagustin/uds-takserver/commit/ab3ba26715162e466c58b78f2ce521dd4f762c3d))
* **takx:** run kernel-render-context BindingStateTest and RetirableWorker live in hosted CI ([#824](https://github.com/jonathanagustin/uds-takserver/issues/824)) ([dee0524](https://github.com/jonathanagustin/uds-takserver/commit/dee0524f00d0ab45d4edf012ff4eb88e71707c76))
* **takx:** run kernel-texture uv-test and pixel-test live in hosted GL CI ([#821](https://github.com/jonathanagustin/uds-takserver/issues/821)) ([611f7c2](https://github.com/jonathanagustin/uds-takserver/commit/611f7c2d97a462f1828fdc5638b4bc0de3df2223))
* **takx:** run libLAS decoder, seek, and ASAN/UBSAN controls live on Linux GCC 14 ([#860](https://github.com/jonathanagustin/uds-takserver/issues/860)) ([f841fcd](https://github.com/jonathanagustin/uds-takserver/commit/f841fcd059fff29e2523ae74adce4f44b6e49d03))
* **takx:** run mission-package conformance and admission controls live on Linux JDK 17 ([#841](https://github.com/jonathanagustin/uds-takserver/issues/841)) ([12a980d](https://github.com/jonathanagustin/uds-takserver/commit/12a980d76217bdf5794ffd2608741da8960e239c))
* **takx:** run SQLite JDBC and SQLCipher load-order controls live in CI ([#873](https://github.com/jonathanagustin/uds-takserver/issues/873)) ([c3a681f](https://github.com/jonathanagustin/uds-takserver/commit/c3a681fc5a797a69ec408ac126d28f6f1423c5ee))
* **takx:** run ui-java 5 locked artifacts live on Linux JDK 17 in hosted CI ([#836](https://github.com/jonathanagustin/uds-takserver/issues/836)) ([fed3f64](https://github.com/jonathanagustin/uds-takserver/commit/fed3f642b77ddcf189b5429fbcb6c9db12f2eba7))
* **zarf:** expose backup and storage package values across all ten root inputs ([#826](https://github.com/jonathanagustin/uds-takserver/issues/826)) ([c335afd](https://github.com/jonathanagustin/uds-takserver/commit/c335afdef314496591c1be1712c842976cf24558))
* **zarf:** propagate tak.imageTag package value to cert, health, and backup workloads ([#834](https://github.com/jonathanagustin/uds-takserver/issues/834)) ([83afe5b](https://github.com/jonathanagustin/uds-takserver/commit/83afe5b6b5ec332fd75a308a1433b6878809af61))
* **zarf:** support v1beta1 manifests in bench and contract test readers ([#865](https://github.com/jonathanagustin/uds-takserver/issues/865)) ([4514cdd](https://github.com/jonathanagustin/uds-takserver/commit/4514cdd4d2b01ceebcfd5370a1c47b8f2eed0b5b))
* **zarf:** support v1beta1 manifests in image pinning and policy test readers ([#864](https://github.com/jonathanagustin/uds-takserver/issues/864)) ([2853dec](https://github.com/jonathanagustin/uds-takserver/commit/2853dec631918f8499fc0a7af95ed212662a7783))
* **zarf:** support v1beta1 manifests in scan inventory and backup checks ([#863](https://github.com/jonathanagustin/uds-takserver/issues/863)) ([ec377b3](https://github.com/jonathanagustin/uds-takserver/commit/ec377b3e05ea8aba49c4dbb5f151aea5b318c05f))


### Bug Fixes

* **demo:** add dark translucent backdrop to trailer opening title ([#795](https://github.com/jonathanagustin/uds-takserver/issues/795)) ([e911e8e](https://github.com/jonathanagustin/uds-takserver/commit/e911e8e19c4f2362752147edfc8f5b821160e91b))
* **demo:** render branded title card on frame 0 for inline video thumbnails ([#797](https://github.com/jonathanagustin/uds-takserver/issues/797)) ([2199962](https://github.com/jonathanagustin/uds-takserver/commit/2199962ce14c43f463e4789e006a7877c98420a3))
* **pepr:** exclude Ignite ports from pod ephemeral port range ([#809](https://github.com/jonathanagustin/uds-takserver/issues/809)) ([8868045](https://github.com/jonathanagustin/uds-takserver/commit/8868045c7d1851e924c3b01d6dfc7fc0e1b95a19))
* **takx:** add Google Maven Central mirror fallback for ui-java and mission-package hosted runs ([#846](https://github.com/jonathanagustin/uds-takserver/issues/846)) ([421dab8](https://github.com/jonathanagustin/uds-takserver/commit/421dab8f17c18743b13c3d94a8cd546102ad411f))
* **takx:** retry Maven Central downloads in hosted qualification jobs ([#832](https://github.com/jonathanagustin/uds-takserver/issues/832)) ([5e552fa](https://github.com/jonathanagustin/uds-takserver/commit/5e552fa39d45ad2727cdc23be2780cf7b5144560))


### Miscellaneous

* **deps:** bump pinned UDS CLI from 0.41.0 to 0.42.0 (Zarf 1.0.1) ([#820](https://github.com/jonathanagustin/uds-takserver/issues/820)) ([fe6d8e8](https://github.com/jonathanagustin/uds-takserver/commit/fe6d8e8b006fbb01dd55b596caf32a74c27b8b2c))

## [1.2.3](https://github.com/jonathanagustin/uds-takserver/compare/v1.2.2...v1.2.3) (2026-11-21)


### Bug Fixes

* **demo:** report safe static refusal stage in publication.py ([#780](https://github.com/jonathanagustin/uds-takserver/issues/780)) ([30e1cb7](https://github.com/jonathanagustin/uds-takserver/commit/30e1cb7193577f81f2168d5745303b04efa8a839))

## [1.2.2](https://github.com/jonathanagustin/uds-takserver/compare/v1.2.1...v1.2.2) (2026-11-21)


### Bug Fixes

* keep TAK API readiness across daily log rotation ([#776](https://github.com/jonathanagustin/uds-takserver/issues/776)) ([83c1262](https://github.com/jonathanagustin/uds-takserver/commit/83c1262b9059de6fa512f357eff87d16f9adf93d))

## [1.2.1](https://github.com/jonathanagustin/uds-takserver/compare/v1.2.0...v1.2.1) (2026-11-21)


### Bug Fixes

* reconcile Velero package labels and config on handoff ([#775](https://github.com/jonathanagustin/uds-takserver/issues/775)) ([46ecc1b](https://github.com/jonathanagustin/uds-takserver/commit/46ecc1bca01b5493fce8660269398a35867dc4d7))
* release scoped Velero fields during candidate handoff ([#773](https://github.com/jonathanagustin/uds-takserver/issues/773)) ([93a4988](https://github.com/jonathanagustin/uds-takserver/commit/93a4988bc9c6e505444cf457e6678b7698f7cc6c))

## [1.2.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.1.0...v1.2.0) (2026-11-20)


### Features

* **demo:** apply tactical obsidian and fieldmark styling to video pipelines ([#768](https://github.com/jonathanagustin/uds-takserver/issues/768)) ([ac71991](https://github.com/jonathanagustin/uds-takserver/commit/ac71991faa72e91ab4a7de3d31fe842c437ea5d2))

## [1.1.0](https://github.com/jonathanagustin/uds-takserver/compare/v1.0.0...v1.1.0) (2026-11-20)


### Features

* **demo:** mix Pulse of Hope soundtrack into civilian hero trailer ([#765](https://github.com/jonathanagustin/uds-takserver/issues/765)) ([b8ccc1e](https://github.com/jonathanagustin/uds-takserver/commit/b8ccc1e8ff664cd2e8170f7f2a602e3827108a96))


### Bug Fixes

* **demo:** align trailer captions with recorded evidence ([#762](https://github.com/jonathanagustin/uds-takserver/issues/762)) ([ded2ebc](https://github.com/jonathanagustin/uds-takserver/commit/ded2ebce86422c68050bd643979ad830ae865e84))

## [1.0.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.20.0...v1.0.0) (2026-11-20)


### ⚠ BREAKING CHANGES

* rename TakClient CRD API group to tak.uds.dev ([#752](https://github.com/jonathanagustin/uds-takserver/issues/752))

### Features

* rename TakClient CRD API group to tak.uds.dev ([#752](https://github.com/jonathanagustin/uds-takserver/issues/752)) ([b0b4eda](https://github.com/jonathanagustin/uds-takserver/commit/b0b4eda2be416936a86264c798a0e9afd8c36604))

## [0.20.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.19.0...v0.20.0) (2026-11-20)


### Features

* **takx:** reuse verified GEOS components in read-only PR builds ([#758](https://github.com/jonathanagustin/uds-takserver/issues/758)) ([1f2dc93](https://github.com/jonathanagustin/uds-takserver/commit/1f2dc939ca4d24681cdc1e52914122bde91964d1))

## [0.19.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.18.2...v0.19.0) (2026-11-20)


### Features

* **ci:** qualify opt-in GEOS registry roundtrips ([#744](https://github.com/jonathanagustin/uds-takserver/issues/744)) ([d10aaae](https://github.com/jonathanagustin/uds-takserver/commit/d10aaae3974fb4934f16e8f157548bd0ad528132))
* **demo:** add civilian hero trailer publisher ([#755](https://github.com/jonathanagustin/uds-takserver/issues/755)) ([57a0e6f](https://github.com/jonathanagustin/uds-takserver/commit/57a0e6f151c3e1e8bdebe905a549967881f216f5))


### Bug Fixes

* allow TAK workloads to start when sso.enabled is false ([#751](https://github.com/jonathanagustin/uds-takserver/issues/751)) ([b46808c](https://github.com/jonathanagustin/uds-takserver/commit/b46808c115897c44026298174bdb5a3e48e11ef9))
* **ci:** finish startup setup failures without uploads ([#745](https://github.com/jonathanagustin/uds-takserver/issues/745)) ([0a2479e](https://github.com/jonathanagustin/uds-takserver/commit/0a2479e472cf138a1efbbd750e957b37725ea806))
* **ci:** point upgrade pull errors to the current attempt ([#747](https://github.com/jonathanagustin/uds-takserver/issues/747)) ([9007c4e](https://github.com/jonathanagustin/uds-takserver/commit/9007c4e7a7462d9471e8033c412a663315a6fb3a))
* **ci:** validate fork images through verified native candidates ([#696](https://github.com/jonathanagustin/uds-takserver/issues/696)) ([4116cde](https://github.com/jonathanagustin/uds-takserver/commit/4116cde3202c7927bc0dd126d8c2d07ad5b163be))
* encode unsigned CRL integers, complete CoreDNS rollouts, and pin db-dump image ([#750](https://github.com/jonathanagustin/uds-takserver/issues/750)) ([cf4e269](https://github.com/jonathanagustin/uds-takserver/commit/cf4e269170418621f7b8af7fc88b946368674dbf))


### Miscellaneous

* remove withdrawn GHSA-fc5q-39xc-vjpf exceptions ([#748](https://github.com/jonathanagustin/uds-takserver/issues/748)) ([e717375](https://github.com/jonathanagustin/uds-takserver/commit/e7173756e55377b3abe46f7a42df63e5187e2df7))

## [0.18.2](https://github.com/jonathanagustin/uds-takserver/compare/v0.18.1...v0.18.2) (2026-11-18)


### Bug Fixes

* bound gateway certificate fetch during trust initialization ([#603](https://github.com/jonathanagustin/uds-takserver/issues/603)) ([d044a34](https://github.com/jonathanagustin/uds-takserver/commit/d044a34b3278f388014e599f88253d0097c83633))
* **ci:** accept the verified Docker S3 distribution host ([#741](https://github.com/jonathanagustin/uds-takserver/issues/741)) ([bbf3ec7](https://github.com/jonathanagustin/uds-takserver/commit/bbf3ec74cfa80d78b2dadfe520b7935b8fc43c54))
* **ci:** reject changed archives during install receipt collection ([#742](https://github.com/jonathanagustin/uds-takserver/issues/742)) ([19ee469](https://github.com/jonathanagustin/uds-takserver/commit/19ee469d9feed28416b48a9bed890a1e8b913703))
* tolerate disappearing GEOS build directories during monitoring ([#737](https://github.com/jonathanagustin/uds-takserver/issues/737)) ([2431356](https://github.com/jonathanagustin/uds-takserver/commit/24313568dd700d23963fcb52264a2eb49f582d1c))

## [0.18.1](https://github.com/jonathanagustin/uds-takserver/compare/v0.18.0...v0.18.1) (2026-11-18)


### Bug Fixes

* **ci:** finish benchmark setup failures before artifact uploads ([#729](https://github.com/jonathanagustin/uds-takserver/issues/729)) ([3f2c42e](https://github.com/jonathanagustin/uds-takserver/commit/3f2c42e7252e28df9e2aeed890d10e5101b71c51))

## [0.18.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.17.0...v0.18.0) (2026-11-18)


### Features

* **bench:** prepare a counterbalanced PostgreSQL comparison ([#669](https://github.com/jonathanagustin/uds-takserver/issues/669)) ([9ee9d65](https://github.com/jonathanagustin/uds-takserver/commit/9ee9d65ba996d5eed52b2b291b54259fa99f6675))
* **bench:** validate bounded native startup repeat series ([#695](https://github.com/jonathanagustin/uds-takserver/issues/695)) ([b412dfd](https://github.com/jonathanagustin/uds-takserver/commit/b412dfde4d2cebbd1d4b0c9691e90cdb5f9a2b99))
* **dev:** provide a containerized shell and Helm check toolchain ([#700](https://github.com/jonathanagustin/uds-takserver/issues/700)) ([743ca35](https://github.com/jonathanagustin/uds-takserver/commit/743ca35750cdc5bfbaad3f7246458b56ecb558dc))


### Bug Fixes

* bound agent diagnostics and qualify snapshot identities ([#691](https://github.com/jonathanagustin/uds-takserver/issues/691)) ([c1a8209](https://github.com/jonathanagustin/uds-takserver/commit/c1a8209afc4192da1e4e6397450cb2946046fbe8))
* bound public release-binding serialization and staging ([#702](https://github.com/jonathanagustin/uds-takserver/issues/702)) ([d2a1719](https://github.com/jonathanagustin/uds-takserver/commit/d2a1719fd30f5c699aff6f1376d02709bc21b9e6))
* **ci:** compare complete image inventories with authenticated releases ([#715](https://github.com/jonathanagustin/uds-takserver/issues/715)) ([b762a33](https://github.com/jonathanagustin/uds-takserver/commit/b762a339e9bb9af510f63a562ce220a74cca317c))
* **ci:** preserve baseline pull failures without republish advice ([#716](https://github.com/jonathanagustin/uds-takserver/issues/716)) ([e890dbe](https://github.com/jonathanagustin/uds-takserver/commit/e890dbec5db8a4782e03f748abbfe3bcaff6d1be))
* **ci:** recheck receipt run history after artifact download ([#651](https://github.com/jonathanagustin/uds-takserver/issues/651)) ([73b8e34](https://github.com/jonathanagustin/uds-takserver/commit/73b8e34ed8f2165609b986c2fed97969b7f7ef45))
* **ci:** remove package flags unsupported by Zarf 1.x ([#711](https://github.com/jonathanagustin/uds-takserver/issues/711)) ([9dd188e](https://github.com/jonathanagustin/uds-takserver/commit/9dd188edcff8258a24eeff909a7ab8def1f77238))
* **cloudtak:** keep bake arguments nonempty on Bash 3.2 ([#709](https://github.com/jonathanagustin/uds-takserver/issues/709)) ([490d3c2](https://github.com/jonathanagustin/uds-takserver/commit/490d3c2010004a63c3685f23dc0cf18d4293d8a3))
* **demo:** isolate publisher controls and retain scene review ([#690](https://github.com/jonathanagustin/uds-takserver/issues/690)) ([f626fa7](https://github.com/jonathanagustin/uds-takserver/commit/f626fa75e5b9ddf682446a03349daa3f9da5987d))
* **deps:** update minimatch override to 11.0.9 ([#717](https://github.com/jonathanagustin/uds-takserver/issues/717)) ([787ed2f](https://github.com/jonathanagustin/uds-takserver/commit/787ed2fadf567e6db36b77f627da85807ee96416))
* **deps:** update NATS to 2.15.3 and test the packaged version ([#714](https://github.com/jonathanagustin/uds-takserver/issues/714)) ([8b48d1d](https://github.com/jonathanagustin/uds-takserver/commit/8b48d1dad4459bb6435dcfc0388656ed2c1b75ba))
* journal PostgreSQL upgrades and recover interrupted preparation ([#707](https://github.com/jonathanagustin/uds-takserver/issues/707)) ([753bd3e](https://github.com/jonathanagustin/uds-takserver/commit/753bd3eba709710aaeae4bc22085ac055e2f0d2f))
* make registry, caption and TLS fixture contracts explicit ([#704](https://github.com/jonathanagustin/uds-takserver/issues/704)) ([41ccc6c](https://github.com/jonathanagustin/uds-takserver/commit/41ccc6c7b6e3f759a0c9ca9a173c937028470dbb))
* preserve load tester output after timeout ([#722](https://github.com/jonathanagustin/uds-takserver/issues/722)) ([394165e](https://github.com/jonathanagustin/uds-takserver/commit/394165e54d66793e0e0ae347cddd4ea74d7be60f))
* reconcile persisted CloudTAK connection settings and credentials ([#705](https://github.com/jonathanagustin/uds-takserver/issues/705)) ([c3e6acf](https://github.com/jonathanagustin/uds-takserver/commit/c3e6acfd24d232ea39e9ed931c81b032101adc96))
* **release:** verify package provenance from OCI ([#693](https://github.com/jonathanagustin/uds-takserver/issues/693)) ([1c2d2a5](https://github.com/jonathanagustin/uds-takserver/commit/1c2d2a57e4766ba862c0e4e104845929b8f37402))
* remove owned CoreDNS rewrites when disabled ([#708](https://github.com/jonathanagustin/uds-takserver/issues/708)) ([ca0a9f8](https://github.com/jonathanagustin/uds-takserver/commit/ca0a9f8b66da2e274202debb0fc06b9fc953b001))
* renew invalid web certificates and reload the TAK API ([#706](https://github.com/jonathanagustin/uds-takserver/issues/706)) ([335fade](https://github.com/jonathanagustin/uds-takserver/commit/335fade42943e328769c61d1aef2fc4b481e0abe))
* scope QUIC test sockets to their resolved peer ([#699](https://github.com/jonathanagustin/uds-takserver/issues/699)) ([41b76f1](https://github.com/jonathanagustin/uds-takserver/commit/41b76f1a0b290224ff029edbb2e8590d0ba4c4a4))
* **takclient:** publish credentials for long resource names ([#698](https://github.com/jonathanagustin/uds-takserver/issues/698)) ([5d5fae2](https://github.com/jonathanagustin/uds-takserver/commit/5d5fae20adab6822d90c8cd835cadea299270b80))


### Miscellaneous

* record temporary dependency review ([#724](https://github.com/jonathanagustin/uds-takserver/issues/724)) ([094e38a](https://github.com/jonathanagustin/uds-takserver/commit/094e38a261b9e35c06e47ca2acedf1531c301868))

## [0.17.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.16.7...v0.17.0) (2026-11-17)


### Features

* build public vehicle CoT metadata library ([#586](https://github.com/jonathanagustin/uds-takserver/issues/586)) ([9a57499](https://github.com/jonathanagustin/uds-takserver/commit/9a574990c5b5f742f255284503e583a072315785))
* qualify signed Core source candidates on native ARM runners ([#623](https://github.com/jonathanagustin/uds-takserver/issues/623)) ([36266a9](https://github.com/jonathanagustin/uds-takserver/commit/36266a94e9a9c01dfbc7b1d62e29337a34ad2b14))
* reuse verified Draco components in read-only PR builds ([#621](https://github.com/jonathanagustin/uds-takserver/issues/621)) ([d934830](https://github.com/jonathanagustin/uds-takserver/commit/d9348304397a810b162c0da2a3ecd27bfa561f40))


### Bug Fixes

* bind cleanup ConfigMaps to their source authorities ([#610](https://github.com/jonathanagustin/uds-takserver/issues/610)) ([38b7fd2](https://github.com/jonathanagustin/uds-takserver/commit/38b7fd2d667b0ff2ab6a8d62918b5a8b2b1529a4))
* bind Zarf-rewritten config images to registry authority ([#611](https://github.com/jonathanagustin/uds-takserver/issues/611)) ([57873f4](https://github.com/jonathanagustin/uds-takserver/commit/57873f45a2d042d7bfda98138fe7c5dfc94319a8))
* bound full identity journals separately from phase proofs ([#624](https://github.com/jonathanagustin/uds-takserver/issues/624)) ([3c5d656](https://github.com/jonathanagustin/uds-takserver/commit/3c5d656251bd910c00b74f6ac47c780aa2767f01))
* check elevation JNI construction and callback boundaries ([#591](https://github.com/jonathanagustin/uds-takserver/issues/591)) ([1759ccd](https://github.com/jonathanagustin/uds-takserver/commit/1759ccd18e4e8372c4276e231000d6395c46698d))
* check feature-renderer JNI callbacks and pointer ownership ([#595](https://github.com/jonathanagustin/uds-takserver/issues/595)) ([e2a6069](https://github.com/jonathanagustin/uds-takserver/commit/e2a60690d09950e3623be0779bd0cf224681e221))
* create private Core signing identity file with supported API ([#615](https://github.com/jonathanagustin/uds-takserver/issues/615)) ([f6df6ec](https://github.com/jonathanagustin/uds-takserver/commit/f6df6ec2d92bbd3332293ea1b64fbc287bb65cf8))
* preserve Core CRD schema during fresh Velero chart installation ([#620](https://github.com/jonathanagustin/uds-takserver/issues/620)) ([910563c](https://github.com/jonathanagustin/uds-takserver/commit/910563cfc367436c6593a136841ec9602a5b7488))
* preserve package keys across Bash versions and hash failures ([#628](https://github.com/jonathanagustin/uds-takserver/issues/628)) ([fa5236a](https://github.com/jonathanagustin/uds-takserver/commit/fa5236a6f40dea927f52a5cc619a23ab7213777d))
* reconcile baseline Core CRD metadata through its signed package ([#618](https://github.com/jonathanagustin/uds-takserver/issues/618)) ([7768eb6](https://github.com/jonathanagustin/uds-takserver/commit/7768eb65b665e9f02997110b8ef3a274b4865c94))
* refresh extracted admin certificates after reinstall ([#614](https://github.com/jonathanagustin/uds-takserver/issues/614)) ([1484964](https://github.com/jonathanagustin/uds-takserver/commit/1484964bb3e2dfe53d4de45d614e17bd51baf0e9))

## [0.16.7](https://github.com/jonathanagustin/uds-takserver/compare/v0.16.6...v0.16.7) (2026-11-14)


### Bug Fixes

* retire the retained database setup hook during fresh-strict cleanup ([#587](https://github.com/jonathanagustin/uds-takserver/issues/587)) ([41aa17d](https://github.com/jonathanagustin/uds-takserver/commit/41aa17dc2325b393ffa65697e12643fa149b6c39))

## [0.16.6](https://github.com/jonathanagustin/uds-takserver/compare/v0.16.5...v0.16.6) (2026-11-14)


### Bug Fixes

* retain encrypted application cleanup consumer evidence ([#584](https://github.com/jonathanagustin/uds-takserver/issues/584)) ([e2ebbb6](https://github.com/jonathanagustin/uds-takserver/commit/e2ebbb6ed3dafb427d236c80d4e0c892cfd443df))

## [0.16.5](https://github.com/jonathanagustin/uds-takserver/compare/v0.16.4...v0.16.5) (2026-11-14)


### Bug Fixes

* match the pinned Istio waypoint Gateway owner reference ([#582](https://github.com/jonathanagustin/uds-takserver/issues/582)) ([791ee51](https://github.com/jonathanagustin/uds-takserver/commit/791ee517133087146616db28e612aa1853385461))

## [0.16.4](https://github.com/jonathanagustin/uds-takserver/compare/v0.16.3...v0.16.4) (2026-11-14)


### Bug Fixes

* bind shared ambient egress lifecycle in identity trials ([#580](https://github.com/jonathanagustin/uds-takserver/issues/580)) ([255e7c1](https://github.com/jonathanagustin/uds-takserver/commit/255e7c16e704b966d6b5910df39ef6b0abd45493))

## [0.16.3](https://github.com/jonathanagustin/uds-takserver/compare/v0.16.2...v0.16.3) (2026-11-14)


### Bug Fixes

* **ci:** provide retained diagnostic validator dependencies ([#579](https://github.com/jonathanagustin/uds-takserver/issues/579)) ([c115116](https://github.com/jonathanagustin/uds-takserver/commit/c115116e1e03952252a50b39225401db50914a0d))
* **takx:** verify fresh CommonCommo proofs for CoT controls ([#576](https://github.com/jonathanagustin/uds-takserver/issues/576)) ([9b6a75f](https://github.com/jonathanagustin/uds-takserver/commit/9b6a75fe554f9dbcb9de8b31e60abe42b7429311))

## [0.16.2](https://github.com/jonathanagustin/uds-takserver/compare/v0.16.1...v0.16.2) (2026-11-14)


### Bug Fixes

* **bench:** retain startup phase rejection reasons ([#570](https://github.com/jonathanagustin/uds-takserver/issues/570)) ([76750bb](https://github.com/jonathanagustin/uds-takserver/commit/76750bb7ad32ea74e10949af4b4e191c3f6bc72a))
* **ci:** classify encrypted identity input rejection ([#575](https://github.com/jonathanagustin/uds-takserver/issues/575)) ([291d6fd](https://github.com/jonathanagustin/uds-takserver/commit/291d6fdfc453d9e79596197f1d85198fa7b8bc99))
* **ci:** retain failed identity diagnostic callsites ([#572](https://github.com/jonathanagustin/uds-takserver/issues/572)) ([88f08a2](https://github.com/jonathanagustin/uds-takserver/commit/88f08a2e733f7cac28dfadf1011aa1efd9480d4f))
* **ci:** retain redacted Velero diagnostic command errors ([#569](https://github.com/jonathanagustin/uds-takserver/issues/569)) ([40231d1](https://github.com/jonathanagustin/uds-takserver/commit/40231d1e174ac1f5d3a2130fe2d40236a5e69fc2))

## [0.16.1](https://github.com/jonathanagustin/uds-takserver/compare/v0.16.0...v0.16.1) (2026-11-14)


### Bug Fixes

* **bench:** bind absent optional ConfigMaps in startup snapshots ([4d1af8c](https://github.com/jonathanagustin/uds-takserver/commit/4d1af8cfdf0783fd714043a368e1aee794303084))
* **bench:** classify failed startup observer commands ([94b3fe6](https://github.com/jonathanagustin/uds-takserver/commit/94b3fe6b10be45f79d0ec2e25cbbf9584f0da956))
* **bench:** identify rejected startup collector callsites ([f3e9777](https://github.com/jonathanagustin/uds-takserver/commit/f3e9777c3d3b47e61bd65d9df0f8bf913ed993ba))
* **bench:** identify the rejected JVM observer guard ([feb728a](https://github.com/jonathanagustin/uds-takserver/commit/feb728ac6d50b283b05887ce058ebba025b6d688))
* **ci:** accept final shared identity application checks ([83d19ae](https://github.com/jonathanagustin/uds-takserver/commit/83d19aef3c03186714bb945a6beb03f7b58bbdca))
* **ci:** diagnose unclean staged backup completion ([a368243](https://github.com/jonathanagustin/uds-takserver/commit/a3682430788b75011ba8b6bcc6785a1a72c21697))
* **ci:** retain bounded identity application check failures ([743c76b](https://github.com/jonathanagustin/uds-takserver/commit/743c76b11281e71b9e17918101025be3b3cf9a0b))
* **deps:** override minimatch to 11.0.8 ([#561](https://github.com/jonathanagustin/uds-takserver/issues/561)) ([4419dc1](https://github.com/jonathanagustin/uds-takserver/commit/4419dc1fab77d75b33b7d4731bc0a4c97860029c))
* **takx:** collect notices from fresh Cesium producers ([c78e734](https://github.com/jonathanagustin/uds-takserver/commit/c78e73448277d731f88dceb4bfd8148f50bb05eb))
* **takx:** consume fresh native dependency proofs ([ff09728](https://github.com/jonathanagustin/uds-takserver/commit/ff097282b5e10fa45d27050a4bf4a52e85ad282e))
* **takx:** fetch pinned libxml2 from its raw Git endpoint ([03ece83](https://github.com/jonathanagustin/uds-takserver/commit/03ece83b26e041ff4be7c411d8e558ee417e9e13))
* **takx:** preserve source-aware Cesium port patch lines ([446cea7](https://github.com/jonathanagustin/uds-takserver/commit/446cea7ac70933d51e49a83724ae3ae0f059a63e))
* **takx:** verify fresh Cesium provider ancestry ([c66ccd6](https://github.com/jonathanagustin/uds-takserver/commit/c66ccd6937515acc573dcc502675d407638fb985))

## [0.16.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.15.0...v0.16.0) (2026-11-13)


### Features

* **takx:** stage elevation download compatibility for 5.8 ([e69fc2c](https://github.com/jonathanagustin/uds-takserver/commit/e69fc2c8c3801104a9235459f1967fa23766d172))

## [0.15.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.14.3...v0.15.0) (2026-11-13)


### Features

* publish reviewed UI scenes as immutable prereleases ([f3c09ad](https://github.com/jonathanagustin/uds-takserver/commit/f3c09ad192da7ffb62951ccbb98c24cbee6b20f2))


### Bug Fixes

* **bench:** retain bound JVM metrics when timing joins fail ([c47a1af](https://github.com/jonathanagustin/uds-takserver/commit/c47a1af5132ac82126383906bc8f2ad1c46f4b49))
* bind identity renders to the deployed Zarf domain ([#525](https://github.com/jonathanagustin/uds-takserver/issues/525)) ([267c875](https://github.com/jonathanagustin/uds-takserver/commit/267c875a90aca4fc026d18491acfb250263ab6e0))
* capture encrypted package migration failure evidence ([791ebf0](https://github.com/jonathanagustin/uds-takserver/commit/791ebf0117e758448e64c71fdb695eae8cfcd3ee))
* **docs:** update Astro for image endpoint security advisory [GHSA-r3h5-4585-7x3w](https://github.com/advisories/GHSA-r3h5-4585-7x3w) ([#541](https://github.com/jonathanagustin/uds-takserver/issues/541)) ([a475725](https://github.com/jonathanagustin/uds-takserver/commit/a475725cadde54dcd5397a9aa943d2df43dbd5d9))
* enable guarded Lula comment analysis ([f34f772](https://github.com/jonathanagustin/uds-takserver/commit/f34f77228dbe7d8d25be1a59af90b61927af4f30))
* expose typed phase failures and limit staged-helper CI ([#529](https://github.com/jonathanagustin/uds-takserver/issues/529)) ([c67fc61](https://github.com/jonathanagustin/uds-takserver/commit/c67fc61200158a1c33a8b18dca0931da0d877525))
* keep preview links on the docs home page ([#524](https://github.com/jonathanagustin/uds-takserver/issues/524)) ([7268d25](https://github.com/jonathanagustin/uds-takserver/commit/7268d2534288c968fcb59697419feb975e87dae2))
* preserve identities and chart values during package upgrades ([a060478](https://github.com/jonathanagustin/uds-takserver/commit/a0604781dd408b50be6a8cdfcb1cf6bae0298982))
* preserve protocol probe results across kubectl exec ([#528](https://github.com/jonathanagustin/uds-takserver/issues/528)) ([379bb8f](https://github.com/jonathanagustin/uds-takserver/commit/379bb8f701902ab34a471c660d3a3f501ced59a6))
* retain actionable identity trial failure evidence ([#523](https://github.com/jonathanagustin/uds-takserver/issues/523)) ([6d308ca](https://github.com/jonathanagustin/uds-takserver/commit/6d308cac71f6aa84ce1d974d240792be3b686e3a))
* retain server revisions in identity policy evidence ([#531](https://github.com/jonathanagustin/uds-takserver/issues/531)) ([b00364b](https://github.com/jonathanagustin/uds-takserver/commit/b00364bb24e8b9a50a82005aab19d4d48f277590))
* scope retained PVC checks to their application namespace ([#527](https://github.com/jonathanagustin/uds-takserver/issues/527)) ([f3f0169](https://github.com/jonathanagustin/uds-takserver/commit/f3f0169ef78cd67b3e4249097c6158610134159d))
* use documented Zarf variables in staged identity trials ([#521](https://github.com/jonathanagustin/uds-takserver/issues/521)) ([2e4153d](https://github.com/jonathanagustin/uds-takserver/commit/2e4153d073f096db1ba3d132854e4c38062ae9e3))
* validate identity policy ports before disjoint filtering ([#530](https://github.com/jonathanagustin/uds-takserver/issues/530)) ([d098922](https://github.com/jonathanagustin/uds-takserver/commit/d09892280316b1c90c6f045e439b17a13aed740d))
* validate staged workload identity migrations through Zarf ([6e6871c](https://github.com/jonathanagustin/uds-takserver/commit/6e6871c6857c0c91553fc0136f9e6c6d2ba9b485))

## [0.14.3](https://github.com/jonathanagustin/uds-takserver/compare/v0.14.2...v0.14.3) (2026-11-13)


### Bug Fixes

* **takx:** avoid heap pins when uploading shader sources ([130f2ca](https://github.com/jonathanagustin/uds-takserver/commit/130f2ca60dd0febb86c4769441020223a85671ab))
* **takx:** preserve GDAL JNI exceptions and support KML ([3a36d6e](https://github.com/jonathanagustin/uds-takserver/commit/3a36d6e45bacba76673dd7d1e787eb05cd638648))

## [0.14.2](https://github.com/jonathanagustin/uds-takserver/compare/v0.14.1...v0.14.2) (2026-11-12)


### Bug Fixes

* **demo:** publish signed recordings without overwriting history ([#501](https://github.com/jonathanagustin/uds-takserver/issues/501)) ([cef6b8a](https://github.com/jonathanagustin/uds-takserver/commit/cef6b8a4610fd1bc52f1a1f933175016452a48c3))
* **sdk:** preserve default database read-only requests ([#508](https://github.com/jonathanagustin/uds-takserver/issues/508)) ([9a10729](https://github.com/jonathanagustin/uds-takserver/commit/9a10729fa96a3bbe9de8e920d0519fd4d5160ee0))
* **takx:** package official Kernel runtime resources ([#504](https://github.com/jonathanagustin/uds-takserver/issues/504)) ([23ac099](https://github.com/jonathanagustin/uds-takserver/commit/23ac099983930857769bee0066b3ea6a951fee38))
* **takx:** validate mission packages before import ([#507](https://github.com/jonathanagustin/uds-takserver/issues/507)) ([c80744a](https://github.com/jonathanagustin/uds-takserver/commit/c80744a3dda94a957194051acecca6a23b7a374c))

## [0.14.1](https://github.com/jonathanagustin/uds-takserver/compare/v0.14.0...v0.14.1) (2026-11-11)


### Bug Fixes

* bind released application source in provenance ([f4f9073](https://github.com/jonathanagustin/uds-takserver/commit/f4f9073073c6ffced396b89f4e701f0c7a3b80af))

## [0.14.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.13.0...v0.14.0) (2026-11-11)


### Features

* **branding:** apply the Connected stack identity ([19065a4](https://github.com/jonathanagustin/uds-takserver/commit/19065a4011681d5d3958f9eb1b359654818ec2cf))
* **takx:** package the public Kernel resource component ([#488](https://github.com/jonathanagustin/uds-takserver/issues/488)) ([a57062f](https://github.com/jonathanagustin/uds-takserver/commit/a57062f0582cc5807ae007d9fd275ac1f25939cc))

## [0.13.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.12.2...v0.13.0) (2026-11-11)


### Features

* add opt-in historical UI scene review exports ([#461](https://github.com/jonathanagustin/uds-takserver/issues/461)) ([5fe59be](https://github.com/jonathanagustin/uds-takserver/commit/5fe59bed8d64ebcc409a7029af22e7195e08a0fc))


### Documentation

* **takx:** summarize tested native component profiles ([#460](https://github.com/jonathanagustin/uds-takserver/issues/460)) ([2a2b684](https://github.com/jonathanagustin/uds-takserver/commit/2a2b684edbafd3dc28fe56107a038998f2577d8f))

## [0.12.2](https://github.com/jonathanagustin/uds-takserver/compare/v0.12.1...v0.12.2) (2026-11-10)


### Bug Fixes

* **deps:** update ATAK viewer node-forge to 1.4.3 ([#450](https://github.com/jonathanagustin/uds-takserver/issues/450)) ([c671ccd](https://github.com/jonathanagustin/uds-takserver/commit/c671ccdf303f3b0303cab0f4947973e94babade9)); fixes [GHSA-j8rw-jp99-435v](https://github.com/advisories/GHSA-j8rw-jp99-435v), [GHSA-6cv4-p8m7-4r25](https://github.com/advisories/GHSA-6cv4-p8m7-4r25), [GHSA-w4xr-hqv8-ch44](https://github.com/advisories/GHSA-w4xr-hqv8-ch44), [GHSA-6889-vf6x-f3g5](https://github.com/advisories/GHSA-6889-vf6x-f3g5)

## [0.12.1](https://github.com/jonathanagustin/uds-takserver/compare/v0.12.0...v0.12.1) (2026-11-10)


### Bug Fixes

* **bench:** report collected PostgreSQL metrics with correct units ([20a2f51](https://github.com/jonathanagustin/uds-takserver/commit/20a2f51522299147a6f4941646c6ceacd9edd59d))
* **ci:** verify chart attestations against reusable signer ([#422](https://github.com/jonathanagustin/uds-takserver/issues/422)) ([0a07e59](https://github.com/jonathanagustin/uds-takserver/commit/0a07e594c34999b7e961a733e8f73b12b2afff64))
* **docs:** refresh README status badges and track release versions ([#436](https://github.com/jonathanagustin/uds-takserver/issues/436)) ([904905f](https://github.com/jonathanagustin/uds-takserver/commit/904905f0a88dca238e9a283280e13f1017e8ed5d))
* **takx:** validate streaming TLS identity and preserve JVM SIGPIPE handling ([979b84d](https://github.com/jonathanagustin/uds-takserver/commit/979b84dadda70d55a1bb8932fe8cc7eb28814d1d))


### Documentation

* clarify TAKX acceptance gates and link the UI preview ([a0a11ea](https://github.com/jonathanagustin/uds-takserver/commit/a0a11eab7c03d4b54e35849c35f6519f2ed6d6fc))

## [0.12.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.11.0...v0.12.0) (2026-11-10)


### Features

* **demo:** render an attested UI reel without a cluster ([#415](https://github.com/jonathanagustin/uds-takserver/issues/415)) ([82b93bf](https://github.com/jonathanagustin/uds-takserver/commit/82b93bfeb4c75dd7ecf60b9fda4558449c168a01))
* publish release Helm charts as immutable OCI artifacts ([#404](https://github.com/jonathanagustin/uds-takserver/issues/404)) ([c7441fb](https://github.com/jonathanagustin/uds-takserver/commit/c7441fb644402d6667d6f51ca641dd60b0a2398e))
* **takx:** add the public desktop Kernel compatibility foundation ([#414](https://github.com/jonathanagustin/uds-takserver/issues/414)) ([d657d02](https://github.com/jonathanagustin/uds-takserver/commit/d657d02fafc1196bedff93fa0caee2638af7e5ca))


### Bug Fixes

* preserve metadata-only requests across registry redirects ([#405](https://github.com/jonathanagustin/uds-takserver/issues/405)) ([2620569](https://github.com/jonathanagustin/uds-takserver/commit/2620569eca085ccd8fc3708534e1f4b3da013da9))
* use verified migrated package references for older releases ([#406](https://github.com/jonathanagustin/uds-takserver/issues/406)) ([f8271e0](https://github.com/jonathanagustin/uds-takserver/commit/f8271e0422e50410979d902ff449b91be067a79f))
* verify release provenance across repository rename ([#402](https://github.com/jonathanagustin/uds-takserver/issues/402)) ([b6a758c](https://github.com/jonathanagustin/uds-takserver/commit/b6a758c5fcbe9d261341e293fb60540947cec807))

## [0.11.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.10.0...v0.11.0) (2026-11-09)


### Features

* **takx:** add native streaming-contact fallback routing ([#388](https://github.com/jonathanagustin/uds-takserver/issues/388)) ([9649752](https://github.com/jonathanagustin/uds-takserver/commit/964975268ba4275a0cdb9e77859f154a2e2d17a3))
* **takx:** add tested public Kernel desktop compatibility ([#386](https://github.com/jonathanagustin/uds-takserver/issues/386)) ([52a9c43](https://github.com/jonathanagustin/uds-takserver/commit/52a9c436486299b1dac93d9eab44724752eeffaa))


### Bug Fixes

* **takclient:** prevent duplicate certificate issuance from stale and concurrent resource events; keep finalization safe for recreated resources ([#389](https://github.com/jonathanagustin/uds-takserver/pull/389)).
* **deps:** refresh Pepr dependency patches ([#385](https://github.com/jonathanagustin/uds-takserver/issues/385)) ([82fce06](https://github.com/jonathanagustin/uds-takserver/commit/82fce0681659a46515d7427b599664e518a70a74))

### Packaging

* Publish images and packages under `ghcr.io/jonathanagustin/uds-takserver` from 0.11 onward. Releases through 0.10 keep their original registry coordinates ([#389](https://github.com/jonathanagustin/uds-takserver/pull/389)).
* Build the experimental TAKX GIS Java bindings from pinned official modified sources. The complete native TAKX client remains under development ([#390](https://github.com/jonathanagustin/uds-takserver/pull/390)).

## [0.10.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.9.1...v0.10.0) (2026-11-08)


### Features

* **bench:** retain bounded per-container capacity evidence ([#346](https://github.com/jonathanagustin/uds-takserver/issues/346)) ([8aacc1e](https://github.com/jonathanagustin/uds-takserver/commit/8aacc1e2d6f66c78b0602f7ce1bbc0c04b4ac01d))
* **compliance:** add foundational mappings and a manual crawl ([#349](https://github.com/jonathanagustin/uds-takserver/issues/349)) ([6566d75](https://github.com/jonathanagustin/uds-takserver/commit/6566d7534075117208c8c45b0a21712ba34d15c5))
* **docs:** publish versioned release and main documentation ([#348](https://github.com/jonathanagustin/uds-takserver/issues/348)) ([9cd5c2a](https://github.com/jonathanagustin/uds-takserver/commit/9cd5c2a944208248262150811dd9f48c12167493))
* **monitoring:** alert on CloudTAK health and TAK certificate expiry ([#329](https://github.com/jonathanagustin/uds-takserver/issues/329)) ([d69317e](https://github.com/jonathanagustin/uds-takserver/commit/d69317e8b02f02fe6e24041a8e1a786893b2b4b8))
* **portal:** customize browser tiles and add CloudTAK icon ([a8c1fcc](https://github.com/jonathanagustin/uds-takserver/commit/a8c1fcc9fffc9c139f66bda261bf50179f2c9ce8))
* **takclient:** revoke TAK-enrolled certificates without restarting pods ([953012a](https://github.com/jonathanagustin/uds-takserver/commit/953012af00e0ac4eec6098212e05a6a7f8ee904c))
* **takx:** add opt-in public CommonCommo build foundation ([#380](https://github.com/jonathanagustin/uds-takserver/issues/380)) ([0275ed7](https://github.com/jonathanagustin/uds-takserver/commit/0275ed7089874085bafba52b8a5d40560e32d89b))


### Bug Fixes

* **airgap:** avoid DNS lookups during firewall cleanup ([#365](https://github.com/jonathanagustin/uds-takserver/issues/365)) ([f8af744](https://github.com/jonathanagustin/uds-takserver/commit/f8af7442d67fe5b09e66ebad3dd89a911c417a9b))
* **airgap:** pin bundle images to the packaged TAK tag ([#361](https://github.com/jonathanagustin/uds-takserver/issues/361)) ([2accfc8](https://github.com/jonathanagustin/uds-takserver/commit/2accfc8074c4927fc38ac27a0541989f8c85580f))
* **airgap:** test direct transport reachability before isolation ([#360](https://github.com/jonathanagustin/uds-takserver/issues/360)) ([782a86d](https://github.com/jonathanagustin/uds-takserver/commit/782a86d53e71d3662ae72aea4de1257f7dda7dd6))
* **atak:** set the device guest to 2Gi ([#357](https://github.com/jonathanagustin/uds-takserver/issues/357)) ([b6b9bfe](https://github.com/jonathanagustin/uds-takserver/commit/b6b9bfe0e237d8e5d44e8978c71b458ae14a2343))
* **backup:** drain node-agent logs before reporting readiness ([#340](https://github.com/jonathanagustin/uds-takserver/issues/340)) ([159560a](https://github.com/jonathanagustin/uds-takserver/commit/159560aebc6d24750f356eb3ae183b15c4c9e18b))
* **bench:** compare matched workloads and retain measured evidence ([4f3384c](https://github.com/jonathanagustin/uds-takserver/commit/4f3384ca9dca477c84b1509e9570c3eacf7a5ca9))
* bound restore smoke and handle CloudTAK handshake resets ([54c42ba](https://github.com/jonathanagustin/uds-takserver/commit/54c42ba76c36114db5625cdcbc2961b3dd013b09))
* **ci:** refresh docs after release publication ([#379](https://github.com/jonathanagustin/uds-takserver/issues/379)) ([27f3880](https://github.com/jonathanagustin/uds-takserver/commit/27f3880c696f90528f19702104118de9d9f4147b))
* **docs:** recover transient downloads and avoid badge waits ([#378](https://github.com/jonathanagustin/uds-takserver/issues/378)) ([f32ee28](https://github.com/jonathanagustin/uds-takserver/commit/f32ee28c60474ce8da4105afa88114ec8b1f44bf))
* **docs:** restore README badges that GitHub camo could not fetch ([#311](https://github.com/jonathanagustin/uds-takserver/issues/311)) ([eb65d72](https://github.com/jonathanagustin/uds-takserver/commit/eb65d723c1135edbc98460a586dcdfa26ebac57b))
* **docs:** serve Release and License badges from the repo ([#314](https://github.com/jonathanagustin/uds-takserver/issues/314)) ([68b44db](https://github.com/jonathanagustin/uds-takserver/commit/68b44db46326285f6533d1ff4dd59a410f20b6c1))
* **docs:** serve the OpenSSF Scorecard badge from the repo ([#313](https://github.com/jonathanagustin/uds-takserver/issues/313)) ([703c9ad](https://github.com/jonathanagustin/uds-takserver/commit/703c9ad62546e9a77e6d7d24d83cbe15f35affe5))
* draw the architecture diagrams with plain SVG text ([#317](https://github.com/jonathanagustin/uds-takserver/issues/317)) ([cb4bd85](https://github.com/jonathanagustin/uds-takserver/commit/cb4bd8577795a541f7f2b16fba6a9eca2729f59b))
* pin CloudTAK build tooling and document human review rules ([815d013](https://github.com/jonathanagustin/uds-takserver/commit/815d0132e00a3bff0318773749fe54cb56eddf7d))
* skip diagnostic artifact uploads after failed tests ([2b594e8](https://github.com/jonathanagustin/uds-takserver/commit/2b594e8f040c16876060c3bd2a51b0b41bb557fb))
* stop CI diagnostics from printing rendered TAK config ([#316](https://github.com/jonathanagustin/uds-takserver/issues/316)) ([37efa68](https://github.com/jonathanagustin/uds-takserver/commit/37efa684f3bf17628d0a039a9c4f9d751d0696aa))
* **trust:** load the UDS CA bundle in CloudTAK and reload consumers ([#323](https://github.com/jonathanagustin/uds-takserver/issues/323)) ([fd3b725](https://github.com/jonathanagustin/uds-takserver/commit/fd3b7258a1beba3c21109bff61140a2a9d4f23b4))


### Miscellaneous

* migrate repository links and branding to uds-takserver ([#364](https://github.com/jonathanagustin/uds-takserver/issues/364)) ([ef2d1f8](https://github.com/jonathanagustin/uds-takserver/commit/ef2d1f8ba47568dc7d9137ee8d2a72d0e36dfef3))
* **renovate:** use the recommended preset name ([f24ff48](https://github.com/jonathanagustin/uds-takserver/commit/f24ff48fe3cabccb6e28fbd0197cf1bbb59c5989))
* update tooling patch versions ([#337](https://github.com/jonathanagustin/uds-takserver/issues/337)) ([0989ff3](https://github.com/jonathanagustin/uds-takserver/commit/0989ff3128364708782d22747156d8d73110fdaf))


### Documentation

* add TAKX setup guide and remove personal attribution ([#377](https://github.com/jonathanagustin/uds-takserver/issues/377)) ([3e41075](https://github.com/jonathanagustin/uds-takserver/commit/3e4107511cfe6fb13892a3feb029971662dc374e))
* add task-focused operational how-to guides ([c6f5ce5](https://github.com/jonathanagustin/uds-takserver/commit/c6f5ce58b4298b521781467d9a716fd160312d9b))
* align the landing page and navigation with UDS ([#369](https://github.com/jonathanagustin/uds-takserver/issues/369)) ([88917e9](https://github.com/jonathanagustin/uds-takserver/commit/88917e9a2292ed971038c207dcafc4a4e66f7a98))
* clarify ambient egress service account scope ([#381](https://github.com/jonathanagustin/uds-takserver/issues/381)) ([38ebd5c](https://github.com/jonathanagustin/uds-takserver/commit/38ebd5cc7c337242f19a5f257b19cda049416480))
* define branch protection for a solo maintainer ([14a7ff8](https://github.com/jonathanagustin/uds-takserver/commit/14a7ff8d2b8624fd0f41e4fc09938724dae946b6))
* document Velero chart ownership migration constraints ([#325](https://github.com/jonathanagustin/uds-takserver/issues/325)) ([c30fc6e](https://github.com/jonathanagustin/uds-takserver/commit/c30fc6e9a9adf710b7ab3a8588b84a9ef4a4fb4c))
* improve navigation and add browser coverage ([2e54695](https://github.com/jonathanagustin/uds-takserver/commit/2e54695560b7479934ab5a4f20d4b4eaf29de75c))
* match UDS styling and clarify operator guides ([#362](https://github.com/jonathanagustin/uds-takserver/issues/362)) ([61864a0](https://github.com/jonathanagustin/uds-takserver/commit/61864a056a4b3d691686e70f37c8aacd1f2fc518))
* record successful node-isolated airgap validation ([#371](https://github.com/jonathanagustin/uds-takserver/issues/371)) ([2ec9b30](https://github.com/jonathanagustin/uds-takserver/commit/2ec9b30c669527f5e5d2ad2281592ec97e0b7baa))
* refine landing page branding and search positioning ([#363](https://github.com/jonathanagustin/uds-takserver/issues/363)) ([9d00988](https://github.com/jonathanagustin/uds-takserver/commit/9d00988da94b28edd51b2e1d1586ea5f2ce39907))
* restore all status badges above the wordmark ([#370](https://github.com/jonathanagustin/uds-takserver/issues/370)) ([7fe7576](https://github.com/jonathanagustin/uds-takserver/commit/7fe7576ef28005f8bdd3fa76406c0d48d51415b3))
* simplify the README header ([#366](https://github.com/jonathanagustin/uds-takserver/issues/366)) ([bfe06dc](https://github.com/jonathanagustin/uds-takserver/commit/bfe06dc6460b0707ee5681238d005395871685dc))
* streamline guides and use native Starlight components ([#368](https://github.com/jonathanagustin/uds-takserver/issues/368)) ([3cf5084](https://github.com/jonathanagustin/uds-takserver/commit/3cf5084f81d54641fab7d55b938d0c5dd733e017))

## [0.9.1](https://github.com/jonathanagustin/uds-takserver/compare/v0.9.0...v0.9.1) (2026-11-05)


### Bug Fixes

* **docs-site:** rewrite raw HTML image paths from the README ([#308](https://github.com/jonathanagustin/uds-takserver/issues/308)) ([932b41d](https://github.com/jonathanagustin/uds-takserver/commit/932b41d777ed4dea331a80d8c2abc895e49c0945))


### Documentation

* **adr:** revoke TakClient certs through TAK's certificate table ([#310](https://github.com/jonathanagustin/uds-takserver/issues/310)) ([90dd8d5](https://github.com/jonathanagustin/uds-takserver/commit/90dd8d5c9caa0176c1c8d150619b8aa0fbbf5ef7))
* expand first-use acronyms and clear a few unclear phrases ([#305](https://github.com/jonathanagustin/uds-takserver/issues/305)) ([3e9f6cd](https://github.com/jonathanagustin/uds-takserver/commit/3e9f6cdfc82459ccd95ef1336e990af0bf303127))
* **site:** add favicon, fix Test badge and home preview, render GitHub alerts ([#304](https://github.com/jonathanagustin/uds-takserver/issues/304)) ([45ba1da](https://github.com/jonathanagustin/uds-takserver/commit/45ba1da8beb3a42c5e310ea9ed48729a65caf60a))
* title the project TAK Server on UDS ([#307](https://github.com/jonathanagustin/uds-takserver/issues/307)) ([b471f89](https://github.com/jonathanagustin/uds-takserver/commit/b471f899e5369d0bf37e3761bc0eb7f888aa0a60))

## [0.9.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.8.0...v0.9.0) (2026-11-05)


### Features

* **pepr:** add a TakClient operator that issues TAK client certificates ([#271](https://github.com/jonathanagustin/uds-takserver/issues/271)) ([7c5cba6](https://github.com/jonathanagustin/uds-takserver/commit/7c5cba66516df548d5d0c4ed176b087a35b251e5))
* **uptime:** check TAK's mTLS client ports with a tak-health pod ([#280](https://github.com/jonathanagustin/uds-takserver/issues/280)) ([21335ac](https://github.com/jonathanagustin/uds-takserver/commit/21335aca65a360417172e1877aff3fafb8938e0e))


### Bug Fixes

* **chart:** config waits for stale Ignite client nodes to leave before it starts ([#299](https://github.com/jonathanagustin/uds-takserver/issues/299)) ([9217f99](https://github.com/jonathanagustin/uds-takserver/commit/9217f99c66bdbdfca7c2f102230ad0f6cd5eb7c7)), closes [#298](https://github.com/jonathanagustin/uds-takserver/issues/298)
* **pepr:** wait for Ignite to drop stopped TAK nodes before the restart ([#297](https://github.com/jonathanagustin/uds-takserver/issues/297)) ([5d75f9e](https://github.com/jonathanagustin/uds-takserver/commit/5d75f9e1ce4f33a784fc5566194e6bdc72c41245)), closes [#296](https://github.com/jonathanagustin/uds-takserver/issues/296)


### Documentation

* **demo:** posters, stills and chapter times from the restyled videos ([#293](https://github.com/jonathanagustin/uds-takserver/issues/293)) ([1a9286b](https://github.com/jonathanagustin/uds-takserver/commit/1a9286bcc00b4d124ded868dce5374abb2d04c9e))
* **demo:** v0.8.0 recording: chapter clips and stills on the doc pages ([#291](https://github.com/jonathanagustin/uds-takserver/issues/291)) ([9d3d55b](https://github.com/jonathanagustin/uds-takserver/commit/9d3d55b2cd4765d5da77c7c1b693448f874cd2d1))
* **readme:** fill the cutoff caption band in the screenshots ([#303](https://github.com/jonathanagustin/uds-takserver/issues/303)) ([5d992bc](https://github.com/jonathanagustin/uds-takserver/commit/5d992bc1adff1662a399e320a7f074c9b24dab38))
* **readme:** play the updated demo videos inline ([#294](https://github.com/jonathanagustin/uds-takserver/issues/294)) ([35e5489](https://github.com/jonathanagustin/uds-takserver/commit/35e5489491c94ad303a8c3e0ada8f1f3ed7d21eb))
* **readme:** show the ATAK device and CloudTAK map side by side ([#301](https://github.com/jonathanagustin/uds-takserver/issues/301)) ([253bb96](https://github.com/jonathanagustin/uds-takserver/commit/253bb96ec2936054e0bdd302577f2af51cc9e308))
* **readme:** stack the ATAK device and CloudTAK screenshots ([#302](https://github.com/jonathanagustin/uds-takserver/issues/302)) ([642806d](https://github.com/jonathanagustin/uds-takserver/commit/642806da2e9d3b928f547efa6f5af410af921f2d))

## [0.8.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.7.1...v0.8.0) (2026-11-04)


### Features

* **cloudtak:** let a non-admin group sign in to CloudTAK ([#263](https://github.com/jonathanagustin/uds-takserver/issues/263)) ([984c0a3](https://github.com/jonathanagustin/uds-takserver/commit/984c0a3953426f6aace7446a4538db7c72609ed2)), closes [#262](https://github.com/jonathanagustin/uds-takserver/issues/262)
* **demo:** chapter clips, doc stills, and real upgrade and regular-user chapters ([#268](https://github.com/jonathanagustin/uds-takserver/issues/268)) ([6b5ef8e](https://github.com/jonathanagustin/uds-takserver/commit/6b5ef8ea0c14da00b837f6886123a4cfbb73fba1))
* expose TAK QUIC on UDP 8090 through Envoy Gateway ([#188](https://github.com/jonathanagustin/uds-takserver/issues/188)) ([288f62c](https://github.com/jonathanagustin/uds-takserver/commit/288f62cd6d7e5b6cb6db29c37bfad7f5b9ca827f))
* **pepr:** set plugins memory from package values ([#275](https://github.com/jonathanagustin/uds-takserver/issues/275)) ([69c0efa](https://github.com/jonathanagustin/uds-takserver/commit/69c0efa76dba2ab17876a263c54a222ab8e3ae03))


### Bug Fixes

* **bench:** pair image pulls per container so pull time is never negative ([#250](https://github.com/jonathanagustin/uds-takserver/issues/250)) ([cfd43c4](https://github.com/jonathanagustin/uds-takserver/commit/cfd43c4e257c1d15c3576f1a3eef7dc1e2e95279))
* **ci:** free disk in the upgrade test and fail early when the runner is too small ([#287](https://github.com/jonathanagustin/uds-takserver/issues/287)) ([004c11d](https://github.com/jonathanagustin/uds-takserver/commit/004c11d772483518b757ff33d4e830366671e05c))
* **ci:** retry the Copa patch when the package mirror drops ([#249](https://github.com/jonathanagustin/uds-takserver/issues/249)) ([6ff6e6a](https://github.com/jonathanagustin/uds-takserver/commit/6ff6e6af95fee2c2f1a2d8473cc43bd7e5e1ffcb))
* close the code gaps from the 0.7 docs audit ([#246](https://github.com/jonathanagustin/uds-takserver/issues/246)) ([03dc46a](https://github.com/jonathanagustin/uds-takserver/commit/03dc46aac051e17f899676d5d06a92e0c5f9fe42))
* **falco:** skip the cert-init container and redact passwords from CI logs ([#248](https://github.com/jonathanagustin/uds-takserver/issues/248)) ([710d674](https://github.com/jonathanagustin/uds-takserver/commit/710d67483b85a08c9004970016ee2064f87d2f61))
* **pepr:** send the TAK Deployments and Ignite objects to admission ([#274](https://github.com/jonathanagustin/uds-takserver/issues/274)) ([e512984](https://github.com/jonathanagustin/uds-takserver/commit/e512984280050bef184b5341209df6b9aee392a7))
* **uptime:** probe TAK's own /login page and follow the UDS Core uptime pattern ([#253](https://github.com/jonathanagustin/uds-takserver/issues/253)) ([97e54b3](https://github.com/jonathanagustin/uds-takserver/commit/97e54b37d1bb2ca4050927e457a7db4e5d1f5f18))


### Miscellaneous

* **deps:** pnpm 12.16.1 for the Playwright tests (refs [#103](https://github.com/jonathanagustin/uds-takserver/issues/103)) ([#278](https://github.com/jonathanagustin/uds-takserver/issues/278)) ([41c926d](https://github.com/jonathanagustin/uds-takserver/commit/41c926da318f5c372a1a5b9cefacefc6894ada84))
* **deps:** update helm to v4.3.1 ([#251](https://github.com/jonathanagustin/uds-takserver/issues/251)) ([e1fb513](https://github.com/jonathanagustin/uds-takserver/commit/e1fb51307959c5b188134db165b6185b2753a094))
* **deps:** update nats to v2.15.2 ([#247](https://github.com/jonathanagustin/uds-takserver/issues/247)) ([5b81c0b](https://github.com/jonathanagustin/uds-takserver/commit/5b81c0b8e3fbfd564198a6e9c98de156cd74259d))
* **deps:** update tak server package dependencies ([#242](https://github.com/jonathanagustin/uds-takserver/issues/242)) ([cf65254](https://github.com/jonathanagustin/uds-takserver/commit/cf6525411cace7ac895b8775d401e5d3ed2a65e5))
* **deps:** update tak server support dependencies ([#243](https://github.com/jonathanagustin/uds-takserver/issues/243)) ([48ac7b1](https://github.com/jonathanagustin/uds-takserver/commit/48ac7b114317acf2e53e4a35a0df337369404396))
* move to node 26 where it builds and batch Renovate weekly ([#265](https://github.com/jonathanagustin/uds-takserver/issues/265)) ([aa6635b](https://github.com/jonathanagustin/uds-takserver/commit/aa6635b7e38aa65fa62e1ec00210cb50b9eeefa4))
* **pepr:** describe all five capabilities and track the release version ([#270](https://github.com/jonathanagustin/uds-takserver/issues/270)) ([a1192bb](https://github.com/jonathanagustin/uds-takserver/commit/a1192bbbba47368713dc1d1cda1b92b3ad8ff2e1))


### Documentation

* **adr:** record why the upstream chart is adapted with Pepr ([#272](https://github.com/jonathanagustin/uds-takserver/issues/272)) ([2622e5b](https://github.com/jonathanagustin/uds-takserver/commit/2622e5bc21176b2affb9d1842d80993477d36f94))
* bring the guides up to 0.7 and fix the docs site layout ([#244](https://github.com/jonathanagustin/uds-takserver/issues/244)) ([4fa887d](https://github.com/jonathanagustin/uds-takserver/commit/4fa887dd27f6f4c6551217f05ca795c25c78fb69))
* **building:** stop naming a stale UBI tag and note PostGIS gets Copa ([#252](https://github.com/jonathanagustin/uds-takserver/issues/252)) ([1577067](https://github.com/jonathanagustin/uds-takserver/commit/15770677cb3eaa5f4b1a683e382173b28848e906))

## [0.7.1](https://github.com/jonathanagustin/uds-takserver/compare/v0.7.0...v0.7.1) (2026-11-02)


### Bug Fixes

* **ci:** check out the repo in the Full Core gate on every event ([#240](https://github.com/jonathanagustin/uds-takserver/issues/240)) ([ccaab20](https://github.com/jonathanagustin/uds-takserver/commit/ccaab20dc61ae5d292e4cde4cde2318ad90fa5e0))

## [0.7.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.6.0...v0.7.0) (2026-11-02)


### Features

* add a TAK Grafana dashboard and alert rules ([#182](https://github.com/jonathanagustin/uds-takserver/issues/182)) ([311ff82](https://github.com/jonathanagustin/uds-takserver/commit/311ff8204a3920ceb48cfe7d7609b1fed968a7c9)), closes [#27](https://github.com/jonathanagustin/uds-takserver/issues/27)
* add an optional Velero node-agent for volume backups ([#203](https://github.com/jonathanagustin/uds-takserver/issues/203)) ([e449302](https://github.com/jonathanagustin/uds-takserver/commit/e4493025232e1141b3cdae84148d0dfaaf1249f4))
* add small and production values profiles ([#195](https://github.com/jonathanagustin/uds-takserver/issues/195)) ([b6506ae](https://github.com/jonathanagustin/uds-takserver/commit/b6506ae5300ea6006bed9b12eac349629b99658f))
* admit TAK startup shape before the first pod ([#200](https://github.com/jonathanagustin/uds-takserver/issues/200)) ([f739057](https://github.com/jonathanagustin/uds-takserver/commit/f739057a5a0947229b6c696392c0e52beef58616)), closes [#43](https://github.com/jonathanagustin/uds-takserver/issues/43)
* collect Falco events and add a TAK cert-write rule ([#184](https://github.com/jonathanagustin/uds-takserver/issues/184)) ([bb97380](https://github.com/jonathanagustin/uds-takserver/commit/bb97380b6b0a45fe8591e937bda0dbc66cc3ec9d)), closes [#30](https://github.com/jonathanagustin/uds-takserver/issues/30)
* end the CloudTAK Keycloak session on logout ([#187](https://github.com/jonathanagustin/uds-takserver/issues/187)) ([6e9bc51](https://github.com/jonathanagustin/uds-takserver/commit/6e9bc51c8e506151b439364a578458691e561006)), closes [#31](https://github.com/jonathanagustin/uds-takserver/issues/31)
* expose domain, image tag, and DNS as Zarf package values ([#202](https://github.com/jonathanagustin/uds-takserver/issues/202)) ([1edd06e](https://github.com/jonathanagustin/uds-takserver/commit/1edd06e2f82c5e32183291f12e943b6853157c58)), closes [#38](https://github.com/jonathanagustin/uds-takserver/issues/38)
* fire target-down from kube-state and screenshot the dashboard ([#204](https://github.com/jonathanagustin/uds-takserver/issues/204)) ([5c9bfd2](https://github.com/jonathanagustin/uds-takserver/commit/5c9bfd2d918adc511df518228ecc3cb503bdde44))
* probe TAK and CloudTAK uptime in the full-core job ([#183](https://github.com/jonathanagustin/uds-takserver/issues/183)) ([702dbe7](https://github.com/jonathanagustin/uds-takserver/commit/702dbe7202ed17e76302e93e89e01ad856a00b98)), closes [#28](https://github.com/jonathanagustin/uds-takserver/issues/28)
* record messaging and API start phases ([#201](https://github.com/jonathanagustin/uds-takserver/issues/201)) ([abf61c3](https://github.com/jonathanagustin/uds-takserver/commit/abf61c35e7d6b5081400f62994f76a6d21bdb6ed))
* replace the deploy-time shell actions with Pepr reconciles ([#177](https://github.com/jonathanagustin/uds-takserver/issues/177)) ([3e9fab2](https://github.com/jonathanagustin/uds-takserver/commit/3e9fab2816f7d2c8f7eee803bda39b76c34fb003)), closes [#35](https://github.com/jonathanagustin/uds-takserver/issues/35)
* restore TAK and CloudTAK from a logical dump ([#181](https://github.com/jonathanagustin/uds-takserver/issues/181)) ([cbb5651](https://github.com/jonathanagustin/uds-takserver/commit/cbb5651e2031e9282d7940718f4216955336e260)), closes [#25](https://github.com/jonathanagustin/uds-takserver/issues/25)
* run NATS 2.15 with the upstream chart ([#210](https://github.com/jonathanagustin/uds-takserver/issues/210)) ([0234818](https://github.com/jonathanagustin/uds-takserver/commit/023481886924269a8d135ac98aaa0d2d97a92714))
* scrape TAK and the Pepr module from Prometheus ([#206](https://github.com/jonathanagustin/uds-takserver/issues/206)) ([28c1e04](https://github.com/jonathanagustin/uds-takserver/commit/28c1e0474b327b347f71e356c705d1ff830a7b55))
* upgrade the PostGIS image to PostgreSQL 18 ([#208](https://github.com/jonathanagustin/uds-takserver/issues/208)) ([0f27f60](https://github.com/jonathanagustin/uds-takserver/commit/0f27f6039fb6585bdfeb32dfc52b5ae0c705efeb)), closes [#100](https://github.com/jonathanagustin/uds-takserver/issues/100)


### Bug Fixes

* **atak:** run KubeVirt v1.9.1 with the ImageVolume gate off ([#225](https://github.com/jonathanagustin/uds-takserver/issues/225)) ([e029ab9](https://github.com/jonathanagustin/uds-takserver/commit/e029ab9d649e8e933c6d1e4244e88443263ca4c0))
* **backup:** gzip the logical database dumps ([#237](https://github.com/jonathanagustin/uds-takserver/issues/237)) ([f16d14e](https://github.com/jonathanagustin/uds-takserver/commit/f16d14e98a946faf2805abf4bb64dcb959df67b2))
* **bench:** put each config's changes back before the next one ([#228](https://github.com/jonathanagustin/uds-takserver/issues/228)) ([ef05472](https://github.com/jonathanagustin/uds-takserver/commit/ef05472c073d00f90329869899dfcfd4d40a3bf6))
* **ci:** give Full Core 8G of swap and stop SIGPIPE from failing its checks ([#233](https://github.com/jonathanagustin/uds-takserver/issues/233)) ([28d86e3](https://github.com/jonathanagustin/uds-takserver/commit/28d86e3a9598cafbfbb9700609869964b62550f9))
* **deps:** update node-forge to 1.4.2 and hold minimatch 10 so the OSV check passes ([#224](https://github.com/jonathanagustin/uds-takserver/issues/224)) ([8e1ad37](https://github.com/jonathanagustin/uds-takserver/commit/8e1ad37b66f5fe67b07b58910f1f99d2a3314017)); fixes [GHSA-86w9-cpqp-85rv](https://github.com/advisories/GHSA-86w9-cpqp-85rv), [GHSA-4487-j8r4-4g2f](https://github.com/advisories/GHSA-4487-j8r4-4g2f), [GHSA-4642-5mcj-2rqw](https://github.com/advisories/GHSA-4642-5mcj-2rqw), [GHSA-525v-9gp9-w22h](https://github.com/advisories/GHSA-525v-9gp9-w22h), [GHSA-5cwg-6vw7-rj6p](https://github.com/advisories/GHSA-5cwg-6vw7-rj6p), [GHSA-5x38-2vff-x55p](https://github.com/advisories/GHSA-5x38-2vff-x55p), [GHSA-6wvx-3r32-xmcg](https://github.com/advisories/GHSA-6wvx-3r32-xmcg), [GHSA-7wch-p9px-956x](https://github.com/advisories/GHSA-7wch-p9px-956x), [GHSA-8hrf-8g6f-7xwp](https://github.com/advisories/GHSA-8hrf-8g6f-7xwp), [GHSA-h6cr-wjv9-3cpp](https://github.com/advisories/GHSA-h6cr-wjv9-3cpp), [GHSA-hqq3-7jhf-c5jx](https://github.com/advisories/GHSA-hqq3-7jhf-c5jx), [GHSA-jc66-7q78-782g](https://github.com/advisories/GHSA-jc66-7q78-782g)
* **deps:** update tak server support dependencies ([#218](https://github.com/jonathanagustin/uds-takserver/issues/218)) ([2f70651](https://github.com/jonathanagustin/uds-takserver/commit/2f70651f598ed4b4c78b2ac77763d17c879e3235))
* **deps:** update undici to 8.12.3 and body-parser to 2.4.0 in the Pepr module ([#152](https://github.com/jonathanagustin/uds-takserver/issues/152)) ([ed67a99](https://github.com/jonathanagustin/uds-takserver/commit/ed67a99028ba5bbbfa4a09a42ecb51f04b99beb9)); fixes undici [GHSA-4qv8-2p9j-2685](https://github.com/advisories/GHSA-4qv8-2p9j-2685), [GHSA-f72v-6w45-q472](https://github.com/advisories/GHSA-f72v-6w45-q472), [GHSA-xjj6-f33q-929c](https://github.com/advisories/GHSA-xjj6-f33q-929c) and body-parser [GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828)
* give the takserver-oidc watcher 512Mi so it is not OOM-killed ([#234](https://github.com/jonathanagustin/uds-takserver/issues/234)) ([ae5dc46](https://github.com/jonathanagustin/uds-takserver/commit/ae5dc4660f39459dd23affc023a2d6113a6b0536))
* keep keystore passwords in a Secret ([#168](https://github.com/jonathanagustin/uds-takserver/issues/168)) ([3e777d1](https://github.com/jonathanagustin/uds-takserver/commit/3e777d1533023cf1d9e8dabd5b50c0608e9f7661)), closes [#67](https://github.com/jonathanagustin/uds-takserver/issues/67)
* keep TAK private keys out of ConfigMaps ([#205](https://github.com/jonathanagustin/uds-takserver/issues/205)) ([e06628a](https://github.com/jonathanagustin/uds-takserver/commit/e06628a210b3e358341e7c5f01115e3b409b8581)), closes [#67](https://github.com/jonathanagustin/uds-takserver/issues/67)
* plot both architectures on one scale ([#214](https://github.com/jonathanagustin/uds-takserver/issues/214)) ([c2af60d](https://github.com/jonathanagustin/uds-takserver/commit/c2af60d70dc0bf85ac24150f43259b4444a24bd1))
* **renovate:** drop host rules that need Iron Bank secrets ([#172](https://github.com/jonathanagustin/uds-takserver/issues/172)) ([4c0a414](https://github.com/jonathanagustin/uds-takserver/commit/4c0a4149bbed8c10198b81ae99693a418540eceb)), closes [#171](https://github.com/jonathanagustin/uds-takserver/issues/171)
* repair the full-core test steps that never ran ([#215](https://github.com/jonathanagustin/uds-takserver/issues/215)) ([4082510](https://github.com/jonathanagustin/uds-takserver/commit/40825104dc97f8e4a11ec68338df91fb675897c7))
* retry refused API handshakes in the cert-init hooks ([#176](https://github.com/jonathanagustin/uds-takserver/issues/176)) ([8a8ff80](https://github.com/jonathanagustin/uds-takserver/commit/8a8ff80f01582c7288785d1c94c04c09139b6e84)), closes [#168](https://github.com/jonathanagustin/uds-takserver/issues/168)
* run the TAK database dump with the PostgreSQL 18 image ([#229](https://github.com/jonathanagustin/uds-takserver/issues/229)) ([48c02c0](https://github.com/jonathanagustin/uds-takserver/commit/48c02c050a0941d4d95919d1b8f449152c0040ce))
* stop a cached CoreConfig from replacing the local file ([#174](https://github.com/jonathanagustin/uds-takserver/issues/174)) ([b36a6e2](https://github.com/jonathanagustin/uds-takserver/commit/b36a6e2f27d4a53019a47fef65330452ddf5b6d6)), closes [#3](https://github.com/jonathanagustin/uds-takserver/issues/3)
* wait for the app pods to be gone before the restore reloads the databases ([#216](https://github.com/jonathanagustin/uds-takserver/issues/216)) ([83293b2](https://github.com/jonathanagustin/uds-takserver/commit/83293b2e422fed7c9b6510681a4b1ac5fb46a1b6))


### Miscellaneous

* align slim core version, fix docs drift, tighten CI token permissions ([#155](https://github.com/jonathanagustin/uds-takserver/issues/155)) ([22ac952](https://github.com/jonathanagustin/uds-takserver/commit/22ac95296ce02527ab6ca552eb090285c385dd0f)), closes [#161](https://github.com/jonathanagustin/uds-takserver/issues/161)
* **atak:** install the viewer's runtime dependencies from a lockfile ([#150](https://github.com/jonathanagustin/uds-takserver/issues/150)) ([41e4639](https://github.com/jonathanagustin/uds-takserver/commit/41e463982d68b7eb7f898fcbd3cfb0eb0111a1d8))
* **atak:** record why the APK builder's urllib3 advisories are ignored ([#153](https://github.com/jonathanagustin/uds-takserver/issues/153)) ([7faaa9d](https://github.com/jonathanagustin/uds-takserver/commit/7faaa9dfad09b94ce59732ef1e392610b8e06775))
* **deps:** update tak server package dependencies ([#217](https://github.com/jonathanagustin/uds-takserver/issues/217)) ([ff8cb46](https://github.com/jonathanagustin/uds-takserver/commit/ff8cb46e434ea22ac417bb80d9ba8c6c066adbe9))
* record the protobuf advisories the load tester cannot take ([#220](https://github.com/jonathanagustin/uds-takserver/issues/220)) ([d37aa46](https://github.com/jonathanagustin/uds-takserver/commit/d37aa46e6393185059100c44532f49a995eb0a0d))
* **renovate:** extend the uds-common preset ([#170](https://github.com/jonathanagustin/uds-takserver/issues/170)) ([62e2401](https://github.com/jonathanagustin/uds-takserver/commit/62e2401140607098a3f07b77ca58b073464ec135)), closes [#162](https://github.com/jonathanagustin/uds-takserver/issues/162)


### Documentation

* add a Starlight site for the existing guides ([#173](https://github.com/jonathanagustin/uds-takserver/issues/173)) ([e8e11f4](https://github.com/jonathanagustin/uds-takserver/commit/e8e11f4c797f45aa623a382b6bc14dece107b773))
* keep release-please instead of the template tag flow ([#180](https://github.com/jonathanagustin/uds-takserver/issues/180)) ([599b7f0](https://github.com/jonathanagustin/uds-takserver/commit/599b7f09ac0bf2cea6bc8b2778136505fc2d7b43)), closes [#164](https://github.com/jonathanagustin/uds-takserver/issues/164)
* keep the TAK builder on Java 17 ([#209](https://github.com/jonathanagustin/uds-takserver/issues/209)) ([ce0c438](https://github.com/jonathanagustin/uds-takserver/commit/ce0c4380e443300960d33d24eb5ee8d47157acaf)), closes [#101](https://github.com/jonathanagustin/uds-takserver/issues/101)
* record the two Scorecard pins that are not registry deps ([#221](https://github.com/jonathanagustin/uds-takserver/issues/221)) ([7016bc7](https://github.com/jonathanagustin/uds-takserver/commit/7016bc72b0079aaab340867b1528dd4fa6fb7b56))
* record why only the upstream flavor ships ([#178](https://github.com/jonathanagustin/uds-takserver/issues/178)) ([e7fafea](https://github.com/jonathanagustin/uds-takserver/commit/e7fafea6a9d6f9602ffbd092a12652a9af7c3be9)), closes [#163](https://github.com/jonathanagustin/uds-takserver/issues/163)
* rewrite the docs in plain language and fill gaps ([#226](https://github.com/jonathanagustin/uds-takserver/issues/226)) ([4af9b61](https://github.com/jonathanagustin/uds-takserver/commit/4af9b61defce6d97637537fac7b9dc0c9e057cda))

## [0.6.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.5.4...v0.6.0) (2026-10-24)


### Features

* add a package icon for UDS Portal and the registry ([#149](https://github.com/jonathanagustin/uds-takserver/issues/149)) ([1d9768e](https://github.com/jonathanagustin/uds-takserver/commit/1d9768ecd0423c233a6d3c7ff676fd4e42fd5e0c))
* **ci:** attest the TAK, CloudTAK and PostGIS images ([#143](https://github.com/jonathanagustin/uds-takserver/issues/143)) ([140d6ec](https://github.com/jonathanagustin/uds-takserver/commit/140d6ec8aefb455059a81d12dd05e2d8a98ef788))
* **demo:** sign the demo videos and attach their provenance ([#147](https://github.com/jonathanagustin/uds-takserver/issues/147)) ([9844122](https://github.com/jonathanagustin/uds-takserver/commit/98441223871fdc6569a5c87c253e1bd707af487d))
* match the client ServiceAccount on pod-to-pod Ingress rules ([#151](https://github.com/jonathanagustin/uds-takserver/issues/151)) ([168a14a](https://github.com/jonathanagustin/uds-takserver/commit/168a14aba26cd350a009ccf5ce9bcabac735417c))
* **release:** attach the provenance as an intoto.jsonl asset and verify it ([#142](https://github.com/jonathanagustin/uds-takserver/issues/142)) ([b1120c9](https://github.com/jonathanagustin/uds-takserver/commit/b1120c9ad6bff7bcb5aad06c2d33ae79dba47a56))


### Bug Fixes

* **cloudtak:** drop the unused build tools from the runtime image ([#141](https://github.com/jonathanagustin/uds-takserver/issues/141)) ([33c9f0f](https://github.com/jonathanagustin/uds-takserver/commit/33c9f0f6d0278a0633b627db3b4756cbd0f892d6))
* give NATS and its reloader requests and limits ([#148](https://github.com/jonathanagustin/uds-takserver/issues/148)) ([0a52608](https://github.com/jonathanagustin/uds-takserver/commit/0a52608ad304e0f227378a3811b0bcdd94906cb3))


### Miscellaneous

* **deps:** update package-deps to a3554c0 ([#137](https://github.com/jonathanagustin/uds-takserver/issues/137)) ([a08cb15](https://github.com/jonathanagustin/uds-takserver/commit/a08cb15bd086fe3ab91590829803b0bc1c72f339))
* **deps:** update support-deps to v17.0.21+9 ([#138](https://github.com/jonathanagustin/uds-takserver/issues/138)) ([4baee63](https://github.com/jonathanagustin/uds-takserver/commit/4baee634f25a94444a290cf187bf3c3c788e6980))
* drop the unknown adoptium datasource from the java pin ([#145](https://github.com/jonathanagustin/uds-takserver/issues/145)) ([358b615](https://github.com/jonathanagustin/uds-takserver/commit/358b615948290a0d818bd9c2ab9d7c1768b94a65))
* pin the remaining CI and build downloads by hash ([#144](https://github.com/jonathanagustin/uds-takserver/issues/144)) ([9fc5148](https://github.com/jonathanagustin/uds-takserver/commit/9fc5148ec7cea32ad6cd910384c1abc6c8597895))

## [0.5.4](https://github.com/jonathanagustin/uds-takserver/compare/v0.5.3...v0.5.4) (2026-10-23)


### Bug Fixes

* **demo:** close the TEST MARKER pane before the chat scene ([#134](https://github.com/jonathanagustin/uds-takserver/issues/134)) ([7a5b3d5](https://github.com/jonathanagustin/uds-takserver/commit/7a5b3d5665ca4d14833069d9cae7a0a252ae414d))


### Documentation

* link the demo video downloads to the demo release ([#133](https://github.com/jonathanagustin/uds-takserver/issues/133)) ([6d7afd6](https://github.com/jonathanagustin/uds-takserver/commit/6d7afd6dd86644a4f8e3937ef0d49c9663f3bcba))

## [0.5.3](https://github.com/jonathanagustin/uds-takserver/compare/v0.5.2...v0.5.3) (2026-10-23)


### Bug Fixes

* **ci:** skip the release on the commit under test when picking the upgrade baseline ([#128](https://github.com/jonathanagustin/uds-takserver/issues/128)) ([a151a3b](https://github.com/jonathanagustin/uds-takserver/commit/a151a3b18b6b8927620e6eec07897724319dc978))
* quote the cloudtak secret checksum annotation ([#130](https://github.com/jonathanagustin/uds-takserver/issues/130)) ([698f853](https://github.com/jonathanagustin/uds-takserver/commit/698f85309c24e38ef80f46c0ec3d5bff3e7163fb))


### Miscellaneous

* pin the atak viewer node base image by digest ([#129](https://github.com/jonathanagustin/uds-takserver/issues/129)) ([42b4fa8](https://github.com/jonathanagustin/uds-takserver/commit/42b4fa8c531bba3b87490e1c93fdad0d5ac8cf69))


### Documentation

* keep the README release examples on the current version ([#123](https://github.com/jonathanagustin/uds-takserver/issues/123)) ([0bfae62](https://github.com/jonathanagustin/uds-takserver/commit/0bfae629e750e5307c7511dfaab2c58e06f4c4a8))
* list the atak test device's kubevirt exemption and check it ([#124](https://github.com/jonathanagustin/uds-takserver/issues/124)) ([f550459](https://github.com/jonathanagustin/uds-takserver/commit/f550459d13df668c7cf9667e126bd99ea07f78b1))

## [0.5.2](https://github.com/jonathanagustin/uds-takserver/compare/v0.5.1...v0.5.2) (2026-10-22)


### Documentation

* add demo videos to README ([#107](https://github.com/jonathanagustin/uds-takserver/issues/107)) ([7526bc2](https://github.com/jonathanagustin/uds-takserver/commit/7526bc27c9bce22b791d0fe83c4e89c4ab3a78f9))
* play the demo videos inline in the README ([#110](https://github.com/jonathanagustin/uds-takserver/issues/110)) ([c97bb8d](https://github.com/jonathanagustin/uds-takserver/commit/c97bb8de80c01ebec839de311bc76c332d4d7e12))

## [0.5.1](https://github.com/jonathanagustin/uds-takserver/compare/v0.5.0...v0.5.1) (2026-10-22)


### Bug Fixes

* **demo:** repair the CloudTAK sync scenes and name chapters after their cards ([#106](https://github.com/jonathanagustin/uds-takserver/issues/106)) ([fce36d2](https://github.com/jonathanagustin/uds-takserver/commit/fce36d2c9fda7ec2b25208b93a92029d2edd94eb))


### Miscellaneous

* **deps:** update tak server package dependencies ([#94](https://github.com/jonathanagustin/uds-takserver/issues/94)) ([73074fd](https://github.com/jonathanagustin/uds-takserver/commit/73074fd3df982354e7ab8d670915db29b6d58aad))
* **deps:** update tak server support dependencies ([#95](https://github.com/jonathanagustin/uds-takserver/issues/95)) ([af5506c](https://github.com/jonathanagustin/uds-takserver/commit/af5506cdd1bd6ea8dd57e146333af3e42f2aae06))

## [0.5.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.4.0...v0.5.0) (2026-10-22)


### Features

* run ATAK-CIV in a KubeVirt VM as a test client ([#18](https://github.com/jonathanagustin/uds-takserver/issues/18)) ([76bb3b1](https://github.com/jonathanagustin/uds-takserver/commit/76bb3b1ddb36c79b89f690fe88a1c333c3cbe356))


### Miscellaneous

* **deps:** replace support-deps with actions/attest v4.2.2 ([#92](https://github.com/jonathanagustin/uds-takserver/issues/92)) ([9f8d6cd](https://github.com/jonathanagustin/uds-takserver/commit/9f8d6cd89ef4a67f602ac8d4f27281b1c4cbe04b))
* **deps:** update cloudtak to v13.112.3 ([#93](https://github.com/jonathanagustin/uds-takserver/issues/93)) ([efca508](https://github.com/jonathanagustin/uds-takserver/commit/efca5080276788acc7e6fcb1c2ac6f583e39509e))
* **renovate:** hold the pepr overrides together with pepr ([#104](https://github.com/jonathanagustin/uds-takserver/issues/104)) ([eecc25d](https://github.com/jonathanagustin/uds-takserver/commit/eecc25d3f53fd59da37a78b185c01628d3527795))
* **renovate:** name major pull requests by dependency, hold the mise Java major and pepr ([#99](https://github.com/jonathanagustin/uds-takserver/issues/99)) ([8438da6](https://github.com/jonathanagustin/uds-takserver/commit/8438da61428e5f12220126bb6dd2044b753e137d))
* **renovate:** open major updates in their own pull requests ([#98](https://github.com/jonathanagustin/uds-takserver/issues/98)) ([e05e311](https://github.com/jonathanagustin/uds-takserver/commit/e05e311c0d821d34cf0f010fdccb6d3811ac2358))

## [0.4.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.3.0...v0.4.0) (2026-10-22)


### Features

* add additionalNetworkAllow to the cloudtak chart and follow UDS client and metadata naming ([#87](https://github.com/jonathanagustin/uds-takserver/issues/87)) ([e5a4abf](https://github.com/jonathanagustin/uds-takserver/commit/e5a4abfbe5f68768c60845b00c283ee5ab035bb3))


### Bug Fixes

* let cloudtak's nginx start on a node with ipv6 disabled ([#83](https://github.com/jonathanagustin/uds-takserver/issues/83)) ([96e298d](https://github.com/jonathanagustin/uds-takserver/commit/96e298ddcb97405e8292d76106c0875830ed4f8e))


### Miscellaneous

* move the cloudtak chart to charts/ and the test values next to the test bundle ([#90](https://github.com/jonathanagustin/uds-takserver/issues/90)) ([67b9c6e](https://github.com/jonathanagustin/uds-takserver/commit/67b9c6eff6b4aa2c55849cb3febaccf7f91af03f))


### Documentation

* drop the image build from the quick start and list unmet package requirements ([#85](https://github.com/jonathanagustin/uds-takserver/issues/85)) ([0a1c6ed](https://github.com/jonathanagustin/uds-takserver/commit/0a1c6ed692ff1b2c48d83a3825c1516767a62460))

## [0.3.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.2.0...v0.3.0) (2026-10-22)


### Features

* add renovate fix, uptime probes, exemption docs, package metadata and portal tiles ([#72](https://github.com/jonathanagustin/uds-takserver/issues/72)) ([4880f21](https://github.com/jonathanagustin/uds-takserver/commit/4880f21d3076967be473e3eb7c289053fda74697))
* build the postgis image in this repository for amd64 and arm64 ([#81](https://github.com/jonathanagustin/uds-takserver/issues/81)) ([f0bb485](https://github.com/jonathanagustin/uds-takserver/commit/f0bb485a3d6ec523bfa9e682fe15e737ab1efdc4))


### Bug Fixes

* **ci:** strip color codes from the released package definition before checking its version ([#70](https://github.com/jonathanagustin/uds-takserver/issues/70)) ([c992016](https://github.com/jonathanagustin/uds-takserver/commit/c992016dbf9436dc84346bf35c7a50d7bba3b0b8))
* let uds run dev upgrade core-base and add a registry mirror option ([#78](https://github.com/jonathanagustin/uds-takserver/issues/78)) ([03b9d05](https://github.com/jonathanagustin/uds-takserver/commit/03b9d059930ade6eacb2db4e375c0ab15b8df1a7))
* write TAK PKCS[#12](https://github.com/jonathanagustin/uds-takserver/issues/12) files with AES-256 and an HMAC-SHA256 MAC ([#74](https://github.com/jonathanagustin/uds-takserver/issues/74)) ([460cde6](https://github.com/jonathanagustin/uds-takserver/commit/460cde632b0fcc951d0203d198a3b5774a26f6ae))

## [0.2.0](https://github.com/jonathanagustin/uds-takserver/compare/v0.1.0...v0.2.0) (2026-10-21)


### Features

* add CloudTAK with Keycloak sign-in as the browser map client ([#13](https://github.com/jonathanagustin/uds-takserver/issues/13)) ([c3b81ee](https://github.com/jonathanagustin/uds-takserver/commit/c3b81ee6b656e699beb7e2487e1034d113813dac))
* build, package, and test for linux/arm64 alongside amd64 ([#16](https://github.com/jonathanagustin/uds-takserver/issues/16)) ([2e7c663](https://github.com/jonathanagustin/uds-takserver/commit/2e7c663c415fbe7f9c8e578fccca5abbd1d00b5c))
* **cloudtak:** default OpenStreetMap basemap through a tile proxy ([#20](https://github.com/jonathanagustin/uds-takserver/issues/20)) ([bf6727e](https://github.com/jonathanagustin/uds-takserver/commit/bf6727e0d7e79b6f8abe095e8a737bb1d58968a7))
* **demo:** add CloudTAK map chapter to the demo video ([#21](https://github.com/jonathanagustin/uds-takserver/issues/21)) ([6d5f589](https://github.com/jonathanagustin/uds-takserver/commit/6d5f589bcbf0724620e0ec74764cfd1d9192f59f))
* render the OIDC client secret at admission ([#4](https://github.com/jonathanagustin/uds-takserver/issues/4)) ([bd61198](https://github.com/jonathanagustin/uds-takserver/commit/bd611987af4d1858a2e6b9a3044c5660700dffb6))
* replace intra-namespace allow-all with per-workload network rules ([#11](https://github.com/jonathanagustin/uds-takserver/issues/11)) ([951ca44](https://github.com/jonathanagustin/uds-takserver/commit/951ca4418b866837775e73741800a37f8fb8d31f))
* serve the standard TAK ports 8446 and 8089 on the passthrough gateway ([#19](https://github.com/jonathanagustin/uds-takserver/issues/19)) ([3d9e950](https://github.com/jonathanagustin/uds-takserver/commit/3d9e950136e798a0bbebacce1a7583cff51f258f))


### Bug Fixes

* give Ignite room, let TAK reach Keycloak over TLS 1.3, and keep each node's CoreConfig ([#1](https://github.com/jonathanagustin/uds-takserver/issues/1)) ([93874f7](https://github.com/jonathanagustin/uds-takserver/commit/93874f73298d6a986ed16c5cf10113304d4bdf62))
* re-encrypt gateway traffic to the TAK web UI ([#10](https://github.com/jonathanagustin/uds-takserver/issues/10)) ([752d016](https://github.com/jonathanagustin/uds-takserver/commit/752d016a172583e283d24aa237ac8beb920e4435))
* resolve DOMAIN hosts to the Istio gateways inside the cluster ([#14](https://github.com/jonathanagustin/uds-takserver/issues/14)) ([6e29e64](https://github.com/jonathanagustin/uds-takserver/commit/6e29e64d5874434a6620921e5f23636f8756e186))


### Documentation

* add contributing guide, PR template, and OpenSSF Best Practices badge ([#63](https://github.com/jonathanagustin/uds-takserver/issues/63)) ([a90843c](https://github.com/jonathanagustin/uds-takserver/commit/a90843ca24f2f0a4b8951033277e50834ca134be))
* clean up README ([#5](https://github.com/jonathanagustin/uds-takserver/issues/5)) ([3443d79](https://github.com/jonathanagustin/uds-takserver/commit/3443d79e55b27b981b8ebc09a6d4d9a0174a9013))
* renumber the standard TAK ports ADR to 0012 ([#23](https://github.com/jonathanagustin/uds-takserver/issues/23)) ([13f1bd2](https://github.com/jonathanagustin/uds-takserver/commit/13f1bd2fdb173b50b53001df56d884d82038beba))
* show the demo video at the top of the README ([#17](https://github.com/jonathanagustin/uds-takserver/issues/17)) ([089f7f1](https://github.com/jonathanagustin/uds-takserver/commit/089f7f1771e44a71241950b56371341734b615fd))
* update README demo video with the CloudTAK map chapter ([#22](https://github.com/jonathanagustin/uds-takserver/issues/22)) ([1b3c3b7](https://github.com/jonathanagustin/uds-takserver/commit/1b3c3b7f35abfd8a27e502e5ffad4113bd89102c))
