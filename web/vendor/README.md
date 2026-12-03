# Vendored libraries

`three/` is [three.js](https://threejs.org/) r171 (MIT, see `three/LICENSE`): the minified
core build plus the four addons the showcase viewer imports. The addons are unmodified
except that the bare `three` specifier is rewritten to a relative path, so the site
needs neither a bundler nor an import map and does not depend on a CDN.

To update: `npm install three@<version>`, copy `build/three.module.min.js`,
`build/three.core.min.js` and the same addon files from `examples/jsm/`, then run

    sed -i "s#from 'three';#from '../../build/three.module.min.js';#" three/addons/*/*.js
